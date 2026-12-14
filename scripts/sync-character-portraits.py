"""将标准化全身立绘同步为主站的无损 WebP、缩略图与图鉴索引。"""

from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from filecmp import cmp
from functools import partial
from pathlib import Path
import re
from shutil import rmtree
import subprocess
from tempfile import mkdtemp
from uuid import uuid4

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]  # 网站根目录。
SOURCE = Path("参考资料/素材/标准化角色素材")  # 标准化 PNG 的唯一维护入口。
WEBSITE = Path("assets/character-references")  # 官网立绘与索引的发布位置。
CATALOG = Path(__file__).with_name("character-catalog.mjs")  # 官网与打包共用的索引生成器。
CANVAS = (1080, 1440)  # 全身立绘画布，复制时不改变大小。
THUMBNAIL = (320, 400)  # 等比缩小后缩略图的最大宽和高。
CARD_RATIO = 4 / 5.5  # 与 styles.css 中的 .species-card__image.is-portrait 一致。
PICTURE_EXTENSIONS = {".avif", ".bmp", ".gif", ".jpeg", ".jpg", ".png", ".webp"}  # 可识别的图片扩展名。


def read_poses(directory):
    """核对 directory 内的图片路径、三层编号的连续性，并返回相对文件名。"""
    pictures = sorted(
        path.relative_to(directory) for path in directory.rglob("*")
        if path.is_file() and path.suffix.lower() in PICTURE_EXTENSIONS
    )
    if not pictures:
        raise ValueError(f"标准化目录尚无立绘 {directory}")

    groups = defaultdict(set)
    skins = defaultdict(set)
    poses = defaultdict(set)
    for path in pictures:
        if len(path.parts) != 4 or path.suffix != ".png":
            raise ValueError(f"全身立绘应采用「种族/子种族XX/skinXX/XX.png」 {path}")
        race, group, skin, _file = path.parts
        group_id = re.fullmatch(r"(.+?)([0-9]{2,})", group)
        if not group_id or not re.fullmatch(r"skin[0-9]{2,}", skin) or not re.fullmatch(r"[0-9]{2,}", path.stem):
            raise ValueError(f"编号应使用 01 起的连续数字 {path}")
        groups[(race, group_id[1])].add(group_id[2])
        skins[(race, group)].add(skin[4:])
        poses[(race, group, skin)].add(path.stem)

    for numbers_by_parent in (groups, skins, poses):
        for parent, numbers in numbers_by_parent.items():
            expected = {f"{number:02d}" for number in range(1, len(numbers) + 1)}
            if numbers != expected:
                raise ValueError(f"编号不连续 {'/'.join(parent)}，现有 {', '.join(sorted(numbers))}")
    return pictures


def read_portrait(path):
    """核对源文件规格，避免解码时隐式转换位深或丢失透明度。"""
    with path.open("rb") as png:
        # PNG 的 IHDR 记录位深和颜色类型。Pillow 解码后无法区分 8 位和 16 位 RGBA。
        rgba8 = png.read(26)[24:26] == b"\x08\x06"
        png.seek(0)
        with Image.open(png) as original:
            if not rgba8 or original.format != "PNG" or original.size != CANVAS or original.is_animated:
                raise ValueError(f"全身立绘需要单帧 {CANVAS[0]} × {CANVAS[1]} 的 8 位 RGBA PNG {path}")
            image = original.copy()

    min_alpha, max_alpha = image.getchannel("A").getextrema()
    if min_alpha != 0 or max_alpha == 0:
        raise ValueError(f"全身立绘需要可见人物和透明背景 {path}")
    return image


def make_thumbnail(image):
    """以画布中线为准，只去除两侧等宽的全透明区域，保留头顶和脚底的定位。"""
    left, _, right, _ = image.getchannel("A").getbbox()
    margin = max(0, round((image.width - image.height * CARD_RATIO) / 2))
    trim = min(margin, left, image.width - right)
    thumb = image.crop((trim, 0, image.width - trim, image.height))
    thumb.thumbnail(THUMBNAIL, Image.Resampling.LANCZOS)
    return thumb


def encode_pose(path, *, source, website):
    """以 source 下的 path 为原图，在 website 下写入同路径的 WebP 与等比缩略图。"""
    image = read_portrait(source / path)

    name = path.with_suffix(".webp")
    for folder, output in (("images", image), ("thumbs", make_thumbnail(image))):
        destination = website / folder / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        # 保留包括透明边缘在内的所有像素，只为缩略图调整尺寸。
        output.save(destination, lossless=True, exact=True, method=3)


def same_assets(old, new):
    """比较 old 与 new 的完整文件集合和字节，重复同步时跳过相同资源的替换。"""
    old_files = {path.relative_to(old) for path in old.rglob("*") if path.is_file()}
    new_files = {path.relative_to(new) for path in new.rglob("*") if path.is_file()}
    return old_files == new_files and all(cmp(old / path, new / path, shallow=False) for path in new_files)


def sync(root):
    """验证 root 内的档案并生成官网副本，生成失败时保留正式资源的原状。"""
    root = root.resolve()
    source = root / SOURCE
    website = root / WEBSITE
    scratch = root / ".temp"
    pictures = read_poses(source)
    scratch.mkdir(exist_ok=True)
    if scratch.resolve() != scratch or website.resolve() != website:
        raise ValueError("官网资源目录和临时目录必须位于项目内的指定位置。")

    # Windows 会在移动目录后保留 TemporaryDirectory 的私有权限。让发布资源继承项目权限。
    with ExitStack() as cleanup:
        staged_root = scratch / f"character-portraits-{uuid4().hex}"
        staged_root.mkdir()
        cleanup.callback(rmtree, staged_root)
        staged = staged_root / WEBSITE
        with ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(partial(encode_pose, source=source, website=staged), pictures))

        # 先在暂存目录生成并核对索引，让发布后的文件与目录互相对应。
        generator = (
            f"import {{ writeCharacterCatalog }} from {CATALOG.resolve().as_uri()!r}; "
            "console.log(writeCharacterCatalog(process.argv[1]));"
        )
        indexed = subprocess.check_output(
            ["node", "--input-type=module", "-e", generator, str(staged_root)], text=True
        )
        if int(indexed.strip()) != len(pictures):
            raise ValueError("图鉴索引数量和源立绘数量不一致。")
        if same_assets(website, staged):
            print(f"官网 {len(pictures)} 张全身立绘已同步。")
            return

        # 正式目录先移到同工作区的备份，发布失败时可以恢复。
        backup = None
        if website.exists():
            backup = Path(mkdtemp(prefix="character-references-backup-", dir=scratch)) / website.name
            website.rename(backup)
        try:
            website.parent.mkdir(parents=True, exist_ok=True)
            staged.rename(website)
        except OSError:
            if backup:
                backup.rename(website)
            raise

    print(f"已生成 {len(pictures)} 张全身立绘的大图、缩略图与官网索引。")
    if backup:
        print(f"上次官网资源已备份至 {backup.relative_to(root)}")


if __name__ == "__main__":
    sync(ROOT)

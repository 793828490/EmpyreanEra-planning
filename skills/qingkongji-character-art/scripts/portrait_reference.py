"""只读检索《晴空纪》立绘的原画笔记，或核验单张交付 PNG 的像素规格。"""

import argparse
import csv
import json
import re
import sys
from pathlib import Path

# 各构图的交付画布，单位为像素。
CANVASES = {"全身": (1024, 1792), "四分之三": (1024, 1408), "半身": (1024, 1024)}
# 项目内素材位置；项目识别不依赖技能安装在哪个目录。
CATALOG = Path("参考资料/素材/标准化角色素材")
# 两个链接后面的表格单元格是该文件独有的原画观察笔记。
NOTE_ROW = re.compile(r"^\|\s*\[[^\]]+\]\([^|]+\)\s*\|\s*\[([^\]]+\.png)\]\([^|]+\)\s*\|\s*(.*?)\s*\|\s*$")


def project_catalog(project):
    """project 是可选的项目根目录；未指定时从当前工作目录向上定位索引。"""
    start = Path.cwd()
    candidates = [project.resolve()] if project else (start, *start.parents)
    for root in candidates:
        if (root / CATALOG / "素材索引.csv").is_file():
            return root / CATALOG
    raise ValueError("未找到素材索引.csv，请用 --project 指定包含参考资料的项目根目录。")


def find_references(args):
    """按 args 中的种族、分组、取景和搜索词联查两份项目索引，返回匹配总数和参考路径。"""
    catalog = project_catalog(args.project)
    notes = {}
    for line in (catalog / "逐图读画索引.md").read_text(encoding="utf-8-sig").splitlines():
        match = NOTE_ROW.fullmatch(line)
        if match:
            notes[match[1]] = match[2]
    keywords = args.query.casefold().split()
    matches = []
    count = 0
    with (catalog / "素材索引.csv").open(encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            kind = row["构图"]
            if kind not in CANVASES or (args.kind and args.kind != kind):
                continue
            standard = Path(row["成品相对路径"])
            race, group = standard.stem.split("_", 2)[:2]
            if (args.race and args.race != race) or (args.group and args.group != group):
                continue
            if standard.name not in notes:
                raise ValueError(f"逐图读画索引缺少 {standard.name} 的原画笔记。")
            note = notes[standard.name]
            original = catalog.parent / "角色资源" / row["原图（相对角色资源）"]
            haystack = " ".join((standard.name, original.name, note, row["局部修复方式"], row["还原说明"])).casefold()
            if any(word not in haystack for word in keywords):
                continue
            count += 1
            if len(matches) < args.limit:
                # 局部参考仅在 CSV 有明确来源时提供，便于与原画可见部位逐一核对。
                repair_source = row["局部修复参考图（相对角色资源）"]
                matches.append({
                    "race": race, "group": group, "kind": kind, "file": standard.name,
                    "original": str(original), "standard": str(catalog / standard), "note": note,
                    "repair": row["局部修复方式"], "repair_note": row["还原说明"],
                    "repair_reference": str(catalog.parent / "角色资源" / repair_source) if repair_source else None,
                })
    return {"total": count, "returned": len(matches), "matches": matches}


def check_portrait(path, kind):
    """检查 path 文件是否满足 kind 的画布和透明规格，只报告外框与实际裁边、足线提示。"""
    try:
        from PIL import Image
    except ImportError as exc:
        raise ValueError("check 需要 Pillow，请用已安装 Pillow 的项目 Python 执行。") from exc

    expected = CANVASES[kind]
    result = {"file": str(path.resolve()), "kind": kind, "expected_size": expected, "errors": []}
    errors = result["errors"]
    with path.open("rb") as source:
        # IHDR 的位深和颜色类型反映真实编码，避免将解码后显示为 RGBA 的 16 位图误判成 8 位。
        header = source.read(26)
        if len(header) < 26 or header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR":
            errors.append("文件需要为 PNG。")
            return {**result, "ok": False}
        depth, color_type = header[24:26]
        source.seek(0)
        with Image.open(source) as pic:
            width, height = pic.size
            result.update({"size": pic.size, "bit_depth": depth, "png_color_type": color_type,
                           "mode": pic.mode, "frames": pic.n_frames})
            if depth != 8 or color_type != 6:
                errors.append("需要采用 8 位原生 RGBA 编码。")
            if pic.n_frames != 1:
                errors.append("需要单帧图像。")
            if pic.size != expected:
                errors.append(f"{kind}需要 {expected[0]} × {expected[1]} 像素。")
            if "A" not in pic.getbands():
                return {**result, "ok": False}

            alpha = pic.getchannel("A")
            # 四角按左上、右上、左下、右下的顺序列出，便于直接定位异常。
            corners = [alpha.getpixel(pos) for pos in ((0, 0), (width-1, 0), (0, height-1), (width-1, height-1))]
            hist = alpha.histogram()
            # 有效外框与规范采用同一阈值；右端与下端采用 Pillow 半开区间。
            mask = alpha.point([0] * 16 + [255] * 240)
            bbox = mask.getbbox()
            if any(corners):
                errors.append("四角 Alpha 均应为 0。")
            if not hist[0]:
                errors.append("画布缺少完全透明区域。")
            if bbox is None:
                errors.append("画布缺少 Alpha ≥16 的有效人物或配件。")
            # 边缘有效像素可判断是否触边，不能由外框底边推断脚底位置。
            edges = {"left": (0, 0, 1, height), "right": (width-1, 0, width, height),
                     "top": (0, 0, width, 1), "bottom": (0, height-1, width, height)}
            result.update({
                "corner_alpha_TL_TR_BL_BR": corners,
                "transparent_percent": round(100 * hist[0] / (width * height), 3),
                "alpha_1_to_254_pixels": sum(hist[1:255]),
                "bbox_alpha16_xyxy_exclusive": bbox,
                "margins_px_LTRB": [bbox[0], bbox[1], width-bbox[2], height-bbox[3]] if bbox else None,
                "edge_pixels_alpha16": {edge: mask.crop(box).histogram()[255] for edge, box in edges.items()},
                "manual_footline_y": 1702 if kind == "全身" else None,
                "manual_review": (
                    "一般站姿人工核对承重鞋底 y=1702，尾尖与衣摆可越线。坐、跃姿按原画核对。"
                    if kind == "全身" else "人工核对自然裁切是否与原取景相符，近景通常下缘贴底。"
                ),
            })
    return {**result, "ok": not errors}


def main():
    """解析检索或检查参数；标准输出为 UTF-8 JSON，不符合交付要求时返回非零退出码。"""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", type=Path, help="项目根目录，可写在子命令前后")
    commands = parser.add_subparsers(dest="command", required=True)
    find = commands.add_parser("find", help="检索原图与标准版参考")
    check = commands.add_parser("check", help="检查一张透明 PNG")
    for command in (find, check):
        command.add_argument("--project", type=Path, default=argparse.SUPPRESS, help="项目根目录")
    find.add_argument("--race", help="种族的完整归档名")
    find.add_argument("--group", help="原分组完整名，例如 龙人01")
    find.add_argument("--kind", choices=CANVASES)
    find.add_argument("--query", default="", help="查文件名、原画笔记或修复说明；多个词用空格分隔，须全部命中")
    find.add_argument("--limit", type=int, default=10, help="最多显示的记录数，默认 10")
    check.add_argument("png", type=Path, help="待检 PNG 的绝对路径或相对当前工作目录的路径")
    check.add_argument("--kind", choices=CANVASES, required=True)
    args = parser.parse_args()
    try:
        if args.command == "find":
            if args.limit < 0:
                raise ValueError("--limit 应为非负整数。")
            result = find_references(args)
        else:
            result = check_portrait(args.png, args.kind)
    except (OSError, ValueError, KeyError, csv.Error) as exc:
        result = {"ok": False, "errors": [str(exc)]}
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0 if result.get("ok", True) else 1


if __name__ == "__main__":
    sys.exit(main())

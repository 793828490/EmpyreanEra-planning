"""由原始地图与 atlas.json 生成地域图、邦域行旅图和网页坐标。依赖 Pillow。"""

from functools import lru_cache
from itertools import pairwise
import json
import math
import os
from pathlib import Path
from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageEnhance, ImageFilter, ImageFont


# 地图底图、设定数据和派生的网页资源统一放在地图资源目录。
MAP_DIR = Path(__file__).resolve().parents[1] / "assets" / "map"
# 版面和最终成图采用地域图的原生尺寸。内部双倍采样让界线和题字边缘更平滑。
MAP_W, MAP_H = 1536, 1024
SCALE = 2
# 墨绿色用于地形和点位描边，浅米色用于独立据点圆点。
DARK, LIGHT = "#142a2b", "#faebc7"
# 地域图题字采用近白字面和蓝黑色描边，重绘的标签统一使用这组颜色。
LETTER_FILL, LETTER_OUTLINE = "#f4f4f6", "#101827"
# 地域图原绘「晴空纪」所在区域，保留原题字的形状和颜色。
CREST_BOX = (16, 6, 250, 84)
# 原绘瀑布注记为简称。两份发布用地图都用完整地名，保留无损原稿。
FALLS_BOX = (531, 265, 636, 316)
# 保持原交通图的三级道路识别方式，参数依次为线色、线宽、实线长和间隔。
ROAD_STYLE = {
    "main": ("#ffcb69", 3.6, 0, 0),
    "minor": ("#fff1c6", 2.6, 7, 4),
    "hidden": ("#94ece1", 2.4, 2, 5),
}
# 旧副题和需要移除的地名框，用配套地形底图覆盖完整字样，避免裁断字形。
REGIONAL_LABELS = {
    "世界地图": (16, 84, 250, 152),
    "星野大森林": (196, 273, 442, 352),
    "苍冕山脉": (800, 250, 1010, 334),
    "晨风丘陵": (1230, 220, 1402, 282),
    "映雪湖": (722, 366, 847, 425),
    "晴空平原": (716, 436, 905, 505),
    "曙辉原野": (1059, 386, 1250, 457),
    "苍雪河": (557, 483, 689, 548),
    "流霞湖": (1059, 479, 1183, 538),
    "曜烬沙海": (145, 491, 341, 554),
    "孤帆岛": (604, 195, 725, 244),
    "赤炉大火山": (1245, 518, 1466, 585),
}


def scaled(value):
    """把版面长度或坐标 value 换算为输出像素。"""
    return round(value * SCALE)


def point(x, y):
    """按原图校准系数将手标稿的坐标 x、y 映射到底图原生像素。"""
    return 1.09411 * x + 16.62, 1.09497 * y + 11.70


@lru_cache(maxsize=None)
def map_font(size):
    """按字号 size 读取并缓存最接近地域图题字的系统宋体。"""
    # 华文宋体的三角衬线与原图接近，其他系统使用相近的中文衬线字体。
    windows = Path(os.getenv("WINDIR", "C:/Windows")) / "Fonts"
    paths = [windows / "STSONG.TTF",
             Path("/System/Library/Fonts/Supplemental/Songti.ttc"),
             Path("/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc"),
             windows / "simsun.ttc"]
    for path in paths:
        if path.is_file():
            return ImageFont.truetype(str(path), scaled(size))
    raise RuntimeError("缺少地图所需的中文字体，请安装华文宋体、宋体或 Noto Serif CJK。")


class AtlasMap:
    """共用原绘地貌与排字样式的地域图和行旅图。"""

    # 画布图像用于导出，排印工具在同一张图像上增绘图层。
    image: Image.Image
    draw: ImageDraw.ImageDraw

    def __init__(self, *, journey):
        """行旅图给疆域题字腾出空间，地域图保留原有地貌与标注。"""
        with Image.open(MAP_DIR / "晴空纪-世界地图.png") as regional_image:
            base = regional_image.convert("RGB")
        with Image.open(MAP_DIR / "晴空纪-地形.png") as terrain:
            if base.size != (MAP_W, MAP_H) or terrain.size != base.size:
                raise ValueError("地图底图尺寸应为 1536×1024，请核对点位校准。")
            base.paste(terrain.crop(FALLS_BOX).convert("RGB"), FALLS_BOX[:2])
            if journey:
                # 用两张底图的差异提取原题字，调整地貌明度后恢复原题字。
                crest = base.crop(CREST_BOX)
                underlying = terrain.crop(CREST_BOX).convert("RGB")
                crest_mask = ImageChops.difference(crest, underlying).convert("L").point(lambda p: min(255, p * 4))
                for box in REGIONAL_LABELS.values():
                    base.paste(terrain.crop(box).convert("RGB"), box[:2])
                base = ImageEnhance.Color(base).enhance(0.76)
                base = Image.blend(base, Image.new("RGB", base.size, DARK), 0.16)
                base.paste(crest, CREST_BOX[:2], crest_mask)
        self.image = base.resize((scaled(MAP_W), scaled(MAP_H)), Image.Resampling.LANCZOS)
        self.draw = ImageDraw.Draw(self.image, "RGBA")
        self.text((585, 287), "星落瀑布", 23, color="#e9eaf0" if journey else LETTER_FILL)

    def save(self, name):
        """发布原图尺寸的 WebP，让三个专题共用同一坐标系。"""
        image = self.image.resize((MAP_W, MAP_H), Image.Resampling.LANCZOS)
        image.save(MAP_DIR / name, quality=94, method=6)

    def text(self, xy, words, size, anchor="mm", color=LETTER_FILL):
        """在 xy 处以 size 和 color 排印 words，anchor 指定地名居中或题字左对齐。"""
        x, y = map(scaled, xy)
        font = map_font(size)
        # 按字号调整字面厚度和外缘描边，使大小题字有一致的视觉字重。
        weight = max(1, scaled(size / 45))
        outline = weight + scaled(max(1, size / 36))
        # 在文字局部生成右下软影，沿用原图观感，也免于模糊整张成图。
        left, top, right, bottom = font.getbbox(words, anchor=anchor, stroke_width=outline)
        padding = scaled(5)
        shadow = Image.new("L", (right-left + 2*padding, bottom-top + 2*padding))
        ImageDraw.Draw(shadow).text((padding-left, padding-top), words, font=font, anchor=anchor,
                                    fill=210, stroke_width=outline)
        self.image.paste(LETTER_OUTLINE, (x + left - padding + scaled(2), y + top - padding + scaled(2.5)),
                         shadow.filter(ImageFilter.GaussianBlur(scaled(1.25))))
        self.draw.text((x, y), words, font=font, anchor=anchor, fill=LETTER_OUTLINE, stroke_width=outline)
        self.draw.text((x, y), words, font=font, anchor=anchor, fill=color, stroke_width=weight)

    def line(self, points, color, width):
        """连接 points 中的坐标，color 和 width 分别指定线色与线宽。"""
        self.draw.line([tuple(map(scaled, p)) for p in points], fill=color,
                       width=max(1, scaled(width)), joint="curve")

    def poly(self, vertices, fill):
        """以 fill 覆盖由 vertices 顶点围成的区域。"""
        self.draw.polygon([tuple(map(scaled, p)) for p in vertices], fill=fill)

    def circle(self, x, y, radius, fill):
        """以 x、y 为圆心绘制半径 radius、颜色 fill 的点位。"""
        self.draw.ellipse(tuple(map(scaled, (x-radius, y-radius, x+radius, y+radius))), fill=fill)

    def draw_borders(self, realms):
        """以 realms 中的国界、颜色绘制辖境，双方的同一界段只描一次。"""
        # 边的端点以相同顺序形成键，便于合并相邻国家的反向界段。
        edges = {}
        for realm in realms:
            vertices = [point(*coords) for coords in realm["polygon"]]
            self.poly(vertices, (*ImageColor.getrgb(realm["color"]), 82))
            for a, b in pairwise(vertices + vertices[:1]):
                edge = tuple(sorted((a, b)))
                edges[edge] = "#fff0cf" if edge in edges else realm["color"]
        # 先统一描深色轮廓，再绘制边界主线，避免相邻边截断拐点。
        for edge in edges:
            self.line(edge, (14, 33, 33, 178), 4.8)
        for edge, color in edges.items():
            self.line(edge, (*ImageColor.getrgb(color), 234), 2.6)

    def draw_roads(self, data):
        """按 data 中的路线拐点和站点绘制道路，高等级线路覆盖交会处。"""
        # 岔路口参与连线，独立于需要绘制图符和提供网页悬停的定居点。
        by_id = {site["id"]: point(site["x"], site["y"])
                 for site in [*data["sites"], *data.get("junctions", [])]}
        for kind in ("hidden", "minor", "main"):
            color, width, on, off = ROAD_STYLE[kind]
            # 不同级别的支路保留既有节距，便于在同一张图上辨认。
            for road in data["roads"]:
                if road["kind"] != kind:
                    continue
                points = [by_id[road["from"]], *[point(*coords) for coords in road["via"]], by_id[road["to"]]]
                for segment in road_segments(points, on, off):
                    self.line(segment, "#302d22", width + 2.1)
                    self.line(segment, color, width)

    def draw_places(self, data):
        """绘制 data 中的辖境名称和定居点定位圆点，站名交给网页。"""
        by_id = {realm["id"]: realm["color"] for realm in data["realms"]}
        for realm in data["realms"]:
            self.text(point(*realm["label"]), realm["name"], realm.get("labelSize", 24), color="#e9eaf0")
        for site in data["sites"]:
            x, y = point(site["x"], site["y"])
            self.circle(x, y, 4.5, DARK)
            self.circle(x, y, 2.8, by_id.get(site["realm"], LIGHT))


def road_segments(points, on, off):
    """把 points 道路按 on 实长、off 间隔切段，转弯处延续节距。"""
    if not on:
        yield points
        return
    phase = 0
    for (x1, y1), (x2, y2) in pairwise(points):
        length = math.hypot(x2 - x1, y2 - y1)
        travelled = 0
        while travelled < length - 1e-8:
            draw_dash = phase < on
            step = min((on if draw_dash else on + off) - phase, length - travelled)
            if draw_dash:
                a, b = travelled / length, (travelled + step) / length
                yield [(x1+(x2-x1)*a, y1+(y2-y1)*a), (x1+(x2-x1)*b, y1+(y2-y1)*b)]
            travelled += step
            phase += step
            if abs(phase - on - off) < 1e-8:
                phase = 0


def trail_data(data):
    """按手标稿顺序拼接同一路名的连续路段，保留原图上的拐点与行旅记录。"""
    places = {site["id"]: (site["x"], site["y"]) for site in data["sites"] + data["junctions"]}
    paths = {}
    for edge in data["roads"]:
        name, start, end = edge["name"], edge["from"], edge["to"]
        path = paths.setdefault(name, {
            "name": name, "kind": edge["kind"], "stops": [start], "points": [places[start]], "notes": []
        })
        if start != path["stops"][-1] or edge["kind"] != path["kind"]:
            raise ValueError(f"{name} 在 {start} 的路段衔接或类别有误")
        path["stops"].append(end)
        path["points"].extend([*edge["via"], places[end]])
        if edge.get("travel"):
            path["notes"].append(edge["travel"])
    for path in paths.values():
        path["id"] = f'{path["stops"][0]}-{path["stops"][-1]}'
        path["points"] = " ".join(f"{x:.2f},{y:.2f}" for x, y in (point(*p) for p in path["points"]))
    return list(paths.values())


def web_data(data):
    """据点按百分比定位，道路高亮层和底图共用原生像素坐标。"""
    realms = [{key: realm[key] for key in ("id", "name", "people", "capitalTitle", "color") if key in realm}
              for realm in data["realms"]]
    sites = []
    for site in data["sites"]:
        x, y = point(site["x"], site["y"])
        entry = {key: site[key] for key in ("id", "name", "kind", "realm", "people", "location")}
        entry.update(x=round(100 * x / MAP_W, 4), y=round(100 * y / MAP_H, 4))
        sites.append(entry)
    roads = {kind: {"color": style[0]} for kind, style in ROAD_STYLE.items()}
    junctions = {node["id"]: node["name"] for node in data["junctions"]}
    return {"realms": realms, "sites": sites, "roads": roads, "junctions": junctions, "trails": trail_data(data)}


def render_atlas(data):
    """用同一份 data 生成网页底图与可在本地直接使用的点位数据文件。"""
    payload = json.dumps(web_data(data), ensure_ascii=False, indent=2)
    AtlasMap(journey=False).save("晴空纪-地域.webp")
    journey = AtlasMap(journey=True)
    journey.draw_borders(data["realms"])
    journey.draw_roads(data)
    journey.draw_places(data)
    # 两个地域原标注会与贴纸相交，移到岛的西侧和火山北坡旁。
    journey.text((625, 222), "孤帆岛", 22, color="#e9eaf0")
    journey.text((1390, 530), "赤炉大火山", 30, color="#e9eaf0")
    journey.text((36, 92), "邦域行旅图", 43, "lt")
    journey.save("晴空纪-邦域行旅图.webp")
    # 用普通脚本同时兼容 file:// 本地预览和静态站点。
    (MAP_DIR / "journey-atlas.js").write_text(
        f"// 由 scripts/render-atlas.py 生成。记录邦域行旅图的势力、据点、路口与陆路。\n"
        f"window.JOURNEY_ATLAS = {payload};\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    # 每次从同一来源读取辖境、道路端点及聚落资料。
    atlas = json.loads((MAP_DIR / "atlas.json").read_text(encoding="utf-8-sig"))
    render_atlas(atlas)

"""从同一份疆域、聚落和道路设定生成两张可独立阅读的地图。依赖 Pillow。"""

from functools import lru_cache
from itertools import pairwise
import json
import math
import os
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageEnhance, ImageFont


# 底图、设定数据与成图共用地图资源目录。
MAP_DIR = Path(__file__).resolve().parents[1] / "assets" / "map"
# 版面使用底图原生像素排版，再按此倍率栅格化文字和线条。
SCALE = 2
# 纸张、图框和索引栏的排版尺寸（单位为版面像素）。
PAGE = (2128, 1264)
FRAME_X, FRAME_Y = 44, 146
MAP_W, MAP_H = 1536, 1024
SIDE_X, RIGHT = 1618, 2084
# 图册纸张、排印、细分隔线和深色图例的共用颜色。
PAPER, INK, MUTED, RULE, DARK = "#f5f0e4", "#203833", "#566b60", "#bcbdab", "#18342f"
# 三类道路的线色、宽度和虚线节距（实线节距为零）。
ROAD_STYLE = {
    "main": ("#ffcb69", 4.4, 0, 0),
    "minor": ("#fff1c6", 3.0, 7, 4),
    "hidden": ("#94ece1", 2.7, 1.7, 5.0),
}
# 底图自带的重要文字区域，标注排版时尽量避开；坐标取自用户标记图。
BASE_LABELS = [
    (10, 10, 185, 113), (572, 37, 720, 71), (588, 138, 747, 175),
    (549, 179, 635, 201), (1264, 129, 1340, 155), (178, 252, 363, 290),
    (472, 239, 551, 267), (737, 234, 913, 271), (1137, 204, 1260, 234),
    (657, 332, 734, 356), (609, 388, 841, 437), (394, 369, 487, 400),
    (968, 361, 1118, 394), (504, 447, 591, 477), (976, 441, 1057, 471),
    (135, 450, 275, 484), (1142, 477, 1306, 514), (228, 542, 382, 577),
    (625, 563, 762, 594), (500, 599, 580, 628), (933, 617, 1031, 653),
    (574, 733, 663, 763), (90, 779, 199, 810), (1184, 787, 1310, 819),
    (1014, 776, 1086, 798), (478, 817, 628, 853),
]


def scaled(value):
    """把版面上的长度或坐标 value 换算为输出像素。"""
    return round(value * SCALE)


def point(x, y):
    """把用户标记图像素 x、y 校准到原版地形底图的图框位置。"""
    return FRAME_X + 1.09411 * x + 16.62, FRAME_Y + 1.09497 * y + 11.70


@lru_cache(maxsize=None)
def font(size, face):
    """按字号 size 与字型 face 缓存中文字体，支持常见系统字体目录。"""
    # 按系统选择有中文字形的宋体、黑体和粗体字体文件。
    candidates = {
        "serif": ["simsun.ttc", "Songti.ttc", "NotoSerifCJK-Regular.ttc"],
        "body": ["msyh.ttc", "PingFang.ttc", "NotoSansCJK-Regular.ttc"],
        "bold": ["msyhbd.ttc", "PingFang.ttc", "NotoSansCJK-Bold.ttc"],
    }[face]
    # 兼容项目成员常用的中文 Windows、macOS 和 Linux 环境。
    folders = [Path(os.getenv("WINDIR", "C:/Windows")) / "Fonts",
               Path("/System/Library/Fonts"), Path("/System/Library/Fonts/Supplemental"),
               Path("/usr/share/fonts/opentype/noto")]
    for name in candidates:
        for folder in folders:
            if (folder / name).is_file():
                return ImageFont.truetype(str(folder / name), scaled(size))
    raise RuntimeError(f"缺少中文字体，可安装以下任一字体：{candidates}")


class Sheet:
    """图册画布。image 为成图，draw 为同一图像的排印工具。"""

    image: Image.Image
    draw: ImageDraw.ImageDraw

    def __init__(self):
        """初始化高分辨率纸面和支持半透明绘图的排印工具。"""
        self.image = Image.new("RGB", tuple(map(scaled, PAGE)), PAPER)
        self.draw = ImageDraw.Draw(self.image, "RGBA")

    def text(self, xy, words, size=15, face="body", fill=INK, anchor="lm"):
        """在 xy 锚点按 size、face、fill 写入 words；anchor 控制对齐。"""
        self.draw.text(tuple(map(scaled, xy)), words, font=font(size, face),
                       fill=fill, anchor=anchor)

    def line(self, points, color, width):
        """根据版面坐标 points 绘制指定 color 和 width 的折线。"""
        self.draw.line([tuple(map(scaled, p)) for p in points], fill=color,
                       width=max(1, scaled(width)), joint="curve")

    def rect(self, box, fill, radius=0, outline=None):
        """在 box 绘制填色矩形；radius 与 outline 控制圆角和边线。"""
        self.draw.rounded_rectangle(tuple(map(scaled, box)), scaled(radius), fill=fill, outline=outline)

    def poly(self, vertices, fill):
        """在 vertices 指定的多边形内绘制 fill 色块。"""
        self.draw.polygon([tuple(map(scaled, p)) for p in vertices], fill=fill)

    def circle(self, x, y, radius, fill):
        """在版面坐标 x、y 画半径 radius、颜色 fill 的圆形。"""
        self.draw.ellipse(tuple(map(scaled, (x-radius, y-radius, x+radius, y+radius))), fill=fill)


def tint(color, alpha):
    """将十六进制颜色 color 与 0 至 255 的透明度 alpha 组合。"""
    return (*ImageColor.getrgb(color), alpha)


def draw_borders(sheet, realms, road_map):
    """按 realms 着色，在 sheet 上将相同端点的共界仅描一次；交通页减淡边线。"""
    # 无方向的边键识别两国逆序描出的同一界段，统一用象牙白色标示共界。
    edges = {}
    for realm in realms:
        vertices = [point(*coords) for coords in realm["polygon"]]
        sheet.poly(vertices, tint(realm["color"], 30 if road_map else 107))
        for a,b in pairwise(vertices+vertices[:1]):
            edge = tuple(sorted((a,b)))
            edges[edge] = "#fff0cf" if edge in edges else realm["color"]
    # 分两遍先铺全图深色轮廓，再上各界段线色，避免折点之间相互截断。
    for edge in edges:
        sheet.line(edge, (14,33,33,170), 2.7 if road_map else 5.6)
    for edge,color in edges.items():
        sheet.line(edge, tint(color,170 if road_map else 250), 1.4 if road_map else 3.5)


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


def draw_road(sheet, points, kind):
    """对 points 表示的路段套用 kind 对应的宽度、描边和节距。"""
    color, width, on, off = ROAD_STYLE[kind]
    for segment in road_segments(points, on, off):
        sheet.line(segment, "#302d22", width+2.7)
        sheet.line(segment, color, width)


def site_mark(sheet, x, y, kind, color):
    """按 kind 在 x、y 绘制都城、属镇或境外据点；color 表示归属。"""
    if kind == "capital":
        # 王都用带中心亮点的菱形，与各国普通属镇一眼区分。
        sheet.poly([(x,y-9), (x+9,y), (x,y+9), (x-9,y)], "#112523")
        sheet.poly([(x,y-6.7), (x+6.7,y), (x,y+6.7), (x-6.7,y)], color)
        sheet.circle(x, y, 2, "#fffbea")
    elif kind == "town":
        sheet.circle(x, y, 6, "#122725")
        sheet.circle(x, y, 4.1, color)
    elif kind == "junction":
        # 路口仅用圆环，避免误作城镇或独立村落。
        sheet.circle(x,y,5,DARK)
        sheet.circle(x,y,3.6,"#ffcb69")
        sheet.circle(x,y,1.9,DARK)
    else:
        sheet.rect((x-5.5,y-5.5,x+5.5,y+5.5), "#122725")
        sheet.rect((x-3.5,y-3.5,x+3.5,y+3.5), color)


def overlap(a, b):
    """计算版面矩形 a、b 的交叠面积，供标签避让计分。"""
    return max(0, min(a[2],b[2])-max(a[0],b[0])) * max(0, min(a[3],b[3])-max(a[1],b[1]))


def label_position(x, y, width, height, blocked, anchors, terrain, road_samples):
    """为 x、y 的标签寻找位置，依次避让其他标签、站点、地形字和道路。"""
    # 贴点候选优先；拥挤处逐级外移并用引线保持定点精度。
    options = []
    for distance in (8, 17, 31, 48, 68, 92):
        for dx, dy in ((1,-1),(1,1),(-1,-1),(-1,1),(1,0),(-1,0),(0,-1),(0,1)):
            left = x + dx*distance - (width if dx < 0 else width/2 if dx == 0 else 0)
            top = y + dy*distance - (height if dy < 0 else height/2 if dy == 0 else 0)
            box = left, top, left+width, top+height
            if not (FRAME_X+2 <= left and box[2] <= FRAME_X+MAP_W-2 and FRAME_Y+2 <= top
                    and box[3] <= FRAME_Y+MAP_H-2):
                continue
            margin = left-2, top-2, box[2]+2, box[3]+2
            score = sum(overlap(margin, b) for b in blocked)*35
            score += sum(overlap(margin, b) for b in anchors)*55
            score += sum(overlap(box, b) for b in terrain)*0.2
            score += sum(5 for px,py in road_samples if left <= px <= box[2] and top <= py <= box[3])
            score += distance * 2.7 + (2 if dx == 0 or dy == 0 else 0)
            options.append((score, box))
    return min(options, key=lambda option: option[0])[1]


def draw_labels(sheet, sites, realms, road_samples, road_map):
    """为 sites 加注姓名与图符；疆域页展开国名，路网采样供交通页避让。"""
    by_id = {realm["id"]: realm["color"] for realm in realms}
    names = {realm["id"]: realm["name"] for realm in realms}
    # 根据政体读取首府称谓，例如银帆联邦使用「议都」。
    titles = {realm["id"]: realm.get("capitalTitle", "王都") for realm in realms}
    terrain = [(*point(l,t),*point(r,b)) for l,t,r,b in BASE_LABELS]
    placed, labels = [], []
    # 优先保证王都与周边城镇距离最近，独立据点通常有充裕标注空间。
    ordered = sorted(sites, key=lambda site: site["kind"] != "capital")
    centers = [point(site["x"], site["y"]) for site in ordered]
    anchors = [(x-6,y-6,x+6,y+6) for x,y in centers]
    for site, (x,y) in zip(ordered, centers):
        color = by_id.get(site["realm"], "#e6d1a7")
        # 疆域页直接并列国名和王都；交通页缩短王都标签，给出入道路留白。
        realm_title = site["kind"] == "capital" and not road_map
        words = (str(site["realm"])+"·"+names[site["realm"]]) if realm_title else site["name"]
        size = 16 if site["kind"] == "capital" else 14
        subtitle = (titles[site["realm"]]+"　"+site["name"]) if realm_title else ""
        width = max(font(size,"bold").getlength(words), font(12,"body").getlength(subtitle))/SCALE + 12
        height = size+22 if realm_title else size+7
        box = label_position(x, y, width, height, placed, anchors, terrain, road_samples)
        placed.append(box)
        labels.append((site,x,y,color,words,size,box,subtitle))
    for _,x,y,_,_,_,(l,t,r,b),_ in labels:
        # 引线连接标签最近的边，保留定点坐标与路口位置。
        end = max(l,min(r,x)),max(t,min(b,y))
        sheet.line([(x,y),end], "#253632", 2.4)
        sheet.line([(x,y),end], "#e7d9bd", 1)
    for site,x,y,color,words,size,box,subtitle in labels:
        l,t,r,b = box
        capital = site["kind"] == "capital"
        # 荒路与路口标注使用深青底，与浅色村镇标签区分。
        travel_label = site["kind"] in ("junction","route")
        dark_label = capital or travel_label
        sheet.rect(box, DARK if dark_label else (246,240,222,239), 2.4, color if capital else DARK)
        sheet.text(((l+r)/2, t+11 if subtitle else (t+b)/2), words, size, "bold", "#94ece1" if travel_label else "#fff6dd" if capital else DARK, "mm")
        if subtitle:
            sheet.text(((l+r)/2,b-9),subtitle,12,"body","#e5e6cd","mm")
        if site["kind"] != "route":
            site_mark(sheet, x, y, site["kind"] if site["realm"] or travel_label else "outside", color)


def draw_map(sheet, data, road_map):
    """将底图、国界、道路与注记依次铺入 sheet 的主图框。"""
    base = Image.open(MAP_DIR/"晴空纪-世界地图.png").convert("RGB")
    if base.size != (MAP_W, MAP_H):
        raise ValueError("底图尺寸与标记校准不一致，请先核对 1536×1024 的原图。")
    # 降低底图饱和度，并用墨绿色统一地形明度，让道路与边线保持清楚。
    base = ImageEnhance.Color(base).enhance(0.60 if road_map else 0.65)
    base = Image.blend(base, Image.new("RGB", base.size, DARK), 0.30 if road_map else 0.24)
    sheet.image.paste(base.resize((scaled(MAP_W),scaled(MAP_H)), Image.Resampling.LANCZOS),
                      (scaled(FRAME_X),scaled(FRAME_Y)))
    draw_borders(sheet, data["realms"], road_map)
    # 路口仅供路径端点和交通页标注，始终独立于聚落名册。
    junctions = data.get("junctions", [])
    by_id = {site["id"]: point(site["x"], site["y"]) for site in [*data["sites"], *junctions]}
    labels = list(data["sites"])
    road_samples = []
    if road_map:
        labels.extend(dict(item,kind="junction",realm=0) for item in junctions)
        # 依道路等级从低到高绘制，交会处让主干道保持完整。
        for kind in ("hidden", "minor", "main"):
            for road in data["roads"]:
                if road["kind"] != kind:
                    continue
                points = [by_id[road["from"]], *[point(*coords) for coords in road["via"]], by_id[road["to"]]]
                draw_road(sheet, points, kind)
                # 在谷底路段就地标出这条绕险荒路，让读者直接在图上追踪走向。
                if road["name"] == "断日谷底径" and road["via"]:
                    x,y = road["via"][len(road["via"])//2]
                    labels.append(dict(name=road["name"],x=x,y=y,kind="route",realm=0))
                for (x1,y1), (x2,y2) in pairwise(points):
                    steps = max(1, math.ceil(math.hypot(x2-x1,y2-y1)/5))
                    road_samples.extend((x1+(x2-x1)*i/steps, y1+(y2-y1)*i/steps) for i in range(steps))
    draw_labels(sheet, labels, data["realms"], road_samples, road_map)


def side_heading(sheet, title, top):
    """从索引栏的 top 行开始排小标题 title，右侧补齐细线。"""
    sheet.text((SIDE_X,top),title,22,"bold")
    width = font(22,"bold").getlength(title)/SCALE
    sheet.line([(SIDE_X+width+16,top),(RIGHT,top)], RULE, 1)


def draw_realm_index(sheet, data):
    """按用户编号列出所有国家、王都、属镇和境外定居点。"""
    side_heading(sheet,"国家与城镇",165)
    y = 210
    for realm in data["realms"]:
        members = [s for s in data["sites"] if s["realm"] == realm["id"]]
        capital = next(s["name"] for s in members if s["kind"] == "capital")
        capital_title = realm.get("capitalTitle", "王都")
        towns = [s["name"] for s in members if s["kind"] != "capital"]
        sheet.rect((SIDE_X,y-14,SIDE_X+32,y+14), DARK, 2)
        sheet.rect((SIDE_X,y-14,SIDE_X+5,y+14), realm["color"])
        sheet.text((SIDE_X+18,y),str(realm["id"]),16,"bold",PAPER,"mm")
        sheet.text((SIDE_X+44,y),realm["name"],22,"serif")
        # 在宗教国家条目中标明其政体。
        detail = "人类 · 宗教国" if realm["id"] == 5 else realm["people"]
        word_end = SIDE_X+54+font(22,"serif").getlength(realm["name"])/SCALE
        sheet.text((word_end,y),detail,12,"body",MUTED)
        sheet.text((RIGHT,y),capital_title+"  "+capital,15,"body",MUTED,"rm")
        sheet.text((SIDE_X+44,y+27),"属镇　"+"、".join(towns) if towns else capital_title+"独城",14,"body",MUTED)
        sheet.line([(SIDE_X,y+49),(RIGHT,y+49)],RULE,0.7)
        y += 73
    side_heading(sheet,"境外聚落",y+10)
    outside = [s for s in data["sites"] if not s["realm"]]
    # 据点性质跟随地图数据；与名称并排排印，可分辨海港、村落及独立部落。
    kind_titles = {"tribe":"部落","village":"村落","town":"小镇","port":"海港","camp":"营地","fort":"城堡"}
    for index, site in enumerate(outside):
        col, row = index % 2, index // 2
        x = SIDE_X + col*234
        ty = y+52+row*31
        site_mark(sheet,x+5,ty,"outside","#e6d1a7")
        sheet.text((x+19,ty),site["name"],15,"body")
        sheet.text((x+211,ty),site["people"]+" · "+kind_titles[site["kind"]],12,"body",MUTED,"rm")


def draw_route_index(sheet, data):
    """列出大路的实际两端与道路等级说明，供商队查阅。"""
    side_heading(sheet,"陆路分级",165)
    descriptions = [
        ("main","大路","压实土路，连接商队集散地。"),
        ("minor","小路","通往属镇、渡口与集市的土径。"),
        ("hidden","隐秘荒路","须认路标或由当地向导领行。"),
    ]
    for i,(kind,name,desc) in enumerate(descriptions):
        y = 216+i*64
        sheet.rect((SIDE_X,y-14,SIDE_X+75,y+14),DARK,2)
        draw_road(sheet,[(SIDE_X+8,y),(SIDE_X+67,y)],kind)
        sheet.text((SIDE_X+90,y),name,19,"bold")
        sheet.text((SIDE_X+90,y+25),desc,15,"body",MUTED)
    side_heading(sheet,"商队干道",444)
    # 同名干道的数据顺序沿行进方向。合并相接路段，完整保留途中城镇与荒野驿站。
    main = {}
    for road in data["roads"]:
        if road["kind"] == "main":
            chains = main.setdefault(road["name"], [])
            chain = next((it for it in chains if it[-1] == road["from"]), None)
            if chain is None:
                chains.append([road["from"], road["to"]])
            else:
                chain.append(road["to"])
    # 干道索引必须能引用设有名称的汇路点，而无需在境外名册中虚增聚落。
    sites = {site["id"]:site for site in [*data["sites"], *data.get("junctions", [])]}
    entries = [(name, chain) for name,chains in main.items() for chain in chains]
    spacing = min(67, 620/max(1,len(entries)))
    for i,(name,chain) in enumerate(entries):
        y = 488+i*spacing
        sheet.text((SIDE_X,y),name,18,"bold")
        names = " → ".join(sites[sid]["name"] for sid in chain)
        sheet.text((SIDE_X,y+25),names,15,"body",MUTED)
        sheet.line([(SIDE_X,y+spacing*0.7),(RIGHT,y+spacing*0.7)],RULE,0.7)
    y = 1132
    sheet.text((SIDE_X,y),"商队出境前，通常向公会委托冒险者护卫。",17,"bold")
    sheet.text((SIDE_X,y+28),"海岛与个别偏远据点仅标位置。",15,"body",MUTED)


def draw_page(data, road_map):
    """按 road_map 选择疆域页或交通页，将同源数据写成高分辨率 PNG。"""
    sheet = Sheet()
    title = "晴空大陆陆路交通图" if road_map else "晴空大陆疆域与聚落图"
    sheet.text((FRAME_X,36),"晴 空 纪     /     世 界 地 理 图 集",15,"bold",MUTED)
    sheet.text((FRAME_X,92),title,55,"serif")
    sheet.text((RIGHT,82),"陆路交通　 /　02" if road_map else "势力地理　 /　01",22,"bold",MUTED,"rm")
    sheet.line([(FRAME_X,125),(RIGHT,125)],INK,2)
    draw_map(sheet, data, road_map)
    if road_map:
        draw_route_index(sheet, data)
    else:
        draw_realm_index(sheet, data)
    # 底栏重复使用主图符号，让独立查看任一张地图都能辨认据点。
    y = 1213
    sheet.line([(FRAME_X,1191),(RIGHT,1191)],RULE,1)
    for x,kind,caption in [(FRAME_X+7,"capital","王都 / 首府"),(FRAME_X+155,"town","属镇"),(FRAME_X+246,"outside","境外据点")]:
        site_mark(sheet,x,y,kind,"#e6ba76")
        sheet.text((x+17,y),caption,16,"bold")
    sheet.text((FRAME_X+389,y),"色面为国家辖境　 /　浅米色界线为两国共界　 /　界外陆地为未统治荒野",16,"body",MUTED)
    sheet.text((RIGHT,y),"图上方为北",16,"body",MUTED,"rm")
    name = "晴空纪-陆路交通.png" if road_map else "晴空纪-势力疆域与聚落.png"
    sheet.image.save(MAP_DIR/name, compress_level=7)
    return MAP_DIR/name


if __name__ == "__main__":
    # 两页始终读取同一份坐标、道路端点与聚落所属信息。
    atlas = json.loads((MAP_DIR/"atlas.json").read_text(encoding="utf-8-sig"))
    for is_road_map in (False, True):
        print(draw_page(atlas, is_road_map))

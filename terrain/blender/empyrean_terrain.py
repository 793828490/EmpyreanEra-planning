"""晴空纪 · 读取网页导出的分块地形，并把陆地雕刻结果送回 Unity。"""

bl_info = {
    "name": "晴空纪 · 分块地形",
    "author": "Empyrean Era",
    "version": (1, 1, 0),
    "blender": (4, 0, 0),
    "location": "File > Import / Export",
    "category": "Import-Export",
}

import argparse
import hashlib
import json
import math
import sys
import tempfile
from array import array
from bisect import bisect_right
from datetime import datetime
from pathlib import Path

import bpy
from bpy.props import BoolProperty, EnumProperty, StringProperty
from bpy_extras.io_utils import ImportHelper
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt


SURFACES = ("grass", "snow", "sand", "dirt", "rock", "reef")
PALETTE = ("89ae60", "e9f2f4", "e4bf78", "a57450", "85847b", "ef9879")
# 与 terrain/catalog.js 保持相同编号。独立 Python 文件也可作为传统插件安装。
CATALOG = (
    ("meadow", "草丛", "grass", 0.45, "83ae57"),
    ("reed", "芦苇", "grass", 1.65, "b6b874"),
    ("daisy", "雏菊", "flower", 0.38, "fff7da"),
    ("lavender", "薰衣草", "flower", 0.68, "a68bd7"),
    ("oak", "橡树", "tree", 8, "70a34d"),
    ("pine", "松树", "tree", 10, "377361"),
    ("fescue", "蓝羊茅", "grass", 0.34, "72a8a7"),
    ("pampas", "蒲苇", "grass", 1.85, "e3cb96"),
    ("fern", "蕨草", "grass", 0.72, "48895b"),
    ("clover", "三叶草", "grass", 0.18, "75a356"),
    ("sedge", "苔草", "grass", 0.52, "99ae50"),
    ("rye", "野麦草", "grass", 0.96, "cfb66c"),
    ("poppy", "虞美人", "flower", 0.61, "e36257"),
    ("sunflower", "向日葵", "flower", 1.52, "f1b834"),
    ("bluebell", "风铃草", "flower", 0.49, "7884dc"),
    ("tulip", "郁金香", "flower", 0.44, "e8899c"),
    ("lily", "百合", "flower", 0.83, "ffe7c0"),
    ("cosmos", "波斯菊", "flower", 0.78, "df86c1"),
    ("cherry", "樱树", "tree", 6, "e7a1b2"),
    ("maple", "枫树", "tree", 8, "b57542"),
    ("birch", "白桦", "tree", 11, "96ba61"),
    ("willow", "垂柳", "tree", 7, "8bb65d"),
    ("fir", "冷杉", "tree", 13, "40776e"),
    ("cedar", "雪松", "tree", 12, "487f69"),
    ("ginkgo", "银杏", "tree", 10, "b5bd50"),
    ("palm", "椰树", "tree", 9, "739743"),
    ("cypress", "柏树", "tree", 9, "416d4c"),
    ("acacia", "金合欢", "tree", 6, "929c47"),
    ("apple", "苹果树", "tree", 4, "8baa57"),
    ("bamboo", "青竹", "tree", 7, "70a15b"),
    ("granite", "花岗巨岩", "stone", 3.8, "999499"),
    ("limestone", "石灰岩", "stone", 1.7, "c8c2ab"),
    ("basalt", "玄武岩柱", "stone", 5.5, "555969"),
    ("sandstone", "砂岩", "stone", 2.4, "ca9666"),
    ("pebble", "河卵石", "stone", 0.23, "909b9a"),
    ("obsidian", "黑曜石", "stone", 1.25, "433d55"),
    ("slate", "板岩", "stone", 0.62, "717e8b"),
    ("quartz", "白水晶", "stone", 1.85, "c2dfe4"),
    ("mossrock", "苔岩", "stone", 1.08, "828a5a"),
    ("marble", "大理石", "stone", 2.05, "dfd8cd"),
    ("gravel", "碎石堆", "stone", 0.37, "a19583"),
    ("lava", "火山岩", "stone", 2.8, "744e42"),
)
SPECIES = tuple(row[0] for row in CATALOG)
LEGACY_HEIGHT = (.45, 1.15, .48, .70, 7.0, 9.0)
EVERGREEN = {"pine", "fir", "cedar", "palm", "cypress", "bamboo"}
LEVELS = (0, 1, 2, 3)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_json(path):
    raw = path.read_bytes()
    return json.loads(raw), hashlib.sha256(raw).hexdigest()


def tile_path(folder, spec):
    name = f"tiles/t_{int(spec['col'])}_{int(spec['row'])}.json"
    path = (folder / name).resolve()
    require(spec["file"] == name and path == folder / name, "地块路径与行列号不符或含链接")
    return path


def read_world(path):
    world, digest = read_json(path)
    require(world.get("format") == "EmpyreanTerrain" and world.get("version") == 1,
            "请选择解压后的 world.json 或 tiles 文件夹中的地块")
    require(tuple(world["surfaces"]) == SURFACES and tuple(world["species"]) in (SPECIES[:6], SPECIES),
            "地表或花草树石目录的编号与导入器不符")
    for key, limit in (("season", 4), ("wind", 2)):
        value = world.get(key, 1)
        require(type(value) in (int, float) and 0 <= value <= limit, "季节或风力超出范围")
    files = {spec["file"] for spec in world["tiles"]}
    require(len(files) == len(world["tiles"]) and 0 < len(files) <= 4096, "地块列表数量无效或包含重复文件")
    return world, digest


def color(hex_rgb, *, linearize=True):
    def linear(channel):
        s = int(channel, 16) / 255
        if not linearize:
            return s
        return s / 12.92 if s <= .04045 else ((s + .055) / 1.055) ** 2.4
    return tuple(linear(hex_rgb[i:i+2]) for i in (0, 2, 4)) + (1.,)


def node(tree, kind, x, y, label=""):
    n = tree.nodes.new(kind)
    n.location = x, y
    if label:
        n.label = n.name = label
    return n


def material(name, base):
    mat = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        mat.use_nodes = True
    mat.diffuse_color = color(base)
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    return mat, tree, bsdf


def swatch(key, hex_rgb):
    """可重复铺设的低分辨率占位纹理。颜色与 Unity 导入器共用同一组色板。"""
    size = 96
    image = bpy.data.images.new("EE · " + key, width=size, height=size, alpha=False)
    rgb = color(hex_rgb, linearize=False)[:3]
    pixels = array("f")
    for y in range(size):
        for x in range(size):
            u, v = math.tau * x / size, math.tau * y / size
            grain = ((x * 431 ^ y * 757 ^ x * y * 383) % 101) / 100 - .5
            undulate = math.sin(3*u + 2*v) * math.sin(5*v - u)
            if key == "grass":
                factor = 1 + .16*grain + .044*math.sin(19*u + 4*v + 3*undulate)
            elif key == "snow":
                factor = 1 + .05*grain + .025*undulate
            elif key == "sand":
                factor = 1 + .08*grain + .065*math.sin(2*u + 10*v + .7*undulate)
            elif key == "dirt":
                factor = .98 + .16*grain + .12*undulate + (.2 if grain > .42 else 0)
            elif key == "rock":
                factor = .94 + .12*grain + .15*round(undulate)
            else:
                factor = .97 + .13*grain + .18*math.sin(11*u + 2*undulate)*math.cos(13*v)
            pixels.extend(min(1, c*factor) for c in rgb)
            pixels.append(1)
    image.pixels.foreach_set(pixels)
    image.pack()
    return image


def preview_controls(root, world):
    """自定义属性和简单表达式随 .blend 保存，重新打开无需安装插件。"""
    obj = bpy.data.objects.new("EE · 四季与实例精度", None)
    root.objects.link(obj)
    obj.empty_display_size = .1
    obj.hide_render = True
    for name, value, last, label in (
        ("ee_season", float(world.get("season", 1)), 4., "春 0，夏 1，秋 2，冬 3，回春 4"),
        ("ee_wind", float(world.get("wind", 1)), 2., "时间轴播放时的风力。0 无风，1 标准，2 强风"),
        ("ee_scatter_lod", 0, 2, "花草树石的模型精度。0 近景，1 中景，2 远景"),
    ):
        obj[name] = value
        obj.id_properties_ui(name).update(default=value, min=0, max=last, description=label)
    return obj


def drive(data, prop, controls, key, expression="v"):
    driver = data.driver_add(prop).driver
    var = driver.variables.new()
    var.name = "v"
    var.type = "SINGLE_PROP"
    var.targets[0].id = controls
    var.targets[0].data_path = f'["ee_{key}"]'
    driver.expression = expression


def season_ramp(tree, controls, colors, x, y):
    ramp = node(tree, "ShaderNodeValToRGB", x, y, "春 · 夏 · 秋 · 冬 · 春")
    drive(ramp.inputs[0], "default_value", controls, "season", "v/4")
    elements = ramp.color_ramp.elements
    for t in (.25, .5, .75):
        elements.new(t)
    for stop, rgb in zip(elements, (*colors, colors[0])):
        stop.color = color(rgb) if isinstance(rgb, str) else (*rgb, 1.)
    return ramp.outputs[0]


def land_material(controls):
    mat, tree, bsdf = material("EE · 地表权重", PALETTE[0])
    link = tree.links.new
    uv = node(tree, "ShaderNodeTexCoord", -1920, 0)
    scale = node(tree, "ShaderNodeVectorMath", -1700, 0, "平铺 · 每 6 米")
    scale.operation = "SCALE"
    scale.inputs["Scale"].default_value = 1 / 6
    link(uv.outputs["UV"], scale.inputs[0])
    total = None
    for i, key in enumerate(SURFACES):
        y = 980 - i * 420
        # 可在六个图像纹理节点直接打开美术贴图。默认图像随 .blend 保存。
        texture = node(tree, "ShaderNodeTexImage", -1470, y, key)
        texture.image = swatch(key, PALETTE[i])
        link(scale.outputs[0], texture.inputs["Vector"])
        weight = node(tree, "ShaderNodeAttribute", -1160, y - 180, "权重 · " + key)
        weight.attribute_name = "ee_" + key
        term = node(tree, "ShaderNodeVectorMath", -950, y)
        term.operation = "SCALE"
        albedo = texture.outputs["Color"]
        if key == "grass":
            # 只调草地的季相。手绘的六通道权重和草坪生成依据始终保留。
            tint = node(tree, "ShaderNodeVectorMath", -1150, y + 230, "草坪季相")
            tint.operation = "MULTIPLY"
            link(albedo, tint.inputs[0])
            link(season_ramp(tree, controls, ((1.17, 1.18, .98), (1., 1., 1.),
                 (1.92, .99, .60), (1.20, .75, .52)), -1480, y + 320), tint.inputs[1])
            albedo = tint.outputs[0]
        link(albedo, term.inputs[0])
        link(weight.outputs["Fac"], term.inputs["Scale"])
        if total is None:
            total = term.outputs[0]
        else:
            add = node(tree, "ShaderNodeVectorMath", -730 + i * 64, y + 210)
            add.operation = "ADD"
            link(total, add.inputs[0])
            link(term.outputs[0], add.inputs[1])
            total = add.outputs[0]
    # 世界坐标采样，防止分块边界在积雪与消融时显出直线。
    geometry = node(tree, "ShaderNodeNewGeometry", -930, -1650)
    snow = node(tree, "ShaderNodeTexNoise", -700, -1650, "雪斑 · 世界坐标")
    snow.inputs["Scale"].default_value = .06
    link(geometry.outputs["Position"], snow.inputs["Vector"])
    amount = node(tree, "ShaderNodeMath", -480, -1650, "降雪与消融")
    amount.operation = "ADD"
    link(snow.outputs["Fac"], amount.inputs[0])
    drive(amount.inputs[1], "default_value", controls, "season", ".92*max(0,1-abs(v-3))")
    mask = node(tree, "ShaderNodeMapRange", -250, -1650)
    mask.inputs["From Min"].default_value = 1.
    mask.inputs["From Max"].default_value = 1.39
    mask.inputs["To Max"].default_value = .96
    link(amount.outputs[0], mask.inputs["Value"])
    depth = node(tree, "ShaderNodeAttribute", -470, -1870, "保留河床和海床")
    depth.attribute_name = "ee_depth"
    dry = node(tree, "ShaderNodeMath", -250, -1930)
    dry.operation = "LESS_THAN"
    dry.inputs[1].default_value = .001
    link(depth.outputs["Fac"], dry.inputs[0])
    cover = node(tree, "ShaderNodeMath", -40, -1620)
    cover.operation = "MULTIPLY"
    link(dry.outputs[0], cover.inputs[0])
    link(mask.outputs[0], cover.inputs[1])
    mix = node(tree, "ShaderNodeMixRGB", 165, -790, "覆雪")
    mix.inputs[2].default_value = color("edf4fb")
    link(cover.outputs[0], mix.inputs[0])
    link(total, mix.inputs[1])
    bsdf.location = 420, -770
    next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL").location = 760, -770
    link(mix.outputs[0], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = .86
    return mat


def water_material():
    mat, tree, bsdf = material("EE · 水深透射", "5bcac9")
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    else:
        mat.blend_method = "BLEND"
    depth = node(tree, "ShaderNodeAttribute", -1320, 100)
    depth.attribute_name = "ee_depth"
    link = tree.links.new

    def formula(op, a, b, x, y):
        n = node(tree, "ShaderNodeMath", x, y)
        n.operation = op
        for sock, value in zip(n.inputs, (a, b)):
            if isinstance(value, (int, float)):
                sock.default_value = value
            else:
                link(value, sock)
        return n.outputs[0]

    # 与 Unity 材质共用深度曲线 t = 1 - exp(-d / 7.5)。
    scaled = formula("DIVIDE", depth.outputs["Fac"], -7.5, -1110, 100)
    attenuation = formula("POWER", math.e, scaled, -920, 100)
    t = formula("SUBTRACT", 1, attenuation, -730, 100)
    tint = node(tree, "ShaderNodeMixRGB", -460, 200)
    tint.inputs[1].default_value = color("5bcac9")
    tint.inputs[2].default_value = color("17588b")
    link(t, tint.inputs[0])
    link(tint.outputs[0], bsdf.inputs["Base Color"])
    alpha = formula("ADD", .16, formula("MULTIPLY", .76, t, -540, -110), -350, -110)
    link(alpha, bsdf.inputs["Alpha"])
    bsdf.inputs["Roughness"].default_value = .25
    return mat


def group(parent, name, hidden=False):
    col = bpy.data.collections.new(name)
    parent.children.link(col)
    col.hide_render = col.hide_viewport = hidden
    return col


def point_attribute(mesh, name, values, vector=False):
    attr = mesh.attributes.new(name, "FLOAT_VECTOR" if vector else "FLOAT", "POINT")
    attr.data.foreach_set("vector" if vector else "value", array("f", values))


def make_object(parent, name, verts, faces, origin=(0, 0, 0)):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    parent.objects.link(obj)
    obj.location = origin
    return obj


def xyz(v):
    # Unity (东, 上, 北) → Blender (东, 北, 上)。交换两轴后需反向绕序。
    return list(zip(v[::3], v[2::3], v[1::3]))


def surface(parent, name, spec, data, mat, water=False):
    pos, tri = data["positions"], data["triangles"]
    count = len(pos) // 3
    require(count > 0 and len(pos) % 3 == len(tri) % 3 == 0 and len(tri) > 0
            and all(type(i) is int and 0 <= i < count for i in tri)
            and all(math.isfinite(p) for p in pos), f"{name} 的三角网格无效")
    origin = spec["x"], spec["z"], 0
    faces = xyz(tri)
    obj = make_object(parent, name, xyz(pos), faces, origin)
    mesh = obj.data
    mesh.materials.append(mat)
    mesh.polygons.foreach_set("use_smooth", [True] * (len(tri) // 3))
    uv = mesh.uv_layers.new(name="WorldMeters")
    uv.uv.foreach_set("vector", array("f", (value for i in faces for j in i
        for value in (pos[3*j] + origin[0], pos[3*j+2] + origin[1]))))
    require(len(data["depths"]) == count and all(math.isfinite(d) and d >= 0 for d in data["depths"]),
            "水深数量或数值无效")
    point_attribute(mesh, "ee_depth", data["depths"])
    if not water:
        require(len(data["normals"]) == 3 * count and len(data["weights"]) == 6 * count
                and all(math.isfinite(n) for n in data["normals"])
                and all(0 <= w <= 1 for w in data["weights"]), "法线或六层权重数量或数值无效")
        for i, key in enumerate(SURFACES):
            point_attribute(mesh, "ee_" + key, data["weights"][i::6])
        if hasattr(mesh, "use_auto_smooth"):
            mesh.use_auto_smooth = True
        mesh.normals_split_custom_set_from_vertices(xyz(data["normals"]))
    return obj


def stone_material(key, title, base):
    mat, tree, bsdf = material("EE · " + title, base)
    link = tree.links.new
    specular = {"obsidian": .12, "quartz": .17, "marble": .29, "pebble": .38}
    bsdf.inputs["Roughness"].default_value = specular.get(key, .82)
    if key == "quartz":
        bsdf.inputs["Transmission Weight"].default_value = .24
        bsdf.inputs["IOR"].default_value = 1.54
    coords = node(tree, "ShaderNodeTexCoord", -1240, 50)
    if key in ("sandstone", "slate", "limestone"):
        tex = node(tree, "ShaderNodeTexWave", -980, 50, "层理")
        tex.bands_direction = "Z"
        tex.inputs["Scale"].default_value = 2.6 if key == "slate" else 5.8
        tex.inputs["Distortion"].default_value = 1.9 if key == "sandstone" else .56
    else:
        tex = node(tree, "ShaderNodeTexNoise", -980, 50, "矿物颗粒")
        tex.inputs["Scale"].default_value = {"lava": 19, "granite": 34, "marble": 3}.get(key, 6)
    link(coords.outputs["Generated"], tex.inputs["Vector"])
    pattern = tex.outputs["Fac"]
    if key == "mossrock":
        vertical = node(tree, "ShaderNodeSeparateXYZ", -990, -340)
        link(coords.outputs["Generated"], vertical.inputs[0])
        shade = node(tree, "ShaderNodeMath", -760, -90)
        shade.operation = "ADD"
        link(pattern, shade.inputs[0])
        link(vertical.outputs["Z"], shade.inputs[1])
        pattern = shade.outputs[0]
    bands = node(tree, "ShaderNodeValToRGB", -530, 130)
    dark, light = bands.color_ramp.elements
    dark.color = tuple(x*.62 for x in color(base)[:3]) + (1.,)
    light.color = tuple(x*1.33 for x in color(base)[:3]) + (1.,)
    if key == "mossrock":
        dark.color, light.color = color("756c60"), color("96ac46")
        # 顶部苔藓边缘不规则，避免按高度整齐切割。
        scale = node(tree, "ShaderNodeMath", -735, 130)
        scale.operation = "MULTIPLY"
        scale.inputs[1].default_value = .5
        link(pattern, scale.inputs[0])
        pattern = scale.outputs[0]
        dark.position, light.position = .52, .61
    elif key in ("marble", "lava", "granite"):
        dark.position, light.position = .29, .68
        vein = bands.color_ramp.elements.new(.49 if key == "marble" else .39)
        vein.color = color({"marble": "927f7d", "lava": "452c2b", "granite": "5d5863"}[key])
        if key == "marble":
            bands.color_ramp.elements.new(.47).color = color(base)
            bands.color_ramp.elements.new(.51).color = color(base)
    link(pattern, bands.inputs["Fac"])
    link(bands.outputs[0], bsdf.inputs["Base Color"])
    if key not in specular:
        bump = node(tree, "ShaderNodeBump", -470, -220)
        bump.inputs["Strength"].default_value = .62 if key == "lava" else .24
        bump.inputs["Distance"].default_value = .055
        link(pattern, bump.inputs["Height"])
        link(bump.outputs[0], bsdf.inputs["Normal"])
    return mat


def prototype_materials(kind, controls):
    key, name, category, _, base = CATALOG[kind]

    def tinted(label, summer, spring, autumn, winter):
        mat, tree, bsdf = material(f"EE · {name} · {label}", summer)
        bsdf.inputs["Roughness"].default_value = .78
        ramp = season_ramp(tree, controls, (spring, summer, autumn, winter), -742, 250)
        if label in ("枝叶", "嫩芽"):
            # 每片叶收到不同亮度，仍共用同一个材质和四季渐变。
            shade = node(tree, "ShaderNodeAttribute", -744, -52, "叶片明暗")
            shade.attribute_name = "ee_shade"
            mix = node(tree, "ShaderNodeVectorMath", -411, 156)
            mix.operation = "SCALE"
            tree.links.new(ramp, mix.inputs[0])
            tree.links.new(shade.outputs["Fac"], mix.inputs["Scale"])
            ramp = mix.outputs[0]
        tree.links.new(ramp, bsdf.inputs["Base Color"])
        return mat

    if category == "stone":
        return [stone_material(key, name, base)]
    if category == "tree":
        bark = {"birch": "dfd9c8", "bamboo": "699250", "palm": "90705b"}.get(key, "79563f")
        summer = {"cherry": "75a35d", "maple": "649949"}.get(key, base)
        spring = {"cherry": base, "apple": "eeccc2", "maple": "c1b270"}.get(key, "a4c864")
        autumn = {"cherry": "d67b4c", "maple": "cb4823", "ginkgo": "f6c633",
                  "birch": "dcaa3d", "willow": "cbb969"}.get(key, "c7823d")
        winter = "cad6e1"
        if key in EVERGREEN:
            spring, autumn = ("669756", "64815b") if key != "bamboo" else ("90ba6a", "879851")
            winter = "64887a" if key in ("bamboo", "palm") else "91adaa"
        trunk, tree, bsdf = material("EE · " + name + " · 茎干", bark)
        if key != "bamboo":
            coords = node(tree, "ShaderNodeTexCoord", -1210, 124)
            scale = node(tree, "ShaderNodeVectorMath", -997, 124)
            scale.operation = "MULTIPLY"
            scale.inputs[1].default_value = (8, 8, 59) if key == "birch" else (68, 68, 10)
            tree.links.new(coords.outputs["Generated"], scale.inputs[0])
            grain = node(tree, "ShaderNodeTexNoise", -777, 124, "树皮")
            grain.inputs["Scale"].default_value = 1.
            tree.links.new(scale.outputs[0], grain.inputs["Vector"])
            texture = node(tree, "ShaderNodeValToRGB", -552, 124)
            a, b = texture.color_ramp.elements
            a.position, b.position = (.33, .425) if key == "birch" else (.28, .75)
            a.color = tuple(c*.32 for c in color(bark)[:3]) + (1.,)
            b.color = tuple(c*1.22 for c in color(bark)[:3]) + (1.,)
            tree.links.new(grain.outputs["Fac"], texture.inputs[0])
            tree.links.new(texture.outputs[0], bsdf.inputs["Base Color"])
        mats = [trunk, tinted("枝叶", summer, spring, autumn, winter)]
        if key == "apple":
            mats.append(tinted("果实", "b8c75d", "f9d6dc", "df482e", "976951"))
        elif key == "cherry":
            mats.append(tinted("嫩芽", "63a145", "acc55e", "c58145", "adbcc8"))
        return mats
    if category == "flower":
        return [tinted("茎叶", "548144", "79ab52", "a48944", "b9bcc1"),
                tinted("花瓣", base, base, "c08f6a", "c4c8d0"),
                tinted("花心", "7b4828" if key == "sunflower" else "f6bb39",
                       "e9ae3c", "98582a", "8b7261")]
    if key in ("reed", "pampas", "rye"):
        return [tinted("叶丛", "89a05b", "a5bc6f", "b69554", "b9b5ae"),
                tinted("穗", base, "d0d991", "daa45b", "d4d6dd")]
    return [tinted("叶丛", base, "99c964", "ceab5b", "cfd9de")]


def polar(angle, radius, height=0):
    return Vector((radius*math.cos(angle), radius*math.sin(angle), height))


class Silhouette:
    """用同一套曲线轮廓生成各级原型。坐标归一化到标称高度，根点在原点。"""

    def __init__(self, level):
        self.level = level
        self.sides = (8, 5, 3)[level]
        self.verts, self.faces, self.slots, self.winter = [], [], [], {}
        self.shade = []
        self.light = 1.

    def add(self, positions, faces, slot=0):
        offset = len(self.verts)
        self.verts.extend(Vector(p) for p in positions)
        for face in faces:
            self.faces.append(tuple(offset+i for i in face))
            self.slots.append(slot)
            self.shade.append(self.light)

    def shrink(self, first, center, factor):
        for i in range(first, len(self.verts)):
            self.winter[i] = center + (self.verts[i] - center)*factor

    def loft(self, rings, slot):
        n = len(rings[0])
        end = n*(len(rings)-1)
        faces = [range(n-1, -1, -1), range(end, end+n)]
        for i in range(0, end, n):
            for j in range(n):
                a, b = i+j, i+(j+1) % n
                faces.append((a, b, b+n, a+n))
        self.add((v for ring in rings for v in ring), faces, slot)

    def stem(self, start, end, r1, r2, slot=0):
        start, end = Vector(start), Vector(end)
        axis = (end-start).normalized()
        right = axis.orthogonal().normalized()
        up = axis.cross(right)
        sides = self.sides
        spokes = [right*math.cos(math.tau*i/sides) + up*math.sin(math.tau*i/sides) for i in range(sides)]
        self.loft([[p + v*r for v in spokes] for p, r in ((start, r1), (end, r2))], slot)

    def body(self, base, rx, ry, height, slot=0, *, shape=None, jagged=.08, lean=0, count=None):
        if shape is None:
            shape = (((0, .22), (.18, .76), (.48, 1), (.82, .75), (1, .24)),
                     ((0, .33), (.53, 1), (1, .31)),
                     ((0, .25), (.52, 1), (1, .20)))[self.level]
        n = count or self.sides
        rings = []
        for j, (t, factor) in enumerate(shape):
            ring = []
            for i in range(n):
                a = math.tau*i/n + base[1]*.37
                r = factor*(1 + jagged*math.sin(2.4*i + 13*base[0]+j*.8))
                ring.append(Vector(base) + Vector((rx*r*math.cos(a) + t*lean, ry*r*math.sin(a), t*height)))
            rings.append(ring)
        self.loft(rings, slot)

    def blade(self, a, b, width, bow=0, slot=0, *, taper=False):
        a, b = Vector(a), Vector(b)
        d = b-a
        side = Vector((-d.y, d.x, 0)).normalized()*width
        if taper and self.level == 2:
            self.add([a-side, a+side, b], [(0, 2, 1)], slot)
        else:
            mid = (a + b)*.5 + Vector((0, 0, bow))
            if taper:
                self.add([a-side*.74, mid-side, b, mid+side, a+side*.74],
                         [(0, 1, 3, 4), (1, 2, 3)], slot)
            else:
                self.add([a, mid-side, b, mid+side], [(0, 1, 2), (2, 3, 0)], slot)

    def grass(self, key):
        level = self.level
        if key in ("fern", "clover"):
            stems = (8, 5, 3)[level]
            for i in range(stems):
                a = i*2.4
                tip = polar(a, .19+.066*i, 1-.08*i)
                self.stem((0, 0, 0), tip, .017, .007)
                if key == "clover":
                    for j in range(3):
                        self.blade(tip, tip+polar(a+j*math.tau/3, .48, .08), .26, .085)
                else:
                    for j in range((5, 3, 1)[level]):
                        t = (j+1)/(6, 4, 2)[level]
                        for side in (-1, 1):
                            root = tip*t
                            self.blade(root, root+polar(a+side, .29-.13*t, .21-.08*t), .064, .018)
                    self.blade(tip*.9, tip+polar(a, .21, .08), .06)
            return
        spikes = key in ("reed", "pampas", "rye")
        width = {"meadow": .057, "sedge": .035, "fescue": .022}.get(key, .024)
        radius = {"meadow": .56, "sedge": .91, "fescue": .68}.get(key, .32)
        count = ((20, 11, 5) if key == "fescue" else (15, 8, 4))[level]
        for i in range(count):
            a = i*2.4
            t = (i*3 % 7)/7
            self.blade(polar(a, radius*.19*t),
                       polar(a, radius*(.31+t), (1-.42*t)*(.64 if spikes else 1)), width,
                       .28 if key == "sedge" else .08, taper=True)
        if spikes:
            for i in range((5, 3, 1)[level]):
                a = i*2.4
                tip = polar(a, .054+i*.037, 1-i*.047)
                self.stem((0, 0, 0), tip*.88, .012, .008)
                if key == "pampas":
                    self.body(tip*.73, .065, .036, tip.z*.27, 1, lean=.054)
                elif key == "reed":
                    self.stem(tip*.80, tip, .028, .008, 1)
                else:
                    self.stem(tip*.81, tip, .016, .009, 1)
                    for j in range((6, 3, 1)[level]):
                        p = tip*(.8+j*.025)
                        self.blade(p, p+polar(j*math.pi, .055, .08), .024, 0, 1)

    def flower(self, key):
        level = self.level
        for i in range((8, 5, 3)[level]):
            a = i*2.4
            reach = .23 if key == "cosmos" else .30
            self.blade((0, 0, i*.048), polar(a, reach+.04*math.sin(i), .48), .038 if key == "cosmos"
                       else .092, .065)
        if key == "lavender":
            for i in range((7, 4, 2)[level]):
                tip = polar(i*2.4, .018+i*.039, 1-i*.047)
                self.stem((0, 0, 0), tip*.84, .012, .006)
                first = len(self.verts)
                layers = (4, 2, 1)[level]
                for j in range(layers):
                    self.stem(tip*(.74+.24*j/layers), tip*(.75+.24*(j+1)/layers), .058-.006*j, .028, 1)
                self.shrink(first, tip*.82, .34)
            return
        self.stem((0, 0, 0), (.012, 0, .92), .018, .012)
        if key == "bluebell":
            for i in range((5, 3, 1)[level]):
                node_pos = Vector((.012, 0, .91-i*.086))
                side = node_pos+polar(i*2.4, .20, .052)
                self.stem(node_pos, side, .008, .006)
                self.body(side-Vector((0, 0, .155)), .11, .11, .16, 1,
                          shape=((0, 1), (.31, .56), (.76, .53), (1, .24)) if level == 0 else ((0, 1), (1, .29)))
            return
        petals, reach, width, rise = {
            "daisy": (12, .28, .052, .02), "sunflower": (16, .21, .043, .01),
            "poppy": (5, .24, .154, .083), "lily": (6, .35, .089, .075),
            "tulip": (7, .13, .115, .26), "cosmos": (8, .22, .072, .038)
        }[key]
        center = Vector((.012, 0, .915))
        radius = .089 if key == "sunflower" else .056
        first = len(self.verts)
        self.body(center-Vector((0, 0, .026)), radius, radius, .069, 2)
        petals = (petals, max(4, round(petals*.7)), 4)[level]
        for i in range(petals):
            a = math.tau*i/petals
            self.blade(center, center+polar(a, reach, rise), width*(1+.3*level),
                       .085 if key == "tulip" else .031, 1)
        if key == "sunflower":
            turn = Matrix.Rotation(1.08, 3, "X")
            for i in range(first, len(self.verts)):
                self.verts[i] = center + turn @ (self.verts[i]-center)
        self.shrink(first, center, .26)

    def leaves(self, center, w, h, key, seed):
        """在叶团表面分布扇形叶簇。叶片连在内冠上，远处逐级省略。"""
        if self.level == 2:
            return
        count = 36 if self.level == 0 else 10
        width = {"willow": .079, "cherry": .157, "ginkgo": .158, "birch": .128}.get(key, .142)
        for i in range(count):
            a = i*2.4+seed
            k = (i+.5)*2/count-1
            radius = math.sqrt(1-k*k)*w
            start = center + polar(a, radius*.69, h*.29*k)
            freq = 1.12+.12*math.sin(i*4.29+seed)
            size = width*w
            for j in ((-1, 0, 1) if self.level == 0 else (0,)):
                tip = center + polar(a+.215*j, radius*freq, k*h*.52)
                tip += polar(a+.44*j, w*.117, h*(.10*math.sin(a*4.2+j)-.10))
                self.light = 1.06+.43*math.sin(3.4*i+8.35*j+seed)+.08*k
                slot = 2 if key == "cherry" and (i*13+int(11*seed)) % 7 < 2 else 1
                if self.level or key in ("willow", "maple", "cypress"):
                    self.blade(start, tip, size, size*.62, slot)
                else:
                    side = polar(a+math.pi*.5, size)
                    first = start.lerp(tip, .38)+Vector((0, 0, size*.58))
                    last = start.lerp(tip, .78)+Vector((0, 0, size*.34))
                    self.add([start, first-side, last-side*.69, tip, last+side*.69, first+side],
                             [(0, 1, 5), (1, 2, 4, 5), (2, 3, 4)], slot)
        self.light = 1.

    def tree(self, key):
        level = self.level
        base = Vector((0, 0, -.027))
        if key == "bamboo":
            for i in range((5, 3, 2)[level]):
                a = i*2.4
                p = polar(a, i*.024)
                tip = polar(a, .025+i*.042, 1-i*.061)
                self.stem(p+base, tip, .014, .008)
                nodes = (6, 4, 2)[level]
                for j in range(nodes):
                    anchor = p.lerp(tip, 1-.65*j/nodes)
                    self.blade(anchor, anchor+polar(a+j*2.4, .159, -.03), .026, .055, 1)
            return
        if key == "palm":
            top = Vector((.18, 0, .88))
            self.stem(base, top, .035, .023)
            for i in range((13, 8, 4)[level]):
                a = i*2.4
                self.blade(top, top+polar(a, .41, .058-.062*(i % 5)), .067, .126, 1)
                if level == 0:
                    for j in range(8):
                        t = .15+.095*j
                        root = top+polar(a, .41*t, t*(.058-.062*(i % 5))+.23*min(t, 1-t))
                        self.light = 1+.28*math.sin(i*3.1+j)
                        for side in (-1, 1):
                            self.blade(root, root+polar(a+side*.88, .115, -.081), .025, .026, 1)
            return
        if key in ("pine", "fir", "cedar", "cypress"):
            self.stem(base, (0, 0, .87), .028, .011)
            if key == "cypress":
                self.body((0, 0, .14), .114, .126, .86, 1)
                self.leaves(Vector((0, 0, .6)), .114, .83, key, 1)
                return
            canopy = {"pine": .254, "fir": .177, "cedar": .32}[key]
            layers = {"pine": (4, 3, 2), "fir": (6, 4, 2), "cedar": (7, 4, 2)}[key][level]
            floor = .25 if key == "cedar" else .17
            for i in range(layers):
                t = i/layers
                z = floor+(1-floor)*t
                width = canopy*(1-.81*t)
                height = min(1-z, (1-floor)*(1.33 if key == "cedar" else 2.26)/layers)
                profile = ((0, .65), (.13, 1), (1, .065)) if level == 0 else ((0, 1), (1, .065))
                self.body((0, 0, z), width, width, height, 1, shape=profile, jagged=.16)
                if level < 2:
                    sprays = 23 if level == 0 else 9
                    for j in range(sprays):
                        a = j*math.tau/sprays+i*.82
                        leaf = polar(a, width*.56, z+.33*height)
                        tip = polar(a, width*(1.16+.14*math.sin(j*1.4)), z-.065*height)
                        self.light = 1.12+.29*math.cos(j*3.55)
                        self.blade(leaf, tip, width*.125, .06*height, 1, taper=True)
                    self.light = 1.
            return
        # 落叶树的冬季形态只收拢叶团，保留完整枝干与树根。
        width, reach, height, trunk = {
            "oak": (.30, .315, .55, .71), "cherry": (.33, .393, .437, .71),
            "maple": (.257, .28, .585, .71), "birch": (.156, .108, .54, .82),
            "willow": (.26, .25, .39, .76), "ginkgo": (.185, .207, .51, .77),
            "acacia": (.385, .45, .25, .86), "apple": (.32, .26, .53, .68),
        }[key]
        branch = Vector((.027, 0, trunk))
        self.stem(base, branch, .026 if key == "birch" else .043, .018)
        count = ({"maple": 11, "oak": 8, "cherry": 9, "apple": 6}.get(key, 7), 5, 2)[level]
        for i in range(count):
            a = 2.4*i
            t = i/(count-1)
            r = .59+.51*t if key in ("maple", "ginkgo") else .78+.18*math.sin(i*3.44)
            center = branch if i == 0 else polar(a, reach*r, trunk-height*(.08+.46*t))
            if i:
                self.stem(branch*(.71-.18*t), center, .019, .008)
                if level == 0:
                    for side in (-1, 1):
                        fork = center+polar(a+side*1.09, width*.44, height*.162)
                        self.stem(center*.991, fork, .010, .003)
                        self.stem(fork, fork+polar(a+side*1.06, .043, height*.068), .003, .001)
            first = len(self.verts)
            w = width*(1 if i == 0 else .74)
            h = height*(1 if i == 0 else .69)
            self.light = .76+.12*math.sin(i*1.3)
            self.body(center-Vector((0, 0, .44*h)), w, .94*w, h, 1, jagged=.15)
            self.light = 1.
            self.leaves(center, w, h, key, a)
            if key == "willow":
                drapes = (17, 5, 3)[level]
                for j in range(drapes):
                    d = j*math.tau/drapes
                    start = center+polar(d, w*.72, .071)
                    tip = center+polar(d, w*1.28, -.47+.061*(j % 4))
                    self.blade(start, tip, .022, -.061, 1, taper=True)
                    if level == 0:
                        for k in range(6):
                            p = start.lerp(tip, .28+k*.104)-Vector((0, 0, .038))
                            self.light = 1+.42*math.sin(k+j*1.27)
                            self.blade(p, p+polar(d+(-1)**k*1.23, .059, -.099), .024, .02, 1)
                    self.light = 1.
            if key == "apple" and level < 2:
                for j in range((5, 2)[level]):
                    self.body(center+polar(j*2.4, .94*w, -.12*h), .029, .028, .056, 2, count=5,
                              shape=((0, .26), (.46, 1), (1, .25)))
            self.shrink(first, center, .42 if key != "willow" else .63)

    def stone(self, key):
        level = self.level
        if key in ("basalt", "quartz", "obsidian"):
            crystalline = key == "quartz"
            pillars = (6, 4, 2)[level] if key != "obsidian" else (3, 2, 1)[level]
            for i in range(pillars):
                p = polar(i*2.4, 0 if i == 0 else .29, -.12)
                w = (.138 if crystalline else .234)*(1.06-i*.07)
                h = 1.12-i*.116
                end = .97 if key == "basalt" else .04
                shoulder = .94 if end > .5 else .78
                profile = ((0, 1), (shoulder, .97), (1, end))
                self.body(p, w, w*.92, h, shape=profile, count=(6, 5, 4)[level],
                          lean=0 if key == "basalt" else .29*math.sin(i*2.4),
                          jagged=.028 if crystalline else .094)
        elif key in ("slate", "limestone", "sandstone"):
            pieces = (5, 3, 2)[level] if key == "slate" else (3, 2, 1)[level]
            for i in range(pieces):
                p = polar(i*2.4, .16, -.12+1.12*i/pieces)
                w = (1.77 if key == "slate" else .81)*(1-i*.087)
                self.body(p, w, w*.78, 1.15/pieces,
                          shape=((0, .94), (.59, 1), (1, .95)) if level == 0 else ((0, 1), (1, .96)),
                          jagged=.13, lean=.09)
        elif key == "gravel":
            for i in range((21, 9, 4)[level]):
                t = i/(21, 9, 4)[level]
                p = polar(i*2.4, math.sqrt(t)*1.77, -.12)
                self.body(p, .52-.24*t, .45-.24*t, 1.12-.75*t, shape=((0, .96), (1, .37)),
                          count=max(3, self.sides-2), jagged=.29, lean=.17)
        else:
            w, ratio, jagged, lean = {
                "pebble": (1.18, .78, .025, .09), "granite": (.81, .89, .239, .18),
                "mossrock": (.87, .86, .124, -.11), "marble": (.65, .95, .095, .13),
                "lava": (.79, .84, .31, -.22),
            }[key]
            self.body((0, 0, -.21), w, w*ratio, 1.21, jagged=jagged, lean=lean,
                      count=(12, 7, 5)[level])
            if key == "pebble":
                return
            for i in range((4, 2, 0)[level]):
                self.body(polar(i*2.4, w*.86, -.07), w*.44, w*.35, .64-i*.083,
                          shape=((0, .95), (1, .44)), jagged=jagged, lean=lean)


def prototype(parent, kind, level, height, mats, controls):
    key, name, category, _, _ = CATALOG[kind]
    shape = Silhouette(level)
    getattr(shape, category)(key)
    factor = height/max(p.z for p in shape.verts)
    obj = make_object(parent, f"EE · {name}_LOD{level}", [p*factor for p in shape.verts], shape.faces)
    obj["ee_species"] = key
    obj["ee_scatter_level"] = level
    obj["ee_height"] = height
    for mat in mats:
        obj.data.materials.append(mat)
    obj.data.polygons.foreach_set("material_index", shape.slots)
    if category == "tree":
        attr = obj.data.attributes.new("ee_shade", "FLOAT", "FACE")
        attr.data.foreach_set("value", array("f", shape.shade))
    if key in ("pebble", "mossrock"):
        obj.data.polygons.foreach_set("use_smooth", [True]*len(shape.faces))
    if shape.winter or category == "tree":
        obj.shape_key_add(name="Basis")
    if shape.winter:
        winter = obj.shape_key_add(name="冬季疏冠")
        for i, pos in shape.winter.items():
            winter.data[i].co = pos*factor
        drive(winter, "value", controls, "season", "max(0,1-abs(v-3))")
    if category == "tree":
        # 树梢二次弯曲由共享形态键驱动，每株的基础倾角另由点域中的相位决定。
        sway = obj.shape_key_add(name="枝梢随风", from_mix=False)
        sway.slider_min = -1.
        for i, p in enumerate(shape.verts):
            t = max(0., p.z-.18)
            sway.data[i].co += factor*Vector((.062*t*t, .008*t*math.sin(p.x*12), .009*t*p.x))
        drive(sway, "value", controls, "wind", f"v*.5*sin(frame*.129+{kind*1.73:.3f})")
    return obj


def wind_offset(tree, controls, category, rotation):
    """在点域求风向场。根点固定，偏航角与每株相位都保留，不将实例实化。"""
    link = tree.links.new
    phase = node(tree, "GeometryNodeInputNamedAttribute", -1560, -780, "独立相位")
    phase.data_type = "FLOAT"
    phase.inputs["Name"].default_value = "ee_phase"
    phi = phase.outputs["Attribute"]
    clock = node(tree, "GeometryNodeInputSceneTime", -1560, -540)
    amp = node(tree, "ShaderNodeValue", -740, -960, "风力")
    drive(amp.outputs[0], "default_value", controls, "wind")
    tree_sway = category == "tree"

    def op(operation, a, b, x, y):
        value = node(tree, "ShaderNodeMath", x, y)
        value.operation = operation
        for i, operand in enumerate((a, b)):
            if isinstance(operand, (int, float)):
                value.inputs[i].default_value = operand
            elif operand is not None:
                link(operand, value.inputs[i])
        return value.outputs[0]

    speed = op("MULTIPLY", phi, .087 if tree_sway else .22, -1350, -770)
    rate = op("ADD", speed, 1.36 if tree_sway else 2.77, -1150, -730)
    time = op("MULTIPLY", clock.outputs["Seconds"], rate, -945, -500)
    angle = op("ADD", time, phi, -742, -445)
    strength = op("MULTIPLY", amp.outputs[0], .026 if tree_sway else .18, -536, -915)
    incline = op("MULTIPLY", op("SINE", angle, None, -536, -452), strength, -332, -430)
    cross = op("MULTIPLY", op("COSINE", angle, None, -536, -654), strength, -332, -670)
    side = op("MULTIPLY", cross, .33, -129, -670)
    vector = node(tree, "ShaderNodeCombineXYZ", 63, -425)
    link(incline, vector.inputs["X"])
    link(side, vector.inputs["Y"])
    add = node(tree, "ShaderNodeVectorMath", 265, -254)
    add.operation = "ADD"
    link(rotation, add.inputs[0])
    link(vector.outputs[0], add.inputs[1])
    return add.outputs[0]


def instances_group(masters, kind, controls):
    key, title, category, _, _ = CATALOG[kind]
    tree = bpy.data.node_groups.new(f"EE · {title} · 实例", "GeometryNodeTree")
    for direction in ("INPUT", "OUTPUT"):
        tree.interface.new_socket(name="Geometry", in_out=direction, socket_type="NodeSocketGeometry")
    src = node(tree, "NodeGroupInput", 260, 372)
    dst = node(tree, "NodeGroupOutput", 800, 350)
    inst = node(tree, "GeometryNodeInstanceOnPoints", 540, 350)
    link = tree.links.new
    link(src.outputs[0], inst.inputs["Points"])
    selected = None
    for level, master in enumerate(masters):
        info = node(tree, "GeometryNodeObjectInfo", -790, 780-367*level, f"{key} · LOD{level}")
        info.inputs["Object"].default_value = master
        info.inputs["As Instance"].default_value = True
        if selected is None:
            selected = info.outputs["Geometry"]
            continue
        switch = node(tree, "GeometryNodeSwitch", -566+level*245, 713-level*285)
        switch.input_type = "GEOMETRY"
        drive(switch.inputs["Switch"], "default_value", controls, "scatter_lod", f"v>={level}")
        link(selected, switch.inputs["False"])
        link(info.outputs["Geometry"], switch.inputs["True"])
        selected = switch.outputs[0]
    link(selected, inst.inputs["Instance"])
    for i, (field, dtype, dest) in enumerate((("ee_rotation", "FLOAT_VECTOR", "Rotation"),
                                             ("ee_scale", "FLOAT", "Scale"))):
        attr = node(tree, "GeometryNodeInputNamedAttribute", -208, -185+i*230)
        attr.data_type = dtype
        attr.inputs["Name"].default_value = field
        signal = attr.outputs["Attribute"]
        if i == 0 and category != "stone":
            signal = wind_offset(tree, controls, category, signal)
        link(signal, inst.inputs[dest])
    link(inst.outputs["Instances"], dst.inputs[0])
    return tree


def scatter(parent, masters, trees, spec, rows, controls, legacy):
    grouped = {}
    for p in rows:
        kind = p["species"]
        require(type(kind) is int and 0 <= kind < (6 if legacy else len(SPECIES)), "花草树石编号无效")
        require(p["scale"] > 0 and all(math.isfinite(p[k]) for k in
                ("x", "z", "y", "yaw", "scale", "phase")), "实例变换或风相位无效")
        depth = p.get("depth", 0)
        require(type(depth) in (int, float) and math.isfinite(depth) and depth >= 0, "实例水深无效")
        grouped.setdefault(kind, []).append(p)
    for kind, points in grouped.items():
        if kind not in trees:
            mats = prototype_materials(kind, controls)
            height = LEGACY_HEIGHT[kind] if legacy else CATALOG[kind][3]
            models = [prototype(masters[level], kind, level, height, mats, controls) for level in range(3)]
            trees[kind] = instances_group(models, kind, controls)
        obj = make_object(parent, f"{Path(spec['file']).stem}_{SPECIES[kind]}",
                          [(p["x"], p["z"], p["y"]) for p in points], [],
                          (spec["x"], spec["z"], 0))
        obj["ee_species"] = SPECIES[kind]
        point_attribute(obj.data, "ee_rotation",
                        (v for p in points for v in (0, 0, -math.radians(p["yaw"]))), True)
        point_attribute(obj.data, "ee_scale", (p["scale"] for p in points))
        point_attribute(obj.data, "ee_phase", (p["phase"] for p in points))
        if CATALOG[kind][2] == "stone":
            point_attribute(obj.data, "ee_depth", (p.get("depth", 0) for p in points))
        obj.modifiers.new("EE · 共享原型", "NODES").node_group = trees[kind]


def row_length(data):
    pos = data["positions"]
    return next(i for i in range(len(pos)//3) if pos[3*i+2] != pos[2])


def interior(i, width, count):
    return width <= i < count - width and 0 < i % width < width - 1


def editable(i, width, depths):
    # 每格沿西南到东北剖分，每个内点连着两个对角点和四个正交邻点。
    return interior(i, width, len(depths)) and not any(
        depths[i+d] > 0 for d in (0, 1, -1, width, -width, width+1, -width-1))


def import_world(source, levels=LEVELS, plants=True, water=True):
    """source 可为 world.json，或仅导入一个 tiles/t_列_行.json。"""
    source = Path(source).resolve()
    single = source.name if source.parent.name == "tiles" and source.name != "world.json" else ""
    manifest = source.parent.parent / "world.json" if single else source
    world, digest = read_world(manifest)
    specs = [s for s in world["tiles"] if not single or s["file"] == "tiles/" + single]
    require(specs and levels and all(i in LEVELS for i in levels), "未找到指定地块或 LOD 层")
    # 仅在完整读取后把集合链接到用户场景。出错时只移除本次新建的数据。
    pools = (bpy.data.collections, bpy.data.objects, bpy.data.meshes, bpy.data.node_groups,
             bpy.data.materials, bpy.data.images)
    existing = {item for pool in pools for item in pool}
    try:
        root = bpy.data.collections.new("晴空纪 · " + world["name"])
        root["ee_manifest"] = str(manifest)
        root["ee_manifest_hash"] = digest
        root["ee_single"] = single
        root["ee_sea_level"] = world["seaLevel"]
        groups = {i: group(root, f"地形 · LOD{i}", i != levels[0]) for i in levels}
        controls = preview_controls(root, world)
        land = land_material(controls)
        if water:
            waters = group(root, "水面 · 河流与海洋")
            aqua = water_material()
        if plants:
            points = group(root, "花草树石 · 分布点")
            library = group(root, "花草树石 · 共享原型", True)
            masters = [group(library, f"共享原型 · LOD{i}") for i in range(3)]
            trees = {}
        for s in specs:
            path = tile_path(manifest.parent, s)
            tile, signature = read_json(path)
            require(all(tile[k] == s[k] for k in ("col", "row", "x", "z", "width", "height")),
                    f"{path.name} 与清单不符")
            for i in levels:
                data = tile["lods"][i]
                obj = surface(groups[i], f"{path.stem}_LOD{i}", s, data, land)
                obj["ee_tile"] = s["file"]
                obj["ee_lod"] = i
                obj["ee_hash"] = signature
                if i == 0:
                    width = row_length(data)
                    group_verts = obj.vertex_groups.new(name="EE_Editable")
                    indices = [j for j in range(len(data["depths"])) if editable(j, width, data["depths"])]
                    if indices:
                        group_verts.add(indices, 1, "REPLACE")
            if water and tile["water"]["triangles"]:
                surface(waters, path.stem + "_Water", s, tile["water"], aqua, True)
            if plants:
                scatter(points, masters, trees, s, tile["plants"], controls, len(world["species"]) == 6)
        bpy.context.scene.collection.children.link(root)
        bpy.context.view_layer.update()
        return root
    except Exception:
        bpy.data.batch_remove(ids=[item for pool in pools for item in pool if item not in existing])
        raise


def ungrounded(lod, roots):
    # 原本共面的草坪可被简化。精修后检查所有根点，包含原坡面外被远景三角形牵连的植株。
    tree = BVHTree.FromPolygons(xyz(lod["positions"]), xyz(lod["triangles"]), all_triangles=True)
    cells = set()
    for p, cell in roots:
        hit = tree.ray_cast((p["x"], p["z"], 12001), (0, 0, -1))[0]
        if hit is not None and abs(hit.z - p["y"]) > .015:
            cells.add(cell)
    return cells


def refine(lod, base, xs, zs, cells):
    """把实例单元的四角和对角线加入远景层，保留外围边线与已有采样。"""
    width = len(xs)
    cols = {x: i for i, x in enumerate(xs)}
    rows = {z: i*width for i, z in enumerate(zs)}
    pos = lod["positions"]
    old = [cols[x]+rows[z] for x, z in zip(pos[::3], pos[2::3])]
    points = set(old)
    edges = set()
    for a in cells:
        b, c, d = a+1, a+width, a+width+1
        points.update((a, b, c, d))
        edges.update(((a, b), (a, c), (a, d), (b, d), (c, d)))
    tri = lod["triangles"]
    for a, b, c in zip(tri[::3], tri[1::3], tri[2::3]):
        for u, v in ((a, b), (b, c), (c, a)):
            start, end = sorted((old[u], old[v]))
            left, right = sorted((start % width, end % width))
            if left == right or start // width == end // width:
                # 旧共边可能被新点切成多段，拆开后再约束，防止 T 形裂缝。
                step = width if left == right else 1
                line = [j for j in range(start, end+1, step) if j in points]
                edges.update(zip(line, line[1:]))
            elif not any(z*width+x in cells for z in range(start//width, end//width)
                         for x in range(left, right)):
                edges.add((start, end))
    order = sorted(points)
    local = {p: i for i, p in enumerate(order)}
    coords = [Vector((xs[i % width], zs[i // width])) for i in order]
    constraints = [(local[a], local[b]) for a, b in sorted(edges)]
    _, _, faces, ids, _, _ = delaunay_2d_cdt(coords, constraints, [], 0, 1e-7)
    require(len(ids) == len(order) and all(len(row) == 1 for row in ids),
            "实例附近的网格精度不足，无法安全细化远景")
    # Blender 平面剖分返回逆时针三角形。转回 Unity 的向上绕序。
    lod["triangles"] = [ids[i][0] for face in faces for i in reversed(face)]
    for key, stride in (("positions", 3), ("normals", 3), ("weights", 6), ("depths", 1)):
        lod[key] = [base[key][stride*i+j] for i in order for j in range(stride)]


def ground_roots(lods, roots, changed, xs, zs):
    if not roots:
        return
    width = len(xs)
    cells = {a for _, a in roots}
    touched = {a for a in cells if not changed.isdisjoint((a, a+1, a+width, a+width+1))}
    # 先补直接移动过的根部，再核对坡面相邻区域。各级采用相同约束，避免远景面数反增。
    for attempt in range(5):
        missing = set().union(*(ungrounded(lod, roots) for lod in lods[1:]))
        if not missing:
            break
        patch = cells if attempt == 4 else (missing & touched or missing)
        for lod in lods[1:]:
            refine(lod, lods[0], xs, zs, patch)
    else:
        require(not any(ungrounded(lod, roots) for lod in lods[1:]),
                "远景层有实例偏离地表，未写入修订")
    for layer in LEVELS[1:]:
        if len(lods[layer]["triangles"]) > len(lods[layer-1]["triangles"]):
            lods[layer] = lods[layer-1]


def edit_land(obj, tile, sea_level):
    """只回传 LOD0 的陆地海拔。岸线三角形、接缝、材质、拓扑和变换均来自原文件。"""
    data = tile["lods"][0]
    pos, tri = data["positions"], data["triangles"]
    count = len(pos) // 3
    mesh = obj.data
    require(obj.type == "MESH" and obj.mode == "OBJECT" and not obj.modifiers and not mesh.shape_keys,
            f"{obj.name} 请退出编辑模式，地表不能带有修改器和形态键")
    require(obj.matrix_world == Matrix.Translation((tile["x"], tile["z"], 0)),
            f"{obj.name} 地块的位移、旋转或缩放已改变")
    topology_error = f"{obj.name} 的顶点或三角形拓扑已改变"
    require(len(mesh.vertices) == count and len(mesh.loops) == len(tri)
            and len(mesh.polygons) * 3 == len(tri), topology_error)
    corners = array("i", [0]) * len(tri)
    mesh.loops.foreach_get("vertex_index", corners)
    require(all(corners[i] == tri[i + (0, 1, -1)[i % 3]] for i in range(len(tri))),
            topology_error)
    coords = array("f", [0]) * len(pos)
    mesh.vertices.foreach_get("co", coords)
    original = array("f", pos)
    require(coords[::3] == original[::3] and coords[1::3] == original[2::3],
            f"{obj.name} 只可沿 Blender Z 轴调整海拔")
    changed = {i for i in range(count) if coords[3*i+2] != original[3*i+1]}
    if not changed:
        return 0

    # LOD0 包含分块裁切线，不假定横纵采样间距相等。
    width = row_length(data)
    xs, zs = pos[:3*width:3], pos[2::3*width]
    require(width * len(zs) == count, "LOD0 不是矩形采样网格")

    for i in changed:
        y = coords[3*i+2]
        require(editable(i, width, data["depths"]), f"{obj.name} 请保留边界、水下及岸线三角形")
        require(sea_level < y <= 12000, f"{obj.name} 陆地海拔应高于海平面且不超过 12000 米")
        pos[3*i+1] = y

    # 共边保留原始跨块法线。内部采用非等距网格的中心差分。
    affected = {i+d for i in changed for d in (0, 1, -1, width, -width) if interior(i+d, width, count)}
    lookup = {}
    for i in affected:
        x, z = i % width, i // width
        dx = (pos[3*(i+1)+1] - pos[3*(i-1)+1]) / (xs[x+1] - xs[x-1])
        dz = (pos[3*(i+width)+1] - pos[3*(i-width)+1]) / (zs[z+1] - zs[z-1])
        inv = 1 / math.hypot(dx, 1, dz)
        data["normals"][3*i:3*i+3] = [-dx*inv, inv, -dz*inv]
        lookup[xs[x], zs[z]] = 3*i
    for lod in tile["lods"][1:]:
        points = lod["positions"]
        for j in range(0, len(points), 3):
            offset = lookup.get((points[j], points[j+2]))
            if offset is not None:
                points[j+1] = pos[offset+1]
                lod["normals"][j:j+3] = data["normals"][offset:offset+3]

    # 花草树石的根点按西南到东北的对角线投影回对应三角形。
    roots = []
    for p in tile["plants"]:
        x = min(width-2, max(0, bisect_right(xs, p["x"])-1))
        z = min(len(zs)-2, max(0, bisect_right(zs, p["z"])-1))
        u = (p["x"] - xs[x]) / (xs[x+1] - xs[x])
        v = (p["z"] - zs[z]) / (zs[z+1] - zs[z])
        a = x + width*z
        roots.append((p, a))
        b, c = a + (1 if u > v else width), a + width + 1
        if not changed.isdisjoint((a, b, c)):
            p["y"] = (1-max(u, v))*pos[3*a+1] + abs(u-v)*pos[3*b+1] + min(u, v)*pos[3*c+1]
    ground_roots(tile["lods"], roots, changed, xs, zs)
    return len(changed)


def write_revision(root, destination):
    """在新目录生成完整 world.json 和 tiles/。任何失败都不修改源文件。"""
    target = Path(destination).resolve()
    require(not target.exists(), "请指定尚不存在的新文件夹")
    src = Path(bpy.path.abspath(root["ee_manifest"])).resolve()
    if not src.is_file() and bpy.data.filepath:
        # 整个资料夹迁移后，可使用与 .blend 同目录且校验一致的清单。
        src = Path(bpy.data.filepath).with_name("world.json")
    world, digest = read_world(src)
    require(digest == root["ee_manifest_hash"], "源清单已更改，请恢复原导出包")
    objects = [o for o in root.all_objects if o.get("ee_lod") == 0]
    indexed = {o["ee_tile"]: o for o in objects}
    expected = {"tiles/" + root["ee_single"]} if root["ee_single"] else {s["file"] for s in world["tiles"]}
    require(len(indexed) == len(objects) and set(indexed) == expected,
            "LOD0 缺失或存在重复的地块，请核对当前导入集合")
    bpy.context.view_layer.update()
    changes = 0
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        staging = Path(tmp) / "revision"
        (staging / "tiles").mkdir(parents=True)
        for s in world["tiles"]:
            source = tile_path(src.parent, s)
            raw = source.read_bytes()
            key = s["file"]
            if key in indexed:
                obj = indexed[key]
                require(hashlib.sha256(raw).hexdigest() == obj["ee_hash"],
                        f"{key} 源文件已更改，请恢复原导出包")
                tile = json.loads(raw)
                count = edit_land(obj, tile, world["seaLevel"])
                if count:
                    changes += count
                    raw = json.dumps(tile, separators=(",", ":"), allow_nan=False).encode()
            (staging / key).write_bytes(raw)
        # 网页附带的全图 R16 采样并不包含所有分块裁切点，修订清单只引用实际输出的数据。
        if "heightmap" in world:
            del world["heightmap"]
            (staging / "world.json").write_text(json.dumps(world, ensure_ascii=False), encoding="utf8")
        else:
            (staging / "world.json").write_bytes(src.read_bytes())
        staging.rename(target)
    return changes


def frame_world(root, context):
    points = [o.matrix_world @ Vector(p)
              for o in root.all_objects if "ee_lod" in o and not o.users_collection[0].hide_viewport
              for p in o.bound_box]
    if not points:
        return
    limits = [(min(axis), max(axis)) for axis in zip(*points)]
    size = math.hypot(*(b-a for a, b in limits))
    for area in context.screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            view = space.region_3d
            if view.view_perspective != "CAMERA":
                space.clip_end = max(space.clip_end, 5 * size)
                view.view_location = tuple((a+b) / 2 for a, b in limits)
                view.view_distance = size * 1.3


class IMPORT_SCENE_OT_empyrean_terrain(bpy.types.Operator, ImportHelper):
    bl_idname = "import_scene.empyrean_terrain"
    bl_label = "导入晴空纪地形"
    bl_options = {"REGISTER", "UNDO"}
    filename_ext = ".json"
    filter_glob: StringProperty(default="*.json", options={"HIDDEN"})
    detail: EnumProperty(name="地形精度", default="ALL",
                         items=[("ALL", "全部 · 显示 LOD0", "")] +
                               [(str(i), f"仅 LOD{i}", "") for i in LEVELS])
    water: BoolProperty(name="河流与海面", default=True)
    plants: BoolProperty(name="花草树石共享实例", default=True)
    frame: BoolProperty(name="调整视图范围", default=True)

    def execute(self, context):
        try:
            levels = LEVELS if self.detail == "ALL" else (int(self.detail),)
            root = import_world(self.filepath, levels, self.plants, self.water)
            if self.frame and context.screen:
                frame_world(root, context)
        except Exception as exc:
            self.report({"ERROR"}, f"无法导入地形 · {exc}")
            return {"CANCELLED"}
        self.report({"INFO"}, f"已导入 {root.name}，材质预览可查看权重混色和水深")
        return {"FINISHED"}


class EXPORT_SCENE_OT_empyrean_terrain(bpy.types.Operator):
    bl_idname = "export_scene.empyrean_terrain"
    bl_label = "导出晴空纪陆地海拔"
    bl_description = "仅回传 LOD0 陆地内部的高度变更。选择上级目录以创建新的地形文件夹"
    directory: StringProperty(subtype="DIR_PATH")
    directory_name: StringProperty(name="新文件夹")

    def invoke(self, context, event):
        self.directory_name = datetime.now().strftime("terrain-%Y%m%d-%H%M%S")
        context.window_manager.fileselect_add(self)
        return {"RUNNING_MODAL"}

    def execute(self, context):
        try:
            roots = [c for c in context.scene.collection.children_recursive if "ee_manifest" in c]
            if len(roots) > 1 and context.active_object:
                roots = [c for c in roots if context.active_object.name in c.all_objects]
            require(len(roots) == 1, "请先选中要导出的晴空纪地形对象")
            name = self.directory_name.strip()
            require(name and name not in (".", "..") and Path(name).name == name, "请输入有效的新文件夹名")
            target = Path(self.directory) / name
            changes = write_revision(roots[0], target)
        except Exception as exc:
            self.report({"ERROR"}, f"无法导出地形 · {exc}")
            return {"CANCELLED"}
        self.report({"INFO"}, f"已回传 {changes} 个陆地顶点 · {target}")
        return {"FINISHED"}


class VIEW3D_PT_empyrean_climate(bpy.types.Panel):
    bl_label = "四季与实例精度"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "晴空纪"

    @classmethod
    def poll(cls, context):
        return any("ee_manifest" in col for col in context.scene.collection.children_recursive)

    def draw(self, context):
        for col in context.scene.collection.children_recursive:
            if "ee_manifest" not in col:
                continue
            control = next((o for o in col.objects if "ee_season" in o), None)
            if not control:
                continue
            box = self.layout.box()
            box.label(text=col.name)
            box.label(text="0 春 · 1 夏 · 2 秋 · 3 冬 · 4 春")
            box.prop(control, '["ee_season"]', text="季相", slider=True)
            box.prop(control, '["ee_wind"]', text="风力", slider=True)
            box.prop(control, '["ee_scatter_lod"]', text="花草树石 LOD", slider=True)
            box.label(text="播放时间轴可看风动")


def menu_import(self, context):
    self.layout.operator(IMPORT_SCENE_OT_empyrean_terrain.bl_idname, text="晴空纪 · 分块地形 (.json)")


def menu_export(self, context):
    self.layout.operator(EXPORT_SCENE_OT_empyrean_terrain.bl_idname, text="晴空纪 · 陆地海拔修订 (.json)")


def register():
    bpy.utils.register_class(IMPORT_SCENE_OT_empyrean_terrain)
    bpy.utils.register_class(EXPORT_SCENE_OT_empyrean_terrain)
    bpy.utils.register_class(VIEW3D_PT_empyrean_climate)
    bpy.types.TOPBAR_MT_file_import.append(menu_import)
    bpy.types.TOPBAR_MT_file_export.append(menu_export)


def unregister():
    bpy.types.TOPBAR_MT_file_export.remove(menu_export)
    bpy.types.TOPBAR_MT_file_import.remove(menu_import)
    bpy.utils.unregister_class(VIEW3D_PT_empyrean_climate)
    bpy.utils.unregister_class(EXPORT_SCENE_OT_empyrean_terrain)
    bpy.utils.unregister_class(IMPORT_SCENE_OT_empyrean_terrain)


def cli():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path, help="world.json 或 tiles/t_列_行.json")
    parser.add_argument("output", type=Path, help="新的 .blend 文件")
    parser.add_argument("--lod", type=int, choices=LEVELS)
    parser.add_argument("--no-plants", action="store_true")
    parser.add_argument("--no-water", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])
    require(args.output.suffix.lower() == ".blend" and not args.output.exists(), "请指定新的 .blend 文件")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    root = import_world(args.source, LEVELS if args.lod is None else (args.lod,),
                        not args.no_plants, not args.no_water)
    if Path(root["ee_manifest"]).parent == args.output.resolve().parent:
        root["ee_manifest"] = "//world.json"
    if bpy.context.screen:
        frame_world(root, bpy.context)
    bpy.ops.wm.save_as_mainfile(filepath=str(args.output.resolve()))


if __name__ == "__main__":
    if bpy.app.background:
        cli()
    else:
        if not hasattr(bpy.types, IMPORT_SCENE_OT_empyrean_terrain.__name__):
            register()
        bpy.ops.import_scene.empyrean_terrain("INVOKE_DEFAULT")

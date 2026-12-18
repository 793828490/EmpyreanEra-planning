# 子种族图鉴收录规范

一张卡对应一个子种族。龙族、精灵、矮人、恶魔、天使、吸血鬼、鬼人、鲛人、人鱼、蛇人的文化设定是整理基准。子种族下可以有多个个体，个体专有的能力、传闻、经历单独记录。地域用于查找栖地、足迹与城镇联系，不据此派生形态或能力。

[种族与个体线稿](ink-species.md)收录 44 个子种族与 1 个独有个体的原图、画面说明和绘制提示词。[龙族](../index.html#species-dragon)以[暴风龙](../index.html#species-storm-dragon)为代表，用[侧身收翼稿](../assets/species/dragon-ink.webp)看四肢和肩背结构，用[个体展翼稿](../assets/species/storm-dragon-ink.webp)看翼展、角形与尾棘。两幅均为四足双翼。

首页与企划通过 `STORM_DRAGON_CONCEPT` 引用[原始概念图](../assets/species/25.jpg)。保留原始文件，SHA-256 为 `e9f15e05420a52b998f376a1b6c3e9acd744c4cd292de7ea8ce8e5b926a4efeb`。

## 增补图鉴

先确定一眼可辨的主体和差异，再写能在冒险中观察、利用或应对的特征。例如牙狼与岚牙狼可对照额角、颈鬃和獠牙，龙族与双足飞龙可对照独立前肢和翼腕。新收录的攻略对象应能支撑一段完整委托。

在 [species.js](../species.js) 的 `SPECIES` 数组追加条目，可参照精灵及其古树补充设定。图鉴排序与检索类别按首次出现的顺序生成。保留既有编号和类别顺序以兼容书签。

| 字段 | 写法 |
| --- | --- |
| `id`、`name`、`family` | 稳定的英文短编号、中文名称、查找分类。分类服务于检索，不表示同源 |
| `summary` | 一两句话概括起源和身份，先交代这个族群为何值得辨识 |
| `habitat`、`sites` | 简述分布与栖地。以数组列出有关的行旅图据点编号，连接祭祀地点或邻近驿站时写明关系 |
| `traits` | 写观察者能辨识的身体特征，将服饰与天生特征区分开 |
| `behavior` | 智慧族群记录文化、生产和日常习俗，魔物记录生态与行动方式 |
| `use` | 一条可由角色采取行动的任务构想，和已确定的系统条件分开 |
| `image`、`alt` | 图像使用 `<id>-ink.webp`，图注只写画面中可见的特征 |
| `version` | 覆盖同名图片时，填入新文件 SHA-256 的前 12 位小写十六进制字符。原图与卡片通过该值刷新缓存 |
| `notes`、`aliases` | 可选。补充设定使用 `title` 和 `description`，检索别名使用字符串数组 |
| `individuals`、`representative` | 可选。个体字段与子种族一致。若由个体代表整个子种族，填入该个体编号。每幅图使用独立文件与版本 |
| `quest`、`related` | 可选。`quest.title` 和 `quest.tactic` 分别写委托名和可操作的攻略思路。`related` 列出可对照的图鉴编号 |

在 [data.js](../data.js) 对应地域的 `species` 中登记分布。未经证实的目击写入 `reports`，避免在同一地域重复收录。魔物至少需要一条分布或目击记录，供[地域筛选](../index.html#family-7)使用。

若栖地正好是已收录的魔素源，在 `world.manaSites` 对应条目的 `species` 中加入图鉴编号，并把魔素源的关联据点写入图鉴的 `sites`。可对照[沙海巨塔](../index.html#art-amber-landmark)与[宝箱怪](../index.html#species-coffer-mimic)。

在可加载 `sharp` 的环境中运行 `node scripts/scene-thumbnails.cjs --species`，将 WebP 图鉴的缩览图写入 [thumbs](../assets/species/thumbs/)。列表按 512 像素宽等比缩小，详情和放大查看使用原图。

运行 `node scripts/check-library.mjs` 后再检查图鉴筛选、地域链接、原图和图注。

## 图鉴画面标准

每幅图只展示一个主体。白底黑线，以外轮廓、承重和肢体衔接为主，保留辨认物种所需的少量内部线条。用简短的地形或器物轮廓交代尺度。站立的角色要画清落脚点，悬空的角色要让观者看清足尖与地面之间的距离。脸、角、羽翼、足爪与尾尖等关键部位尽量完整保留。图内不放标题、边框和说明文字，标注由图鉴页面统一提供。

## 旧版彩稿记录

以下为项目概念图及早期彩稿的构图记录。当前图鉴采用[黑白线稿](ink-species.md)。

下表中的构图用于画面设计。某一幅图里的服饰、场景和姿态只代表这次展示的对象，通用设定以 `species.js` 为准。

| 图鉴条目 | 文件 | 验收要点 |
| --- | --- | --- |
| 暴风龙概念图 | [25.jpg](../assets/species/25.jpg) | 使用工程保留的四足双翼原图，蓝灰鳞脊和雷暴山巅清晰可辨。 |
| [天使](../index.html#species-angel) | [angel-dawn.webp](../assets/species/angel-dawn.webp) | 白布蒙眼，露出鼻尖、嘴唇和下巴，容貌中性，面无表情。淡金光环居于脑后，三对羽翼清晰分层。袍摆扬起，足尖自然下垂，缩小后仍能看清足尖与石阶之间的云海。 |
| 狮鹫 | [belfry-griffin.webp](../assets/species/belfry-griffin.webp) | 鹰喙、栗褐羽翼、前爪、狮身与尾簇清晰，石拱和铜钟交代栖身位置。 |

除保留的暴风龙原图外，上表中天使与狮鹫两幅补图均用内置图像生成工具制作，保持原生 1254 × 1254 像素，按 WebP 质量 91 导出，未叠加文字。

## 旧版彩稿提示词

狮鹫和[增补魔物](monster-art.md)的提示词由以下通用段和各条目的专用段组成，中间用一个空格连接。天使使用下文独立的改图提示词。

```text
Square 1:1 full-bleed single bestiary plate for an original European medieval fantasy Japanese light-novel RPG design book. Precise, slender dark sepia hand-inked contour lines, crisp restrained two- or three-tone cel-shaded color shapes, subtle chalk and paper grain in a hand-painted landscape with soft atmospheric perspective. Authentic mature 2D Japanese fantasy illustration. The one creature is large and clear at thumbnail size. Show the whole subject from head to feet with all defining extremities comfortably inside the frame. No other characters or creatures. No text, lettering, signature, watermark, border, layout, diagram, UI, transparent cutout, vignette, collage, photorealism, plastic 3D finish, or ornate frame.
```

### 天使 · angel-dawn.webp

从[天使旧稿](../assets/species/angel.webp)保留银发、蒙眼白布和面容，依照[角色立绘](../参考资料/素材/标准化角色素材/天使/天使01/skin01/01.png)调整长礼袍、掌心和六翼的弧度。场景取自悬钟城晨祷的意象。用深蓝天幕衬托光环与羽缘，钟楼和石阶交代高度。以这幅礼袍稿为输入，重绘悬空姿态。

```text
Use case: stylized-concept. Image 1 is the edit target. Make the same angel unmistakably LEVITATE HIGH IN MID-AIR above the sanctuary. The current grounded standing pose is incorrect. Show the full seraph suspended in open deep blue sky, weightless and numinous. There MUST be a dramatic conspicuous empty distance of blue sky and faraway dawn clouds beneath the dangling feet before we see any ground. Even when viewed very small it must be obvious this being is soaring.

Recompose the square: keep the crown of the upper wings near the top, the full wingspan large and magnificent. The lowest pointed slipper ends at about 74 percent of the image height. The distant stone steps occupy ONLY the bottom 6 percent. Leave a full 20 percent of the entire picture height as luminous blue aerial space separating the feet from those distant steps. A very soft detached patch of shadow far below on the stone, without touching the subject. No platform, no rock, no pedestal, no circle of light, no bright vertical line or solid shape immediately below the feet. We should see through the air under the angel to the distant belfry spires and a low sea of clouds.

Redraw the lower body to express buoyancy: ankles relaxed, two slim ivory slipper-clad feet hanging freely with toes extended gracefully DOWNWARD, one slightly behind and a little higher than the other. No flat soles. A gentle updraft raises the layered gold-edged hems in flowing curves to either side, exposing rich indigo lining, the bottom of the long lapis stole drifts a little off-center. The lower pair of wings curve inward as though holding the figure aloft, without touching any ground. A few individual white down feathers drifting through the open air to emphasize altitude. Both palms open, stillness, as if time has stopped.

Lock the identity, the sacred atmosphere and everything beautiful about Image 1: androgynous adult with short silver hair, broad opaque folded WHITE blindfold covering BOTH eyes, visible nose lips and chin, expressionless. One thin pale gold sunburst halo behind the head. Exactly SIX anatomically distinct luminous white feathered wings, three separate pairs just like the reference with clear wedges of midnight sky between them, all six tips fully in frame. Exquisite long blue, gold and ivory vestments. Keep the warm overhead shaft of light, deep ultramarine negative space, ancient columns at the extreme sides and soft gilded feather edges. Strong sacred symmetry contrasted with a subtle organic asymmetry in the drifting fabric. Keep the hand-inked Japanese fantasy light-novel painting style and square full-bleed framing. No text, no other beings, no watermark, no UI, no border.
```

### 狮鹫 · belfry-griffin.webp

```text
A proud full-grown griffin resting in alert three-quarter profile facing right on the broad flat weathered capstone of a Gothic flying buttress by a medieval bell tower. An unmistakable chestnut-brown feathered eagle head with a pronounced hooked ochre beak, amber hawk eyes and small raised ear tufts. The tawny lion body is crouched low on powerful feline hindquarters, with two forelegs ending in scaled eagle talons gripping the edge, one long lion tail with a brown tuft curving over the stone, and a single pair of large, neatly folded layered russet-feathered eagle wings along the flanks. Coherent natural anatomy with one head and four legs. The silhouette fills most of the square. An open stone belfry arch and a single hanging bronze bell to one side in the middle distance; red-tiled houses, a few slim spires and a haze of hills far below the parapet. Early afternoon sun, breeze lifting neck feathers, pale powder blue sky. No harness, saddle, rider, human figure or statues.
```

## 构图留边

### 天使

以悬空稿为输入，给上方的翼尖留出空间，让晨光从拱顶落到光环上。对照手机卡片检查六枚翼尖、下垂的足尖和远处石阶。

```text
Use case: precise-object-edit. Input image 1 is the finished illustration. Only correct the extremely tight framing at the TOP. Keep this a full-bleed SQUARE 1:1 painting. Aim the camera slightly higher so that the exact same hovering seraph silhouette appears a little LOWER within the square, revealing more indigo blue air and gold light above both upper wingtips. The tip of each uppermost feather should be at least 6 percent of the canvas below the top edge. Allow a clear gap of dark sky above both upper wingtips. Keep the light falling down from above. Preserve the large size of the angel, same proportions and wingspan. Leave the distant steps at the extreme bottom of the image, maintain an unmistakable large gap of empty sky and sea of clouds between the pointed floating feet and the distant steps. Extend the framing arches at the top naturally. No artificial margins.

Keep the original hand-painted Japanese illustration intact: exactly the same single floating androgynous adult with short silver hair, folded opaque WHITE fabric blindfold over the eyes, face, luminous sunburst halo behind the head, gentle open palms, SIX white wings in three clearly separate pairs with all tips in frame, blue and gold-edged ivory ecclesiastical robe billowing in the air, both dangling ivory-shod feet pointing down at different heights. Same sacred mysterious stillness, gold dawn light on the feather edges, rich dark indigo upper sky, ancient pillars, spires in clouds, crisp delicate ink lines and painterly shadows. No new elements. No standing, no objects touching the figure, no cropped feathers, no text, no UI, no watermark, no border.
```

### 狮鹫

狮鹫的初稿靠边过紧，将下方两段用一个空格连接，以初稿为输入扩展环境。

```text
This attached illustrated bestiary plate needs ONLY an outpaint to adjust its framing. Make a square, full-bleed illustration with the EXACT same image in the center scaled to 82% of the new width and new height. Enlarge by continuing the scenery on all four outer edges. Keep the creature, immediate surroundings, light and drawing identical, same style, same anatomy, pose, expressions and colors. Step the camera back a little so the subject is surrounded by a generous margin of painted landscape on every side. Zero letters, margins of white, borders or frames.
```

```text
Complete the ends of the long chestnut flight feathers behind the haunch on the LEFT. Leave a visible margin of tower stone between the very far left wing tips and the left picture boundary, and a little clear sky above the ear tufts. Preserve the proud pose of the crouching griffin, the curled tufted tail, and the eagle talons.
```

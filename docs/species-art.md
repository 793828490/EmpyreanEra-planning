# 子种族图鉴收录规范

一张卡对应一个子种族。龙族、精灵、矮人、恶魔、天使、吸血鬼、鬼人、鲛人、人鱼、蛇人的文化设定是整理基准。子种族下可以有多个个体，个体专有的能力、传闻、经历单独记录。地域用于查找栖地、足迹与城镇联系，不据此派生形态或能力。

[龙族](../index.html#species-dragon)以[暴风龙](../index.html#species-storm-dragon)为形象代表。图鉴卡、种族页、个体页和大图共用 [25.jpg](../assets/species/25.jpg)。在 `species.js` 中通过同一个 `stormDragonPlate` 读取图源。检查原图时确认四足着地，双翼独立生于肩背。当前文件的 SHA-256 前 12 位是 `e9f15e05420a`，更新原图时须连同内容版本一起核对。

## 增补图鉴

在 [species.js](../species.js) 的 `SPECIES` 数组追加条目，可参照精灵及其古树补充设定。图鉴排序与检索类别按首次出现的顺序生成。保留既有编号和类别顺序以兼容书签。

| 字段 | 写法 |
| --- | --- |
| `id`、`name`、`family` | 稳定的英文短编号、中文名称、查找分类。分类服务于检索，不表示同源 |
| `summary` | 一两句话概括起源和身份，先交代这个族群为何值得辨识 |
| `habitat`、`sites` | 简述分布与栖地。以数组列出有关的行旅图据点编号，连接祭祀地点或邻近驿站时写明关系 |
| `traits` | 写观察者能辨识的身体特征，将服饰与天生特征区分开 |
| `behavior` | 智慧族群记录文化、生产和日常习俗，魔物记录生态与行动方式 |
| `use` | 一条可由角色采取行动的任务构想，和已确定的系统条件分开 |
| `image`、`alt` | 只写 `assets/species/` 内的设定图文件名，并描述画面中可见的特征 |
| `notes`、`aliases` | 可选。补充设定使用 `title` 和 `description`，检索别名使用字符串数组 |
| `individuals`、`representative` | 可选。个体字段与子种族一致。若由个体代表整个子种族，填入该个体编号并共用图像及版本 |

同步更新 [data.js](../data.js) 中对应地域的 `species`，未经证实的目击记录写入 `reports`。运行 `node scripts/check-library.mjs` 后再检查图鉴筛选、地域链接、原图和图注。

## 图鉴画面标准

每幅图只展示一种生物。用栖地、建筑或日常器物交代尺度，确保缩小后仍能辨认外轮廓。人物型生物也要有环境和落脚点。脸、角、羽翼、足爪与尾尖等关键部位尽量完整保留。图内不放标题、边框和说明文字，标注由图鉴页面统一提供。

下表中的构图用于画面设计。某一幅图里的服饰、场景和姿态只代表这次展示的对象，通用设定以 `species.js` 为准。

| 图鉴条目 | 文件 | 验收要点 |
| --- | --- | --- |
| 龙族与暴风龙 | [25.jpg](../assets/species/25.jpg) | 使用工程保留的四足双翼原图，蓝灰鳞脊和雷暴山巅清晰可辨。 |
| 天使 | [angel.webp](../assets/species/angel.webp) | 炽天使的三对羽翼分别上举、平展和下垂，金环与头发轮廓分离。 |
| 烛芯灵 | [candle-wisp.webp](../assets/species/candle-wisp.webp) | 黄铜提灯内有独眼火灵，灯框未遮住眼睛，火灵与烛芯之间留有空隙。 |
| 钟楼狮鹫 | [belfry-griffin.webp](../assets/species/belfry-griffin.webp) | 鹰喙、栗褐羽翼、前爪、狮身与尾簇清晰，石拱和铜钟交代栖身位置。 |

除保留的暴风龙原图外，上表中天使、烛芯灵与钟楼狮鹫三幅补图均用内置图像生成工具制作，保持原生 1254 × 1254 像素，按 WebP 质量 91 导出，未叠加文字。

## 原图提示词

将以下通用段与对应条目的专用段用一个空格连接，即为该图的完整生成提示词。

```text
Square 1:1 full-bleed single bestiary plate for an original European medieval fantasy Japanese light-novel RPG design book. Precise, slender dark sepia hand-inked contour lines, crisp restrained two- or three-tone cel-shaded color shapes, subtle chalk and paper grain in a hand-painted landscape with soft atmospheric perspective. Authentic mature 2D Japanese fantasy illustration. The one creature is large and clear at thumbnail size. Show the whole subject from head to feet with all defining extremities comfortably inside the frame. No other characters or creatures. No text, lettering, signature, watermark, border, layout, diagram, UI, transparent cutout, vignette, collage, photorealism, plastic 3D finish, or ornate frame.
```

### 天使 · angel.webp

```text
A single primordial seraph, one tall mature adult with a peaceful, dignified face, shoulder-length pale gold hair, and a very thin circular gold halo behind the crown. There are SIX distinct white feathered wings arranged in three symmetrical, visibly separated pairs growing from the back: one pair curves upward above the shoulders, one pair spreads to the sides almost horizontally, the lowest pair curves gently downward in front of the clouds toward the ankles. Give each wing a separate legible contour against a muted blue sky. Full-length draped ivory ecclesiastical vestments over a gold-trimmed pearl breastplate and long blue-grey sleeves, slim dark blue stole, silver sabatons. One hand open in a quiet guiding gesture, the other rests at their side. They stand on a pale stone terrace above a low sea of cream cloud and distant soaring arches. The head, halo, six wings and feet all fit comfortably within the square. Airy calm early morning sunlight. Unarmed, fully dressed, no weapon, no writing or symbols.
```

### 烛芯灵 · candle-wisp.webp

```text
Intimate eye-level close-up of a tiny living candle spirit hovering inside a single old hand-forged brass lantern suspended from a short chain and deep iron hook in the abandoned open cloister of a medieval stone sanctuary at blue hour. Show the entire tarnished four-sided lantern and its top loop from a gentle three-quarter angle. Its antique brass frame and fine curled vents form a clear silhouette. Inside the transparent lantern glass is one bright little rounded amber-gold flame creature, one large expressive dark glossy eye with a single tiny light catch, a flame tuft curling upward above the eye, absolutely no second eye, no arms or legs. The eye faces the viewer through the big clear central pane with no metal bar crossing it. A spent pool of wax and a black wick below it. Its warm glow traces the brass and the wet ivy beside it, contrasting with quiet blue-grey eroded arches, mossed pillars and a broken stone courtyard in soft focus. Magical but modest, curious and alive, no human face, no other fires or lamps.
```

### 钟楼狮鹫 · belfry-griffin.webp

```text
A proud full-grown griffin resting in alert three-quarter profile facing right on the broad flat weathered capstone of a Gothic flying buttress by a medieval bell tower. An unmistakable chestnut-brown feathered eagle head with a pronounced hooked ochre beak, amber hawk eyes and small raised ear tufts. The tawny lion body is crouched low on powerful feline hindquarters, with two forelegs ending in scaled eagle talons gripping the edge, one long lion tail with a brown tuft curving over the stone, and a single pair of large, neatly folded layered russet-feathered eagle wings along the flanks. Coherent natural anatomy with one head and four legs. The silhouette fills most of the square. An open stone belfry arch and a single hanging bronze bell to one side in the middle distance; red-tiled houses, a few slim spires and a haze of hills far below the parapet. Early afternoon sun, breeze lifting neck feathers, pale powder blue sky. No harness, saddle, rider, human figure or statues.
```

## 构图留边

天使和钟楼狮鹫的初稿靠边过紧，使用各自初稿作为输入，分别扩展环境。将下方通用段与相应补充段用一个空格连接。烛芯灵沿用初稿。

```text
This attached illustrated bestiary plate needs ONLY an outpaint to adjust its framing. Make a square, full-bleed illustration with the EXACT same image in the center scaled to 82% of the new width and new height. Enlarge by continuing the scenery on all four outer edges. Keep the creature, immediate surroundings, light and drawing identical, same style, same anatomy, pose, expressions and colors. Step the camera back a little so the subject is surrounded by a generous margin of painted landscape on every side. Zero letters, margins of white, borders or frames.
```

### 天使

```text
Complete the pointed ends of the upper wing flight feathers, and keep blue sky around all six wing tips. Preserve the precise arrangement of three pairs of white wings, the gold halo and the figure down to both feet.
```

### 钟楼狮鹫

```text
Complete the ends of the long chestnut flight feathers behind the haunch on the LEFT. Leave a visible margin of tower stone between the very far left wing tips and the left picture boundary, and a little clear sky above the ear tufts. Preserve the proud pose of the crouching griffin, the curled tufted tail, and the eagle talons.
```

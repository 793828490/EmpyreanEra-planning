using UnityEngine;

namespace Empyrean.Terrain
{
    internal sealed partial class EmpyreanPrototypes
    {
        Color wood, leaves;
        int canopy;

        void Tree()
        {
            // 叶色为盛夏基色，季节和积雪在共用的材质内插值。
            (int bark, int green, int kind) = id switch
            {
                4  => (0x785139, 0x7da852, 3),  // 橡树
                5  => (0x724832, 0x438166, 4),  // 松树
                18 => (0x664039, 0x609949, 5),  // 樱树
                19 => (0x614537, 0x7ca849, 3),  // 枫树
                20 => (0xeee4cd, 0x9fbd58, 3),  // 白桦
                21 => (0x73603b, 0x72ac59, 3),  // 垂柳
                22 => (0x754c36, 0x417f72, 4),  // 冷杉
                23 => (0x684839, 0x508b72, 4),  // 雪松
                24 => (0x795c41, 0xa6bc4b, 3),  // 银杏
                25 => (0xa17b50, 0x7ba544, 4),  // 椰树
                26 => (0x6c5131, 0x477850, 4),  // 柏树
                27 => (0x66503d, 0x97a54b, 3),  // 金合欢
                28 => (0x77513a, 0x84ae49, 5),  // 苹果树
                _  => (0x759443, 0x79a852, 4)   // 青竹
            };
            wood = RGB(bark);
            leaves = RGB(green);
            canopy = kind;
            switch (id)
            {
                case 25: Palm(); break;
                case 29: Bamboo(); break;
                case 5: case 22: case 23: case 26: Conifer(); break;
                default: Broadleaf(); break;
            }
        }

        // 杆轴、分枝出发点与树皮纹理使用相同的折线。
        Vector3 Axis(float t)
        {
            float tilt = id == 25 ? .14f : id == 20 || canopy == 4 ? .014f : .049f;
            float offset = t < .4f ? 2.5f * t : 1 - (t - .4f) * (id == 25 ? .78f : 2.1f);
            return Up * (t * h) + Direction(id * .71f) * (h * tilt * offset);
        }

        void Trunk(float radius, float tipHeight)
        {
            int n = Count(9, 5, 3);
            float knee = lod == 2 ? 0 : .095f;
            var bark = Data(2, .5f);
            if (knee > 0)
                Stem(Axis(-.014f), Axis(knee), radius * 1.54f, radius, n, wood * .87f, bark);
            Stem(Axis(knee), Axis(.4f), radius, radius * .74f, n, wood, bark);
            Stem(Axis(.4f), Axis(tipHeight), radius * .76f, radius * .055f, n, wood * .9f, bark);
            if (lod != 0) return;
            for (int i = 0; i < 6; ++i)
            {
                var d = Direction(i * Circle / 6 + id);
                var root = d * (radius * (1.7f + 1.03f * Noise(i))) - Up * (radius * .26f);
                Stem(Axis(.087f) + d * (radius * .53f), root, radius * .56f, radius * .05f, 5, wood * .79f, bark);
            }
            if (id != 20) return;
            // 白桦树皮上交错的不规则深色横纹。
            for (int i = 0; i < 48; ++i)
            {
                float t = .10f + .61f * Noise(i + 21);
                float r = radius * (t < .4f ? Mathf.Lerp(1, .74f, (t - knee) / (.4f - knee)) :
                                                     Mathf.Lerp(.76f, .055f, (t - .4f) / (tipHeight - .4f)));
                var d = Direction(i * Golden);
                var c = Axis(t) + d * (.93f * r);
                Triangle(c - Side(d) * r * .65f, c + d * r * .17f + Up * (.33f * r),
                         c + Side(d) * r * .8f, RGB(0x735948), bark, d);
            }
        }

        void Broadleaf()
        {
            bool willow = id == 21, birch = id == 20, fan = id == 24, flat = id == 27;
            // 冠幅半径、最下层枝高度、单个叶簇半径和上下厚度，各自以树高为单位。
            (float spread, float baseY, float radius, float depth) = id switch
            {
                4  => (.46f, .51f, .211f, .193f),
                18 => (.52f, .52f, .205f, .16f),
                19 => (.39f, .51f, .177f, .19f),
                20 => (.23f, .47f, .113f, .143f),
                21 => (.43f, .58f, .171f, .18f),
                24 => (.30f, .40f, .150f, .14f),
                27 => (.65f, .76f, .264f, .104f),
                _  => (.51f, .54f, .225f, .185f)
            };
            float trunk = h * (birch ? .014f : fan ? .021f : willow || id == 4 ? .042f : .034f);
            Trunk(trunk, .91f);
            int count = Count(birch || fan ? 11 : 9, birch || fan ? 10 : 9, 5);
            for (int i = 0; i <= count; ++i)
            {
                bool central = i == count;
                int key = 161 * i + id * 17;
                var d = Direction(i * Golden + id * .79f);
                float t = i / (float)count;
                float layer = baseY + (.86f - baseY) * t + (Noise(key + 51) - .5f) * .073f;
                float wide = (spread - radius * .74f) * (1.1f - t * (fan || birch ? .70f : .48f));
                float reach = wide * (.8f + .26f * Noise(key + 14));
                var c = central ? Axis(1 - depth) : Axis(layer) + d * (reach * h);
                float volume = central ? 1.03f : .82f + .31f * Noise(key + 15);
                if (lod == 2) volume *= 1.23f;
                var size = new Vector3(radius, depth, radius * .94f) * (h * volume);
                if (!central)
                {
                    var a = Axis(layer - (flat ? .39f : .25f));
                    var joint = Vector3.Lerp(a, c, .5f) - Up * (h * (flat ? -.042f : .032f));
                    float r = trunk * (.56f - .19f * t);
                    var data = Data(2, Noise(key));
                    if (lod == 2) Stem(a, c, r, 0, 3, wood, data);
                    else
                    {
                        Stem(a, joint, r, r * .61f, Count(5, 3, 3), wood, data);
                        Stem(joint - d * (r * .24f), c, r * .64f, r * .22f, Count(4, 3, 3), wood, data);
                    }
                    for (int j = 0; j < Count(3, 1, 0); ++j)
                    {
                        var twig = Direction(i * Golden + id * .79f + (j - 1) * 1.31f);
                        var end = c + Vector3.Scale(twig * .7f + Up * (.24f + .53f * Noise(key + j)), size);
                        var start = Vector3.Lerp(joint, c, .38f + .21f * j);
                        Stem(start, end, r * .34f, 0, 3, wood * .89f, data);
                        if (lod == 0)
                            Stem(Vector3.Lerp(start, end, .52f), end + (Side(twig) + Up) * (.18f * size.y),
                                 r * .17f, 0, 3, wood, data);
                    }
                }
                var tint = leaves * (.78f + .24f * t + .14f * Noise(key + 12));
                // 物候次序与枝条方位错开，避免冬季只掉落树冠一侧。
                float bud = Mathf.Repeat(i * .238f + id * .43f, 1);
                BroadCrown(c, size, tint, key, bud);
                if (willow) Curtains(c, size, tint, key, bud, central);
                if (id == 28 && lod < 2)
                {
                    for (int k = 0; k < Count(4, 1, 0); ++k)
                    {
                        var p = c + Vector3.Scale(Direction(k * 2.4f + i) * .72f - .61f * Up, size);
                        Cluster(p, Vector3.one * .113f, Count(5, 4, 3), 1, RGB(0xe34b2c),
                                Data(1, Noise(key + k), 2), key + k);
                    }
                }
            }
        }

        void BroadCrown(Vector3 c, Vector3 size, Color tint, int key, float bud)
        {
            bool willow = id == 21;
            // 同一枝簇的叶片共用季节种子，避免冬天落叶后细叶悬空。
            int inner = canopy == 5 && lod == 0 ? 3 : canopy;
            float body = lod == 0 ? .85f : 1.04f;
            if (willow && lod == 0) size.y *= .73f;
            Cluster(c, size * body, Count(8, 6, 4), Count(2, 2, 1), tint * (lod == 0 ? .82f : 1),
                    Data(inner, bud), key, .24f, .53f);
            int count = Count(willow ? 23 : canopy == 5 ? 29 : 24, 5, 0);
            for (int j = 0; j < count; ++j)
            {
                float y = (j + .5f) / count * 1.92f - .92f;
                var outward = Direction(j * Golden + key) * Mathf.Sqrt(1 - y * y) + Up * y;
                var u = Side(outward);
                var v = Vector3.Cross(outward, u);
                var center = c + Vector3.Scale(outward * (.69f + .18f * Noise(key + j)), size);
                int petals = Count(canopy == 5 || willow ? 4 : 6, 3, 0);
                var shade = tint * (.97f + .25f * y + .16f * (Noise(key + j + 47) - .5f));
                for (int k = 0; k < petals; ++k)
                {
                    int seed = key + j * 17 + k;
                    float a = k * Circle / petals + seed * .027f + (Noise(seed + 41) - .5f) * .24f;
                    var tangent = u * Mathf.Cos(a) + v * Mathf.Sin(a);
                    var normal = (outward + .4f * Up + .51f * tangent).normalized;
                    float len = size.x * (.27f + Noise(seed) * .16f) * (lod == 1 ? 1.41f : 1);
                    float width = id == 24 ? .39f : willow ? .185f : .32f;
                    var to = center + (outward * (.44f + .21f * Noise(seed + 7)) + tangent - Up * .21f) * len;
                    var side = Vector3.Cross(tangent, outward) * (width * len);
                    Leaf(center, to, side, shade, Data(inner, bud, 1), normal);
                }
                if (canopy == 5 && lod == 0 && j % 5 != 1)
                {
                    // 一簇四至六朵，用同一张花片的着色器轮廓替代逐瓣网格，夏季花片转作绿叶。
                    int flowers = 4 + Mathf.FloorToInt(Noise(key + j + 43) * 2.99f);
                    for (int k = 0; k < flowers; ++k)
                    {
                        int seed = key + j * 37 + k;
                        float a = k * Golden + seed * .17f;
                        var d = u * Mathf.Cos(a) + v * Mathf.Sin(a);
                        var side = Vector3.Cross(d, outward);
                        float r = size.x * (.080f + .062f * Noise(seed + 78));
                        var p = center + (outward * (.115f + .145f * Noise(seed + 9)) +
                                d * (.128f * Mathf.Sqrt(k))) * size.x;
                        var axis = (d + outward * (.68f * Noise(seed + 28) - .34f)).normalized;
                        var color = shade * (.81f + .36f * Noise(seed + 19));
                        Leaf(p - axis * r, p + axis * r, side * r, color, Data(5, bud, 4),
                             outward + axis * .6f + Up * .39f, 1, .085f);
                    }
                }
            }
        }

        void Curtains(Vector3 c, Vector3 size, Color tint, int key, float bud, bool central)
        {
            // 主束沿弧线分为上、中、下三段，近景由材质把每束细分为长度不一的柳丝。
            int count = Count(21, 8, 4);
            for (int k = 0; k < count; ++k)
            {
                int seed = key + k;
                var d = Direction(k * Circle / count + key);
                var a = c + Vector3.Scale(d * .41f + Up * (.51f + .14f * Noise(seed + 12)), size);
                float length = Mathf.Min(a.y - h * .105f, h * (.28f + .33f * Noise(seed + 64)));
                if (central) length *= .68f;
                var b = a + d * (size.x * .64f) - Up * (.22f * length);
                var tip = b + (d * (Noise(seed) - .38f) + Side(d) * .21f) * (size.x * .45f) - Up * (.78f * length);
                var width = Side(d) * (size.x * (lod == 0 ? .157f : .23f));
                var color = tint * (.74f + .39f * Noise(seed + 23));
                if (lod == 0)
                {
                    var data = Data(3, bud, 5);
                    var mid = Vector3.Lerp(b, tip, .47f) + d * (size.x * .13f);
                    int start = points.Count;
                    Point(a - width, d + Up, color * 1.13f, data);
                    Point(a + width, d + Up, color * 1.13f, data, 1);
                    Point(b - width * 1.14f, d + Up * .34f, color, data, 0, .22f);
                    Point(b + width * 1.14f, d + Up * .34f, color, data, 1, .22f);
                    Point(mid - width, d, color * .87f, data, 0, .59f);
                    Point(mid + width, d, color * .87f, data, 1, .59f);
                    Point(tip - width * .76f, d, color, data, 0, 1);
                    Point(tip + width * .76f, d, color, data, 1, 1);
                    for (int i = start; i < start + 6; i += 2) Panel(i, i + 2, i + 1, i + 3);
                    for (int i = 0; i < 2; ++i)
                    {
                        var p = Vector3.Lerp(b, mid, .9f * Noise(seed + i));
                        var end = p + width * (i == 0 ? -.9f : 1.1f) + d * (.15f * size.x) - Up * (.23f * length);
                        Leaf(p, end, width * .24f, color * 1.13f, Data(3, bud, 1), d + Up * .42f);
                    }
                }
                else if (lod == 1)
                {
                    Leaf(a, b, width, color, Data(3, bud), d + Up);
                    Leaf(b, tip, width, color, Data(3, bud), d, .08f);
                }
                else Triangle(a - width, a + width, tip, color, Data(3, bud), d);
            }
        }

        void Conifer()
        {
            bool pine = id == 5, cedar = id == 23, cypress = id == 26;
            Trunk(h * (cypress ? .014f : .026f), .98f);
            int layers = Count(7, 5, 3);
            for (int i = 0; i < layers; ++i)
            {
                float t = i / (layers - 1f);
                float y = Mathf.Lerp(pine ? .39f : cypress ? .18f : .26f, .94f, t);
                float radius = h * (pine ? .26f : cedar ? .30f : cypress ? .083f : .20f);
                radius *= (cypress ? .85f + .17f * Mathf.Sin(t * Mathf.PI) - Mathf.Pow(t, 3) * .55f :
                                     1 - t * (pine ? .60f : .79f));
                var center = Axis(y) + Direction(i * Golden) * (radius * (cypress ? .02f : .068f));
                var color = leaves * (.79f + .29f * t);
                if (cypress || pine)
                {
                    Cluster(center, new Vector3(radius * (pine ? .79f : .93f), h * (cypress ? .17f : .106f), radius * (pine ? .79f : .93f)),
                        Count(8, 6, 4), Count(2, 2, 1), color, Data(4, Noise(i)), i, .19f, .56f);
                }
                else
                {
                    // 冷杉尖塔更紧，雪松枝层向两侧伸展。
                    float length = Mathf.Max(radius * (cedar ? .47f : 1.04f), h * Mathf.Min(.21f, 1 - y));
                    var top = center + Up * length;
                    Stem(center, top, radius * .83f, 0, Count(8, 6, 5), color, Data(4, Noise(i)));
                    Stem(center - Up * (.044f * h), center, 0, radius * .83f, Count(8, 6, 5),
                         color * .71f, Data(4, Noise(i)));
                }
                int count = Count(9, 6, 0);
                for (int j = 0; j < count; ++j)
                {
                    int seed = i * 57 + j;
                    var d = Direction(j * Circle / count + i * Golden);
                    float rise = cypress ? .26f : pine ? .45f : cedar ? .36f : .61f;
                    var basePoint = center + d * (.25f * radius) + Up * (rise * radius);
                    var tip = center + d * ((.87f + .42f * Noise(seed)) * radius) +
                              Up * (radius * (cypress ? .91f : pine ? .23f : cedar ? -.065f : -.30f));
                    var data = Data(4, Noise(seed));
                    var branchTint = color * (.79f + .37f * Noise(seed + 33));
                    if (lod == 0 && !cypress)
                        Stem(center - Up * (.024f * h), tip, .008f * h, 0, 3, wood, Data(2, Noise(seed)));
                    Leaf(basePoint, tip, Side(d) * (.35f * radius), branchTint, data, d + Up, .13f);
                    if (lod != 0) continue;
                    for (int k = 0; k < 6; ++k)
                    {
                        float f = k / 7f;
                        var p = Vector3.Lerp(basePoint, tip, f);
                        var side = Side(d) * (k % 2 == 0 ? -1 : 1);
                        var q = p + (side * (.31f - .16f * f) + d * .16f + Up * (cypress ? .6f : pine ? .26f : -.04f)) * radius;
                        Leaf(p, q, (d - side) * (radius * .084f), branchTint * 1.11f,
                             Data(4, Noise(seed + k), 1), side + Up);
                    }
                }
            }
        }

        void Palm()
        {
            Trunk(h * .028f, .89f);
            if (lod == 0)
                for (int i = 0; i < 14; ++i)
                {
                    float t = .1f + i * .054f;
                    float radius = h * .028f * (t < .4f ? 1.2f - t : .83f - (t - .4f) * 1.35f);
                    Stem(Axis(t), Axis(t + .018f), radius * .95f, radius * 1.09f, 9,
                         wood * (i % 3 == 0 ? .69f : .82f), Data(2, .5f));
                }
            var c = Axis(.86f);
            int count = Count(13, 10, 8);
            for (int i = 0; i < count; ++i)
            {
                var d = Direction(i * Golden);
                float t = i / (count - 1f);
                var mid = c + (d * (.19f - .08f * t) + Up * (.032f + t * .11f)) * h;
                var tip = c + (d * (.34f - .10f * t) + Up * (t * .36f - .22f)) * h;
                var side = Side(d) * (.063f * h);
                var tint = leaves * (.73f + t * .36f);
                var data = Data(4, Noise(i));
                Leaf(c, mid, side * .21f, tint, data, Up - d * .45f, 4.1f);
                Triangle(mid - side * .86f, mid + side * .86f, tip, tint, data, d + Up);
                int n = Count(18, 5, 0);
                for (int j = 0; j < n; ++j)
                {
                    float f = j / (float)n;
                    var a = f < .5f ? Vector3.Lerp(c, mid, f * 2) : Vector3.Lerp(mid, tip, f * 2 - 1);
                    var b = a + (side * (j % 2 == 0 ? 1 : -1) + d * (.055f * h)) * (1.41f - f) - Up * (.063f * h);
                    Leaf(a, b, (d - Up * f) * (.022f * h), tint * (1 + .17f * Noise(i + j)),
                         Data(4, Noise(i * 41 + j), 1), d * .54f + Up);
                }
            }
            if (lod == 0)
                for (int i = 0; i < 6; ++i)
                    Cluster(c + (Direction(i * Golden) - Up) * (.027f * h), Vector3.one * (.018f * h),
                            5, 2, RGB(0xb99b47), Data(2, Noise(i)), i);
        }

        void Bamboo()
        {
            int stalks = Count(6, 5, 4), joints = Count(10, 6, 3);
            for (int i = 0; i < stalks; ++i)
            {
                var d = Direction(i * Golden);
                var basePoint = i == 0 ? Vector3.zero : d * (.075f * h);
                var tip = basePoint + (i == 0 ? Up : d * (.08f + .11f * Noise(i + 3)) +
                          Up * (.72f + .24f * Noise(i + 66))) * h;
                float width = h * (lod == 0 ? .0104f : .013f);
                for (int j = 0; j < joints; ++j)
                {
                    float t = j / (float)joints;
                    var start = Vector3.Lerp(basePoint, tip, t);
                    var end = Vector3.Lerp(basePoint, tip, (j + 1f) / joints);
                    float r = width * (1 - t * .63f);
                    int seed = i * 29 + j;
                    var data = Data(2, Noise(seed));
                    Stem(start, end, r, r * .96f, Count(6, 4, 3), wood, data);
                    if (lod == 0)
                        Stem(start, Vector3.Lerp(start, end, .082f), r * 1.16f, r * 1.12f, 6,
                             wood * 1.36f, data);
                    if (t < .34f) continue;
                    var outDir = Direction(seed * Golden);
                    var outer = start + (outDir + Up * .58f) * (h * (.09f + .07f * Noise(seed)));
                    if (lod < 2) Stem(start, outer, r * .47f, 0, 3, wood, data);
                    int count = Count(11, 5, 2);
                    for (int k = 0; k < count; ++k)
                    {
                        var a = Vector3.Lerp(start, outer, k / (float)count);
                        var v = outDir + Side(outDir) * (k % 2 == 0 ? -.96f : .96f) - Up * Noise(seed + k);
                        var color = leaves * (.88f + .31f * Noise(seed + k * 11));
                        Leaf(a, a + v * (.089f * h), Side(v) * (lod == 0 ? .011f : .024f) * h,
                             color, Data(4, Noise(seed + k), 1), Up + v * .29f);
                    }
                }
            }
        }
    }
}

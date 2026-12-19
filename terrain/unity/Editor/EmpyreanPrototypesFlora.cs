using UnityEngine;

namespace Empyrean.Terrain
{
    internal sealed partial class EmpyreanPrototypes
    {
        void Grass()
        {
            if (id == 8) { Fern(); return; }
            if (id == 9) { Clover(); return; }
            bool plume = id == 1 || id == 7 || id == 11;
            (int color, float width, float spread) = id switch
            {
                1 => (0x9ba953, .021f, .34f),
                6 => (0x72a9ad, .018f, .35f),
                7 => (0x99aa66, .026f, .58f),
                10 => (0xa0b746, .036f, .30f),
                11 => (0xb4ad58, .017f, .26f),
                _ => (0x88b855, .031f, .37f)
            };
            int count = Count(id == 6 || id == 7 ? 40 : 23, 13, 5);
            float length = h * (plume ? .65f : 1);
            for (int i = 0; i < count; ++i)
            {
                float t = Mathf.Sqrt(i / (float)count);
                var radial = Direction(i * Golden + Noise(i + 254) * .5f);
                var root = radial * (t * spread * (id == 0 ? .71f : .3f));
                var outward = radial * (spread * (.22f + .71f * t) * (.78f + .35f * Noise(13 + i)));
                float y = length * (.73f + .3f * Noise(i) - t * t * (id == 10 ? .58f : .34f));
                var mid = root + outward * .32f + Up * (.58f * y + .041f * length);
                var tip = root + outward + Up * y;
                var w = Side(radial) * (width * (.79f + .45f * Noise(i + 44)) * (lod == 0 ? 1 : lod == 1 ? 1.7f : 2.6f));
                var tint = RGB(color) * (.82f + .32f * Noise(i + 37));
                var data = Data(0, Noise(i));
                var normal = radial * .42f + Up;
                if (lod > 0)
                {
                    Triangle(root - w, root + w, tip, tint, data, normal);
                    continue;
                }
                int a = Point(root - w, normal, tint * .48f, data);
                int b = Point(root + w, normal, tint * .48f, data);
                int c = Point(mid - w * .74f, normal, tint, data);
                int d = Point(mid + w * .74f, normal, tint, data);
                int e = Point(tip, Up, tint * 1.19f, data);
                Panel(a, c, b, d);
                Face(c, e, d);
            }
            if (plume) Plumes();
        }

        void Plumes()
        {
            bool fluffy = id == 7, wheat = id == 11;
            var seedColor = RGB(fluffy ? 0xffefd0 : wheat ? 0xe1ae4c : 0xc69a62);
            int stems = Count(fluffy ? 5 : 7, 4, 2);
            for (int i = 0; i < stems; ++i)
            {
                var d = Direction(i * Golden);
                var root = d * (i == 0 ? 0 : .11f);
                var p = root + d * (.11f * h) + Up * (h * (.72f - .13f * Noise(i + 56)));
                var top = p + (d * (fluffy ? .15f : .065f) + Up * .29f) * h;
                var data = Data(0, Noise(i));
                Stem(root, p, .012f, .009f, 3, RGB(0xa9ad55), data);
                float r = fluffy ? .068f : wheat ? .025f : .036f;
                Stem(p, top, r, 0, Count(5, 4, 3), seedColor, data);
                int whiskers = Count(fluffy ? 31 : 17, 6, 0);
                for (int k = 0; k < whiskers; ++k)
                {
                    float t = k / (float)whiskers;
                    var radial = Direction(k * Golden);
                    var a = Vector3.Lerp(p, top, t);
                    var b = a + radial * (r * (1.9f - t)) + (top - p) * (.34f - .21f * t);
                    var color = seedColor * (.88f + .21f * Noise(i * 31 + k));
                    Leaf(a, b, Side(radial) * (r * .72f), color, Data(0, Noise(i + k), 1), Up + radial);
                    if (wheat && lod == 0)
                        Triangle(b, b + Side(radial) * .003f, b + Up * .08f, color, data, radial);
                }
            }
        }

        void Fern()
        {
            int fans = Count(11, 7, 5);
            for (int i = 0; i < fans; ++i)
            {
                var d = Direction(i * Golden);
                float t = i / (float)fans;
                var mid = d * (.38f * h * (.46f + t)) + Up * (h * (.7f - .27f * t));
                var tip = d * (h * (.24f + .84f * t)) + Up * (h * (.97f - .77f * t));
                var tint = RGB(0x51965b) * (.83f + .35f * Noise(i));
                var data = Data(0, Noise(i));
                if (lod == 2)
                {
                    Leaf(Vector3.zero, tip, Side(d) * .134f, tint, Data(0, Noise(i), 1), Up);
                    continue;
                }
                var vein = Side(d) * (lod == 0 ? .008f : .026f);
                Leaf(Vector3.zero, mid, vein, tint, data, Up);
                Leaf(mid, tip, vein, tint, data, Up, .12f);
                int count = Count(16, 7, 0);
                for (int k = 0; k < count; ++k)
                {
                    float s = .16f + k / (float)count * .8f;
                    var p = s < .5f ? Vector3.Lerp(Vector3.zero, mid, 2 * s) : Vector3.Lerp(mid, tip, 2 * s - 1);
                    var lateral = Side(d) * (k % 2 == 0 ? -1 : 1);
                    var end = p + lateral * (.21f - .18f * s) + d * .081f + Up * (.08f - .096f * s);
                    var width = (d + Up * (.86f - s)) * (lod == 0 ? .035f : .063f);
                    Leaf(p, end, width, tint * (1 + s * .13f), Data(0, Noise(k + i), 1), Up + lateral * .3f);
                }
            }
        }

        void Clover()
        {
            int count = Count(14, 8, 4);
            for (int i = 0; i < count; ++i)
            {
                var d = Direction(i * Golden);
                var root = d * (.21f * Mathf.Sqrt(i / (float)count));
                var tip = root + d * .026f + Up * (h * (.47f + .47f * Noise(i)));
                var tint = RGB(0x75a356) * (.84f + .33f * Noise(i + 71));
                Triangle(root - Side(d) * .006f, root + Side(d) * .006f, tip, tint, Data(0, Noise(i)), d);
                for (int j = 0; j < 3; ++j)
                {
                    var radial = Direction(j * Circle / 3 + i);
                    var to = tip + radial * (.076f + lod * .014f) + Up * (.012f + .026f * Noise(i + j));
                    Leaf(tip, to, Side(radial) * (.043f + .009f * lod), tint, Data(0, Noise(i + j), 1),
                         Up + radial * .33f);
                }
            }
        }

        void Flowers()
        {
            bool sunflower = id == 13, lavender = id == 3;
            int count = sunflower ? Count(2, 2, 1) : Count(lavender ? 8 : 5, 3, 2);
            for (int i = 0; i < count; ++i)
            {
                float size = i == 0 ? 1 : .67f + Noise(i * 19) * .25f;
                var radial = Direction(i * Golden + .5f);
                var root = radial * (i == 0 ? 0 : sunflower ? .21f : .105f);
                float spread = sunflower ? .23f : lavender ? .135f : .126f;
                var top = root + radial * (i == 0 ? .017f : spread) + Up * (h * size * (lavender ? .7f : .88f));
                var stalk = RGB(lavender ? 0x75927a : 0x6a9e42);
                var data = Data(0, Noise(i));
                float width = sunflower ? .022f : .008f;
                if (lod == 2)
                    Triangle(root - Side(radial) * width * 2, root + Side(radial) * width * 2, top, stalk, data, radial);
                else Stem(root, top, width * 1.26f, width * .8f, Count(4, 3, 3), stalk, data);
                int leaves = Count(sunflower ? 8 : 5, 2, 0);
                for (int k = 0; k < leaves; ++k)
                {
                    float s = (k + 1f) / (leaves + 2);
                    var p = Vector3.Lerp(root, top, s);
                    var d = Direction((k + i) * Golden);
                    var v = d * (sunflower ? .28f : .106f) + Up * (id == 15 ? .17f : .092f);
                    float r = sunflower ? .087f : lavender || id == 17 ? .015f : .033f;
                    Leaf(p, p + v, Side(d) * r, stalk * 1.15f, Data(0, Noise(k + i * 17), 1), Up + d * .4f);
                }
                if (lavender) Lavender(top, radial, i);
                else if (id == 14) Bluebell(root, top, radial, i);
                else Blossom(top, radial, i, size);
            }
        }

        void Lavender(Vector3 p, Vector3 d, int key)
        {
            var tip = p + d * .045f + Up * .21f;
            var tint = RGB(0xa584dd);
            var data = Data(1, Noise(key));
            Stem(p, tip, .024f, .009f, Count(5, 4, 3), tint, data);
            int count = Count(12, 5, 0);
            for (int i = 0; i < count; ++i)
            {
                float t = i / (float)count;
                var r = Direction(i * Golden + key);
                var a = Vector3.Lerp(p, tip, t);
                var b = a + r * (.056f - .028f * t) + Up * .055f;
                Leaf(a, b, Side(r) * .021f, tint * (.86f + .32f * t), Data(1, Noise(key), 1), Up + r);
            }
        }

        void Bluebell(Vector3 root, Vector3 p, Vector3 d, int key)
        {
            for (int j = 0; j < Count(3, 2, 1); ++j)
            {
                var r = j == 0 ? d : Direction(j * Golden + key);
                var bend = Vector3.Lerp(p, root, .16f * j);
                var a = bend + r * .076f + Up * .024f;
                Stem(bend, a, .006f, .004f, 3, RGB(0x80a855), Data(0, Noise(key)));
                var edge = a - Up * .082f + r * .032f;
                var tint = RGB(0x8c94ed) * (.93f + .18f * Noise(key + j));
                var data = Data(1, Noise(key + j));
                Stem(a, edge, .012f, .046f, Count(7, 5, 3), tint, data);
                if (lod != 0) continue;
                for (int k = 0; k < 7; ++k)
                {
                    var v = Direction(k * Circle / 7);
                    Leaf(edge + v * .028f, edge + v * .069f - Up * .025f, Side(v) * .024f,
                         tint * 1.18f, Data(1, Noise(key + j), 1), v - Up);
                }
            }
        }

        void Blossom(Vector3 center, Vector3 d, int key, float scale)
        {
            // 花瓣数、半径、心盘大小、瓣宽和杯形高度决定花型。
            (int rgb, int count, float size, float disk, float width, float cup) = id switch
            {
                2  => (0xfff8e6, 12, .082f, .27f, .18f, .13f),
                12 => (0xf55747, 5,  .099f, .22f, .52f, .54f),
                13 => (0xffc62b, 18, .226f, .45f, .15f, .12f),
                15 => (0xf187a0, 7,  .060f, .19f, .52f, 1.85f),
                16 => (0xffe8bc, 6,  .138f, .15f, .31f, .25f),
                _  => (0xf48ac7, 9,  .100f, .26f, .31f, .16f)
            };
            bool sunflower = id == 13, cupFlower = id == 15;
            int n = lod == 0 ? count : Mathf.Max(4, count - lod * 4);
            float radius = size * (.8f + .2f * scale) * (1 + lod * .12f);
            var normal = sunflower ? (Up * .52f + Direction(key * 1.43f - 2.14f)).normalized : (Up + d * .43f).normalized;
            var u = Side(normal);
            var v = Vector3.Cross(normal, u);
            var data = Data(1, Noise(key + 78));
            var tint = RGB(rgb) * (.93f + Noise(key * 13) * .12f);
            for (int j = 0; j < n; ++j)
            {
                float angle = j * Circle / n;
                var r = u * Mathf.Cos(angle) + v * Mathf.Sin(angle);
                var right = Vector3.Cross(normal, r);
                var a = center + r * (radius * disk * .37f);
                var b = center + r * (radius * (cupFlower ? .8f : 1)) +
                        normal * ((cup + .15f * Noise(j + key)) * radius);
                var side = right * (radius * width * (1 + lod * .24f));
                var color = tint * (.87f + .23f * Noise(j * 31 + key));
                if (lod == 2)
                {
                    Triangle(a, b - side, b + side, color, data, normal);
                    continue;
                }
                if (cupFlower || id == 12 || id == 16)
                {
                    var mid = Vector3.Lerp(a, b, .52f) + r * (.43f * radius) + normal * (.19f * radius);
                    Leaf(a, mid, side * .48f, color, data, r + normal, 2.12f);
                    if (id == 16) Triangle(mid - side, b, mid + side, color * 1.1f, data, normal);
                    else Leaf(mid, b, side, color * 1.12f, data, r, .56f);
                }
                else
                {
                    Leaf(a, b, side, color, Data(1, data.y, 1), normal + r * .27f);
                }
            }
            if (cupFlower) return;
            var core = RGB(sunflower ? 0x6e3e29 : id == 12 ? 0x49253b : 0xf9b62c);
            float inner = radius * disk;
            int sides = Count(10, 6, 4);
            var tip = center + normal * inner * .57f;
            for (int i = 0; i < sides; ++i)
            {
                float a = i * Circle / sides, b = (i + 1) * Circle / sides;
                var p = center + (u * Mathf.Cos(a) + v * Mathf.Sin(a)) * inner;
                var q = center + (u * Mathf.Cos(b) + v * Mathf.Sin(b)) * inner;
                Triangle(p, q, tip, core * (.94f + .17f * Noise(i)), data, normal);
                if (id == 16 && lod == 0)
                    Stem(p, p + normal * .064f, .004f, .002f, 3, RGB(0xce7339), data);
            }
        }
    }
}

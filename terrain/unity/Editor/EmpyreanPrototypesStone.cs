using UnityEngine;

namespace Empyrean.Terrain
{
    internal sealed partial class EmpyreanPrototypes
    {
        void Stone()
        {
            switch (id)
            {
                case 30: // 花岗岩的主岩体与沿裂隙剥落的副岩
                    Block(Vector3.zero, h, 3.23f, 2.59f, 8, 11, .34f, .39f, RGB(0xa8a4a6));
                    Block(new Vector3(2.42f, 0, -.69f), h * .55f, 1.43f, 1.81f, 7, 18, .36f, .46f, RGB(0x949299));
                    if (lod < 2) Block(new Vector3(-1.48f, 0, -1.88f), h * .24f, 1.19f, .92f, 6, 71, .42f, .44f, RGB(0x928e91));
                    break;
                case 31: case 33: case 36: Layers(); break;
                case 32: case 35: case 37: Crystals(); break;
                case 34: case 38: case 40: Rounded(); break;
                case 39:
                    Block(Vector3.zero, h, 1.85f, 1.47f, 5, 36, .18f, .19f, RGB(0xe1dad1));
                    Block(new Vector3(-1.16f, 0, -.64f), h * .47f, .96f, .93f, 5, 39, .21f, .16f, RGB(0xc5bbb2));
                    break;
                case 41:
                    // 火山熔岩原型在密集不规则网格上直接塑出浅凹，远处合并为较粗的暗红岩块。
                    Lava(Vector3.zero, new Vector3(2.26f, h, 1.77f), 81);
                    Lava(new Vector3(1.66f, 0, -.51f), new Vector3(1.15f, 1.71f, 1.47f), 21);
                    break;
            }
        }

        void Rounded()
        {
            int pieces = id == 34 ? Count(4, 3, 2) : id == 38 ? Count(3, 2, 2) : Count(22, 11, 5);
            var tint = RGB(id == 34 ? 0x9ba5a2 : id == 38 ? 0x85836a : 0xab9887);
            for (int i = 0; i < pieces; ++i)
            {
                float scale = i == 0 ? 1 : .29f + .47f * Noise(i + 21);
                var d = Direction(i * Golden - .54f);
                float r = i == 0 ? 0 : id == 40 ? (.54f + 1.51f * Noise(i + 46)) : id == 38 ? 1.14f : 1.52f;
                float radius = id == 40 ? .73f : id == 38 ? 1.05f : 1.23f;
                var size = new Vector3(radius, .61f, radius * (.51f + .33f * Noise(i + 15))) * (h * scale);
                var c = d * (h * r) + Up * (h * scale * .39f);
                var color = tint * (.75f + .39f * Noise(i + 13));
                Cluster(c, size, id == 40 ? Count(6, 5, 4) : Count(12, 8, 5),
                        id == 40 ? Count(2, 1, 1) : Count(5, 3, 2), color, Data(6, Noise(i)),
                        i * 19, id == 40 ? .33f : id == 38 ? .16f : .035f);
            }
        }

        void Layers()
        {
            bool limestone = id == 31, slate = id == 36;
            int layers = limestone ? 3 : slate ? 5 : 4;
            int count = lod == 2 ? 2 : layers;
            var tint = RGB(limestone ? 0xc7c2b0 : slate ? 0x758796 : 0xd39361);
            for (int i = 0; i < count; ++i)
            {
                float t = i / (float)count;
                float width = (slate ? 1.36f : limestone ? 1.69f : 2.33f) * (1 - t * .28f);
                var c = Up * (h * t) + Direction(i * Golden) * (width * (slate ? .15f : .064f));
                var color = tint * (.85f + .19f * Noise(i) + .08f * t);
                Block(c, h * (1.24f / count), width, width * (slate ? .62f : .79f),
                      limestone ? 6 : 8, 12 + i * 11, slate ? .29f : .18f, slate ? .19f : .29f, color);
            }
        }

        void Crystals()
        {
            bool basalt = id == 32, quartz = id == 37;
            int count = basalt ? Count(8, 7, 4) : quartz ? Count(10, 6, 4) : Count(6, 4, 2);
            var color = RGB(basalt ? 0x64687a : quartz ? 0xb9dce5 : 0x3f3a54);
            for (int i = 0; i < count; ++i)
            {
                var d = Direction(basalt ? i * Circle / 7 : i * Golden);
                float ratio = i == 0 ? 1 : .28f + .58f * Noise(i);
                float radius = h * (basalt ? .158f : quartz ? .112f : .206f) * (i == 0 ? 1.23f : .79f + .31f * Noise(i + 42));
                var center = i == 0 ? Vector3.zero : d * radius * (basalt ? 1.88f : 1.63f);
                var tilt = i == 0 ? Vector3.zero : d * h * ratio * (basalt ? .047f : quartz ? .33f : .54f);
                Block(center, h * ratio, radius, radius * (id == 35 ? .62f : 1), quartz || basalt ? 6 : 5,
                      i * 7, basalt ? .057f : .12f, basalt ? .074f : .31f,
                      color * (.87f + .25f * Noise(i + 56)), tilt, !basalt);
            }
        }

        // 环绕足端、肩部与台面的棱面。晶簇与柱岩共享几何结构，区别在倾角、断口和尖端。
        void Block(Vector3 ground, float height, float rx, float rz, int sides, int key, float rough,
                   float bevel, Color tint, Vector3 lean = default, bool sharp = false)
        {
            int n = Count(sides, Mathf.Max(4, sides - 1), Mathf.Max(3, sides - 3));
            var bottom = new Vector3[n];
            var edge = new Vector3[n];
            var cap = new Vector3[n];
            var top = ground + lean + Up * height;
            var basePoint = ground - Up * (height * .077f);
            var slope = Direction(key) * (rough * height * .53f);
            float spin = id == 32 ? 0 : Noise(key + 11);
            for (int i = 0; i < n; ++i)
            {
                var d = Direction(i * Circle / n + spin);
                var xz = new Vector3(d.x * rx, 0, d.z * rz) * (1 + rough * (Noise(key + i) - .5f));
                float tilt = Vector3.Dot(slope, d);
                bottom[i] = basePoint + xz * (1 + rough * (.45f - Noise(i + 63)));
                edge[i] = Vector3.Lerp(ground, top, 1 - bevel) + xz + Up * tilt;
                cap[i] = top + xz * (1 - bevel * (1.02f + .57f * Noise(key + i * 47))) +
                         Up * (tilt + height * rough * (Noise(i + 17) - .5f) * .25f);
            }
            var data = Data(6, Noise(key));
            bool chamfer = !sharp && lod != 2;
            for (int i = 0; i < n; ++i)
            {
                int j = (i + 1) % n;
                var shade = tint * (.84f + .22f * Noise(key + 27 * i));
                var a = bottom[i];
                var b = sharp || chamfer ? edge[i] : cap[i];
                var c = bottom[j];
                var d = sharp || chamfer ? edge[j] : cap[j];
                var normal = Vector3.Cross(b - a, c - a);
                int p = Point(a, normal, shade * .66f, data);
                int q = Point(b, normal, shade, data);
                int r = Point(c, normal, shade * .66f, data);
                int s = Point(d, normal, shade, data);
                Panel(p, q, r, s);
                if (chamfer)
                {
                    Triangle(b, cap[i], d, tint * .96f, data);
                    Triangle(d, cap[i], cap[j], tint, data);
                }
                var peak = sharp ? shade * 1.22f : tint * 1.06f;
                Triangle(sharp ? b : cap[i], top, sharp ? d : cap[j], peak, data);
                Triangle(a, c, basePoint, shade * .61f, data);
            }
        }

        void Lava(Vector3 c, Vector3 size, int key)
        {
            int sides = Count(24, 12, 6), rings = Count(10, 5, 2);
            var color = RGB(0x81504a);
            var data = Data(6, Noise(key));
            int top = Point(c + Up * size.y, Up, color, data);
            int first = points.Count;
            for (int j = 0; j < rings; ++j)
            {
                float t = j / (float)rings;
                for (int i = 0; i < sides; ++i)
                {
                    int index = key + j * sides + i;
                    var d = Direction((i + .19f * j) * Circle / sides);
                    float grain = Noise(index);
                    float pit = grain > .86f ? .13f : 0;
                    float radius = (.92f + .16f * grain) * Mathf.Sqrt(1 - t * t) - pit;
                    var local = d * radius + Up * (t + .081f * (Noise(index + 151) - .5f) - .05f - pit * t);
                    var normal = d * radius + Up * t;
                    Point(c + Vector3.Scale(local, size), normal, color * (.73f + .41f * grain - pit * 5), data);
                    int a = first + j * sides + i, b = first + j * sides + (i + 1) % sides;
                    if (j > 0) Panel(a - sides, a, b - sides, b);
                    if (j == rings - 1) Face(a, top, b);
                }
            }
        }
    }
}

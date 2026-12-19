using System.Collections.Generic;
using UnityEditor;
using UnityEngine;

namespace Empyrean.Terrain
{
    /// <summary>每个品种只生成一套共享的多级模型。顶点色的 Alpha 用于控制风摆。</summary>
    internal sealed partial class EmpyreanPrototypes
    {
        public static readonly string[] Names = {
            "meadow", "reed", "daisy", "lavender", "oak", "pine",
            "fescue", "pampas", "fern", "clover", "sedge", "rye",
            "poppy", "sunflower", "bluebell", "tulip", "lily", "cosmos",
            "cherry", "maple", "birch", "willow", "fir", "cedar",
            "ginkgo", "palm", "cypress", "acacia", "apple", "bamboo",
            "granite", "limestone", "basalt", "sandstone", "pebble", "obsidian",
            "slate", "quartz", "mossrock", "marble", "gravel", "lava"
        };
        static readonly float[] Heights = {
            .45f,1.65f,.38f,.68f,8,10,.34f,1.85f,.72f,.18f,.52f,.96f,
            .61f,1.52f,.49f,.44f,.83f,.78f,6,8,11,7,13,12,10,9,9,6,4,7,
            3.8f,1.7f,5.5f,2.4f,.23f,1.25f,.62f,1.85f,1.08f,2.05f,.37f,2.8f
        };
        static readonly Vector3[] Limits =
        {
            new Vector3(12, 32, 65), new Vector3(20, 55, 110),
            new Vector3(15, 35, 70), new Vector3(15, 40, 80),
            new Vector3(65, 180, 520), new Vector3(75, 200, 580)
        };

        public static EmpyreanPlantLibrary Create(string folder, string[] names, Material wind)
        {
            var library = ScriptableObject.CreateInstance<EmpyreanPlantLibrary>();
            library.species = new EmpyreanPlantLibrary.Species[names.Length];
            var path = folder + "/Plants.asset";
            AssetDatabase.CreateAsset(library, path);
            for (int i = 0; i < names.Length; ++i)
            {
                var models = new Mesh[3];
                for (int lod = 0; lod < models.Length; ++lod)
                {
                    var model = new EmpyreanPrototypes(i, lod).Build();
                    model.name = names[i] + "_LOD" + lod;
                    AssetDatabase.AddObjectToAsset(model, library);
                    models[lod] = model;
                }
                library.species[i] = new EmpyreanPlantLibrary.Species
                    { name = names[i], distances = Distances(i), meshes = models, material = wind };
            }
            EditorUtility.SetDirty(library);
            AssetDatabase.SaveAssetIfDirty(library);
            return library;
        }

        static Vector3 Distances(int i)
        {
            if (i < Limits.Length) return Limits[i];
            if (i < 18) return new Vector3(15,40,80) * Mathf.Clamp(Heights[i] + .45f, .7f, 1.5f);
            if (i < 30) return new Vector3(65,180,520) * Mathf.Clamp(Heights[i] / 8, .7f, 1.45f);
            return new Vector3(20,65,160) * Mathf.Clamp(Heights[i], .6f, 3.5f);
        }

        const float Circle = 2 * Mathf.PI, Golden = 2.39996323f;
        static readonly Vector3 Up = Vector3.up;
        readonly int id, lod;
        readonly float h;
        readonly bool tree, rock;
        readonly List<Vector3> points = new List<Vector3>();
        readonly List<Vector3> normals = new List<Vector3>();
        readonly List<Color32> colors = new List<Color32>();
        readonly List<Vector2> uvs = new List<Vector2>();
        readonly List<Vector4> traits = new List<Vector4>();
        readonly List<int> faces = new List<int>();

        EmpyreanPrototypes(int species, int level)
        {
            id = species;
            lod = level;
            h = Heights[id];
            tree = id == 4 || id == 5 || id >= 18 && id < 30;
            rock = id >= 30;
        }

        int Count(int near, int middle, int far) => lod == 0 ? near : lod == 1 ? middle : far;
        static Vector3 Direction(float a) => new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
        static Vector3 Side(Vector3 d) => Vector3.Cross(d, Up).normalized;
        static Color RGB(int rgb) => new Color32((byte)(rgb >> 16), (byte)(rgb >> 8), (byte)rgb, 255);

        // 用固定的局部索引取样。减面会保留原来的分枝位置和配色，不触碰项目的 Random 状态。
        float Noise(int key)
        {
            unchecked
            {
                uint x = ((uint)key ^ (uint)(id + 37) * 0x85ebca6bu) * 0x27d4eb2du;
                x = (x ^ (x >> 15)) * 0x7feb352du;
                return ((x ^ (x >> 16)) & 65535) / 65535f;
            }
        }

        // UV1 与 EmpyreanWind 共用。X 为部位，Y 为同一簇的季节差异，Z 为品种，W 标记叶片、果实或花心。
        Vector4 Data(int part, float variation, int shape = 0) => new Vector4(part, variation, id, shape);

        int Point(Vector3 p, Vector3 normal, Color tint, Vector4 data, float u = 0, float v = 0)
        {
            float t = Mathf.Clamp01(p.y / h);
            tint.a = rock ? 0 : tree ? Mathf.SmoothStep(0, 1, t) : t * t;
            if (id == 21 && data.x == 3 && p.y > 0) tint.a = Mathf.Max(.48f, tint.a);
            int index = points.Count;
            points.Add(p);
            colors.Add(tint);
            normals.Add(normal.normalized);
            uvs.Add(new Vector2(u, v));
            traits.Add(data);
            return index;
        }

        void Face(int a, int b, int c)
        {
            faces.Add(a);
            faces.Add(b);
            faces.Add(c);
        }

        void Panel(int a, int b, int c, int d)
        {
            Face(a, b, c);
            Face(c, b, d);
        }

        void Triangle(Vector3 a, Vector3 b, Vector3 c, Color tint, Vector4 data, Vector3 normal = default)
        {
            if (normal == Vector3.zero) normal = Vector3.Cross(b - a, c - a);
            Face(Point(a, normal, tint, data), Point(b, normal, tint, data, 0, 1), Point(c, normal, tint, data, 1));
        }

        // 带弯曲权重的双面叶、花瓣及叶片簇。叶片 UV 从根到尖递增。
        void Leaf(Vector3 root, Vector3 tip, Vector3 width, Color tint, Vector4 data, Vector3 normal,
                  float taper = 1, float gradient = .15f)
        {
            var dark = tint * (1 - gradient);
            var light = tint * (1 + gradient * .4f);
            int a = Point(root - width, normal, dark, data);
            int b = Point(tip - width * taper, normal, light, data, 0, 1);
            int c = Point(root + width, normal, dark, data, 1);
            int d = Point(tip + width * taper, normal, light, data, 1, 1);
            Panel(a, b, c, d);
        }

        // 支持任意朝向及收尖的茎、干、枝。径向法线在侧边连续，起止两圈共用顶点。
        void Stem(Vector3 a, Vector3 b, float bottom, float top, int sides, Color tint, Vector4 data)
        {
            var axis = b - a;
            float length = axis.magnitude;
            if (length < .00001f) return;
            axis /= length;
            var u = Vector3.Cross(axis, Mathf.Abs(axis.y) < .9f ? Up : Vector3.forward).normalized;
            var v = Vector3.Cross(u, axis);
            int start = points.Count;
            for (int j = 0; j < sides; ++j)
            {
                float r = j * Circle / sides;
                var d = u * Mathf.Cos(r) + v * Mathf.Sin(r);
                var n = d + axis * ((bottom - top) / length);
                var color = tint * (.95f + .11f * Noise(71 + j));
                Point(a + d * bottom, n, color * .88f, data);
                Point(b + d * top, n, color, data, 0, 1);
                int k = start + 2 * j, next = start + 2 * ((j + 1) % sides);
                if (bottom > 0) Face(k, k + 1, next);
                if (top > 0) Face(next, k + 1, next + 1);
            }
        }

        // 变形椭球用于圆润花芯、叶簇与水果。树冠的法线向上偏移，模拟叶层透光。
        void Cluster(Vector3 center, Vector3 size, int sides, int rings, Color tint, Vector4 data, int key,
                     float rough = .06f, float lift = 0)
        {
            int bottom = Point(center - Up * size.y, -Up, tint * .63f, data);
            int top = Point(center + Up * size.y, Up, tint * 1.08f, data);
            int first = points.Count;
            for (int r = 0; r < rings; ++r)
            {
                float t = (r + 1f) / (rings + 1f);
                float y = -Mathf.Cos(t * Mathf.PI), radius = Mathf.Sin(t * Mathf.PI);
                for (int k = 0; k < sides; ++k)
                {
                    float grain = Noise(key + r * 53 + k);
                    var radial = Direction((k + .32f * r + Noise(key)) * Circle / sides);
                    var d = radial * (radius * (1 + rough * (2 * grain - 1))) +
                            Up * (y + rough * (Noise(key + k + r * 19 + 227) - .5f));
                    var n = rock ? new Vector3(d.x / size.x, d.y / size.y, d.z / size.z) : radial * radius + Up * (y + lift);
                    var shade = .65f + t * .47f + (grain - .5f) * .17f;
                    Point(center + Vector3.Scale(d, size), n, tint * shade, data);
                    int j = first + r * sides + k, next = first + r * sides + (k + 1) % sides;
                    if (r == 0) Face(bottom, j, next);
                    else Panel(j - sides, j, next - sides, next);
                    if (r == rings - 1) Face(j, top, next);
                }
            }
        }

        Mesh Build()
        {
            if (rock) Stone();
            else if (tree) Tree();
            else if (id == 2 || id == 3 || id >= 12) Flowers();
            else Grass();

            // 保证不同细节级的最高点一致，切换时不因减少细枝而改变标称高度。
            float peak = 0;
            foreach (var p in points) peak = Mathf.Max(peak, p.y);
            float scale = h / peak;
            for (int i = 0; i < points.Count; ++i)
            {
                var p = points[i];
                p.y *= scale;
                points[i] = p;
                var n = normals[i];
                n.y /= scale;
                normals[i] = n.normalized;
            }
            var mesh = new Mesh();
            mesh.SetVertices(points);
            mesh.SetNormals(normals);
            mesh.SetColors(colors);
            mesh.SetUVs(0, uvs);
            mesh.SetUVs(1, traits);
            mesh.SetTriangles(faces, 0);
            if (!rock)
            {
                var bounds = mesh.bounds;
                bounds.Expand(new Vector3(1, .2f, 1) * (tree ? 2.4f : .8f));
                mesh.bounds = bounds;
            }
            return mesh;
        }
    }
}

using System;
using UnityEditor;
using UnityEngine;

namespace Empyrean.Terrain
{
    /// <summary>离线生成基础材质。纹理单独保存，任意一层都可在 Ground 材质上换成美术资源。</summary>
    internal static class EmpyreanMaterials
    {
        public static Material Create(string folder, string name)
        {
            var shader = Shader.Find("Empyrean/" + name);
            if (!shader || ShaderUtil.ShaderHasError(shader))
                throw new InvalidOperationException("请检查导入包中的 Empyrean/" + name + " 着色器。");
            var material = new Material(shader) { name = name, enableInstancing = name == "Wind" };
            if (name == "Ground")
            {
                var keys = new[] { "Grass", "Snow", "Sand", "Dirt", "Rock", "Reef" };
                var colors = new[] { "#89ae60", "#e9f2f4", "#e4bf78", "#a57450", "#85847b", "#ef9879" };
                for (int i = 0; i < keys.Length; ++i)
                {
                    ColorUtility.TryParseHtmlString(colors[i], out Color tint);
                    var texture = Surface(i, tint);
                    texture.name = keys[i];
                    AssetDatabase.CreateAsset(texture, folder + "/" + keys[i] + ".asset");
                    material.SetTexture("_" + keys[i], texture);
                }
            }
            else if (name == "Wind")
            {
                var detail = Minerals();
                AssetDatabase.CreateAsset(detail, folder + "/Minerals.asset");
                material.SetTexture("_Minerals", detail);
            }
            AssetDatabase.CreateAsset(material, folder + "/" + name + ".mat");
            return material;
        }

        /// <summary>导入时投下静态树荫与石底接触阴影。所有地块及近处草坪共用一张单通道图。</summary>
        internal sealed class Shade
        {
            readonly int width, height;
            readonly float dx, dz;
            readonly byte[] samples;
            readonly Bounds[] shapes;
            bool stamped;

            public Shade(float worldWidth, float worldHeight, EmpyreanPlantLibrary library)
            {
                float density = Mathf.Min(5, 2048 / Mathf.Max(worldWidth, worldHeight));
                width = Mathf.Max(1, Mathf.RoundToInt(worldWidth * density));
                height = Mathf.Max(1, Mathf.RoundToInt(worldHeight * density));
                dx = width / worldWidth;
                dz = height / worldHeight;
                samples = new byte[width * height];
                shapes = new Bounds[library.species.Length];
                for (int i = 0; i < shapes.Length; ++i)
                {
                    var mesh = library.species[i].meshes[0];
                    // 重新求包围盒，排除为风摆扩大过的渲染包围盒。
                    foreach (var point in mesh.vertices) shapes[i].Encapsulate(point);
                }
            }

            public void Paint(float x, float z, EmpyreanVegetation.Plant[] plants)
            {
                foreach (var p in plants)
                {
                    var id = p.species;
                    bool tree = id == 4 || id == 5 || (id >= 18 && id < 30);
                    if (!tree && id < 30) continue;
                    var extents = shapes[id].extents * p.scale;
                    float r = (extents.x + extents.z) * 0.55f;
                    // 达不到一个像素的石子不应留下覆盖数米的影子。
                    if (r * dx < 0.5f || r * dz < 0.5f) continue;
                    float a = x + p.x, b = z + p.z;
                    float d = extents.y * (tree ? 0.51f : 0.28f);
                    Stamp(a + d, b - d, r * 1.12f, tree ? 0.62f : 0.72f);
                    Stamp(a, b, r * (tree ? 0.4f : 0.89f), 0.88f);
                }
            }

            void Stamp(float x, float z, float r, float value)
            {
                stamped = true;
                int x0 = Mathf.Clamp(Mathf.FloorToInt((x - r) * dx), 0, width);
                int x1 = Mathf.Clamp(Mathf.CeilToInt((x + r) * dx), 0, width);
                int z0 = Mathf.Clamp(Mathf.FloorToInt((z - r) * dz), 0, height);
                int z1 = Mathf.Clamp(Mathf.CeilToInt((z + r) * dz), 0, height);
                for (int j = z0; j < z1; ++j)
                {
                    float v = ((j + .5f) / dz - z) / r;
                    for (int i = x0; i < x1; ++i)
                    {
                        float u = ((i + .5f) / dx - x) / r;
                        var a = Mathf.SmoothStep(1, 0, u * u + v * v) * value;
                        int k = i + width * j;
                        samples[k] = (byte)Mathf.Max(samples[k], Mathf.RoundToInt(a * 255));
                    }
                }
            }

            public void Save(string folder, Material ground, Material wind)
            {
                if (!stamped) return;
                var tex = new Texture2D(width, height, TextureFormat.R8, true, true)
                {
                    name = "Shade", wrapMode = TextureWrapMode.Clamp, filterMode = FilterMode.Trilinear
                };
                tex.SetPixelData(samples, 0);
                tex.Apply();
                AssetDatabase.CreateAsset(tex, folder + "/Shade.asset");
                foreach (var mat in new[] { ground, wind })
                {
                    mat.SetTexture("_Shade", tex);
                    mat.SetVector("_MapSize", new Vector4(dx / width, dz / height, 0, 0));
                    EditorUtility.SetDirty(mat);
                    AssetDatabase.SaveAssetIfDirty(mat);
                }
            }
        }

        // 周期边界相同，任何地块上的纹理都能按世界坐标连续铺开。
        static float Hash(int x, int y, int period)
        {
            uint a = (uint)((x + period) % period), b = (uint)((y + period) % period);
            uint n = a * 73856093u ^ b * 19349663u;
            n = (n ^ (n >> 13)) * 1274126177u;
            return ((n ^ (n >> 16)) & 65535) / 65535f;
        }

        static float Noise(float u, float v, int n)
        {
            int x = Mathf.FloorToInt(u * n), y = Mathf.FloorToInt(v * n);
            float a = Mathf.SmoothStep(0, 1, u * n - x), b = Mathf.SmoothStep(0, 1, v * n - y);
            return Mathf.Lerp(Mathf.Lerp(Hash(x, y, n), Hash(x + 1, y, n), a),
                              Mathf.Lerp(Hash(x, y + 1, n), Hash(x + 1, y + 1, n), a), b) - 0.5f;
        }

        static float Stone(float u, float v, bool coral)
        {
            int n = coral ? 15 : 7;
            int x = (int)(u * n), y = (int)(v * n);
            float nearest = 10, second = 10, shade = 0;
            for (int i = x - 1; i <= x + 1; ++i)
                for (int j = y - 1; j <= y + 1; ++j)
                {
                    float dx = u * n - i - Hash(i, j, n), dy = v * n - j - Hash(j, i + 2, n);
                    float d = dx * dx + dy * dy;
                    if (d < nearest)
                    {
                        second = nearest;
                        nearest = d;
                        shade = Hash(i + 4, j, n);
                    }
                    else if (d < second) second = d;
                }
            if (coral) return 0.87f + 0.26f * Mathf.Sin(14 * Mathf.Sqrt(nearest)) + 0.18f * shade;
            return 0.74f + 0.25f * shade + 0.18f * Mathf.Clamp01((second - nearest) * 9);
        }

        static Texture2D Surface(int layer, Color tint)
        {
            const int size = 128;
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; ++y)
                for (int x = 0; x < size; ++x)
                {
                    float u = (x + 0.5f) / size, v = (y + 0.5f) / size;
                    float grain = Hash(x, y, size) - 0.5f, clouds = Noise(u, v, 5);
                    float value;
                    switch (layer)
                    {
                        case 0:
                            value = 1 + 0.26f * clouds + 0.17f * grain + 0.3f * Noise(4 * u + v, v, 16);
                            break;
                        case 1:
                            value = 1 + 0.08f * clouds + 0.045f * grain + 0.07f * Noise(u, v, 14);
                            break;
                        case 2:
                            value = 1 + 0.06f * Mathf.Sin(2 * Mathf.PI * (3 * u + 10 * v + 0.42f * clouds))
                                      + 0.12f * grain;
                            break;
                        case 3:
                            value = 0.98f + 0.23f * clouds + 0.25f * Noise(u, v, 22) + (grain > 0.43f ? 0.2f : 0);
                            break;
                        default:
                            value = Stone(u, v, layer == 5) + 0.14f * grain;
                            break;
                    }
                    var color = tint * value;
                    color.a = 1;
                    pixels[y * size + x] = color;
                }
            var texture = new Texture2D(size, size, TextureFormat.RGBA32, true)
            {
                wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Trilinear, anisoLevel = 4
            };
            texture.SetPixels32(pixels);
            texture.Apply();
            return texture;
        }

        // 粗晶、层理、细粒和石纹共用一张循环采样的线性数据图。
        static Texture2D Minerals()
        {
            const int size = 256;
            var tex = new Texture2D(size, size, TextureFormat.RGBA32, true, true)
            {
                name = "Minerals", wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Trilinear
            };
            var pixels = new Color32[size * size];
            for (int y = 0; y < size; ++y)
                for (int x = 0; x < size; ++x)
                {
                    float u = (x + .5f) / size, v = (y + .5f) / size;
                    float layer = Noise(u, v, 3) * .56f + Noise(u, v, 7) * .28f + Noise(u, v, 17) * .16f;
                    float grain = Noise(u, v, 96) * .55f + .45f * (Hash(x, y, size) - .5f);
                    float band = Mathf.Sin(2 * Mathf.PI * (v * 12 + layer * 1.17f));
                    float vein = Mathf.Sin(2 * Mathf.PI * (u * 2 + v + layer * 2.2f));
                    pixels[y * size + x] = new Color(.5f + layer, .5f + .5f * band, .5f + grain, .5f + .5f * vein);
                }
            tex.SetPixels32(pixels);
            tex.Apply();
            return tex;
        }
    }
}

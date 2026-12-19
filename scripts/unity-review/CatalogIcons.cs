// 维护网站的春夏秋冬品种图集。只在临时的内置管线 Unity 工程里执行。
// 在仓库根目录运行下列 PowerShell 命令，将 $project 换成构建日志中的临时工程。
// 示例指向已生成 42 种原型的验收工程副本，可替换 -catalogLibrary 指向其他同格式资源。
// $project = (Resolve-Path '.temp\unity-review\<构建时间>\Project').Path
// New-Item -ItemType Directory -Force -Path "$project\Assets\Editor" | Out-Null
// Copy-Item -LiteralPath 'scripts\unity-review\CatalogIcons.cs' -Destination "$project\Assets\Editor"
// $output = Join-Path (Get-Location) '.temp\catalog-icons'
// $unity = 'C:\Program Files\Unity\Hub\Editor\2022.3.62f2\Editor\Unity.exe'
// $arguments = '-batchmode -quit -force-d3d11 -projectPath "{0}" -executeMethod Empyrean.Review.Editor.CatalogIcons.Render -catalogLibrary "Assets/Forest/Plants.asset" -catalogOutput "{1}" -logFile "{0}\Catalog.log"' -f $project,$output
// $process = Start-Process -FilePath $unity -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
// if ($process.ExitCode -ne 0) { Get-Content -LiteralPath "$project\Catalog.log" -Tail 50 }
// 输出四张 RGBA PNG，编号 0 至 3，对应春夏秋冬。每格 128 像素，按品种编号从左上角横排。
// 该文件留在构建工具目录，不随验收工程和地形包发布。

using System;
using System.IO;
using Empyrean.Terrain;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using Object = UnityEngine.Object;

namespace Empyrean.Review.Editor
{
    public static class CatalogIcons
    {
        const int Size = 128, Columns = 6, Rows = 7;

        static string Argument(string key)
        {
            var arguments = Environment.GetCommandLineArgs();
            int i = Array.IndexOf(arguments, key);
            if (i < 0 || i + 1 >= arguments.Length || string.IsNullOrWhiteSpace(arguments[i + 1]))
                throw new ArgumentException("缺少 " + key);
            return arguments[i + 1];
        }

        // 依据静止模型的投影边界取景，排除专为风动扩大的包围盒。四季使用相同的镜头。
        static void Frame(Camera camera, MeshFilter filter, Mesh mesh, int id)
        {
            filter.sharedMesh = mesh;
            bool tree = id == 4 || id == 5 || (id >= 18 && id < 30);
            float pitch = tree ? 10 : id >= 30 ? 24 : 31;
            if (id == 15 || id == 14 || id == 7) pitch = 15;
            if (id == 2 || id == 12 || id == 17) pitch = 40;
            float yaw = id == 13 ? -14 : id == 21 ? 19 : id == 18 ? 45 : 32;
            camera.transform.rotation = Quaternion.Euler(pitch, 0, 0);
            filter.transform.rotation = Quaternion.Euler(0, yaw, 0);
            var inv = Quaternion.Inverse(camera.transform.rotation);
            var vertices = mesh.vertices;
            var bounds = new Bounds(inv * filter.transform.TransformPoint(vertices[0]), Vector3.zero);
            foreach (var p in vertices) bounds.Encapsulate(inv * filter.transform.TransformPoint(p));
            camera.transform.position = camera.transform.rotation * (bounds.center - Vector3.forward * 48);
            camera.orthographicSize = Mathf.Max(bounds.size.x, bounds.size.y) * (tree ? .55f : .545f);
        }

        static byte Unmultiply(byte value, byte alpha, bool linear)
        {
            if (!linear) return (byte)Mathf.Min(255, (value * 255 + alpha / 2) / alpha);
            float channel = Mathf.GammaToLinearSpace(value / 255f) * 255 / alpha;
            return (byte)Mathf.RoundToInt(Mathf.LinearToGammaSpace(Mathf.Clamp01(channel)) * 255);
        }

        static Color32[] Capture(Camera camera, Texture2D cell, string name)
        {
            camera.Render();
            var previous = RenderTexture.active;
            try
            {
                RenderTexture.active = camera.targetTexture;
                cell.ReadPixels(new Rect(0, 0, Size, Size), 0, 0);
                cell.Apply();
            }
            finally
            {
                RenderTexture.active = previous;
            }
            var pixels = cell.GetPixels32();
            bool linear = camera.targetTexture.sRGB && QualitySettings.activeColorSpace == ColorSpace.Linear;
            int covered = 0;
            for (int p = 0; p < pixels.Length; ++p)
            {
                var c = pixels[p];
                if (c.a == 0) continue;
                ++covered;
                // 多重采样解析后的边缘改回 PNG 所需的直通 Alpha。
                if (c.a < 255)
                {
                    c.r = Unmultiply(c.r, c.a, linear);
                    c.g = Unmultiply(c.g, c.a, linear);
                    c.b = Unmultiply(c.b, c.a, linear);
                    pixels[p] = c;
                }
                if (p % Size == 0 || p % Size == Size - 1 || p < Size || p >= Size * (Size - 1))
                    throw new InvalidOperationException(name + " 的缩略图超出边界。");
            }
            if (covered < 24 || covered > Size * Size * .88f)
                throw new InvalidOperationException(name + " 的透明度异常。");
            return pixels;
        }

        public static void Render()
        {
            if (!Application.isBatchMode)
                throw new InvalidOperationException("请使用独立的 Unity 批处理进程生成图集。");
            var path = Argument("-catalogLibrary").Replace('\\', '/');
            var output = Path.GetFullPath(Argument("-catalogOutput"));
            var library = AssetDatabase.LoadAssetAtPath<EmpyreanPlantLibrary>(path);
            if (!library || library.species?.Length != Rows * Columns)
                throw new InvalidDataException("需要包含 42 个品种的 Plants.asset。");
            var source = library.species[0].material;
            if (!source || !source.shader || !source.shader.isSupported || ShaderUtil.ShaderHasError(source.shader))
                throw new InvalidDataException("没有找到可用的原型材质。");

            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var filter = new GameObject("Catalog").AddComponent<MeshFilter>();
            var material = Object.Instantiate(source);
            material.SetFloat("_Strength", 0);
            material.SetFloat("_WindPower", 0);
            material.SetFloat("_ShadeStrength", 0);
            filter.gameObject.AddComponent<MeshRenderer>().sharedMaterial = material;
            var camera = new GameObject("CatalogCamera").AddComponent<Camera>();
            camera.orthographic = true;
            camera.enabled = false;
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = Color.clear;
            var target = new RenderTexture(Size, Size, 24, RenderTextureFormat.ARGB32) { antiAliasing = 8 };
            var cell = new Texture2D(Size, Size, TextureFormat.RGBA32, false);
            var sheet = new Texture2D(Columns * Size, Rows * Size, TextureFormat.RGBA32, false);
            var images = new byte[4][];
            try
            {
                if (!target.Create()) throw new InvalidOperationException("无法初始化离屏渲染目标。");
                camera.targetTexture = target;
                for (int season = 0; season < 4; ++season)
                {
                    var weights = Vector4.zero;
                    weights[season] = 1;
                    material.SetVector("_SeasonWeights", weights);
                    for (int id = 0; id < library.species.Length; ++id)
                    {
                        var species = library.species[id];
                        if (species.name != EmpyreanPrototypes.Names[id] || species.material != source ||
                            species.meshes == null || species.meshes.Length == 0 || !species.meshes[0])
                            throw new InvalidDataException("品种编号 " + id + " 与默认原型库不匹配。");
                        Frame(camera, filter, species.meshes[0], id);
                        var pixels = Capture(camera, cell, species.name);
                        sheet.SetPixels32((id % Columns) * Size, (Rows - 1 - id / Columns) * Size, Size, Size, pixels);
                    }
                    sheet.Apply();
                    images[season] = sheet.EncodeToPNG();
                }
            }
            finally
            {
                camera.targetTexture = null;
                target.Release();
                Object.DestroyImmediate(target);
                Object.DestroyImmediate(cell);
                Object.DestroyImmediate(sheet);
                Object.DestroyImmediate(material);
                Object.DestroyImmediate(camera.gameObject);
                Object.DestroyImmediate(filter.gameObject);
            }
            Directory.CreateDirectory(output);
            for (int i = 0; i < images.Length; ++i)
                File.WriteAllBytes(Path.Combine(output, "catalog-" + i + ".png"), images[i]);
            Debug.Log("已检查并输出 168 张品种缩略图至 " + output);
        }
    }
}

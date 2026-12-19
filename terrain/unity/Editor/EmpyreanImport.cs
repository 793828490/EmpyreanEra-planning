using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

namespace Empyrean.Terrain
{
    public static class EmpyreanImport
    {
        // 与 world.json、tiles/t_{col}_{row}.json 共用字段名。坐标单位为米。
#pragma warning disable 0649
        [Serializable] class World
        {
            public string format, name;
            public int version, cols, rows;
            public bool autoGrass;
            public float season = 1, wind = 1;
            public float width, height, tileWidth, tileHeight;
            public float[] lodHeights;
            public string[] surfaces, species;
            public Entry[] tiles;
        }

        [Serializable] class Rect
        {
            public int col, row;
            public float x, z, width, height;
        }

        [Serializable] class Entry : Rect { public string file; }
        [Serializable] class Tile : Rect
        {
            public Geometry[] lods;
            public Geometry water;
            public EmpyreanVegetation.Plant[] plants;
        }

        [Serializable] class Geometry
        {
            public float[] positions, normals, weights, depths;
            public int[] triangles;
        }
#pragma warning restore 0649

        [MenuItem("Tools/晴空纪/导入世界地形")]
        static void SelectWorld()
        {
            string path = EditorUtility.OpenFilePanel("选择解压后的 world.json", "", "json");
            if (string.IsNullOrEmpty(path)) return;
            try
            {
                var root = Import(path);
                Undo.RegisterCreatedObjectUndo(root, "导入世界地形");
                Selection.activeGameObject = root;
                if (SceneView.lastActiveSceneView) SceneView.lastActiveSceneView.FrameSelected();
            }
            catch (OperationCanceledException) { }
            catch (Exception error)
            {
                Debug.LogException(error);
                EditorUtility.DisplayDialog("地形导入失败", error.Message, "确定");
            }
        }

        static void Check(bool valid, string message)
        {
            if (!valid) throw new InvalidDataException(message);
        }
        static bool Finite(float n) => !float.IsNaN(n) && !float.IsInfinity(n);
        static bool Near(float a, float b) => Mathf.Abs(a - b) < 0.01f;
        static bool Inside(Rect tile, float x, float z) =>
            x >= -0.01f && z >= -0.01f && x <= tile.width + 0.01f && z <= tile.height + 0.01f;

        static World ReadWorld(string path)
        {
            // 覆写已初始化对象，让缺少季节字段的旧版清单仍保持夏季、正常风量。
            var world = new World();
            JsonUtility.FromJsonOverwrite(File.ReadAllText(path), world);
            Check(world != null && world.format == "EmpyreanTerrain" && world.version == 1,
                "需要 EmpyreanTerrain v1 的 world.json。");
            var catalog = EmpyreanPrototypes.Names;
            Check(world.surfaces != null && world.surfaces.SequenceEqual(new[] { "grass", "snow", "sand", "dirt", "rock", "reef" })
                && world.species != null && (world.species.SequenceEqual(catalog) || world.species.SequenceEqual(catalog.Take(6))),
                "地表或花草树石的类型顺序与版本不符。");
            Check(world.season >= 0 && world.season <= 4 && world.wind >= 0 && world.wind <= 2, "季节或风量无效。");
            Check(world.lodHeights?.Length == 4, "缺少地形 LOD 阈值。");
            for (int i = 0; i < 4; ++i)
                Check(world.lodHeights[i] >= 0 && world.lodHeights[i] < (i == 0 ? 1 : world.lodHeights[i - 1]),
                    "LOD 阈值应在 0 到 1 之间严格递减。");
            Check(world.cols > 0 && world.rows > 0 && (long)world.cols * world.rows <= 4096
                && world.tiles?.Length == world.cols * world.rows && world.tileWidth > 0 && world.tileHeight > 0
                && world.cols == Mathf.CeilToInt(world.width / world.tileWidth)
                && world.rows == Mathf.CeilToInt(world.height / world.tileHeight), "世界尺寸或分块数量无效。");
            var paths = new HashSet<string>();
            foreach (var entry in world.tiles)
            {
                Check(entry != null && (uint)entry.col < (uint)world.cols && (uint)entry.row < (uint)world.rows
                    && entry.file == $"tiles/t_{entry.col}_{entry.row}.json" && paths.Add(entry.file)
                    && entry.width > 0 && entry.height > 0
                    && Near(entry.x, entry.col * world.tileWidth) && Near(entry.z, entry.row * world.tileHeight)
                    && Near(entry.width, Mathf.Min(world.tileWidth, world.width - entry.x))
                    && Near(entry.height, Mathf.Min(world.tileHeight, world.height - entry.z)), "分块路径、尺寸或索引无效。");
            }
            return world;
        }

        static Tile ReadTile(string folder, Entry entry, int speciesCount)
        {
            var tile = JsonUtility.FromJson<Tile>(File.ReadAllText(Path.Combine(folder, entry.file)));
            Check(tile != null && tile.col == entry.col && tile.row == entry.row
                && Near(tile.x, entry.x) && Near(tile.z, entry.z)
                && Near(tile.width, entry.width) && Near(tile.height, entry.height)
                && tile.lods?.Length == 4 && tile.water?.positions != null && tile.plants != null
                && (tile.water.positions.Length > 0 || (tile.water.triangles?.Length == 0 && tile.water.depths?.Length == 0)),
                entry.file + " 与清单不匹配。");
            foreach (var p in tile.plants)
                Check((uint)p.species < (uint)speciesCount && Inside(tile, p.x, p.z) && Finite(p.y)
                    && p.scale > 0 && Finite(p.scale) && Finite(p.yaw) && Finite(p.phase)
                    && p.depth >= 0 && Finite(p.depth) && (p.species >= 30 || p.depth == 0), entry.file + " 花草树石实例无效。");
            return tile;
        }

        static Mesh MakeMesh(Tile tile, Geometry data, string label, bool water)
        {
            Check(data?.positions != null && data.positions.Length % 3 == 0 && data.triangles != null
                && data.triangles.Length % 3 == 0, label + " 三角网格无效。");
            int n = data.positions.Length / 3;
            Check(n >= 3 && data.triangles.Length >= 3 && data.depths?.Length == n
                && (water || (data.normals?.Length == n * 3 && data.weights?.Length == n * 6)), label + " 缺少顶点属性。");
            foreach (int index in data.triangles)
                if ((uint)index >= (uint)n) throw new InvalidDataException(label + " 顶点索引越界。");

            var positions = new Vector3[n];
            var uv = new Vector2[n];
            var extra = new List<Vector3>(n);
            var normals = water ? null : new Vector3[n];
            var colors = water ? null : new Color[n];
            for (int i = 0; i < n; ++i)
            {
                int k = i * 3, j = i * 6;
                var p = new Vector3(data.positions[k], data.positions[k + 1], data.positions[k + 2]);
                if (!Inside(tile, p.x, p.z) || !Finite(p.y) || data.depths[i] < 0 || !Finite(data.depths[i]))
                    throw new InvalidDataException(label + " 坐标或水深无效。");
                positions[i] = p;
                uv[i] = new Vector2(tile.x + p.x, tile.z + p.z);
                if (water)
                {
                    extra.Add(new Vector3(0, 0, data.depths[i]));
                    continue;
                }
                var normal = new Vector3(data.normals[k], data.normals[k + 1], data.normals[k + 2]);
                if (!Near(normal.magnitude, 1)) throw new InvalidDataException(label + " 法线无效。");
                normals[i] = normal.normalized;
                var w = data.weights;
                float sum = 0;
                for (int c = j; c < j + 6; ++c)
                {
                    if (w[c] < 0 || w[c] > 1) throw new InvalidDataException(label + " 权重超出范围。");
                    sum += w[c];
                }
                if (!Near(sum, 1)) throw new InvalidDataException(label + " 六层权重之和应为 1。");
                colors[i] = new Color(w[j], w[j + 1], w[j + 2], w[j + 3]);
                extra.Add(new Vector3(w[j + 4], w[j + 5], data.depths[i]));
            }
            var mesh = new Mesh
            {
                name = label, indexFormat = n > 65535 ? IndexFormat.UInt32 : IndexFormat.UInt16,
                vertices = positions, uv = uv, triangles = data.triangles
            };
            mesh.SetUVs(2, extra);
            if (water) mesh.RecalculateNormals();
            else
            {
                mesh.normals = normals;
                mesh.colors = colors;
            }
            return mesh;
        }

        static MeshRenderer Place(Transform parent, Mesh mesh, Material material)
        {
            var go = new GameObject(mesh.name);
            go.transform.SetParent(parent, false);
            go.AddComponent<MeshFilter>().sharedMesh = mesh;
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = ShadowCastingMode.Off;
            return renderer;
        }

        static MeshFilter BuildTile(GameObject root, string folder, Tile tile, float[] thresholds,
            Material ground, Material water, EmpyreanPlantLibrary library)
        {
            string id = $"t_{tile.col}_{tile.row}";
            var go = new GameObject(id);
            go.transform.SetParent(root.transform, false);
            go.transform.localPosition = new Vector3(tile.x, 0, tile.z);
            var group = go.AddComponent<LODGroup>();
            var levels = new LOD[tile.lods.Length];
            string path = $"{folder}/Tiles/{id}";
            Mesh detailed = null;
            for (int i = 0; i < levels.Length; ++i)
            {
                var mesh = MakeMesh(tile, tile.lods[i], id + "_LOD" + i, false);
                if (i == 0)
                {
                    detailed = mesh;
                    AssetDatabase.CreateAsset(mesh, path + "_LOD0.asset");
                    go.AddComponent<MeshCollider>().sharedMesh = mesh;
                }
                else AssetDatabase.AddObjectToAsset(mesh, detailed);
                levels[i] = new LOD(thresholds[i], new Renderer[] { Place(go.transform, mesh, ground) });
            }
            group.SetLODs(levels);
            group.RecalculateBounds();
            if (tile.water.positions.Length > 0)
            {
                var mesh = MakeMesh(tile, tile.water, id + "_Water", true);
                AssetDatabase.AddObjectToAsset(mesh, detailed);
                Place(go.transform, mesh, water);
            }
            if (tile.plants.Length > 0)
            {
                var vegetation = go.AddComponent<EmpyreanVegetation>();
                vegetation.library = library;
                vegetation.plants = tile.plants;
            }
            EditorUtility.SetDirty(detailed);
            AssetDatabase.SaveAssetIfDirty(detailed);
            Check(PrefabUtility.SaveAsPrefabAssetAndConnect(go, path + ".prefab", InteractionMode.AutomatedAction),
                "无法写入地块 " + id);
            return levels[0].renderers[0].GetComponent<MeshFilter>();
        }

        public static GameObject Import(string worldPath)
        {
            var world = ReadWorld(worldPath);
            var source = Path.GetDirectoryName(Path.GetFullPath(worldPath));
            string guid = AssetDatabase.CreateFolder("Assets", "EmpyreanTerrain_" + DateTime.Now.ToString("yyyyMMdd_HHmmss"));
            string folder = AssetDatabase.GUIDToAssetPath(guid);
            Check(!string.IsNullOrEmpty(guid) && folder.StartsWith("Assets/EmpyreanTerrain_"), "无法新建地形资源目录。");
            var root = new GameObject(string.IsNullOrWhiteSpace(world.name) ? "晴空纪" : world.name.Replace('/', '／'));
            try
            {
                AssetDatabase.CreateFolder(folder, "Tiles");
                var ground = EmpyreanMaterials.Create(folder, "Ground");
                var water = EmpyreanMaterials.Create(folder, "Water");
                var wind = EmpyreanMaterials.Create(folder, "Wind");
                var library = EmpyreanPrototypes.Create(folder, world.species, wind);
                var shade = new EmpyreanMaterials.Shade(world.width, world.height, library);
                var seasons = root.AddComponent<EmpyreanSeasons>();
                seasons.Season = world.season;
                seasons.Wind = world.wind;
                var grass = root.AddComponent<EmpyreanGrass>();
                grass.enabled = false;
                grass.library = library;
                grass.columns = world.cols;
                grass.width = world.width;
                grass.height = world.height;
                grass.tileWidth = world.tileWidth;
                grass.tileHeight = world.tileHeight;
                grass.sources = new MeshFilter[world.tiles.Length];
                for (int i = 0; i < world.tiles.Length; ++i)
                {
                    var entry = world.tiles[i];
                    if (!Application.isBatchMode && EditorUtility.DisplayCancelableProgressBar("导入世界地形", entry.file,
                        (float)i / world.tiles.Length)) throw new OperationCanceledException();
                    var tile = ReadTile(source, entry, world.species.Length);
                    shade.Paint(entry.x, entry.z, tile.plants);
                    grass.sources[entry.row * world.cols + entry.col] =
                        BuildTile(root, folder, tile, world.lodHeights, ground, water, library);
                }
                shade.Save(folder, ground, wind);
                seasons.Refresh();
                grass.enabled = world.autoGrass;
                Check(PrefabUtility.SaveAsPrefabAssetAndConnect(root, folder + "/World.prefab", InteractionMode.AutomatedAction),
                    "无法写入世界预制体。");
                Debug.Log($"已将 {world.tiles.Length} 块地形写入 {folder}/World.prefab", root);
                return root;
            }
            catch
            {
                Object.DestroyImmediate(root);
                // 只回滚本次新建的目录，不覆盖、清理任何较早的导入。
                if (AssetDatabase.AssetPathToGUID(folder) == guid) AssetDatabase.DeleteAsset(folder);
                throw;
            }
            finally
            {
                if (!Application.isBatchMode) EditorUtility.ClearProgressBar();
            }
        }
    }
}

using System;
using System.Collections.Generic;
using UnityEditor;
using UnityEngine;

namespace Empyrean.Terrain
{
    /// <summary>只读检查，便于重导地图或替换模型后，在播放前排查缺失引用。</summary>
    public static class EmpyreanCheck
    {
        [MenuItem("Tools/晴空纪/校验所选世界")]
        static void CheckSelection()
        {
            var selected = Selection.activeGameObject;
            var world = selected ? selected.GetComponentInParent<EmpyreanSeasons>(true) : null;
            if (!world)
            {
                EditorUtility.DisplayDialog("地形校验", "请在层级中选中已导入的世界根物体或其中一个地块。", "确定");
                return;
            }
            try
            {
                string result = Inspect(world);
                Debug.Log(result, world);
                EditorUtility.DisplayDialog("世界结构校验通过", result, "确定");
            }
            catch (InvalidOperationException problem)
            {
                Debug.LogWarning(problem.Message, world);
                EditorUtility.DisplayDialog("检查世界引用", problem.Message, "确定");
            }
        }

        static void Require(bool ok, string reason)
        {
            if (!ok) throw new InvalidOperationException(reason);
        }

        public static string Inspect(EmpyreanSeasons world)
        {
            var grass = world.GetComponent<EmpyreanGrass>();
            Require(grass && grass.library && grass.library.species?.Length > 0, "缺少自动草坪组件或共享原型库。");
            Require(grass.sources?.Length > 0 && grass.columns > 0, "世界缺少分块引用。");
            long[] terrain = new long[4], models = new long[3];
            var seen = new HashSet<LODGroup>();
            for (int i = 0; i < grass.sources.Length; ++i)
            {
                string id = $"t_{i % grass.columns}_{i / grass.columns}";
                var source = grass.sources[i];
                Require(source && source.sharedMesh && source.transform.parent, id + " 缺少 LOD0。");
                var tile = source.transform.parent;
                var lod = tile.GetComponent<LODGroup>();
                Require(lod && seen.Add(lod) && lod.lodCount == 4, id + " 的 LOD Group 缺失、重复或不足四档。");
                Require(tile.TryGetComponent<MeshCollider>(out var collider) && collider.sharedMesh == source.sharedMesh,
                    id + " 的地表碰撞未引用 LOD0。");
                float previous = 1;
                var levels = lod.GetLODs();
                for (int j = 0; j < levels.Length; ++j)
                {
                    var level = levels[j];
                    string label = id + " LOD" + j;
                    Require(level.screenRelativeTransitionHeight >= 0 && level.screenRelativeTransitionHeight < previous,
                        label + " 的切换阈值无效。");
                    previous = level.screenRelativeTransitionHeight;
                    Require(level.renderers?.Length > 0, label + " 缺少渲染器。");
                    foreach (var renderer in level.renderers)
                    {
                        var filter = renderer ? renderer.GetComponent<MeshFilter>() : null;
                        Require(filter && filter.sharedMesh && renderer.sharedMaterial, label + " 缺少网格或材质。");
                        if (j == 0) Require(filter.sharedMesh == source.sharedMesh, label + " 与草坪采样网格不一致。");
                        terrain[j] += Triangles(filter.sharedMesh);
                    }
                }
            }

            var all = grass.library.species;
            int overrides = 0, manual = 0;
            for (int i = 0; i < all.Length; ++i)
            {
                var type = all[i];
                Require(type != null, "原型编号 " + i + " 缺失。");
                var d = type.distances;
                Require(0 < d.x && d.x < d.y && d.y < d.z, type.name + " 的可见距离应逐档递增。");
                if (type.prefab) { ++overrides; continue; }
                Require(type.material && type.meshes?.Length == 3, type.name + " 缺少材质或三档模型。");
                for (int j = 0; j < models.Length; ++j)
                {
                    var mesh = type.meshes[j];
                    Require(mesh && mesh.vertexCount > 0, type.name + " LOD" + j + " 网格无效。");
                    models[j] += Triangles(mesh);
                }
            }
            foreach (var tile in world.GetComponentsInChildren<EmpyreanVegetation>(true))
            {
                Require(tile.library == grass.library && tile.plants != null, tile.name + " 没有引用世界的原型库或缺少实例。");
                foreach (var p in tile.plants)
                    Require((uint)p.species < (uint)all.Length && p.scale > 0, tile.name + " 出现无效的实例编号或缩放。");
                manual += tile.plants.Length;
            }
            return $"{world.name}\n{seen.Count} 个地块，地形 LOD0–3 三角形总量\n{string.Join(" / ",terrain)}\n" +
                   $"{manual} 个手绘实例，{all.Length} 种共享原型\n内置原型各一份，LOD0–2 三角形总量\n{string.Join(" / ",models)}\n" +
                   (overrides > 0 ? $"另有 {overrides} 个自定义预制体，需单独核对其网格与材质。\n" : "") +
                   "上述为资源统计。实际提交量随摄像机变化。";
        }

        static long Triangles(Mesh mesh)
        {
            long count = 0;
            for (int i = 0; i < mesh.subMeshCount; ++i) count += mesh.GetIndexCount(i) / 3;
            return count;
        }
    }
}

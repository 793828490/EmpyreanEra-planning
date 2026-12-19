using System;
using System.Collections.Generic;
using UnityEngine;

namespace Empyrean.Terrain
{
    /// <summary>全图共享。一种植物只保留一套模型，可用带 LODGroup 的静态预制体替换。</summary>
    public sealed class EmpyreanPlantLibrary : ScriptableObject
    {
        [Serializable]
        public class Species
        {
            public string name;
            [Tooltip("近景、中景、远景的最远距离（米），超过 Z 时剔除。")]
            public Vector3 distances;
            public Mesh[] meshes;
            public Material material;
            [Tooltip("选填。使用静态 MeshRenderer 和共享材质，忽略脚本、碰撞体与骨骼。")]
            public GameObject prefab;
        }

        public Species[] species;

        internal struct Part
        {
            public Mesh mesh;
            public int submesh;
            public Material material;
            public Matrix4x4 offset;
        }

        internal sealed class Model
        {
            public readonly Part[][] levels = new Part[3][];
            public float radius;
        }

        Model[] cache;
        void OnValidate() => cache = null;

        internal Model Resolve(int index)
        {
            cache ??= new Model[species.Length];
            if (cache[index] != null) return cache[index];

            var type = species[index];
            var model = new Model();
            var prefab = type.prefab;
            var group = prefab ? prefab.GetComponent<LODGroup>() : null;
            var lods = group ? group.GetLODs() : Array.Empty<LOD>();
            for (int level = 0; level < 3; ++level)
            {
                var parts = new List<Part>();
                if (prefab)
                {
                    var renderers = lods.Length > 0 ? lods[Math.Min(level, lods.Length - 1)].renderers
                                                    : prefab.GetComponentsInChildren<MeshRenderer>();
                    foreach (var renderer in renderers)
                    {
                        if (!(renderer is MeshRenderer) || !renderer.TryGetComponent<MeshFilter>(out var filter))
                            continue;
                        var mesh = filter.sharedMesh;
                        if (!mesh) continue;
                        var materials = renderer.sharedMaterials;
                        var offset = Matrix4x4.Scale(prefab.transform.localScale)
                                     * prefab.transform.worldToLocalMatrix * renderer.localToWorldMatrix;
                        for (int i = 0; i < Math.Min(mesh.subMeshCount, materials.Length); ++i)
                            if (materials[i])
                                parts.Add(new Part { mesh = mesh, material = materials[i], submesh = i, offset = offset });
                    }
                }
                if (parts.Count == 0 && type.material && type.meshes?.Length > 0)
                {
                    var mesh = type.meshes[Math.Min(level, type.meshes.Length - 1)];
                    if (mesh)
                        parts.Add(new Part { mesh = mesh, material = type.material, offset = Matrix4x4.identity });
                }
                foreach (var part in parts)
                {
                    var bounds = part.mesh.bounds;
                    var scale = part.offset.lossyScale;
                    var extent = bounds.extents.magnitude * Mathf.Max(Mathf.Abs(scale.x),
                        Mathf.Max(Mathf.Abs(scale.y), Mathf.Abs(scale.z)));
                    model.radius = Mathf.Max(model.radius, part.offset.MultiplyPoint3x4(bounds.center).magnitude + extent);
                }
                model.levels[level] = parts.ToArray();
            }
            return cache[index] = model;
        }
    }
}

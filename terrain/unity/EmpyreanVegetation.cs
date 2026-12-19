using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Empyrean.Terrain
{
    /// <summary>每个有花草树石的地块一个组件。先筛空间单元，再按单株距离选模型并合并批次。</summary>
    [ExecuteAlways, DisallowMultipleComponent]
    public sealed class EmpyreanVegetation : MonoBehaviour
    {
        [Serializable]
        public struct Plant
        {
            public int species;
            public float x, y, z, yaw, scale, phase, depth;
        }

        public EmpyreanPlantLibrary library;
        [HideInInspector] public Plant[] plants;

        const float CellSize = 32;
        // 预留世界矩阵、逆矩阵和风相位的常量缓冲空间。
        const int BatchSize = 256;
        static readonly int Phase = Shader.PropertyToID("_PlantPhase");
        static readonly int WaterLine = Shader.PropertyToID("_WaterLine");
        static readonly Plane[] Planes = new Plane[6];

        internal struct Instance
        {
            public Matrix4x4 local;
            public float phase, scale, waterLine;
        }

        internal sealed class Cell
        {
            public int species;
            public float maxScale;
            public Bounds bounds;
            public readonly List<Instance> instances = new List<Instance>();

            public void Add(Vector3 position, Quaternion rotation, float scale, float phase, float depth = 0)
            {
                if (instances.Count == 0)
                {
                    bounds = new Bounds(position, Vector3.zero);
                    maxScale = scale;
                }
                else
                {
                    bounds.Encapsulate(position);
                    maxScale = Mathf.Max(maxScale, scale);
                }
                instances.Add(new Instance
                {
                    local = Matrix4x4.TRS(position, rotation, Vector3.one * scale),
                    scale = scale, phase = phase, waterLine = depth > 0 ? depth / scale : 0
                });
            }
        }

        // 相机回调在主线程依次执行。所有地块共用暂存区，不为每株生成 GameObject。
        sealed class Batch
        {
            public int count;
            public bool wet;
            public readonly Matrix4x4[] roots = new Matrix4x4[BatchSize];
            public readonly float[] phases = new float[BatchSize];
            public readonly float[] waterLines = new float[BatchSize];
        }

        static readonly Batch[] Batches = { new Batch(), new Batch(), new Batch() };
        static readonly Matrix4x4[] Matrices = new Matrix4x4[BatchSize];
        static MaterialPropertyBlock properties;
        List<Cell> cells;
        EmpyreanSeasons seasons;

        void OnEnable()
        {
            OnTransformParentChanged();
            Camera.onPreCull += BeforeCull;
            RenderPipelineManager.beginCameraRendering += BeforeRender;
        }

        void OnDisable()
        {
            Camera.onPreCull -= BeforeCull;
            RenderPipelineManager.beginCameraRendering -= BeforeRender;
        }

        void OnValidate() => Refresh();
        void OnTransformParentChanged() => seasons = GetComponentInParent<EmpyreanSeasons>();
        public void Refresh() => cells = null;
        void BeforeCull(Camera camera)
        {
            if (!GraphicsSettings.currentRenderPipeline) Draw(camera);
        }
        void BeforeRender(ScriptableRenderContext context, Camera camera) => Draw(camera);

        void PrepareCells()
        {
            var lookup = new Dictionary<(int, int, int), Cell>();
            foreach (var p in plants)
            {
                var key = (p.species, Mathf.FloorToInt(p.x / CellSize), Mathf.FloorToInt(p.z / CellSize));
                if (!lookup.TryGetValue(key, out var cell))
                    lookup[key] = cell = new Cell { species = p.species };
                cell.Add(new Vector3(p.x, p.y, p.z), Quaternion.Euler(0, p.yaw, 0), p.scale, p.phase, p.depth);
            }
            cells = new List<Cell>(lookup.Values);
            cells.Sort((a, b) => a.species.CompareTo(b.species));
        }

        public static int ChooseLOD(float distanceSquared, Vector3 limits)
        {
            if (distanceSquared < limits.x * limits.x) return 0;
            if (distanceSquared < limits.y * limits.y) return 1;
            if (distanceSquared < limits.z * limits.z) return 2;
            return -1;
        }

        void Draw(Camera camera)
        {
            if (!library || library.species == null || plants == null || plants.Length == 0
                || camera.cameraType == CameraType.Preview || (camera.cullingMask & (1 << gameObject.layer)) == 0)
                return;
            if (cells == null) PrepareCells();
            DrawCells(camera, transform, library, cells, seasons, plants.Length);
        }

        static bool Outside(Vector3 root, float radius)
        {
            for (int i = 0; i < 6; ++i)
                if (Planes[i].GetDistanceToPoint(root) < -radius) return true;
            return false;
        }

        // 手绘实例和镜头附近的自动草坪共用原型、风场、分级与提交逻辑。
        internal static void DrawCells(Camera camera, Transform transform, EmpyreanPlantLibrary library,
            List<Cell> cells, EmpyreanSeasons seasons, int total, float radius = float.PositiveInfinity)
        {
            var stats = new EmpyreanSeasons.Stats { total = total };
            int forced = seasons ? seasons.ForcedLOD : -1;
            int layer = transform.gameObject.layer;
            var toWorld = transform.localToWorldMatrix;
            var eye = transform.InverseTransformPoint(camera.transform.position);
            GeometryUtility.CalculateFrustumPlanes(camera.projectionMatrix * camera.worldToCameraMatrix * toWorld, Planes);
            int index = 0;
            while (index < cells.Count)
            {
                int species = cells[index].species;
                int first = index;
                while (index < cells.Count && cells[index].species == species) ++index;
                if ((uint)species >= (uint)library.species.Length) continue;
                var model = library.Resolve(species);
                var limits = library.species[species].distances * QualitySettings.lodBias;
                foreach (var batch in Batches) batch.count = 0;
                for (int j = first; j < index; ++j)
                {
                    var cell = cells[j];
                    if (cell.instances.Count == 0) continue;
                    float maxDistance = Mathf.Min(radius, limits.z * cell.maxScale);
                    if (cell.bounds.SqrDistance(eye) >= maxDistance * maxDistance) continue;
                    var bounds = cell.bounds;
                    bounds.Expand(2 * (model.radius + 0.5f) * cell.maxScale);
                    if (!GeometryUtility.TestPlanesAABB(Planes, bounds)) continue;
                    foreach (var instance in cell.instances)
                    {
                        var m = instance.local;
                        var position = new Vector3(m.m03, m.m13, m.m23);
                        float distance = (position - eye).sqrMagnitude;
                        if (distance >= radius * radius) continue;
                        int lod = ChooseLOD(distance, limits * instance.scale);
                        if (lod < 0 || Outside(position, (model.radius + 0.05f) * instance.scale)) continue;
                        if (forced >= 0) lod = forced;
                        var batch = Batches[lod];
                        batch.roots[batch.count] = toWorld * m;
                        batch.wet |= instance.waterLine > 0;
                        batch.waterLines[batch.count] = instance.waterLine;
                        batch.phases[batch.count++] = instance.phase;
                        if (batch.count == BatchSize) Submit(camera, layer, model.levels[lod], lod, seasons, ref stats);
                    }
                }
                for (int lod = 0; lod < 3; ++lod)
                    if (Batches[lod].count > 0) Submit(camera, layer, model.levels[lod], lod, seasons, ref stats);
            }
            if (seasons) seasons.Record(camera, stats);
        }

        static void Submit(Camera camera, int layer, EmpyreanPlantLibrary.Part[] parts, int lod,
            EmpyreanSeasons seasons, ref EmpyreanSeasons.Stats stats)
        {
            var batch = Batches[lod];
            properties ??= new MaterialPropertyBlock();
            bool rendered = false;
            foreach (var part in parts)
            {
                if (!part.material || !part.mesh) continue;
                var args = new RenderParams(part.material) { camera = camera, layer = layer };
                bool wind = part.material.HasProperty(Phase);
                rendered = true;
                stats.triangles += (int)(part.mesh.GetIndexCount(part.submesh) / 3) * batch.count;
                if (wind)
                {
                    properties.Clear();
                    if (seasons)
                    {
                        properties.SetVector(EmpyreanSeasons.Climate, seasons.Weights);
                        properties.SetFloat(EmpyreanSeasons.WindPower, seasons.Wind);
                        properties.SetMatrix(EmpyreanSeasons.WorldToMap, seasons.transform.worldToLocalMatrix);
                    }
                    else properties.SetMatrix(EmpyreanSeasons.WorldToMap, Matrix4x4.identity);
                    args.matProps = properties;
                }
                for (int i = 0; i < batch.count; ++i) Matrices[i] = batch.roots[i] * part.offset;
                if (SystemInfo.supportsInstancing && part.material.enableInstancing)
                {
                    ++stats.batches;
                    if (wind) properties.SetFloatArray(Phase, batch.phases);
                    if (wind && batch.wet) properties.SetFloatArray(WaterLine, batch.waterLines);
                    Graphics.RenderMeshInstanced(args, part.mesh, part.submesh, Matrices, batch.count);
                }
                else
                {
                    stats.batches += batch.count;
                    for (int i = 0; i < batch.count; ++i)
                    {
                        if (wind) properties.SetFloat(Phase, batch.phases[i]);
                        if (wind && batch.wet) properties.SetFloat(WaterLine, batch.waterLines[i]);
                        Graphics.RenderMesh(args, part.mesh, part.submesh, Matrices[i]);
                    }
                }
            }
            if (rendered)
            {
                if (lod == 0) stats.lod0 += batch.count;
                else if (lod == 1) stats.lod1 += batch.count;
                else stats.lod2 += batch.count;
            }
            batch.count = 0;
            batch.wet = false;
        }
    }
}

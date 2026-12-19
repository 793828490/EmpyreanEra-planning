using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using Cell = Empyrean.Terrain.EmpyreanVegetation.Cell;

namespace Empyrean.Terrain
{
    /// <summary>只在镜头附近的草地生成草丛。每个单元由地图坐标独立采样，不写回预制体。</summary>
    [ExecuteAlways, DisallowMultipleComponent]
    public sealed class EmpyreanGrass : MonoBehaviour
    {
        public EmpyreanPlantLibrary library;
        [Tooltip("留空时游戏使用主摄像机，编辑时使用当前视图。分屏时可指定生成中心。")]
        public Camera focus;
        public int seed = 731;
        [Range(8, 64)] public float radius = 32;
        [Range(0.2f, 1)] public float minGrass = 0.58f;
        [Range(0, 60)] public float maxSlope = 28;
        [Tooltip("每个 8 米单元每轴的采样数。")]
        [Range(6, 18)] public int density = 14;
        [Range(512, 32768)] public int maxInstances = 16384;
        [Range(1, 32)] public int cellsPerFrame = 12;
        [HideInInspector] public int columns;
        [HideInInspector] public float width, height, tileWidth, tileHeight;
        [HideInInspector] public MeshFilter[] sources;

        public int ActiveInstances { get; private set; }
        public int ActiveCells => active.Count;
        public int SampledTiles => grids.Count;

        const float Size = 8;
        readonly List<Cell> draw = new List<Cell>();
        readonly List<Vector2Int> candidates = new List<Vector2Int>();
        readonly Stack<Cell> pool = new Stack<Cell>();
        readonly Queue<Vector2Int> pending = new Queue<Vector2Int>();
        readonly Dictionary<int, Grid> grids = new Dictionary<int, Grid>();
        readonly List<int> evict = new List<int>();
        Dictionary<Vector2Int, Cell> active = new Dictionary<Vector2Int, Cell>();
        Dictionary<Vector2Int, Cell> next = new Dictionary<Vector2Int, Cell>();
        Vector2Int anchor;
        EmpyreanSeasons seasons;
        bool dirty = true, elevationChanged = true;
        float lowest, highest;

        // v1 的 LOD0 是由西向东、由南向北的矩形格网。分块尾格宽度与一般格子可能不同。
        // 仅在首次触及一块时读取其顶点；二分定位采样格，沿导出时的同一条对角线插值。
        sealed class Grid
        {
            readonly Vector3[] points;
            readonly Color[] weights;
            readonly List<Vector3> channels = new List<Vector3>();
            readonly int stride;

            public Grid(Mesh mesh)
            {
                points = mesh.vertices;
                weights = mesh.colors;
                mesh.GetUVs(2, channels);
                while (stride < points.Length && points[stride].z == 0) ++stride;
            }

            int Interval(float position, int step, int axis, int count)
            {
                int low = 0, high = count - 1;
                while (high - low > 1)
                {
                    int mid = (high + low) / 2;
                    if (points[mid * step][axis] <= position) low = mid;
                    else high = mid;
                }
                return low;
            }

            public bool Sample(float x, float z, float threshold, float slopeCos2, out float elevation, out Vector3 up)
            {
                elevation = 0;
                up = Vector3.up;
                if (stride < 2 || points.Length < 2 * stride || points.Length % stride != 0
                    || weights.Length != points.Length || channels.Count != points.Length) return false;
                int a = Interval(x, 1, 0, stride) + Interval(z, stride, 2, points.Length / stride) * stride;
                int b = a + stride + 1;
                Vector3 diagonal = points[b] - points[a];
                float u = (x - points[a].x) / diagonal.x, v = (z - points[a].z) / diagonal.z;
                int c = a + (u > v ? 1 : stride);
                float wa = 1 - Mathf.Max(u, v), wb = Mathf.Min(u, v), wc = Mathf.Abs(u - v);
                if (wa * weights[a].r + wb * weights[b].r + wc * weights[c].r < threshold) return false;
                if (wa * channels[a].z + wb * channels[b].z + wc * channels[c].z > 0) return false;
                var normal = Vector3.Cross(diagonal, points[c] - points[a]);
                if (normal.y * normal.y < slopeCos2 * normal.sqrMagnitude) return false;
                up = normal.y < 0 ? -normal : normal;
                elevation = wa * points[a].y + wb * points[b].y + wc * points[c].y;
                return true;
            }
        }

        void OnEnable()
        {
            Refresh();
            seasons = GetComponent<EmpyreanSeasons>();
            Camera.onPreCull += BeforeCull;
            RenderPipelineManager.beginCameraRendering += BeforeRender;
        }

        void OnDisable()
        {
            Camera.onPreCull -= BeforeCull;
            RenderPipelineManager.beginCameraRendering -= BeforeRender;
            Clear();
        }

        void OnValidate() => Refresh();
        public void Refresh() => dirty = elevationChanged = true;
        void BeforeCull(Camera camera)
        {
            if (!GraphicsSettings.currentRenderPipeline) Draw(camera);
        }
        void BeforeRender(ScriptableRenderContext context, Camera camera) => Draw(camera);

        void Clear()
        {
            active.Clear();
            next.Clear();
            draw.Clear();
            pending.Clear();
            pool.Clear();
            grids.Clear();
            ActiveInstances = 0;
            dirty = true;
        }

        // 世界总览、飞行镜头远离所有地块时，连候选点也不生成。
        // LOD0 的顶点 Y 已是世界根节点坐标系下的海拔，无需读取顶点数组。
        bool NearWorld(Vector3 eye)
        {
            if (eye.x < -radius || eye.x > width + radius || eye.z < -radius || eye.z > height + radius)
                return false;
            if (elevationChanged)
            {
                lowest = float.PositiveInfinity;
                highest = float.NegativeInfinity;
                foreach (var source in sources)
                {
                    if (!source || !source.sharedMesh) continue;
                    var bounds = source.sharedMesh.bounds;
                    lowest = Mathf.Min(lowest, bounds.min.y);
                    highest = Mathf.Max(highest, bounds.max.y);
                }
                elevationChanged = lowest > highest;
            }
            return eye.y >= lowest - radius && eye.y <= highest + radius;
        }

        // 候选按离中心的距离排序。相机跨过单元边界时只淘汰离开的部分，回收原有缓冲。
        void MoveWindow(Vector2Int center)
        {
            anchor = center;
            dirty = false;
            int range = Mathf.CeilToInt(radius / Size) + 1;
            candidates.Clear();
            pending.Clear();
            for (int z = -range; z <= range; ++z)
                for (int x = -range; x <= range; ++x)
                {
                    var key = center + new Vector2Int(x, z);
                    if (key.x < 0 || key.y < 0 || key.x * Size >= width || key.y * Size >= height) continue;
                    int dx = Mathf.Max(0, Mathf.Abs(x) - 1), dz = Mathf.Max(0, Mathf.Abs(z) - 1);
                    if ((dx * dx + dz * dz) * Size * Size < radius * radius) candidates.Add(key);
                }
            candidates.Sort((a, b) => ((a - center).sqrMagnitude).CompareTo((b - center).sqrMagnitude));
            int limit = Mathf.Min(candidates.Count, maxInstances / (density * density));
            for (int i = 0; i < limit; ++i)
            {
                var key = candidates[i];
                if (active.TryGetValue(key, out var cell))
                {
                    next.Add(key, cell);
                    active.Remove(key);
                }
                else pending.Enqueue(key);
            }
            foreach (var old in active.Values)
            {
                ActiveInstances -= old.instances.Count;
                old.instances.Clear();
                pool.Push(old);
            }
            active.Clear();
            (active, next) = (next, active);
            draw.Clear();
            draw.AddRange(active.Values);
            evict.Clear();
            foreach (int index in grids.Keys)
            {
                float x = (index % columns) * tileWidth, z = (index / columns) * tileHeight;
                if (x + tileWidth <= (center.x - range) * Size || x >= (center.x + range + 1) * Size
                    || z + tileHeight <= (center.y - range) * Size || z >= (center.y + range + 1) * Size)
                    evict.Add(index);
            }
            foreach (int index in evict) grids.Remove(index);
        }

        static float Random01(ref uint state)
        {
            state ^= state << 13;
            state ^= state >> 17;
            state ^= state << 5;
            return (state & 0xffffffu) / 16777216f;
        }

        void Populate(Vector2Int key)
        {
            var cell = pool.Count > 0 ? pool.Pop() : new Cell();
            var step = Size / density;
            float slopeCos = Mathf.Cos(maxSlope * Mathf.Deg2Rad);
            uint hash = (uint)key.x * 73856093u ^ (uint)key.y * 19349663u ^ (uint)seed;
            for (int i = 0; i < density * density; ++i)
            {
                uint state = hash ^ ((uint)i + 1) * 2654435761u;
                float x = key.x * Size + (i % density + 0.1f + 0.8f * Random01(ref state)) * step;
                float z = key.y * Size + (i / density + 0.1f + 0.8f * Random01(ref state)) * step;
                if (x >= width || z >= height) continue;
                int col = Mathf.FloorToInt(x / tileWidth), row = Mathf.FloorToInt(z / tileHeight);
                int index = row * columns + col;
                if (!grids.TryGetValue(index, out var grid))
                {
                    var source = sources[index];
                    if (!source || !source.gameObject.activeInHierarchy || !source.sharedMesh || !source.sharedMesh.isReadable)
                        continue;
                    grids[index] = grid = new Grid(source.sharedMesh);
                }
                if (!grid.Sample(x - col * tileWidth, z - row * tileHeight, minGrass, slopeCos * slopeCos,
                    out float y, out var up))
                    continue;
                var rotation = Quaternion.FromToRotation(Vector3.up, up) * Quaternion.Euler(0, Random01(ref state) * 360, 0);
                cell.Add(new Vector3(x, y, z), rotation, 0.8f + 0.4f * Random01(ref state),
                         Random01(ref state) * 2 * Mathf.PI);
            }
            active.Add(key, cell);
            draw.Add(cell);
            ActiveInstances += cell.instances.Count;
        }

        void Draw(Camera camera)
        {
            if (!library || library.species == null || sources == null || sources.Length == 0
                || (camera.cameraType != CameraType.Game && camera.cameraType != CameraType.SceneView)
                || (camera.cullingMask & (1 << gameObject.layer)) == 0) return;
            var center = focus ? focus : Application.isPlaying ? Camera.main : null;
            var eye = transform.InverseTransformPoint((center ? center : camera).transform.position);
            if (!NearWorld(eye))
            {
                if (!dirty || active.Count > 0 || pending.Count > 0) Clear();
                return;
            }
            var key = new Vector2Int(Mathf.FloorToInt(eye.x / Size), Mathf.FloorToInt(eye.z / Size));
            if (dirty) Clear();
            if (dirty || key != anchor) MoveWindow(key);
            for (int i = 0; i < cellsPerFrame && pending.Count > 0; ++i) Populate(pending.Dequeue());
            EmpyreanVegetation.DrawCells(camera, transform, library, draw, seasons, ActiveInstances, radius);
        }
    }
}

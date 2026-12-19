using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Empyrean.Terrain
{
    /// <summary>一份世界一套四季状态。地表、手绘实例和自动草坪使用相同的混合权重。</summary>
    [ExecuteAlways, DisallowMultipleComponent]
    public sealed class EmpyreanSeasons : MonoBehaviour
    {
        [SerializeField, Tooltip("0 春，1 夏，2 秋，3 冬，4 回春。小数表示过渡。")]
        [Range(0, 4)] float season = 1;
        [SerializeField, Range(0, 2)] float wind = 1;
        [SerializeField, Tooltip("花草树石的调试档位。-1 自动，0 近，1 中，2 远。保留视锥和最远距离剔除。")]
        [Range(-1, 2)] int forcedLOD = -1;

        public float Season
        {
            get => season;
            set
            {
                float next = Mathf.Repeat(value, 4);
                if (season == next) return;
                season = next;
                Apply();
            }
        }
        public float Wind { get => wind; set => wind = Mathf.Clamp(value, 0, 2); }
        public int ForcedLOD { get => forcedLOD; set => forcedLOD = Mathf.Clamp(value, -1, 2); }

        // 统计指本世界为此相机提交的实例和三角形，不含地表和水面，不等同于逐像素可见量。
        public struct Stats
        {
            public int total, lod0, lod1, lod2, batches, triangles;
            public int culled => total - lod0 - lod1 - lod2;
        }

        sealed class View
        {
            public Stats pending, completed;
        }

        readonly Dictionary<Camera, View> views = new Dictionary<Camera, View>();
        internal static readonly int Climate = Shader.PropertyToID("_SeasonWeights");
        internal static readonly int WindPower = Shader.PropertyToID("_WindPower");
        internal static readonly int WorldToMap = Shader.PropertyToID("_WorldToMap");
        internal Vector4 Weights { get; private set; } = new Vector4(0, 1, 0, 0);
        readonly List<MeshRenderer> ground = new List<MeshRenderer>();
        MaterialPropertyBlock properties;
        bool rebuild = true, changed = true;

        void OnEnable()
        {
            Camera.onPostRender += EndCamera;
            RenderPipelineManager.endCameraRendering += EndSRP;
            Refresh();
        }
        void OnDisable()
        {
            Camera.onPostRender -= EndCamera;
            RenderPipelineManager.endCameraRendering -= EndSRP;
            views.Clear();
        }
        void OnValidate() => changed = true;
        void OnTransformChildrenChanged() => rebuild = true;
        void Update()
        {
            if (changed || rebuild) Apply();
        }

        /// <summary>动态加载地块或更换地表材质后调用。不会修改共享材质资源。</summary>
        public void Refresh()
        {
            rebuild = true;
            Apply();
        }

        void Apply()
        {
            float t = Mathf.Repeat(season, 4);
            int i = Mathf.FloorToInt(t);
            float blend = Mathf.SmoothStep(0, 1, t - i);
            Vector4 weights = Vector4.zero;
            weights[i] = 1 - blend;
            weights[(i + 1) % 4] = blend;
            Weights = weights;
            changed = false;
            if (rebuild)
            {
                GetComponentsInChildren(true, ground);
                ground.RemoveAll(r => !r.sharedMaterial || !r.sharedMaterial.HasProperty(Climate));
                rebuild = false;
            }
            properties ??= new MaterialPropertyBlock();
            foreach (var renderer in ground)
            {
                if (!renderer) continue;
                renderer.GetPropertyBlock(properties);
                properties.SetVector(Climate, weights);
                renderer.SetPropertyBlock(properties);
            }
        }

        public Stats GetStats(Camera camera) =>
            camera && views.TryGetValue(camera, out var view) ? view.completed : default;

        internal void Record(Camera camera, Stats values)
        {
            if (!isActiveAndEnabled) return;
            if (!views.TryGetValue(camera, out var view))
            {
                // 编辑器中会不断创建临时摄像机，仅保留最近一批视图的统计。
                if (views.Count >= 32) views.Clear();
                views.Add(camera, view = new View());
            }
            view.pending.total += values.total;
            view.pending.lod0 += values.lod0;
            view.pending.lod1 += values.lod1;
            view.pending.lod2 += values.lod2;
            view.pending.batches += values.batches;
            view.pending.triangles += values.triangles;
        }

        void EndSRP(ScriptableRenderContext context, Camera camera) => EndCamera(camera);
        void EndCamera(Camera camera)
        {
            if (!views.TryGetValue(camera, out var view)) return;
            view.completed = view.pending;
            view.pending = default;
        }
    }
}

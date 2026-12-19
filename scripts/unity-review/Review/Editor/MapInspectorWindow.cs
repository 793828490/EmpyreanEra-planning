using System;
using System.Collections.Generic;
using System.Linq;
using Empyrean.Terrain;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Empyrean.Review.Editor
{
    // 独立于预设镜头的临时检查工具。对导入的场景实例生效，不写材质资产和预制体。
    internal sealed class MapInspection : IDisposable
    {
        internal struct Spot
        {
            public Vector3 position;
            public float height;
        }

        public readonly EmpyreanSeasons world;
        public readonly LODGroup[] groups;
        public readonly Bounds bounds;
        public readonly long[] faces = new long[4];
        public readonly string[] names;
        public readonly List<Spot>[] points;
        public int Ground { get; private set; } = -1;
        readonly int initialLod;
        readonly float initialSeason, initialWind;
        bool restored;

        internal MapInspection(EmpyreanSeasons target)
        {
            if (!target || EditorUtility.IsPersistent(target) || !target.gameObject.scene.IsValid() || !target.isActiveAndEnabled)
                throw new InvalidOperationException("请选择场景中已启用的世界。");
            EmpyreanCheck.Inspect(target);
            world = target;
            initialLod = target.ForcedLOD;
            initialSeason = target.Season;
            initialWind = target.Wind;
            var grass = target.GetComponent<EmpyreanGrass>();
            groups = new LODGroup[grass.sources.Length];
            var all = grass.sources[0].GetComponent<Renderer>().bounds;
            for (int i=0; i<groups.Length; i++)
            {
                groups[i] = grass.sources[i].transform.parent.GetComponent<LODGroup>();
                var levels = groups[i].GetLODs();
                foreach (var r in levels[0].renderers) all.Encapsulate(r.bounds);
                for (int k=0; k<4; k++)
                    foreach (var r in levels[k].renderers)
                    {
                        var mesh = r.GetComponent<MeshFilter>().sharedMesh;
                        for (int sub=0; sub<mesh.subMeshCount; sub++) faces[k] += mesh.GetIndexCount(sub)/3;
                    }
            }
            bounds = all;
            var models = grass.library.species;
            var lookup = new Dictionary<string, List<Spot>>();
            var json = AssetDatabase.LoadAssetAtPath<TextAsset>("Assets/Review/Catalog.json");
            var items = json ? JsonUtility.FromJson<TerrainReview.Catalog>(json.text).items : null;
            foreach (var tile in world.GetComponentsInChildren<EmpyreanVegetation>(true))
            {
                if (tile.plants == null) continue;
                foreach (var plant in tile.plants)
                {
                    var item = items != null && plant.species < items.Length ? items[plant.species] : null;
                    string label = item?.name ?? models[plant.species].name;
                    if (!lookup.TryGetValue(label, out var list)) lookup.Add(label, list=new List<Spot>());
                    list.Add(new Spot {
                        position = tile.transform.TransformPoint(new Vector3(plant.x,plant.y,plant.z)),
                        height = (item?.height ?? models[plant.species].meshes[0].bounds.size.y) *
                                 plant.scale * Mathf.Abs(tile.transform.lossyScale.y)
                    });
                }
            }
            var keys = lookup.Keys.OrderBy(s=>s).ToArray();
            points = keys.Select(k=>lookup[k]).ToArray();
            names = keys.Select(k=>$"{k}   × {lookup[k].Count}").ToArray();
        }

        internal void Force(int ground, int instances)
        {
            if (ground != Ground)
            {
                foreach (var group in groups) if (group) group.ForceLOD(ground);
                Ground = ground;
            }
            world.ForcedLOD = instances;
        }

        public void Dispose()
        {
            if (restored) return;
            restored = true;
            if (Ground != -1)
                foreach (var group in groups) if (group) group.ForceLOD(-1);
            if (!world) return;
            world.ForcedLOD = initialLod;
            world.Season = initialSeason;
            world.Wind = initialWind;
        }
    }

    public sealed class MapInspectorWindow : EditorWindow
    {
        static readonly string[] GroundNames = {"自动","LOD 0","LOD 1","LOD 2","LOD 3"};
        static readonly string[] PlantNames = {"自动","LOD 0","LOD 1","LOD 2"};
        static readonly string[] SeasonNames = {"春","夏","秋","冬"};
        MapInspection current;
        Vector2 scroll;
        int tile, kind, index;
        bool cycle;
        double lastTime;
        string issue;

        [MenuItem("Tools/晴空纪/预览自定义地图")]
        public static void Open()
        {
            var w = GetWindow<MapInspectorWindow>("地图预览");
            w.minSize = new Vector2(338,395);
            w.Attach();
        }

        void OnEnable()
        {
            EditorSceneManager.sceneSaving += BeforeSave;
            EditorSceneManager.sceneClosing += BeforeClose;
            EditorApplication.playModeStateChanged += BeforePlay;
        }
        void OnDisable()
        {
            EditorSceneManager.sceneSaving -= BeforeSave;
            EditorSceneManager.sceneClosing -= BeforeClose;
            EditorApplication.playModeStateChanged -= BeforePlay;
            Release();
        }
        void BeforeSave(Scene s,string path) => CheckScene(s);
        void BeforeClose(Scene s,bool removing) => CheckScene(s);
        void CheckScene(Scene scene)
        {
            if (current!=null && (!current.world || current.world.gameObject.scene==scene)) Release();
        }
        void BeforePlay(PlayModeStateChange state)
        {
            if (state==PlayModeStateChange.ExitingEditMode) Release();
        }
        void Release()
        {
            cycle=false;
            current?.Dispose();
            current=null;
            SceneView.RepaintAll();
        }

        void Attach()
        {
            Release();
            issue=null;
            var go=Selection.activeGameObject;
            var selected=go ? go.GetComponentInParent<EmpyreanSeasons>(true) : null;
            if (!selected || EditorApplication.isPlayingOrWillChangePlaymode) return;
            tile=kind=index=0;
            try { current=new MapInspection(selected); }
            catch (InvalidOperationException e) { issue=e.Message; }
            lastTime=EditorApplication.timeSinceStartup;
        }

        void Update()
        {
            if (current==null) return;
            var w=current.world;
            if (!w || !w.isActiveAndEnabled) { Release(); Repaint(); return; }
            double now=EditorApplication.timeSinceStartup;
            if (now-lastTime<1.0/24) return;
            if (cycle) w.Season+=(float)Math.Min(now-lastTime,.1)/3;
            lastTime=now;
            if (cycle || w.Wind>0)
            {
                EditorApplication.QueuePlayerLoopUpdate();
                SceneView.RepaintAll();
            }
            Repaint();
        }

        static void Frame(Vector3 point,float size,float pitch)
        {
            var view=SceneView.lastActiveSceneView;
            if (!view) view=GetWindow<SceneView>();
            view.LookAt(point,Quaternion.Euler(pitch,0,0),Mathf.Max(.55f,size),false,true);
            view.Repaint();
        }

        void OnGUI()
        {
            scroll=EditorGUILayout.BeginScrollView(scroll);
            try
            {
                if (EditorApplication.isPlayingOrWillChangePlaymode)
                {
                    EditorGUILayout.HelpBox("请退出 Play 后再检查自定义地图。", MessageType.Info);
                    return;
                }
                EditorGUILayout.Space(6);
                EditorGUILayout.BeginHorizontal();
                if (GUILayout.Button("检查当前所选世界",GUILayout.Height(26))) Attach();
                if (current!=null && GUILayout.Button("结束预览",GUILayout.Height(26))) Release();
                EditorGUILayout.EndHorizontal();
                if (current==null || !current.world)
                {
                    EditorGUILayout.HelpBox(issue ?? "在空场景中使用「Tools → 晴空纪 → 导入世界地形」。选中世界根物体或地块，再点击上方按钮。",MessageType.Info);
                    return;
                }
                var w=current.world;
                EditorGUILayout.LabelField(w.name+"   ·   "+current.groups.Length+" 块",EditorStyles.boldLabel);
                EditorGUI.BeginChangeCheck();
                EditorGUILayout.Space(5);
                EditorGUILayout.BeginHorizontal();
                for (int k=0;k<4;++k)
                    if (GUILayout.Button(SeasonNames[k])) { cycle=false; w.Season=k; }
                if (GUILayout.Button(cycle?"暂停":"轮播")) cycle=!cycle;
                EditorGUILayout.EndHorizontal();
                float phase=EditorGUILayout.Slider("季节进度",w.Season,0,4);
                if (!Mathf.Approximately(phase,w.Season)) { cycle=false; w.Season=phase; }
                w.Wind=EditorGUILayout.Slider("风力",w.Wind,0,2);
                EditorGUILayout.Space(6);
                EditorGUILayout.LabelField("地形 LOD",EditorStyles.boldLabel);
                int level=GUILayout.Toolbar(current.Ground+1,GroundNames)-1;
                EditorGUILayout.LabelField("全图三角形    "+string.Join(" / ",current.faces),EditorStyles.miniLabel);
                EditorGUILayout.LabelField("花草树石 LOD",EditorStyles.boldLabel);
                int objects=GUILayout.Toolbar(w.ForcedLOD+1,PlantNames)-1;
                current.Force(level,objects);
                var view=SceneView.lastActiveSceneView;
                if (view)
                {
                    var s=w.GetStats(view.camera);
                    EditorGUILayout.LabelField($"场景相机提交实例    {s.lod0}  /  {s.lod1}  /  {s.lod2}   ·   {s.triangles:N0} 面",EditorStyles.miniLabel);
                }
                EditorGUILayout.Space(8);
                EditorGUILayout.LabelField("定位到 Scene 视图",EditorStyles.boldLabel);
                if (GUILayout.Button("查看全图")) Frame(current.bounds.center,current.bounds.extents.magnitude*1.1f,62);
                if (current.groups.Length>1) tile=EditorGUILayout.IntSlider("地块编号",tile,0,current.groups.Length-1);
                var group=current.groups[tile];
                if (group && GUILayout.Button("查看 "+group.name))
                    Frame(group.transform.TransformPoint(group.localReferencePoint),group.size*.8f,50);
                if (current.names.Length>0)
                {
                    int picked=EditorGUILayout.Popup("手绘品种",kind,current.names);
                    if (kind!=picked) { kind=picked; index=0; }
                    var sites=current.points[kind];
                    if (sites.Count>1) index=EditorGUILayout.IntSlider("实例序号",index+1,1,sites.Count)-1;
                    var spot=sites[index];
                    if (GUILayout.Button("近看实例  "+spot.position.ToString("F1")))
                        Frame(spot.position+Vector3.up*spot.height*.45f,spot.height*.9f,spot.height<2?26:10);
                }
                EditorGUILayout.HelpBox("临时检查，不写入模型资源。结束预览、保存场景或进入 Play 时恢复原季节和风力，地形恢复自动选级。",MessageType.None);
                if (EditorGUI.EndChangeCheck()) SceneView.RepaintAll();
            }
            finally { EditorGUILayout.EndScrollView(); }
        }
    }
}

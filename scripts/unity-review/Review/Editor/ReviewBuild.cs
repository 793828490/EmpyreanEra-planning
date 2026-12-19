using System;
using System.IO;
using System.Linq;
using Empyrean.Terrain;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace Empyrean.Review.Editor
{
    // 由 scripts/unity-review/build.mjs 在新的临时工程中调用。
    public static partial class ReviewBuild
    {
        internal const string ScenePath = "Assets/Scenes/TerrainReview.unity";
        const string Assets = "Assets/Review/";

        static void Check(bool condition,string message)
        {
            if (!condition) throw new InvalidOperationException(message);
        }

        static string Arg(string key)
        {
            string[] args = Environment.GetCommandLineArgs();
            int index = Array.IndexOf(args, key);
            if (index < 0 || index+1 >= args.Length) throw new ArgumentException(key);
            return args[index+1];
        }

        static Material Material(string label, string suffix="")
        {
            var shader = Shader.Find("Empyrean/Review " + label);
            Check(shader && !ShaderUtil.ShaderHasError(shader), "Shader: " + label);
            var m = new Material(shader) {name = label+suffix};
            AssetDatabase.CreateAsset(m, Assets + label + suffix + ".mat");
            return m;
        }

        static EmpyreanSeasons Import(string key, string label, int expected)
        {
            var go = EmpyreanImport.Import(Arg(key));
            Check(go.GetComponentsInChildren<LODGroup>(true).Length == expected, label + " 分块数不符。");
            string prefab = PrefabUtility.GetPrefabAssetPathOfNearestInstanceRoot(go);
            string original = Path.GetDirectoryName(prefab).Replace('\\','/');
            string error = AssetDatabase.MoveAsset(original, "Assets/" + label);
            Check(string.IsNullOrEmpty(error),error);
            return go.GetComponent<EmpyreanSeasons>();
        }

        static void Exhibition(TerrainReview review)
        {
            var root = new GameObject("标本台 · 共享模型");
            review.study = root.AddComponent<EmpyreanSeasons>();
            var specimen = new GameObject("标本");
            specimen.transform.SetParent(root.transform, false);
            review.specimen = specimen.AddComponent<EmpyreanVegetation>();
            review.specimen.library = review.forest.GetComponent<EmpyreanGrass>().library;
            review.specimen.plants = new[] {new EmpyreanVegetation.Plant {species=18,scale=1,phase=1.8f}};
            var basePlane = new GameObject("展台");
            review.stage = basePlane.transform;
            review.stage.SetParent(root.transform,false);
            var mesh = new Mesh { name="Stage", vertices=new[] {
                new Vector3(-80,0,-80),new Vector3(-80,0,80),new Vector3(80,0,80),new Vector3(80,0,-80)
            }, triangles=new[] {0,1,2, 0,2,3}};
            AssetDatabase.CreateAsset(mesh, Assets+"Stage.asset");
            basePlane.AddComponent<MeshFilter>().sharedMesh = mesh;
            basePlane.AddComponent<MeshRenderer>().sharedMaterial = Material("Stage");
            root.SetActive(false);
        }

        static void Player()
        {
            PlayerSettings.companyName = "Empyrean Era";
            PlayerSettings.productName = "晴空纪 · 地形验收";
            PlayerSettings.defaultScreenWidth = 1440;
            PlayerSettings.defaultScreenHeight = 900;
            PlayerSettings.fullScreenMode = FullScreenMode.Windowed;
            PlayerSettings.resizableWindow = true;
            PlayerSettings.runInBackground = false;
            PlayerSettings.colorSpace = ColorSpace.Gamma;
            PlayerSettings.SetScriptingBackend(UnityEditor.Build.NamedBuildTarget.Standalone,ScriptingImplementation.Mono2x);
            QualitySettings.lodBias = 1;
            QualitySettings.antiAliasing = 4;
        }

        static ShaderVariantCollection WindVariants()
        {
            // 脚本在游戏运行时提交实例。林地启用线性雾，标本台关闭雾。
            var variants = new ShaderVariantCollection();
            Shader wind = Shader.Find("Empyrean/Wind");
            variants.Add(new ShaderVariantCollection.ShaderVariant(wind,PassType.Normal,"INSTANCING_ON"));
            variants.Add(new ShaderVariantCollection.ShaderVariant(wind,PassType.Normal,"INSTANCING_ON","FOG_LINEAR"));
            AssetDatabase.CreateAsset(variants, Assets + "Wind.shadervariants");
            return variants;
        }

        public static void Create()
        {
            Check(Application.isBatchMode && !File.Exists(ScenePath),"请仅在新的构建目录生成。");
            Player();
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            var lens = new GameObject("验收镜头 · Play").AddComponent<Camera>();
            lens.gameObject.tag = "MainCamera";
            lens.gameObject.AddComponent<AudioListener>();
            lens.transform.position = TerrainReview.GroveEye;
            lens.transform.LookAt(TerrainReview.GroveAim);
            lens.nearClipPlane = .055f;
            lens.farClipPlane = 190;
            lens.fieldOfView = TerrainReview.GroveFov;
            lens.allowHDR = false;
            lens.allowMSAA = true;
            lens.useOcclusionCulling = false;
            var review = lens.gameObject.AddComponent<TerrainReview>();
            lens.gameObject.AddComponent<ReviewHud>();
            review.sky = Material("Sky");
            review.windVariants = WindVariants();
            review.gridMaterials = new Material[4];
            for (int i=0;i<4;i++)
            {
                var m=Material("Grid",i.ToString());
                m.SetColor("_Tint",TerrainReview.LevelTints[i]);
                EditorUtility.SetDirty(m);
                review.gridMaterials[i]=m;
            }
            review.catalog = JsonUtility.FromJson<TerrainReview.Catalog>(AssetDatabase.LoadAssetAtPath<TextAsset>(Assets+"Catalog.json").text);
            review.forest = Import("-reviewForest","Forest",12);
            review.world = Import("-reviewWorld","Continent",96);
            review.world.gameObject.SetActive(false);
            review.forest.Season = 0;
            PrefabUtility.RecordPrefabInstancePropertyModifications(review.forest);
            Exhibition(review);
            RenderSettings.skybox = review.sky;
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogStartDistance = 15;
            RenderSettings.fogEndDistance = 157;
            RenderSettings.fogColor = new Color(.89f,.9f,.88f);
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = Color.white;
            AssetDatabase.CreateFolder("Assets","Scenes");
            Check(EditorSceneManager.SaveScene(scene,ScenePath),"无法保存验收场景。");
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath,true) };
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("[Review] Create OK");
        }

        public static void Standalone()
        {
            string folder=Path.Combine(Arg("-reviewProof"),"Standalone");
            Directory.CreateDirectory(folder);
            var result=BuildPipeline.BuildPlayer(new BuildPlayerOptions {
                scenes=new[] { ScenePath },
                locationPathName=Path.Combine(folder,"TerrainReview.exe"),
                target=BuildTarget.StandaloneWindows64,options=BuildOptions.StrictMode
            }).summary;
            Check(result.result==BuildResult.Succeeded && result.totalErrors==0,"Windows 构建失败。");
            Debug.Log($"[Review] Standalone OK · {result.totalSize:N0} bytes");
        }
    }
}

using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Empyrean.Terrain;
using UnityEditor;
using UnityEditor.Media;
using UnityEditor.SceneManagement;
using UnityEngine;
using Object = UnityEngine.Object;
using View = Empyrean.Review.TerrainReview.View;

namespace Empyrean.Review.Editor
{
    // 从干净工程进入 Play Mode，直接对运行时相机和统计断言。仅命令行显式指定时执行。
    public static partial class ReviewBuild
    {
        const string Key = "Empyrean.Review.Run";
        static string proof;
        static TerrainReview app;
        static RenderTexture screen;
        static Texture2D texture;
        static MediaEncoder movie;
        static int frame;
        static int lastFrame = -1;
        static double started;
        const int Fps = 24;
        const int Duration = 14;

        public static void Exercise()
        {
            Check(Application.isBatchMode,"仅供批处理使用。");
            proof = Arg("-reviewProof");
            EditorSceneManager.OpenScene(ScenePath);
            var scene=Object.FindObjectOfType<TerrainReview>();
            var root=scene.forest;
            float season=root.Season,wind=root.Wind;
            int lod=root.ForcedLOD;
            using (var check=new MapInspection(root))
            {
                Check(check.groups.Length==12 && check.names.Length>0 && check.faces.All(n=>n>0),"自定义地图检查未读到分块和实例。");
                check.Force(2,1);
                root.Season=3;
                root.Wind=0;
                Check(check.Ground==2 && root.ForcedLOD==1,"自定义地图检查无法切换 LOD。");
            }
            Check(root.Season==season && root.Wind==wind && root.ForcedLOD==lod,"结束自定义地图检查时未恢复原状态。");
            Debug.Log("[Review] map inspection restored");
            SessionState.SetString(Key,proof);
            EditorApplication.EnterPlaymode();
        }

        [InitializeOnLoadMethod]
        static void Resume()
        {
            if (!Application.isBatchMode) return;
            proof = SessionState.GetString(Key,"");
            if (proof.Length==0) return;
            started=EditorApplication.timeSinceStartup;
            EditorApplication.update+=Advance;
        }

        static void Finish(bool ok)
        {
            EditorApplication.update-=Advance;
            SessionState.EraseString(Key);
            if (app && app.Lens) app.Lens.targetTexture=null;
            if (screen) RenderTexture.ReleaseTemporary(screen);
            if (texture) Object.DestroyImmediate(texture);
            Time.captureFramerate=0;
            movie?.Dispose();
            if (ok) Debug.Log("[Review] Exercise OK");
            EditorApplication.Exit(ok?0:1);
        }

        static void Advance()
        {
            try
            {
                Check(EditorApplication.timeSinceStartup-started<530,"进入 Play 或录制超时。");
                if (!EditorApplication.isPlaying || !Application.isPlaying || Time.frameCount<3 || lastFrame==Time.frameCount) return;
                lastFrame=Time.frameCount;
                if (frame==0)
                {
                    app=Object.FindObjectOfType<TerrainReview>();
                    Check(app && app.Lens,"验收相机未初始化。");
                    screen=RenderTexture.GetTemporary(1280,720,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Default,4);
                    texture=new Texture2D(screen.width,screen.height,TextureFormat.RGBA32,false);
                    app.Lens.targetTexture=screen;
                    Validate();
                    if (!Environment.GetCommandLineArgs().Contains("-reviewMovie"))
                    {
                        Finish(true);
                        return;
                    }
                    app.Choose(View.Grove);
                    app.SetSeason(0);
                    app.SetWind(1.25f);
                    app.Force(-1,-1);
                    Warm();
                    Time.captureFramerate=Fps;
                    movie=new MediaEncoder(Path.Combine(proof,"Seasons.mp4"), new VideoTrackAttributes {
                        width=(uint)screen.width,height=(uint)screen.height,frameRate=new MediaRational(Fps),
                        includeAlpha=false,bitRateMode=VideoBitrateMode.High
                    });
                }
                float phase=frame/(float)(Fps*Duration)*4;
                app.SetSeason(Mathf.Floor(phase)+Mathf.SmoothStep(0,1,Mathf.InverseLerp(.38f,.95f,Mathf.Repeat(phase,1))));
                Render();
                Check(movie.AddFrame(texture),"视频帧编码失败。");
                if (++frame==Duration*Fps)
                {
                    Debug.Log($"[Review] recording {frame} frames · {Fps} fps");
                    Finish(true);
                }
            }
            catch (Exception e)
            {
                Debug.LogException(e);
                Finish(false);
            }
        }

        static void Warm()
        {
            for (int i=0;i<10;i++) app.Lens.Render();
        }

        static void Render()
        {
            app.Lens.Render();
            var old=RenderTexture.active;
            RenderTexture.active=screen;
            texture.ReadPixels(new Rect(0,0,screen.width,screen.height),0,0);
            texture.Apply(false);
            RenderTexture.active=old;
        }

        static Color32[] Shot(string label)
        {
            Render();
            var s=app.Active.GetStats(app.Lens);
            Debug.Log($"[Review] {label} ground={string.Join("/",app.Counts)} {app.Triangles} tris; instances={s.lod0}/{s.lod1}/{s.lod2} {s.triangles} tris {s.batches} batches");
            File.WriteAllBytes(Path.Combine(proof,label+".png"),texture.EncodeToPNG());
            return texture.GetPixels32();
        }

        static int Diff(Color32[] a,Color32[] b)
        {
            int changed=0;
            for (int j=0; j<a.Length; ++j)
                if (Math.Abs(a[j].r-b[j].r)+Math.Abs(a[j].g-b[j].g)+Math.Abs(a[j].b-b[j].b)>24) changed++;
            return changed;
        }

        static void Validate()
        {
            Check(app.catalog.items.Length==42 && app.specimen.library.species.Length==42,"物种数不符。");
            Check(app.world.GetComponentsInChildren<LODGroup>(true).Length==96 &&
                app.forest.GetComponentsInChildren<LODGroup>(true).Length==12,"分块缺失。");
            foreach (var root in new[] {app.forest,app.world})
            {
                foreach (var group in root.GetComponentsInChildren<LODGroup>(true))
                {
                    var levels=group.GetLODs();
                    Check(levels.Length==4 && group.GetComponent<MeshCollider>().sharedMesh &&
                        levels.All(l=>l.renderers.Length==1 && l.renderers[0] && l.renderers[0].sharedMaterial &&
                        l.renderers[0].GetComponent<MeshFilter>().sharedMesh), "地块网格或材质缺失。");
                }
                var v=root.GetComponentsInChildren<EmpyreanVegetation>(true);
                Check(v.Length>0 && v.All(t=>t.library==v[0].library && t.plants.Length>0), "实例未复用共享原型。");
                Debug.Log($"[Review] {root.name} · {v.Sum(t=>t.plants.Length)} authored instances");
            }
            app.Choose(View.Grove);
            Warm();
            Check(app.Grass.ActiveInstances>0,"未生成草坪。");
            var spring=Shot("01-spring");
            app.SetSeason(1);
            var summer=Shot("02-summer");
            app.SetSeason(2);
            var autumn=Shot("03-autumn");
            app.SetSeason(3);
            var winter=Shot("04-winter");
            app.SetSeason(3.5f);
            Shot("05-thaw");
            Check(Diff(spring,summer)>spring.Length/40 && Diff(summer,autumn)>spring.Length/12 &&
                  Diff(autumn,winter)>spring.Length/8,"四季同机位色差不明显。");
            app.SetSeason(0);
            app.SetGrass(false);
            Shot("06-no-lawn");
            Check(app.Grass.ActiveInstances==0,"草坪关闭后仍有自动实例。");
            app.SetGrass(true);
            Warm();
            int top=0;
            for (int i=0;i<3;i++)
            {
                app.Force(i,i);
                Shot("07-grove-lod"+i);
                var stats=app.Active.GetStats(app.Lens);
                int count=new[] {stats.lod0,stats.lod1,stats.lod2}[i];
                Check(count>0 && count==stats.lod0+stats.lod1+stats.lod2,"实例强制精度未生效。");
                if (i>0) Check(stats.triangles<top,"实例未有效减面。");
                top=stats.triangles;
            }
            app.Force(-1,-1);
            foreach (var angle in new[] { View.Creek, View.Lake, View.Reef, View.Atlas })
            {
                app.Choose(angle);
                Warm();
                Shot("08-"+angle);
                Check(app.Tiles>0,"机位没有检测到地块 "+angle);
            }
            int previous=int.MaxValue;
            for (int i=0; i<4;i++)
            {
                app.Force(i,-1);
                Shot("09-atlas-lod"+i);
                Check(app.Counts[i]==app.Tiles && app.Tiles>0,"LODGroup.ForceLOD 未生效。");
                Check(app.Triangles<previous && app.Triangles>0,"地形未有效减面。");
                previous=app.Triangles;
            }
            var allLevels=new HashSet<int>();
            app.Choose(View.Flight);
            app.Cruise=false;
            for (int i=0;i<=32;i++)
            {
                app.SetFlight(i/32f);
                app.Lens.Render();
                for (int j=0;j<4;j++) if (app.Counts[j]>0) allLevels.Add(j);
                if (i%8==0) Shot("10-flight-"+i);
            }
            Check(allLevels.Count==4,"自动巡航未覆盖所有地形精度。");
            app.SetFlight(.84f);
            var shaded=Shot("10-shaded");
            int sameTriangles=app.Triangles;
            app.SetGrid(true);
            var grid=Shot("10-grid");
            Check(app.Grid && app.Triangles==sameTriangles && Diff(shaded,grid)>grid.Length/10,"网格模式未正确切换。");
            app.SetGrid(false);
            Check(Diff(shaded,Shot("10-restored"))<grid.Length/100,"网格模式未恢复。");
            app.Choose(View.Study);
            app.Rotate=false;
            int[] shown={0,2,5,18,21,30,34,37,38};
            for (int i=0;i<app.catalog.items.Length;i++)
            {
                app.Select(i);
                Check(app.Model.name==app.catalog.items[i].key,"标本编号对应错误 "+i);
                int highest=int.MaxValue;
                for (int l=0;l<3;l++)
                {
                    app.Force(-1,l);
                    app.Lens.Render();
                    var s=app.Active.GetStats(app.Lens);
                    Check(s.lod0+s.lod1+s.lod2==1 && s.triangles>0 && s.triangles<=highest,"标本未显示或精度异常 "+i+"/"+l);
                    highest=s.triangles;
                }
                app.Force(-1,-1);
                if (shown.Contains(i)) Shot("11-specimen-"+i);
            }
            app.Select(18);
            app.SetWind(0);
            var still=Shot("12-still");
            app.SetWind(2);
            var sway=Shot("12-wind");
            int changed=Diff(still,sway);
            Check(changed>100,"树冠迎风变化过小。");
            app.Select(30);
            app.SetWind(0);
            Render();
            var rock=texture.GetPixels32();
            app.SetWind(2);
            Render();
            Check(Diff(rock,texture.GetPixels32())==0,"静止岩石不应响应风力。");
            Debug.Log($"[Review] tree wind changed {changed} pixels · all 42 species / 126 LODs OK");
        }
    }
}

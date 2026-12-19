#if UNITY_STANDALONE_WIN && !UNITY_EDITOR
using System;
using System.Collections;
using System.IO;
using UnityEngine;

namespace Empyrean.Review
{
    // 只在显式要求无窗口验收时执行。检查最终播放器里的着色器、分级和实例提交。
    public static class ReviewPlayerCheck
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void Start()
        {
            if (!Array.Exists(Environment.GetCommandLineArgs(),arg=>arg=="-reviewCheck")) return;
            var app=UnityEngine.Object.FindObjectOfType<TerrainReview>();
            if (!app) { Application.Quit(2); return; }
            app.StartCoroutine(Run(app));
        }

        static IEnumerator Run(TerrainReview app)
        {
            Application.runInBackground=true;
            var proof=Path.GetFullPath(Path.Combine(Application.dataPath,"..","..","StandaloneProof"));
            if (Directory.Exists(proof)) { Application.Quit(4); yield break; }
            Directory.CreateDirectory(proof);
            string[] labels={"Forest","River","Lake","Reef","Map","Flight","Specimen"};
            var rt=RenderTexture.GetTemporary(960,540,24);
            var pixels=new Texture2D(960,540,TextureFormat.RGB24,false);
            if (!Application.isBatchMode)
            {
                for (int frame=0;frame<120;frame++) yield return null;
                Debug.Log("[Review] Game frames " + app.GetComponent<ReviewHud>().Repaints +
                          " · display " + Screen.width + "×" + Screen.height +
                          " · rendered " + Time.renderedFrameCount);
            }
            for (int i=0;i<labels.Length;i++)
            {
                app.Choose((TerrainReview.View)i);
                if (i==5) { app.ScrubFlight(.84f); app.SetGrid(true); }
                for (int frame=0;frame<16;frame++) yield return null;
                if (!Application.isBatchMode)
                {
                    yield return new WaitForEndOfFrame();
                    CaptureHud(proof,labels[i]);
                }
                yield return null;
                var camera=app.Lens;
                var prev=camera.targetTexture;
                var active=RenderTexture.active;
                camera.targetTexture=rt;
                camera.Render();
                RenderTexture.active=rt;
                pixels.ReadPixels(new Rect(0,0,960,540),0,0);
                pixels.Apply();
                RenderTexture.active=active;
                camera.targetTexture=prev;
                File.WriteAllBytes(Path.Combine(proof,labels[i]+".png"),pixels.EncodeToPNG());
                var stats=app.Active.GetStats(camera);
                Debug.Log($"[Review] Player {labels[i]} · {app.Tiles} tiles {app.Triangles} tris · {stats.triangles} instance tris");
                int error=0;
                foreach (Color32 p in pixels.GetPixels32())
                    if (p.r>250 && p.b>250 && p.g<4) error++;
                if (error>400 || (i==0 && stats.triangles==0) || (i==4 && app.Tiles!=96) ||
                    (i==6 && stats.lod0!=1))
                {
                    Debug.LogError($"[Review] Player validation failed: {labels[i]} · pink pixels {error}");
                    Application.Quit(3);
                    yield break;
                }
            }
            if (!Application.isBatchMode)
            {
                foreach (int species in new[] {0,2,30})
                {
                    app.Select(species);
                    yield return null;
                    yield return new WaitForEndOfFrame();
                    CaptureHud(proof,app.catalog.items[species].group);
                }
                app.Help=true;
                yield return new WaitForEndOfFrame();
                CaptureHud(proof,"Help");
            }
            RenderTexture.ReleaseTemporary(rt);
            UnityEngine.Object.Destroy(pixels);
            Debug.Log("[Review] Player OK");
            Application.Quit(0);
        }

        static void CaptureHud(string proof,string label)
        {
            var canvas=new Texture2D(Screen.width,Screen.height,TextureFormat.RGB24,false);
            canvas.ReadPixels(new Rect(0,0,Screen.width,Screen.height),0,0);
            canvas.Apply();
            File.WriteAllBytes(Path.Combine(proof,"HUD-"+label+".png"),canvas.EncodeToPNG());
            UnityEngine.Object.Destroy(canvas);
        }
    }
}
#endif

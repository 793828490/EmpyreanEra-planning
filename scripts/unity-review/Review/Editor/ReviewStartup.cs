using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace Empyrean.Review.Editor
{
    // 仅在首次打开空白工程时进入验收场景。已有场景或未保存的编辑均保留。
    internal static class ReviewStartup
    {
        const string Ready = "Library/EmpyreanReviewReady";

        [InitializeOnLoadMethod]
        static void Init()
        {
            if (Application.isBatchMode || File.Exists(Ready)) return;
            EditorApplication.delayCall += FirstOpen;
        }

        static void FirstOpen()
        {
            var scene = SceneManager.GetActiveScene();
            if (!File.Exists(ReviewBuild.ScenePath) || !scene.IsValid()) return;
            File.WriteAllText(Ready,"Ready");
            if (EditorApplication.isPlayingOrWillChangePlaymode || scene.isDirty ||
                !string.IsNullOrEmpty(scene.path) || SceneManager.sceneCount!=1) return;
            EditorSceneManager.OpenScene(ReviewBuild.ScenePath);
            if (SceneView.lastActiveSceneView)
                SceneView.lastActiveSceneView.LookAt(new Vector3(80,6,60), Quaternion.Euler(18,14,0),14);
        }

        [MenuItem("Tools/晴空纪/打开验收场景")]
        static void Open()
        {
            if (EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
                EditorSceneManager.OpenScene(ReviewBuild.ScenePath);
        }
    }
}

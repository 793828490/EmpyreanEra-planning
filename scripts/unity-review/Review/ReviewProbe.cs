using UnityEngine;

namespace Empyrean.Review
{
    // 只有被 Unity 选中并为验收镜头绘制的地块网格才会进入计数。
    public sealed class ReviewProbe : MonoBehaviour
    {
        internal TerrainReview owner;
        internal Renderer surface;
        internal Material original;
        internal int level, triangles;
        void OnWillRenderObject()
        {
            if (owner && Camera.current == owner.Lens) owner.Drawn(level,triangles);
        }
    }
}

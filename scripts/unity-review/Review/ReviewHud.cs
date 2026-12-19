using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using View = Empyrean.Review.TerrainReview.View;

namespace Empyrean.Review
{
    // 仅使用 Unity 内置 IMGUI。所有数据来自当前镜头的可见地块及实例批次。
    [RequireComponent(typeof(TerrainReview))]
    public sealed class ReviewHud : MonoBehaviour
    {
        static readonly Color Ink = new Color(.045f,.104f,.117f,.94f);
        static readonly Color Inset = new Color(.15f,.235f,.251f,.99f);
        static readonly Color Mint = new Color(.6f,.89f,.75f);
        static readonly Color Gold = new Color(.975f,.827f,.557f);
        static readonly Color Caption = new Color(.74f,.83f,.83f);
        static readonly Color White = new Color(.964f,.981f,.976f);
        static readonly string[] Views = { "林间四季", "溪流", "湖岸", "海床", "大陆", "LOD 巡航", "标本台" };
        static readonly string[] Seasons = { "春", "夏", "秋", "冬" };
        static readonly string[] GroupKeys = { "flower", "grass", "tree", "stone" };
        static readonly string[] GroupNames = { "花", "草", "树", "石" };
        static readonly string[] HelpLines = {
            "1 / 2 / 3 / 4     直接查看春、夏、秋、冬。空格播放或暂停全年变化。",
            "F2 至 F8         切换七个预设视角。F 恢复机位。H 隐藏或显示界面。",
            "右键拖动        转向。WASD 平移，Q / E 升降，滚轮进退，Shift 加速。",
            "G                   开关近景自动草坪，手绘花草树石不受影响。",
            "L / F9             L 切回自动选级。F9 按地形级别分色并暂时收起水面。",
            "LOD 巡航       自动拉远。暂停后可拖动距离，再切换精度对照三角形数。",
            "标本台           左右方向键换模型，右键拖动旋转，滚轮缩放。",
            "地形统计        当前镜头的 Unity LODGroup 实际绘制分块，不含水面。",
            "实例统计        通过视锥和距离筛选后提交的花草树石，含自动草坪。",
            "指定实例级别仍保留最远距离剔除。两行三角形均按提交的网格统计。"
        };
        TerrainReview app;
        internal int Repaints { get; private set; }
        Font type;
        GUIStyle style;
        float width,height;
        const float W = 1128;
        readonly List<int>[] groups = { new(),new(),new(),new() };

        void Awake()
        {
            app = GetComponent<TerrainReview>();
            string[] candidates = { "Microsoft YaHei UI","Microsoft YaHei","微软雅黑","SimHei","SimSun",
                "PingFang SC","Noto Sans CJK SC","WenQuanYi Micro Hei","Arial Unicode MS" };
            var local = Font.GetOSInstalledFontNames();
            string found = candidates.FirstOrDefault(name => local.Contains(name));
            type = Font.CreateDynamicFontFromOSFont(found ?? "Microsoft YaHei",20);
            Debug.Log("[Review] HUD font " + (type ? type.name : "default") + " · CJK " +
                (type && type.HasCharacter('晴')));
            for (int i=0; i<app.catalog.items.Length; i++)
                groups[Array.IndexOf(GroupKeys,app.catalog.items[i].group)].Add(i);
        }

        void OnDestroy() { if (type) Destroy(type); }

        static void Box(Rect rect, Color color, float radius = 7)
        {
            if (Event.current.type == EventType.Repaint)
                GUI.DrawTexture(rect, Texture2D.whiteTexture, ScaleMode.StretchToFill,true,0,color,0,radius);
        }

        void Text(Rect rect, string text, int size, Color tint, bool center=false, bool bold=false)
        {
            if (Event.current.type != EventType.Repaint) return;
            style ??= new GUIStyle(GUI.skin.label) { padding = new RectOffset(), clipping=TextClipping.Clip, wordWrap=false };
            style.font = type;
            style.fontSize = size;
            style.fontStyle = bold ? FontStyle.Bold : FontStyle.Normal;
            style.alignment = center ? TextAnchor.MiddleCenter : TextAnchor.MiddleLeft;
            style.normal.textColor = tint;
            GUI.Label(rect,text,style);
        }

        bool Button(Rect rect,string label,bool active=false)
        {
            bool over=rect.Contains(Event.current.mousePosition);
            Box(rect, active ? Mint : over ? new Color(.255f,.368f,.36f) : Inset, 5);
            Text(rect,label,15,active ? Ink : White,true,active);
            return GUI.Button(rect,GUIContent.none,GUIStyle.none);
        }

        // 加宽拖动区域，便于在 Unity 的小 Game 视图内精确操作。
        static float Slider(Rect rect,float value,float max)
        {
            float y=rect.center.y, x=rect.x+6, w=rect.width-12;
            float t=Mathf.Clamp01(value/max);
            Box(new Rect(x,y-2,w,4),Inset,2);
            if (t>0) Box(new Rect(x,y-2,w*t,4),Mint,2);
            Box(new Rect(x+w*t-6,y-6,12,12),White,6);
            Event e=Event.current;
            int id=GUIUtility.GetControlID(FocusType.Passive,rect);
            switch (e.GetTypeForControl(id))
            {
                case EventType.MouseDown:
                    if (!GUI.enabled || e.button!=0 || !rect.Contains(e.mousePosition)) break;
                    GUIUtility.hotControl=id;
                    goto case EventType.MouseDrag;
                case EventType.MouseDrag:
                    if (GUIUtility.hotControl==id)
                    {
                        value=Mathf.Clamp01((e.mousePosition.x-x)/w)*max;
                        e.Use();
                    }
                    break;
                case EventType.MouseUp:
                    if (GUIUtility.hotControl==id)
                    {
                        GUIUtility.hotControl=0;
                        e.Use();
                    }
                    break;
            }
            return value;
        }

        void Header(float x)
        {
            Box(new Rect(x,16,W,58),Ink,10);
            Text(new Rect(x+19,24,92,40),"晴空纪",23,Mint,false,true);
            Text(new Rect(x+106,27,98,34),"地形验收",15,Caption);
            for (int i=0; i<Views.Length; ++i)
                if (Button(new Rect(x+202+i*104,27,97,36),Views[i],i==(int)app.Current)) app.Choose((View)i);
            if (Button(new Rect(x+946,27,81,36),"帮助 F1")) app.Help=true;
            if (Button(new Rect(x+1034,27,81,36),"隐藏 H")) app.Hide=true;
        }

        void Climate(float x)
        {
            Box(new Rect(x,84,815,51),Ink,9);
            for (int i=0; i<4; ++i)
                if (Button(new Rect(x+10+i*43,93,38,33),Seasons[i],i==Mathf.RoundToInt(app.Season)%4))
                {
                    app.Cycle=false;
                    app.SetSeason(i);
                }
            if (Button(new Rect(x+190,93,88,33),app.Cycle?"暂停":"四季播放",app.Cycle)) app.Cycle=!app.Cycle;
            float season=Slider(new Rect(x+293,94,149,32),app.Season,4);
            if (season!=app.Season) { app.Cycle=false; app.SetSeason(Mathf.Min(season,3.9999f)); }
            Text(new Rect(x+469,93,72,33),"风力 "+app.Wind.ToString("0.0"),14,Caption);
            float wind=Slider(new Rect(x+539,94,116,32),app.Wind,2);
            if (wind!=app.Wind) app.SetWind(Mathf.Round(wind*20)/20);
            if (app.Current==View.Study)
            {
                if (Button(new Rect(x+681,93,124,33),app.Rotate?"停止转台":"旋转展台",app.Rotate)) app.Rotate=!app.Rotate;
            }
            else if (Button(new Rect(x+681,93,124,33),app.Lawn?"自动草坪  开":"自动草坪  关",app.Lawn)) app.SetGrass(!app.Lawn);
        }

        void Flight(float x)
        {
            Box(new Rect(x,146,600,50),Ink);
            if (Button(new Rect(x+9,155,88,32),app.Cruise?"暂停巡航":"继续巡航",app.Cruise)) app.Cruise=!app.Cruise;
            Text(new Rect(x+111,155,28,32),"近",15,Caption);
            float t=Slider(new Rect(x+133,155,295,32),app.Progress,1);
            if (t!=app.Progress) app.ScrubFlight(t);
            Text(new Rect(x+441,155,149,32),"远      "+app.Distance.ToString("N0")+" m",15,White);
        }

        void Study(float x)
        {
            var item=app.catalog.items[app.Species];
            int selected=Array.IndexOf(GroupKeys,item.group);
            var set=groups[selected];
            float footer=217+38*((set.Count+1)/2);
            Box(new Rect(x,159,245,footer+39-159),Ink,10);
            for (int j=0; j<4; ++j)
                if (Button(new Rect(x+10+57*j,170,52,32),GroupNames[j],j==selected)) app.Select(groups[j][0]);
            for (int i=0; i<set.Count; ++i)
                if (Button(new Rect(x+10+(i%2)*114,215+i/2*38,109,34),app.catalog.items[set[i]].name,set[i]==app.Species)) app.Select(set[i]);
            Text(new Rect(x+12,footer,221,29),"左右方向键切换   "+(app.Species+1)+" / "+app.catalog.items.Length,14,Caption,true);
            Vector3 ranges=app.Model.distances;
            long Tris(int i)=>app.Model.meshes[i].GetIndexCount(0)/3;
            Box(new Rect(x+W-255,159,255,206),Ink,10);
            float a=x+W-235;
            Text(new Rect(a,171,220,35),item.name,22,Mint,false,true);
            Text(new Rect(a,207,220,27),item.material+"   ·   "+item.height.ToString("0.##")+" m",15,White);
            for (int j=0; j<3; ++j)
            {
                Text(new Rect(a,245+j*27,135,25),"L"+j+"    "+Tris(j).ToString("N0")+" 面",15,White);
                Text(new Rect(a+132,245+j*27,90,25),"至 "+ranges[j]+" m",14,Caption);
            }
            Text(new Rect(a,328,216,27),"右键旋转   ·   滚轮缩放",14,Gold);
        }

        void Choice(float x,float y,bool ground)
        {
            int choice=ground ? app.TerrainLOD : app.InstanceLOD;
            if (Button(new Rect(x,y,58,32),"自动",choice<0)) app.Force(ground?-1:app.TerrainLOD,ground?app.InstanceLOD:-1);
            for (int i=0; i<(ground?4:3); ++i)
                if (Button(new Rect(x+64+i*44,y,38,32),i.ToString(),choice==i))
                    app.Force(ground?i:app.TerrainLOD,ground?app.InstanceLOD:i);
        }

        void Stats(float x)
        {
            float y=height-120;
            Box(new Rect(x,y,W,104),Ink,10);
            var s=app.Active.GetStats(app.Lens);
            if (app.Current==View.Study)
                Text(new Rect(x+18,y+9,900,37),"标本台与林地复用同一组模型。切换下方实例精度，可对照轮廓和三角形数。",15,Caption);
            else
            {
                Text(new Rect(x+18,y+9,104,37),"地形 LOD",16,White,false,true);
                Choice(x+121,y+12,true);
                if (Button(new Rect(x+364,y+12,62,32),"网格",app.Grid)) app.SetGrid(!app.Grid);
                for (int i=0; i<4; ++i)
                    Text(new Rect(x+450+i*87,y+9,84,37),"L"+i+"   "+app.Counts[i],15,
                        app.Grid ? TerrainReview.LevelTints[i] : app.Counts[i]>0?Mint:Caption);
                Text(new Rect(x+805,y+9,112,37),app.Tiles+" 块",15,Caption);
                Text(new Rect(x+934,y+9,179,37),app.Triangles.ToString("N0")+" 三角形",15,Gold);
            }
            Box(new Rect(x+17,y+52,W-34,1),Inset,0);
            Text(new Rect(x+18,y+59,104,37),"实例 LOD",16,White,false,true);
            Choice(x+121,y+61,false);
            Text(new Rect(x+450,y+59,114,37),"L0   "+s.lod0.ToString("N0"),15,s.lod0>0?Mint:Caption);
            Text(new Rect(x+567,y+59,114,37),"L1   "+s.lod1.ToString("N0"),15,s.lod1>0?Mint:Caption);
            Text(new Rect(x+684,y+59,114,37),"L2   "+s.lod2.ToString("N0"),15,s.lod2>0?Mint:Caption);
            Text(new Rect(x+805,y+59,128,37),s.batches+" 批次",15,Caption);
            Text(new Rect(x+934,y+59,179,37),s.triangles.ToString("N0")+" 三角形",15,Gold);
        }

        void Help()
        {
            float x=(width-690)/2, y=(height-438)/2;
            Box(new Rect(0,0,width,height),new Color(0,.04f,.04f,.53f),0);
            Box(new Rect(x,y,690,438),Ink,13);
            Text(new Rect(x+29,y+18,440,38),"查看四季与分级细节",22,Mint,false,true);
            for (int i=0;i<HelpLines.Length;i++)
                Text(new Rect(x+29,y+67+i*35,644,33),HelpLines[i],15,White);
            if (Button(new Rect(x+563,y+19,100,35),"关闭 Esc")) app.Help=false;
        }

        void OnGUI()
        {
            if (!app || !app.Active || app.Hide) return;
            if (Event.current.type==EventType.Repaint) Repaints++;
            float scale=Mathf.Min(Screen.width/1160f,Screen.height/690f,1.6f);
            if (scale<=0) return;
            width=Screen.width/scale;
            height=Screen.height/scale;
            var original=GUI.matrix;
            GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));
            float x=(width-W)*.5f;
            GUI.enabled=!app.Help;
            Header(x);
            Climate((width-815)/2);
            if (app.Current==View.Flight) Flight((width-600)/2);
            if (app.Current==View.Study) Study(x);
            Stats(x);
            GUI.enabled=true;
            if (app.Help) Help();
            GUI.matrix=original;
        }
    }
}

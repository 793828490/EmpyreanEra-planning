using System;
using System.Collections.Generic;
using Empyrean.Terrain;
using UnityEngine;

namespace Empyrean.Review
{
    // 所有机位使用从网页导入的地块与实例。只有隔离的标本台临时切换单株编号。
    [RequireComponent(typeof(Camera))]
    public sealed class TerrainReview : MonoBehaviour
    {
        [Serializable] public sealed class Item
        {
            public string key, name, group, material;
            public float height;
        }
        [Serializable] public sealed class Catalog { public Item[] items; }

        public enum View { Grove, Creek, Lake, Reef, Atlas, Flight, Study }
        // 与网页近景相机共用林地中心方向，保留前景花丛和两侧完整树冠。
        public static readonly Vector3 GroveEye = new Vector3(80,5.73f,45);
        public static readonly Vector3 GroveAim = new Vector3(80,6.68f,60);
        public const float GroveFov = 41;
        public EmpyreanSeasons forest, world, study;
        public EmpyreanVegetation specimen;
        public Transform stage;
        public Material sky;
        public ShaderVariantCollection windVariants;
        public Material[] gridMaterials;
        public static readonly Color[] LevelTints =
        {
            new Color(.42f,.91f,.69f), new Color(.41f,.74f,1),
            new Color(1,.81f,.39f), new Color(1,.53f,.44f)
        };
        public Catalog catalog;
        public Camera Lens { get; private set; }
        public EmpyreanSeasons Active { get; private set; }
        public EmpyreanGrass Grass { get; private set; }
        public View Current { get; private set; }
        public float Season { get; private set; }
        public float Wind { get; private set; } = 1;
        public bool Lawn { get; private set; } = true;
        public bool Grid { get; private set; }
        public int TerrainLOD { get; private set; } = -1;
        public int InstanceLOD { get; private set; } = -1;
        public float Progress { get; private set; }
        public bool Cycle, Cruise, Rotate = true, Hide, Help;
        public int Species { get; private set; } = 18;
        public float Distance { get; private set; }
        public int[] Counts { get; } = new int[4];
        public int Triangles { get; private set; }
        public int Tiles { get; private set; }

        LODGroup[] terrain;
        readonly List<ReviewProbe> surfaces = new List<ReviewProbe>();
        readonly List<Renderer> water = new List<Renderer>();
        Material liveSky;
        float turn, lift, zoom, travel;
        Vector3 subject;
        static readonly Color Spring = new Color(.89f,.90f,.88f);
        static readonly Color Summer = new Color(.77f,.88f,.89f);
        static readonly Color Autumn = new Color(.94f,.83f,.68f);
        static readonly Color Winter = new Color(.86f,.91f,.96f);
        static readonly Color[] Zenith =
        {
            new Color(.35f,.63f,.83f), new Color(.18f,.52f,.79f),
            new Color(.52f,.64f,.70f), new Color(.45f,.56f,.67f)
        };

        void Awake()
        {
            Lens = GetComponent<Camera>();
            if (windVariants) windVariants.WarmUp();
            liveSky = new Material(sky);
            RenderSettings.skybox = liveSky;
            QualitySettings.vSyncCount = 0;
            Application.targetFrameRate = 60;
            QualitySettings.lodBias = 1;
            QualitySettings.maximumLODLevel = 0;
            AttachCounters(forest);
            AttachCounters(world);
            Choose(View.Grove);
            SetSeason(0);
        }

        void OnDestroy()
        {
            if (!liveSky) return;
            if (RenderSettings.skybox == liveSky) RenderSettings.skybox = sky;
            Destroy(liveSky);
        }

        // 读取真实 LODGroup 的逐相机选级结果，不以阈值反算级别。
        void AttachCounters(EmpyreanSeasons root)
        {
            foreach (Renderer r in root.GetComponentsInChildren<MeshRenderer>(true))
                if (r.enabled && r.name.EndsWith("_Water",StringComparison.Ordinal)) water.Add(r);
            foreach (var group in root.GetComponentsInChildren<LODGroup>(true))
            {
                var levels = group.GetLODs();
                for (int i = 0; i < levels.Length; ++i)
                    foreach (Renderer r in levels[i].renderers)
                    {
                        var probe = r.gameObject.AddComponent<ReviewProbe>();
                        probe.owner = this;
                        probe.level = i;
                        probe.surface = r;
                        probe.original = r.sharedMaterial;
                        surfaces.Add(probe);
                        probe.triangles = (int)r.GetComponent<MeshFilter>().sharedMesh.GetIndexCount(0) / 3;
                    }
            }
        }

        void OnPreCull()
        {
            Array.Clear(Counts, 0, Counts.Length);
            Triangles = Tiles = 0;
        }

        internal void Drawn(int level, int triangles)
        {
            Counts[level]++;
            Tiles++;
            Triangles += triangles;
        }

        public void SetGrid(bool enabled)
        {
            if (gridMaterials == null || gridMaterials.Length != 4) return;
            Grid=enabled;
            foreach (ReviewProbe p in surfaces)
                p.surface.sharedMaterial = enabled ? gridMaterials[p.level] : p.original;
            foreach (Renderer r in water) r.enabled = !enabled;
        }

        public void SetSeason(float t)
        {
            Season = Mathf.Repeat(t, 4);
            Active.Season = Season;
            float fraction = Mathf.SmoothStep(0,1,Mathf.Repeat(Season,1));
            Color haze = Season < 1 ? Color.Lerp(Spring,Summer,fraction) :
                         Season < 2 ? Color.Lerp(Summer,Autumn,fraction) :
                         Season < 3 ? Color.Lerp(Autumn,Winter,fraction) :
                         Color.Lerp(Winter,Spring,fraction);
            RenderSettings.fogColor = haze;
            liveSky.SetColor("_Haze", haze);
            int i = Mathf.FloorToInt(Season);
            liveSky.SetColor("_Zenith",Color.Lerp(Zenith[i],Zenith[(i+1)%4],fraction));
        }

        public void SetWind(float amount) => Active.Wind = Wind = Mathf.Clamp(amount,0,2);
        public void SetGrass(bool enabled)
        {
            Lawn = enabled;
            if (Grass) Grass.enabled = enabled;
        }

        public void Force(int ground, int plants)
        {
            if (Current==View.Flight && (ground>=0 || plants>=0)) Cruise=false;
            TerrainLOD = Mathf.Clamp(ground,-1,3);
            InstanceLOD = Mathf.Clamp(plants,-1,2);
            if (terrain != null)
                foreach (var group in terrain) group.ForceLOD(TerrainLOD);
            Active.ForcedLOD = InstanceLOD;
        }

        public void Choose(View next)
        {
            Current = next;
            EmpyreanSeasons target = next == View.Study ? study :
                next == View.Grove || next == View.Creek ? forest : world;
            if (target != Active)
            {
                forest.gameObject.SetActive(target == forest);
                world.gameObject.SetActive(target == world);
                study.gameObject.SetActive(target == study);
                Active = target;
                Grass = Active.GetComponent<EmpyreanGrass>();
                terrain = Active.GetComponentsInChildren<LODGroup>(true);
            }
            SetGrass(Lawn);
            SetSeason(Season);
            SetWind(Wind);
            Force(TerrainLOD, InstanceLOD);
            Cruise = false;
            RenderSettings.fog = next != View.Study;
            RenderSettings.fogMode = FogMode.Linear;
            Lens.clearFlags = next == View.Study || next==View.Atlas ? CameraClearFlags.SolidColor : CameraClearFlags.Skybox;
            Lens.backgroundColor = next==View.Atlas ? new Color(.095f,.156f,.181f) : new Color(.14f,.20f,.21f);
            switch (next)
            {
                case View.Grove:
                    Look(GroveEye,GroveAim,GroveFov,15,157);
                    break;
                case View.Creek:
                    Look(new Vector3(67.5f,6.7f,48),new Vector3(65.6f,2.6f,53),49,12,155);
                    break;
                case View.Lake:
                    Look(new Vector3(6400,46.7f,4617),new Vector3(6400,47.65f,4632),41,24,1250);
                    break;
                case View.Reef:
                    Look(new Vector3(9952,3.7f,2423),new Vector3(9952,-.8f,2432),51,20,1000);
                    break;
                case View.Atlas:
                    Look(new Vector3(6144,12600,1180),new Vector3(6144,0,3850),51,13500,26000);
                    break;
                case View.Flight:
                    Force(-1,-1);
                    travel = 0;
                    SetFlight(0);
                    Cruise = true;
                    break;
                case View.Study:
                    Select(Species);
                    break;
            }
        }

        void Look(Vector3 eye, Vector3 aim, float fov, float start, float end)
        {
            transform.position = eye;
            transform.LookAt(aim);
            Lens.fieldOfView = fov;
            Lens.nearClipPlane = end > 3000 ? Mathf.Max(.25f, Vector3.Distance(eye,aim)*.0009f) : .055f;
            Lens.farClipPlane = end * 1.15f;
            RenderSettings.fogStartDistance = start;
            RenderSettings.fogEndDistance = end;
            Distance = Vector3.Distance(eye,aim);
        }

        public void SetFlight(float t)
        {
            Progress = Mathf.Clamp01(t);
            float d = 15 * Mathf.Pow(960, Progress);
            float angle = Mathf.Lerp(3.6f,74,Progress) * Mathf.Deg2Rad;
            var aim = new Vector3(6400,47.65f,4632);
            var eye = aim + new Vector3(0,Mathf.Sin(angle)*d-1.9f,-Mathf.Cos(angle)*d);
            Look(eye,aim,Mathf.Lerp(41,49,Progress),Mathf.Max(25,d*1.08f),Mathf.Max(1200,d*2.5f));
        }

        public EmpyreanPlantLibrary.Species Model => specimen.library.species[Species];

        public void Select(int index)
        {
            Species = (index + catalog.items.Length) % catalog.items.Length;
            specimen.plants[0].species = Species;
            specimen.Refresh();
            turn = -14;
            lift = 9;
            zoom = 1;
            var bounds = Model.meshes[0].bounds;
            float reach = Mathf.Max(bounds.extents.x,bounds.extents.z);
            float radius = Mathf.Max(.12f,Mathf.Max(bounds.extents.y,reach));
            subject = new Vector3(0,bounds.center.y,0);
            stage.localScale = Vector3.one * radius;
            FrameSpecimen();
        }

        void FrameSpecimen()
        {
            float distance = stage.localScale.x*4.55f*zoom;
            var eye = subject + Quaternion.Euler(lift,turn,0) * (Vector3.back * distance);
            Look(eye,subject,39,20,Mathf.Max(60,distance*6));
            Lens.nearClipPlane = Mathf.Max(.002f,distance*.003f);
        }

        void Update()
        {
            if (Input.GetKeyDown(KeyCode.H)) Hide = !Hide;
            if (Input.GetKeyDown(KeyCode.F1)) { Help = !Help; Hide = false; }
            if (Input.GetKeyDown(KeyCode.Escape)) { Hide = Help = false; }
            if (Help) return;
            if (Input.GetKeyDown(KeyCode.Space)) Cycle = !Cycle;
            for (int i = 0; i < 4; i++)
                if (Input.GetKeyDown(KeyCode.Alpha1+i)) { Cycle = false; SetSeason(i); }
            for (int i = 0; i < 7; i++)
                if (Input.GetKeyDown(KeyCode.F2+i)) Choose((View)i);
            if (Input.GetKeyDown(KeyCode.G)) SetGrass(!Lawn);
            if (Current!=View.Study && Input.GetKeyDown(KeyCode.F9)) SetGrid(!Grid);
            if (Input.GetKeyDown(KeyCode.F)) Choose(Current);
            if (Input.GetKeyDown(KeyCode.L)) Force(-1,-1);
            if (Cycle) SetSeason(Season+Time.unscaledDeltaTime/4f);
            float wheel = Input.mouseScrollDelta.y;
            float dx = Input.GetAxisRaw("Mouse X"), dy = Input.GetAxisRaw("Mouse Y");
            if (Current == View.Study)
            {
                if (Input.GetKeyDown(KeyCode.LeftArrow)) Select(Species-1);
                if (Input.GetKeyDown(KeyCode.RightArrow)) Select(Species+1);
                if (Input.GetMouseButton(1))
                {
                    Rotate = false;
                    turn += dx * 3;
                    lift = Mathf.Clamp(lift-dy*2,1,78);
                }
                else if (Rotate) turn += 14 * Time.unscaledDeltaTime;
                zoom = Mathf.Clamp(zoom * Mathf.Pow(.88f,wheel),.34f,3.2f);
                FrameSpecimen();
                return;
            }
            Vector3 move = new Vector3(Input.GetAxisRaw("Horizontal"),
                (Input.GetKey(KeyCode.E)?1:0)-(Input.GetKey(KeyCode.Q)?1:0),Input.GetAxisRaw("Vertical"));
            if (Input.GetMouseButton(1) || wheel!=0 || move.sqrMagnitude>.01f) Cruise = false;
            if (Cruise)
            {
                travel += Time.unscaledDeltaTime/14;
                SetFlight(Mathf.PingPong(travel,1));
                return;
            }
            if (Input.GetMouseButton(1))
            {
                Vector3 angle = transform.eulerAngles;
                transform.rotation = Quaternion.Euler(Mathf.Clamp(Mathf.DeltaAngle(0,angle.x)-dy*2,-89,89),angle.y+dx*2,0);
            }
            float speed = Mathf.Max(4,Mathf.Abs(transform.position.y)*.28f);
            if (Input.GetKey(KeyCode.LeftShift)) speed *= 4;
            Vector3 delta = transform.forward*move.z + transform.right*move.x + Vector3.up*move.y;
            transform.position += speed*(Time.unscaledDeltaTime*delta + transform.forward*(wheel*.18f));
        }

        public void ScrubFlight(float progress)
        {
            Cruise = false;
            travel = progress;
            SetFlight(progress);
        }
    }
}

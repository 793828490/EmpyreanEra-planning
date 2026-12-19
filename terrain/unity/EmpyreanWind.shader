Shader "Empyrean/Wind"
{
    Properties
    {
        _Direction ("风向 XZ", Vector) = (1, 0.35, 0, 0)
        _Strength ("风幅（米）", Range(0, 0.4)) = 0.14
        _Speed ("风速", Range(0, 5)) = 1.5
        [PerRendererData] _PlantPhase ("单株相位", Float) = 0
        [PerRendererData] _WaterLine ("岩石局部水线", Float) = 0
        [NoScaleOffset] _Minerals ("石纹与矿物", 2D) = "gray" {}
        [NoScaleOffset] _Shade ("树荫与接触阴影", 2D) = "black" {}
        _ShadeStrength ("树荫强度", Range(0, 1)) = 0.66
        [HideInInspector] _MapSize ("地图宽高倒数", Vector) = (0,0,0,0)
        [HideInInspector] _SeasonWeights ("春夏秋冬", Vector) = (0,1,0,0)
        [HideInInspector] _WindPower ("风量", Range(0,2)) = 1
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" "DisableBatching"="True" }
        Cull Off
        Pass
        {
            CGPROGRAM
            #pragma target 3.5
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #pragma multi_compile_fog
            #include "UnityCG.cginc"
            UNITY_INSTANCING_BUFFER_START(Plants)
                UNITY_DEFINE_INSTANCED_PROP(float, _PlantPhase)
                UNITY_DEFINE_INSTANCED_PROP(float, _WaterLine)
            UNITY_INSTANCING_BUFFER_END(Plants)
            float4 _Direction, _SeasonWeights, _MapSize;
            float _Strength, _Speed, _WindPower, _ShadeStrength;
            float4x4 _WorldToMap;
            sampler2D _Shade, _Minerals;

            struct Attributes
            {
                float4 position : POSITION;
                float3 normal : NORMAL;
                half4 color : COLOR;
                float2 uv : TEXCOORD0;
                float4 traits : TEXCOORD1; // 部位、叶簇种子、品种、叶形或花果标记
                UNITY_VERTEX_INPUT_INSTANCE_ID
            };
            struct Varyings
            {
                float4 position : SV_POSITION;
                half4 color : COLOR;
                float4 detail : TEXCOORD0;
                float3 world : TEXCOORD1;
                half3 normal : TEXCOORD2;
                UNITY_FOG_COORDS(3)
            };

            // 叶片、枝干共享低频弯曲。枝梢叠加短波，草丛再叠加独立的叶尖抖动。
            float3 Bend(float3 p, float3 local, float3 root, float phase, float weight, float species, bool tree)
            {
                float2 dir = _Direction.xy / max(0.001, length(_Direction.xy));
                float2 side = float2(-dir.y, dir.x);
                float t = _Time.y * _Speed;
                float gust = sin(t - dot(root.xz, dir) * 0.42);
                float speed = 1 + 0.16 * sin(phase);
                float scale = length(mul((float3x3)unity_ObjectToWorld, float3(1,0,0)));
                float strength = _Strength * _WindPower * scale;
                float2 bend;
                if (tree)
                {
                    float swing = sin(t * 0.74 * speed + phase - dot(root.xz, dir) * 0.16);
                    float sway = sin(t * 1.58 + phase * 2 + dot(local, float3(1.22, 0.27, 0.91)));
                    float twig = sin(t * 3.16 * speed + phase + dot(local, float3(2.7, 0.47, 2.2)));
                    float flexibility = species == 21 || species == 29 ? 3.45 : 2.38;
                    bend = dir * (0.41 * gust + 0.44 * swing + 0.11 * sway + 0.04 * twig)
                         + side * (0.18 * sway + 0.06 * twig);
                    strength = min(strength * flexibility, 1.1 * scale);
                }
                else
                {
                    float flutter = sin(t * 1.8 * speed + phase - dot(p.xz, float2(1.2, 2.1)));
                    float fine = sin(t * 3.15 + phase + dot(p.xz - root.xz, float2(7.3, -8.9)));
                    bend = dir * (0.55 * gust + 0.31 * flutter + 0.14 * fine) + side * (0.13 * flutter);
                    strength = min(strength, 0.39 * scale);
                }
                p.xz += bend * strength * weight * saturate(local.y * 3) * (1 - 0.16 * _SeasonWeights.w);
                return p;
            }

            half3 Autumn(float species, float hue)
            {
                if (species == 19) return lerp(half3(0.72,0.19,0.17), half3(1,0.47,0.16), hue); // 枫
                if (species == 24 || species == 20) return lerp(half3(0.92,0.58,0.13), half3(1,0.84,0.31), hue);
                if (species == 21) return lerp(half3(0.78,0.59,0.27), half3(0.89,0.77,0.39), hue);
                return lerp(half3(0.66,0.30,0.14), half3(0.95,0.62,0.29), hue);
            }

            Varyings vert(Attributes v)
            {
                UNITY_SETUP_INSTANCE_ID(v);
                Varyings o;
                float phase = UNITY_ACCESS_INSTANCED_PROP(Plants, _PlantPhase);
                float3 root = mul(unity_ObjectToWorld, float4(0,0,0,1)).xyz;
                float3 world = mul(unity_ObjectToWorld, v.position).xyz;
                o.world = world; // 石纹、树皮纹固定在未受风扰动的顶点上。
                float part = v.traits.x, species = v.traits.z;
                float card = species > 0 || part > 0 ? v.traits.w : 0;
                float seed = frac(v.traits.y + phase * 0.15915);
                bool tree = (part >= 2 && part <= 5) || species == 28;
                float4 seasons = _SeasonWeights;
                float winter = seasons.w;
                if (part != 6) world = Bend(world, v.position.xyz, root, phase, v.color.a, species, tree);
                if (card == 5)
                {
                    // 枝梢上端跟随树冠，末端的独立迟滞避免柳条整片平移。
                    float t = _Time.y * _Speed;
                    float s = sin(t * 1.27 + phase + 3.14 * seed - dot(root.xz,float2(0.17,0.09)));
                    float2 dir = _Direction.xy / max(0.001,length(_Direction.xy));
                    float scale = length(mul((float3x3)unity_ObjectToWorld, float3(1,0,0)));
                    world.xz += dir * s * v.uv.y * v.uv.y * min(0.12, 0.73 * _Strength * _WindPower) * scale;
                }
                float3 n = dot(v.normal,v.normal) > 0.01 ? UnityObjectToWorldNormal(v.normal) : float3(0,1,0);
                float3 sun = normalize(float3(-0.42,0.8,0.42));
                float ndl = dot(n, sun);
                half3 baseColor = v.color.rgb;
                half3 tint = baseColor;
                half visible = 1;
                float shapeParam = 0;
                if (part == 0 || part == 1)
                {
                    if (card == 2)
                    {
                        // 苹果成熟时间按果簇错开。
                        visible = seasons.z > 0.23 + 0.43 * seed;
                    }
                    else
                    {
                        bool tall = species == 1 || species == 7 || species == 11;
                        float fade = tall ? 0.14 : 0.65 + 0.31 * frac(phase * 0.15915);
                        // 沿每个实例的局部向上轴压低积雪下的草，斜坡上的根不会悬空。
                        world -= mul((float3x3)unity_ObjectToWorld, float3(0,v.position.y,0)) * fade * winter;
                        half3 spring = baseColor * half3(1.06,1.04,0.96);
                        half3 summer = baseColor;
                        half3 autumn = baseColor * half3(1.35,0.93,0.82);
                        if (species == 0)
                        {
                            spring = baseColor * half3(0.87,0.98,1.15);
                            summer *= half3(0.71,0.90,1.21);
                        }
                        if (part == 1)
                        {
                            spring = lerp(baseColor, half3(1,0.82,0.77), 0.1);
                            autumn = lerp(baseColor, half3(0.80,0.53,0.24), 0.6);
                            visible = winter < 0.05 + seed * 0.9;
                        }
                        half3 baseSnow = tall ? half3(0.42,0.37,0.31) : half3(0.66,0.65,0.60);
                        half3 frosted = lerp(baseSnow, half3(0.93,0.96,1), smoothstep(0.03,0.47,v.color.a));
                        tint = spring * seasons.x + summer * seasons.y + autumn * seasons.z + frosted * winter;
                    }
                    tint *= (0.90 + 0.15 * abs(ndl)) * (0.95 + 0.10 * sin(phase));
                }
                else if (part == 2)
                {
                    tint = lerp(baseColor, half3(0.86,0.91,0.97), winter * smoothstep(0.25,0.8,n.y));
                    tint *= 0.75 + 0.32 * saturate(ndl * 0.78 + 0.28);
                }
                else if (part <= 5)
                {
                    bool evergreen = part == 4;
                    half3 spring = baseColor * half3(1.06,1.07,0.98);
                    if (part == 5)
                    {
                        half3 petals = species == 28 ? half3(1,0.94,0.90) : half3(1,0.74,0.84);
                        float amount = card == 4 ? 0.84 + 0.16 * seed : smoothstep(0.12,0.85,seed) * 0.62;
                        spring = lerp(spring, petals, amount);
                        shapeParam = seasons.x * amount;
                    }
                    if (card == 5)
                    {
                        shapeParam = seed;
                        spring *= half3(0.79,0.93,1.06);
                        baseColor *= half3(0.73,0.91,1.09);
                    }
                    float hue = frac(seed + species * 0.184);
                    // 季节配色也要保留树冠内层与外围亮叶之间的明暗差。
                    half canopy = max(baseColor.g,baseColor.r);
                    half3 autumn = evergreen ? baseColor * half3(1.12,0.98,0.85) :
                        Autumn(species, hue) * (0.67 + 0.53 * canopy);
                    float snow = smoothstep(-0.47,0.65, n.y + (seed - 0.48) * 0.66);
                    half3 bare = evergreen ? baseColor * half3(0.72,0.81,0.98) : half3(0.48,0.52,0.58);
                    half3 icy = lerp(bare, half3(0.90,0.94,1) * (0.81 + 0.29 * canopy), snow);
                    if (!evergreen) visible = winter * 0.74 < seed + 0.025;
                    tint = spring * seasons.x + baseColor * seasons.y + autumn * seasons.z + icy * winter;
                    tint *= (0.79 + 0.30 * saturate(ndl * 0.70 + 0.34)) * (0.93 + 0.12 * seed);
                }
                if (part <= 2 && v.position.y < 2.5)
                {
                    float2 coord = mul(_WorldToMap, float4(world,1)).xz * _MapSize.xy;
                    float shade = tex2Dlod(_Shade, float4(coord,0,0)).r * _ShadeStrength;
                    shade *= (1 - 0.33 * winter) * (1 - smoothstep(0.95,2.5,v.position.y));
                    tint *= lerp(half3(1,1,1), half3(0.21,0.37,0.6), saturate(shade));
                }
                o.position = UnityWorldToClipPos(world);
                o.normal = n;
                float surface = v.position.y - UNITY_ACCESS_INSTANCED_PROP(Plants, _WaterLine);
                o.detail = float4(v.uv, part == 6 ? surface : card, part == 6 ? species : part == 2 ? -species : shapeParam);
                o.color = half4(tint, visible);
                UNITY_TRANSFER_FOG(o, o.position);
                return o;
            }

            // 十二种岩石从同一张矿物图读取不同通道，按法线分别处理岩层、反光和积雪。
            half3 Stone(half3 baseColor, float species, float3 world, float3 normal, float surface)
            {
                float3 n = normalize(normal);
                float2 uv = float2(world.x - world.z * 0.73, world.y + world.x * 0.11 + world.z * 0.27) * 0.47;
                float4 detail = tex2D(_Minerals, uv);
                float grain = detail.b - 0.5, band = detail.g - 0.5, layer = detail.r - 0.5;
                float vein = smoothstep(0.87, 1, detail.a);
                half3 tint = baseColor * (1 + 0.19 * layer + 0.12 * grain);
                float gloss = 0.025;
                if (species == 30) tint *= 1 + 0.62 * grain + 0.09 * vein;
                if (species == 31 || species == 36) tint *= 1 + 0.26 * band - 0.07 * vein;
                if (species == 32) tint *= 1 + 0.17 * grain - 0.08 * vein;
                if (species == 33) tint *= 1 + 0.45 * band + 0.30 * layer;
                if (species == 34) gloss = 0.18;
                if (species == 35) { gloss = 0.68; tint *= 1 + 0.15 * vein; }
                if (species == 37) { gloss = 0.53; tint += half3(0.04,0.12,0.16) * vein; }
                if (species == 38)
                {
                    float moss = smoothstep(0.15,0.65, n.y + layer + grain * 0.38);
                    tint = lerp(tint, half3(0.42,0.55,0.22) * (1 + 0.41 * layer + 0.28 * grain), 0.83 * moss);
                }
                if (species == 39) { gloss = 0.15; tint *= 1 - 0.29 * vein; }
                if (species == 40) tint *= 1 + 0.33 * grain;
                if (species == 41) tint = tint * (1 + 0.54 * grain) + half3(0.25,0.04,0.01) * vein;
                float3 viewDir = normalize(_WorldSpaceCameraPos.xyz - world);
                float3 sun = normalize(float3(-0.42,0.8,0.42));
                float snow = _SeasonWeights.w * smoothstep(0,0.04,surface) * smoothstep(0.08,0.64,n.y + 0.34 * layer + 0.19 * grain);
                tint = lerp(tint, half3(0.91,0.95,1), snow);
                tint *= 0.66 + 0.43 * saturate(dot(n,sun) * 0.72 + 0.3);
                float glint = pow(saturate(dot(normalize(viewDir + sun),n)), 21);
                float rim = pow(1 - saturate(dot(viewDir,n)), 3);
                return tint + (glint + 0.66 * rim) * gloss * (1 - snow) * half3(0.8,0.92,1);
            }

            half4 frag(Varyings i) : SV_Target
            {
                clip(i.color.a - 0.5);
                half3 tint = i.color.rgb;
                if (i.detail.w < 29.5 && i.detail.z > 4.5)
                {
                    // 一条双面带裁成六根疏密不同的柳条。远景逐渐并拢，避免亚像素条纹闪烁。
                    float y = saturate(i.detail.y), seed = i.detail.w;
                    float x = i.detail.x + 0.045 * sin(6.5 * y + seed * 6.28) + 0.013 * sin(15 * y + seed * 3.17);
                    float strand = clamp(floor(x * 6),0,5);
                    float v = frac(strand * 0.61803 + seed);
                    float h = 0.83 + 0.17 * v;
                    float a = abs(x * 12 - (strand * 2 + 1));
                    float width = (0.89 + 0.06 * cos(86 * y + 19 * v)) * smoothstep(0,0.165,h-y);
                    float blend = smoothstep(0.062,0.22,fwidth(x));
                    clip(lerp(width - a,0.96 * smoothstep(0,0.30,1-y) - abs(2 * x - 1),blend));
                    float tone = 0.68 + 0.34 * v + 0.12 * y + 0.05 * cos(y * 76 + 11 * v);
                    tint *= lerp(tone,0.88,blend);
                }
                else if (i.detail.w < 29.5 && i.detail.z > 0.5 && (i.detail.z < 1.5 || i.detail.z > 3.5))
                {
                    // 同一张叶片的尖端收窄，中央脉线与侧脉随距离逐渐淡出。
                    float x = abs(i.detail.x * 2 - 1), y = saturate(i.detail.y);
                    float shape = 4 * y * (1 - y);
                    float width = sqrt(saturate(shape)) * (1 - 0.55 * y * y);
                    float edge = width - x;
                    float blossom = i.detail.z > 3.5 ? i.detail.w : 0;
                    if (blossom > 0.001)
                    {
                        // 五瓣春花。以 cos(5a) 的多项式避免在花心求反正切。
                        float r = length(float2(x,y*2-1));
                        float c = (y * 2 - 1) / max(0.001,r);
                        float petals = c * (5 + c * c * (16 * c * c - 20));
                        float flower = 0.77 + 0.15 * petals - r;
                        edge = lerp(edge, flower, blossom);
                        half3 gilt = half3(1,0.73,0.24);
                        half3 petal = tint * (0.81 + 0.22 * saturate(r) + 0.08 * petals);
                        tint = lerp(tint,lerp(gilt,petal,smoothstep(0.14,0.21,r)),blossom);
                    }
                    clip(edge);
                    float mid = 1 - smoothstep(0,0.045,x);
                    float veins = pow(saturate(cos(29 * (y - x * 0.34))), 11);
                    float fine = 1 - smoothstep(0.03,0.15,fwidth(y) + fwidth(x));
                    tint *= lerp(0.94 + 0.12 * y + fine * (0.17 * mid + 0.07 * veins),1,blossom);
                }
                if (i.detail.w > 29.5)
                    tint = Stone(tint, round(i.detail.w), i.world, i.normal, i.detail.z);
                else if (i.detail.w < -0.5)
                {
                    float2 grainUV = float2(i.world.x * 0.74 - i.world.z * 0.59, i.world.y * 0.19);
                    float4 bark = tex2D(_Minerals, grainUV);
                    float birch = round(-i.detail.w) == 20 ? 1 : 0;
                    float ridges = smoothstep(0.87, 0.99, bark.a);
                    float spots = smoothstep(0.81, 0.99, bark.g) * smoothstep(0.59, 0.65, bark.r);
                    tint *= 1 + 0.21 * (bark.b - 0.5) - 0.17 * ridges - 0.38 * spots * birch;
                }
                #ifndef UNITY_COLORSPACE_GAMMA
                    tint = GammaToLinearSpace(tint);
                #endif
                half4 result = half4(tint, 1);
                UNITY_APPLY_FOG(i.fogCoord, result);
                return result;
            }
            ENDCG
        }
    }
}

Shader "Empyrean/Ground"
{
    Properties
    {
        [NoScaleOffset] _Grass ("草地", 2D) = "white" {}
        [NoScaleOffset] _Snow  ("雪地", 2D) = "white" {}
        [NoScaleOffset] _Sand  ("沙漠", 2D) = "white" {}
        [NoScaleOffset] _Dirt  ("泥路", 2D) = "white" {}
        [NoScaleOffset] _Rock  ("山石", 2D) = "white" {}
        [NoScaleOffset] _Reef  ("珊瑚礁", 2D) = "white" {}
        [NoScaleOffset] _Shade ("树荫与接触阴影", 2D) = "black" {}
        _ShadeStrength ("树荫强度", Range(0, 1)) = 0.66
        [HideInInspector] _MapSize ("地图宽高倒数", Vector) = (0,0,0,0)
        [HideInInspector] _SeasonWeights ("春夏秋冬", Vector) = (0,1,0,0)
        _TileMeters ("纹理重复距离（米）", Float) = 6
        _DepthScale ("水下细节衰减深度（米）", Float) = 7.5
    }
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #include "UnityCG.cginc"

            sampler2D _Grass, _Snow, _Sand, _Dirt, _Rock, _Reef, _Shade;
            float _TileMeters, _DepthScale, _ShadeStrength;
            float4 _MapSize, _SeasonWeights;
            struct Varyings
            {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
                half4 weights : TEXCOORD1;
                float3 extra : TEXCOORD2;
                half3 normal : TEXCOORD3;
                UNITY_FOG_COORDS(4)
            };

            Varyings vert(float4 position : POSITION, float3 normal : NORMAL,
                          float2 uv : TEXCOORD0, half4 weights : COLOR, float3 extra : TEXCOORD2)
            {
                Varyings o;
                o.position = UnityObjectToClipPos(position);
                o.uv = uv / max(0.01, _TileMeters);
                o.weights = weights;
                o.extra = extra; // 山石、珊瑚礁、水深
                o.normal = UnityObjectToWorldNormal(normal);
                UNITY_TRANSFER_FOG(o, o.position);
                return o;
            }

            // 地图米坐标上的缓坡与碎斑决定积雪边缘；切换精度时仍取相同位置。
            float hash(float2 p)
            {
                float3 q = frac(p.xyx * float3(0.1031, 0.11369, 0.13787));
                q += dot(q, q.yzx + 19.19);
                return frac((q.x + q.y) * q.z);
            }
            float noise(float2 p)
            {
                float2 h = floor(p), t = frac(p);
                t = t * t * (3 - 2 * t);
                return lerp(lerp(hash(h), hash(h + float2(1,0)), t.x),
                            lerp(hash(h + float2(0,1)), hash(h + 1), t.x), t.y);
            }

            half4 frag(Varyings i) : SV_Target
            {
                // 逐渐选取更模糊的 mip，保留可见的浅水河床与近海礁石。
                float depth = 1 - exp(-i.extra.z / max(0.01, _DepthScale));
                float4 uv = float4(i.uv, 0, depth * 4);
                float2 map = i.uv * max(0.01, _TileMeters);
                float pixel = max(length(ddx(map)), length(ddy(map)));
                float cloud = noise(map * 0.077) - 0.5;
                float patches = noise(map * 0.48) - 0.5;
                float speckle = noise(map * 2.17) - 0.5;
                float field = cloud * (1 - smoothstep(4, 11, pixel))
                            + patches * 0.54 * (1 - smoothstep(0.7, 1.8, pixel))
                            + speckle * 0.3 * (1 - smoothstep(0.08, 0.5, pixel));
                half3 lawn = tex2Dbias(_Grass, uv).rgb;
                half3 snow = tex2Dbias(_Snow, uv).rgb;
                half3 seasonal = _SeasonWeights.x * half3(0.92, 1.01, 1.07)
                               + _SeasonWeights.y * half3(0.77, 0.93, 1.13)
                               + _SeasonWeights.z * half3(1.32, 0.93, 0.81)
                               + _SeasonWeights.w * half3(0.81, 0.78, 0.80);
                #ifndef UNITY_COLORSPACE_GAMMA
                    seasonal *= seasonal;
                #endif
                half3 albedo = lawn * seasonal * (1 + 0.21 * field) * i.weights.r
                             + snow * i.weights.g
                             + tex2Dbias(_Sand,  uv).rgb * i.weights.b
                             + tex2Dbias(_Dirt,  uv).rgb * i.weights.a
                             + tex2Dbias(_Rock,  uv).rgb * i.extra.x
                             + tex2Dbias(_Reef,  uv).rgb * i.extra.y;
                half3 normal = normalize(i.normal);
                float flakes = saturate(0.5 + 0.65 * field);
                float cover = smoothstep(0.025 + flakes * 0.69, 0.30 + flakes * 0.69, _SeasonWeights.w);
                cover *= (1 - smoothstep(0, 0.12, i.extra.z)) * smoothstep(0.2, 0.82, normal.y);
                cover *= saturate(1 - 0.87 * i.weights.b - i.extra.y - 0.2 * i.weights.a);
                albedo = lerp(albedo, snow * (1 + 0.08 * field), cover);
                // 浅水先吸收红光。保持礁石纹理和河床边线，同时让浅沙底与岸上干沙有清晰区别。
                half3 submerged = lerp(half3(1,1,1),half3(0.62,0.91,1),1 - exp(-1.16 * i.extra.z));
                #ifndef UNITY_COLORSPACE_GAMMA
                    submerged *= submerged;
                #endif
                albedo *= submerged;
                half sun = dot(normal, normalize(half3(-0.42, 0.8, 0.42)));
                half3 light = lerp(half3(0.57, 0.66, 0.78), half3(1.04, 1.02, 0.99), smoothstep(0, 0.86, sun));
                float shade = tex2D(_Shade, map * _MapSize.xy).r * _ShadeStrength;
                shade *= (1 - 0.33 * _SeasonWeights.w) * (1 + 0.44 * field);
                half3 shadow = lerp(half3(1, 1, 1), half3(0.18, 0.35, 0.61), saturate(shade));
                #ifndef UNITY_COLORSPACE_GAMMA
                    shadow *= shadow;
                #endif
                half4 result = half4(albedo * light * shadow, 1);
                UNITY_APPLY_FOG(i.fogCoord, result);
                return result;
            }
            ENDCG
        }
    }
}

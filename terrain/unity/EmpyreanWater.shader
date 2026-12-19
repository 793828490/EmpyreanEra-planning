Shader "Empyrean/Water"
{
    Properties
    {
        _Shallow ("浅水", Color) = (0.079, 0.787, 0.831, 0.29)
        _Deep ("深水", Color) = (0.090, 0.345, 0.545, 0.92)
        _DepthScale ("水色衰减深度（米）", Float) = 7.5
        _Sheen ("波光强度", Range(0, 1)) = 0.7
    }
    SubShader
    {
        Tags { "Queue"="Transparent" "RenderType"="Transparent" }
        Blend SrcAlpha OneMinusSrcAlpha
        Cull Off
        ZWrite Off
        Pass
        {
            CGPROGRAM
            #pragma target 3.0
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #include "UnityCG.cginc"

            half4 _Shallow, _Deep;
            float _DepthScale, _Sheen;
            struct Varyings
            {
                float4 position : SV_POSITION;
                float3 water : TEXCOORD0;
                float3 world : TEXCOORD2;
                UNITY_FOG_COORDS(1)
            };

            Varyings vert(float4 position : POSITION, float2 uv : TEXCOORD0, float3 extra : TEXCOORD2)
            {
                Varyings o;
                o.position = UnityObjectToClipPos(position);
                o.world = mul(unity_ObjectToWorld, position).xyz;
                o.water = float3(uv, extra.z);
                UNITY_TRANSFER_FOG(o, o.position);
                return o;
            }

            half4 frag(Varyings i) : SV_Target
            {
                float depth = 1 - exp(-i.water.z / max(0.01, _DepthScale));
                half4 water = lerp(_Shallow, _Deep, depth);
                // 三组波长与流速不同的波纹，在斜视时增加天空反光。保留水面下真实网格。
                float t = _Time.y;
                float2 uv = i.water.xy;
                float2 drift = sin(uv.xy * float2(1.84,0.79) + t * float2(-0.52,0.37));
                float2 p = uv + drift.yx * float2(0.22,0.14);
                float a = sin(dot(p, float2(1.32,7.6)) + t * 1.79);
                float b = sin(dot(p, float2(-1.13,10.3)) + t * 1.33);
                float c = sin(dot(p, float2(2.57,1.65)) - t * 0.68);
                float pixel = max(length(ddx(i.water.xy)), length(ddy(i.water.xy)));
                float detail = 1 - smoothstep(0.08,0.4,pixel);
                float crest = smoothstep(1.27,2.08,a + b + 0.47 * c) * detail;
                float ripple = (a * 0.26 + b * 0.19 + c * 0.23 + drift.x * 0.32) * detail;
                float3 n = normalize(float3((a - b) * 0.034 * detail,1,ripple * 0.14));
                float3 eye = normalize(_WorldSpaceCameraPos.xyz - i.world);
                float reflectance = pow(saturate(1 - abs(dot(eye,n))),2);
                float glint = saturate((0.54 * reflectance + 0.81 * crest) * _Sheen);
                half3 sky = half3(0.89,0.98,1);
                #ifndef UNITY_COLORSPACE_GAMMA
                    sky = GammaToLinearSpace(sky);
                #endif
                water.rgb = lerp(water.rgb * (1 + ripple * _Sheen * 0.18),sky,glint);
                water.a = saturate(water.a * (1 + _Sheen * (0.12 * ripple + 0.52 * crest + 0.34 * reflectance)));
                UNITY_APPLY_FOG(i.fogCoord, water);
                return water;
            }
            ENDCG
        }
    }
}

Shader "Empyrean/Review Sky"
{
    Properties
    {
        _Haze ("地平线", Color) = (.89,.9,.88,1)
        _Zenith ("天顶", Color) = (.35,.63,.83,1)
    }
    SubShader
    {
        Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
        Cull Off ZWrite Off
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            struct Varyings { float4 pos : SV_POSITION; float3 ray : TEXCOORD0; };
            Varyings vert(float4 v : POSITION)
            {
                Varyings o;
                o.pos = UnityObjectToClipPos(v);
                o.ray = v.xyz;
                return o;
            }
            float corner(float2 p)
            {
                float3 q=frac(float3(p.x,p.y,p.x)*.1031);
                q+=dot(q,q.yzx+33.33);
                return frac((q.x+q.y)*q.z);
            }
            float noise(float2 p)
            {
                float2 cell = floor(p);
                float2 s = smoothstep(float2(0,0),float2(1,1),frac(p));
                float4 h = float4(corner(cell),corner(cell+float2(1,0)),
                                   corner(cell+float2(0,1)),corner(cell+float2(1,1)));
                return lerp(lerp(h.x,h.y,s.x),lerp(h.z,h.w,s.x),s.y);
            }
            half3 _Haze, _Zenith;
            half4 frag(Varyings i) : SV_Target
            {
                float3 d = normalize(i.ray);
                float h = saturate(d.y);
                half3 sky = lerp(_Haze,_Zenith,sqrt(h));
                float2 p = d.xz / max(.055,h+.075);
                p.x += _Time.y*.011;
                float cloud = .52*noise(p*1.45) + .27*noise(p*3.49) + .14*noise(p*7.22) + .07*noise(p*14.8);
                half glow = saturate(dot(d,normalize(float3(-.47,.42,.82))));
                sky = lerp(sky,half3(.98,.979,.945),smoothstep(.48,.66,cloud)*smoothstep(0,.19,h)*.75);
                sky += half3(1,.9,.72) * (.12*pow(glow,16)+.25*pow(glow,230));
                return half4(saturate(sky),1);
            }
            ENDCG
        }
    }
}

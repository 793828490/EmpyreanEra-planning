Shader "Empyrean/Review Stage"
{
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            struct Varyings { float4 pos: SV_POSITION; float2 loc: TEXCOORD0; };
            Varyings vert(float4 v : POSITION)
            {
                Varyings o;
                o.pos = UnityObjectToClipPos(v);
                o.loc = v.xz;
                return o;
            }
            half4 frag(Varyings i) : SV_Target
            {
                float r = length(i.loc);
                float antialias = max(fwidth(r),.003);
                float ring = 1-smoothstep(.008,.008+antialias,abs(r-1.27));
                float wide = 1-smoothstep(.003,.003+antialias,abs(r-1.34));
                float shelf = (1-smoothstep(1.25,1.35,r))*.25;
                float contact = exp(-dot(i.loc,i.loc)*6)*.59;
                half3 floor = lerp(half3(.14,.20,.21),half3(.42,.5,.51),
                               exp(-r*.22)+shelf-contact);
                floor += (ring+.44*wide)*half3(.29,.30,.23);
                return half4(floor,1);
            }
            ENDCG
        }
    }
}

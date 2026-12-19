Shader "Empyrean/Review Grid"
{
    Properties { _Tint ("地形精度", Color) = (.4,.8,.6,1) }
    CGINCLUDE
    #include "UnityCG.cginc"
    half4 _Tint;
    struct Vertex
    {
        float4 pos : SV_POSITION;
        half3 normal : TEXCOORD0;
        float3 edge : TEXCOORD1;
    };
    Vertex vert(float4 p : POSITION, float3 n : NORMAL)
    {
        Vertex o;
        o.pos = UnityObjectToClipPos(p);
        o.normal = UnityObjectToWorldNormal(n);
        o.edge = 0;
        return o;
    }
    half4 face(Vertex i) : SV_Target
    {
        half sun = dot(normalize(i.normal),normalize(half3(-.58,.8,.35)));
        return half4(_Tint.rgb*(.48+.59*saturate(sun)),1);
    }
    ENDCG
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma target 4.0
            #pragma vertex vert
            #pragma geometry geom
            #pragma fragment frag
            // 对 LODGroup 已选中的真实三角形求重心坐标，无须复制顶点或额外生成网格。
            [maxvertexcount(3)]
            void geom(triangle Vertex p[3],inout TriangleStream<Vertex> output)
            {
                [unroll] for (int j=0;j<3;j++)
                {
                    Vertex v=p[j];
                    v.edge=float3(j==0,j==1,j==2);
                    output.Append(v);
                }
            }
            half4 frag(Vertex i) : SV_Target
            {
                float3 deriv=max(fwidth(i.edge),.00001);
                float3 d=i.edge/deriv;
                float distanceToEdge=min(d.x,min(d.y,d.z));
                float fade=1-smoothstep(.32,1.2,max(deriv.x,max(deriv.y,deriv.z)));
                float ink=(1-smoothstep(.25,.95,distanceToEdge))*fade;
                return half4(lerp(face(i).rgb,half3(.055,.115,.145),ink*.83),1);
            }
            ENDCG
        }
    }
    // 不具备几何着色器的图形 API 仍可按精度分色。
    SubShader
    {
        Tags { "RenderType"="Opaque" }
        Pass
        {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment face
            ENDCG
        }
    }
}

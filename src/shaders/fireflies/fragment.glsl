precision mediump float;

uniform float uSharpness;

void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));

    float strength = uSharpness / dist - uSharpness * 2.0;

    vec3 color = vec3(1.0);

    gl_FragColor = vec4(color, strength);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
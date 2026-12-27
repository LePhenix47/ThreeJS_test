precision mediump float;

varying vec2 vUv;

// vec3 frontEffect(){}
// vec3 backEffect(){}

#include ../utils/perlin-noise/perlinClassic3D

void main() {
    float strength = perlinClassic3D(vec3(vUv * 5.0, 5.0));

    vec3 color = gl_FrontFacing ? vec3(1.0) : vec3(0.0);

    vec2 testUv = vUv;
    gl_FragColor = vec4(testUv, 0.0, 1.0);

    // #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
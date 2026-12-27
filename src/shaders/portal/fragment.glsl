precision mediump float;

uniform float uTime;

varying vec2 vUv;

// vec3 frontEffect(){}
// vec3 backEffect(){}

#include ../utils/perlin-noise/perlinClassic3D

void main() {
    // * Displacing UV
    vec2 displacedUv = vUv;
    float displacementSpeed = 0.1;
    float displacementFreq = 5.0;

    displacedUv += perlinClassic3D(vec3(
        // ? coords
    displacedUv * displacementFreq,
        // ? noise seed 
    uTime * displacementSpeed));

    // * Strength
    float strengthFreq = 5.0;
    float strengthSpeed = 0.2;
    float strength = perlinClassic3D(vec3(
        // ? coords
    displacedUv * strengthFreq,
        // ? noise seed 
    uTime * strengthSpeed));

    strength += step(-0.2, strength) * 0.8;

    // * Radial Glow
    float distCenterCircular = distance(vUv, vec2(0.5));
    float circleEdgeDistance = smoothstep(0.35, 0.5, distCenterCircular) * 2.0;

    // * Bottom Glow
    float distBottomLinear = 1.0 - vUv.y;
    float bottomEdgeDistance = 1.0 - smoothstep(0.15, 0.25, distBottomLinear);

    float outerGlow = strength + bottomEdgeDistance + circleEdgeDistance;

    vec3 color = gl_FrontFacing ? vec3(outerGlow) : vec3(0.5);

    gl_FragColor = vec4(color, 1.0);

    // #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
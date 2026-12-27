precision mediump float;

uniform float uTime;
uniform vec3 uColorStart;
uniform vec3 uColorEnd;

varying vec2 vUv;

#include ../utils/perlin-noise/perlinClassic3D

vec3 backEffect() {

    vec3 color = vec3(0.5);

    return color;
}

vec3 frontEffectColor() {
    // * Displacing UV
    vec2 displacedUv = vUv;
    float displacementSpeed = 0.1;
    float displacementFreq = 5.0;

    displacedUv += perlinClassic3D(vec3(
        // ? coords
    displacedUv * displacementFreq,
        // ? noise seed 
    uTime * displacementSpeed));

        // * Radial Glow
    float distCenterCircular = distance(vUv, vec2(0.5));
    float circleEdgeDistance = smoothstep(0.35, 0.5, distCenterCircular) * 2.0;

    // * Bottom Glow
    float distBottomLinear = 1.0 - vUv.y;
    float bottomEdgeDistance = 1.0 - smoothstep(0.15, 0.25, distBottomLinear);

    float outerGlow = bottomEdgeDistance + circleEdgeDistance;

    // * Strength
    float strengthFreq = 5.0;
    float strengthSpeed = 0.2;
    float strength = perlinClassic3D(vec3(
        // ? coords
    displacedUv * strengthFreq,
        // ? noise seed 
    uTime * strengthSpeed));

    strength += outerGlow;
    strength += step(-0.2, strength) * 0.8;

    strength = clamp(strength, 0.0, 1.0);

    vec3 color = mix(uColorStart, uColorEnd, strength);

    return color;
}

void main() {
    vec3 color = gl_FrontFacing ? frontEffectColor() : backEffect();

    gl_FragColor = vec4(color, 1.0);

    // #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
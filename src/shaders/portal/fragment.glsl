precision mediump float;

varying vec2 vUv;

// vec3 frontEffect(){}
// vec3 backEffect(){}

void main() {
    vec3 color = gl_FrontFacing ? vec3(1.0) : vec3(0.0);

    gl_FragColor = vec4(vUv, 0.0, 1.0);

    // #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
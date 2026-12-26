precision mediump float;

void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));

    if(dist > 0.5) {
        discard;
    }

    vec3 color = vec3(1.0);

    gl_FragColor = vec4(color, 1.0);

    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}
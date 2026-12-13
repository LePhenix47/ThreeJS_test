#include ../utils/fades/blenderLineFade

uniform float uFadeDistance;
uniform vec3 uCameraForward;

varying vec3 vColor;
varying vec3 vWorldPosition;
varying float vFade;

void main() {
    float alpha = 1.0;

    if(abs(vFade) > 0.5) {
        alpha *= blenderLineFade(vWorldPosition, uCameraForward, uFadeDistance, sign(vFade));
    }

    gl_FragColor = vec4(vColor, alpha);
}

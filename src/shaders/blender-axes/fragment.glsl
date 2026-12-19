#include ../utils/fades/blenderLineFade

uniform float uFadeDistance;
uniform vec3 uCameraForward;
uniform bool uIsSideView;

varying vec3 vColor;
varying vec3 vWorldPosition;
varying float vFade;

void main() {
    float alpha = 1.0;

    // ? A side view looks at the floor edge-on, which the grazing fade would erase entirely.
    if(abs(vFade) > 0.5 && !uIsSideView) {
        alpha *= blenderLineFade(vWorldPosition, uCameraForward, uFadeDistance, sign(vFade));
    }

    gl_FragColor = vec4(vColor, alpha);
}

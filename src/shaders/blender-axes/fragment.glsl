#include ../utils/vectors/displacement

uniform float uFadeDistance;
uniform vec3 uCameraForward;

varying vec3 vColor;
varying vec3 vWorldPosition;
varying float vFade;

void main() {
    float alpha = 1.0;

    /*
    ? Ported from Blender's real overlay grid/axis shader (overlay_grid.bsl.hh). Blender fades
    ? perspective views by distance (scaled to the camera's current zoom, via uFadeDistance, so
    ? it reads the same at any zoom level), and fades by viewing angle to kill aliasing: a line
    ? viewed near edge-on to its own orientation degenerates into noise, not a clean line. For the
    ? ground-plane lines (X/Z, vFade > 0) that happens looking near-horizontal (view.y near 0). For
    ? the vertical line (Y, vFade < 0) it's the opposite: it degenerates looking near-vertical
    ? (view.y near +-1), so the grazing term is flipped by the sign of vFade. Orthographic has no
    ? perspective falloff, so it skips the distance fade and uses the camera's constant forward
    ? vector instead of a per-fragment view vector.
    */
    if(abs(vFade) > 0.5) {
        float axisSign = sign(vFade);

        if(isOrthographic) {
            float grazingAngle = 0.5 + axisSign * (0.5 - abs(uCameraForward.y));
            alpha *= 1.0 - pow(grazingAngle, 3.0);
        } else {
            vec3 toCamera = displacement(vWorldPosition, cameraPosition);
            float distanceToCamera = length(toCamera);
            vec3 viewDirection = toCamera / distanceToCamera;

            float delta = distanceToCamera - uFadeDistance;
            float distanceFade = 1.0 - smoothstep(0.0, uFadeDistance, delta);
            alpha *= distanceFade;

            float grazingAngle = 0.5 + axisSign * (0.5 - abs(viewDirection.y));
            alpha *= 1.0 - pow(grazingAngle, 3.0);
        }
    }

    gl_FragColor = vec4(vColor, alpha);
}

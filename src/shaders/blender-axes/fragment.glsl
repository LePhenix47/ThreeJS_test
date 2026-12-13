#include ../utils/vectors/displacement

uniform float uFadeDistance;
uniform vec3 uCameraForward;

varying vec3 vColor;
varying vec3 vWorldPosition;
varying float vFade;

void main() {
    float alpha = 1.0;

    /*
    ? Ported from Blender's real overlay grid/axis shader (overlay_grid.bsl.hh), for the two
    ? ground-plane axis lines only (vFade > 0.5). Blender fades perspective views by distance
    ? (scaled to the camera's current zoom, via uFadeDistance, so it reads the same at any zoom
    ? level), and both perspective and orthographic views by viewing angle (a floor viewed edge-on
    ? would alias into a single line, so it's faded out). Orthographic has no perspective falloff,
    ? so it skips the distance fade and uses the camera's constant forward vector instead of a
    ? per-fragment view vector. The vertical axis isn't part of the floor overlay in Blender
    ? either, and this grazing-angle formula would fade it backwards (it'd disappear exactly when
    ? viewed broadside), so it's left fully opaque instead.
    */
    if(vFade > 0.5) {
        if(isOrthographic) {
            float grazingAngle = 1.0 - abs(uCameraForward.y);
            alpha *= 1.0 - pow(grazingAngle, 3.0);
        } else {
            vec3 toCamera = displacement(vWorldPosition, cameraPosition);
            float distanceToCamera = length(toCamera);
            vec3 viewDirection = toCamera / distanceToCamera;

            float delta = distanceToCamera - uFadeDistance;
            float distanceFade = 1.0 - smoothstep(0.0, uFadeDistance, delta);
            alpha *= distanceFade;

            float grazingAngle = 1.0 - abs(viewDirection.y);
            alpha *= 1.0 - pow(grazingAngle, 3.0);
        }
    }

    gl_FragColor = vec4(vColor, alpha);
}

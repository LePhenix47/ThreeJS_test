#include ../vectors/displacement

/*
? Ported from Blender's real overlay grid/axis shader (overlay_grid.bsl.hh). Fades perspective
? views by distance (scaled to the camera's current zoom, via fadeDistance, so it reads the same
? at any zoom level), and fades by viewing angle to kill aliasing: a line viewed near edge-on to
? its own orientation degenerates into noise, not a clean line. A line flat on the ground plane
? (axisSign = 1.0) degenerates looking near-horizontal (view.y near 0); a vertical line
? (axisSign = -1.0) degenerates the opposite way, looking near-vertical (view.y near +-1), so the
? grazing term is flipped by axisSign. Orthographic has no perspective falloff, so it skips the
? distance fade and uses the camera's constant forward vector instead of a per-fragment view
? vector.
*/
float blenderLineFade(vec3 worldPosition, vec3 cameraForward, float fadeDistance, float axisSign) {
    float fade = 1.0;

    if (isOrthographic) {
        float grazingAngle = 0.5 + axisSign * (0.5 - abs(cameraForward.y));
        fade *= 1.0 - pow(grazingAngle, 3.0);
    } else {
        vec3 toCamera = displacement(worldPosition, cameraPosition);
        float distanceToCamera = length(toCamera);
        vec3 viewDirection = toCamera / distanceToCamera;

        float delta = distanceToCamera - fadeDistance;
        float distanceFade = 1.0 - smoothstep(0.0, fadeDistance, delta);
        fade *= distanceFade;

        float grazingAngle = 0.5 + axisSign * (0.5 - abs(viewDirection.y));
        fade *= 1.0 - pow(grazingAngle, 3.0);
    }

    return fade;
}

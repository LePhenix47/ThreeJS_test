#include ../utils/vectors/displacement
#include ../utils/fades/blenderLineFade

uniform float uSmallCellSize;
uniform float uBigCellSize;
uniform vec3 uColorSmall;
uniform vec3 uColorBig;
uniform float uSmallFadeNear;
uniform float uSmallFadeFar;
uniform float uFadeDistance;
uniform vec3 uCameraForward;

varying vec3 vWorldPosition;

// ? Anti-aliased procedural grid lines at a given cell size, via screen-space derivatives.
float gridLines(vec2 coord, float cellSize) {
    vec2 cellCoord = coord / cellSize;
    vec2 derivative = fwidth(cellCoord);
    vec2 grid = abs(fract(cellCoord - 0.5) - 0.5) / derivative;
    float line = min(grid.x, grid.y);
    return 1.0 - min(line, 1.0);
}

void main() {
    float distanceToCamera = length(displacement(vWorldPosition, cameraPosition));
    float smallVisibility = 1.0 - smoothstep(uSmallFadeNear, uSmallFadeFar, distanceToCamera);

    float smallLine = gridLines(vWorldPosition.xz, uSmallCellSize) * smallVisibility;
    float bigLine = gridLines(vWorldPosition.xz, uBigCellSize);

    vec3 color = mix(uColorSmall, uColorBig, bigLine);
    float alpha = max(smallLine, bigLine);
    alpha *= blenderLineFade(vWorldPosition, uCameraForward, uFadeDistance, 1.0);

    gl_FragColor = vec4(color, alpha);
}

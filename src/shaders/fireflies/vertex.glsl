uniform float uSize;
uniform vec2 uResolution;

attribute float aRandomScale;

#include ../utils/cameras/worldSizeToPixels

void main() {
    vec4 modelPosition = modelMatrix * vec4(position, 1.0);
    vec4 viewPosition = viewMatrix * modelPosition;
    vec4 projectedPosition = projectionMatrix * viewPosition;

    gl_Position = projectedPosition;

    gl_PointSize = worldSizeToPixels(uSize, uResolution.y, gl_Position.w);
    gl_PointSize *= aRandomScale;

   // * varyings
}

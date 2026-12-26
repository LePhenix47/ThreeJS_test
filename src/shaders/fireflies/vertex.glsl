uniform float uSize;
uniform vec2 uResolution;

#include ../utils/cameras/isPerspective

void main() {
    vec4 modelPosition = modelMatrix * vec4(position, 1.0);
    vec4 viewPosition = viewMatrix * modelPosition;
    vec4 projectedPosition = projectionMatrix * viewPosition;

    gl_Position = projectedPosition;

    gl_PointSize = uSize * uResolution.y;

    if(isPerspective()) {
  // * Explanation on video: www.youtube.com/watch?v=qjWkNZ0SXfo One formula that demystifies 3D graphics by Tsoding
        gl_PointSize *= -1.0 / viewPosition.z;
    }

   // * varyings
}
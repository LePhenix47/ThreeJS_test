attribute float fade;

varying vec3 vColor;
varying vec3 vWorldPosition;
varying float vFade;

void main() {

    vec4 modelPosition = modelMatrix * vec4(position, 1.0);

    vec4 viewPosition = viewMatrix * modelPosition;
    vec4 projectedPosition = projectionMatrix * viewPosition;

    gl_Position = projectedPosition;

// * varyings
    vColor = color;
    vWorldPosition = modelPosition.xyz;
    vFade = fade;
}

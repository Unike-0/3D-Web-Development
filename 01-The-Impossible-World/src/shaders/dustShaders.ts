export const dustVertexShader = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aTint;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uPulseSurge;

  varying float vAlpha;
  varying float vTint;

  void main() {
    vec3 p = position;
    // Gentle orbital drift
    float t = uTime * 0.18 + aPhase;
    p.x += sin(t * 0.9 + aPhase) * 0.18;
    p.y += cos(t * 0.65 + aPhase * 1.7) * 0.22;
    p.z += sin(t * 0.5 + aPhase * 2.3) * 0.14;

    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float dist = max(-mvPosition.z, 1.0);

    float twinkle = 0.45 + 0.55 * sin(uTime * 0.9 + aPhase * 4.0);
    vAlpha = twinkle * (0.28 + 0.36 * uPulseSurge);
    vTint = aTint;

    gl_PointSize = aScale * uPixelRatio * (18.0 / dist);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const dustFragmentShader = /* glsl */ `
  precision highp float;

  uniform vec3 uColorLight;
  uniform vec3 uColorEmber;
  uniform vec3 uColorViolet;

  varying float vAlpha;
  varying float vTint;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float soft = pow(1.0 - d * 2.0, 2.2);
    vec3 col = vTint > 0.78
      ? uColorEmber
      : mix(uColorLight, uColorViolet, 0.42);

    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;

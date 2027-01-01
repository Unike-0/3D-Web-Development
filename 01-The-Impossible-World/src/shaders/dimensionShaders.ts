export const oceanVertexShader = /* glsl */ `
  attribute float aSeed;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uPixelRatio;
  uniform float uMotion;
  uniform vec3 uColorViolet;
  uniform vec3 uColorEmber;
  uniform vec3 uColorLight;

  varying float vCrest;
  varying float vAlpha;

  void main() {
    vec3 p = position;

    // Gentle inverted wave swells hanging down from the sky ceiling
    float t = uTime * 0.55 * uMotion;
    float waveA = sin(p.x * 0.34 + t + aSeed * 1.2) * 0.85;
    float waveB = cos(p.z * 0.28 - t * 0.8 + p.x * 0.14) * 0.72;
    float waveC = sin((p.x + p.z) * 0.52 + t * 1.35) * 0.32;
    float h = waveA + waveB + waveC;

    // Negative displacement sends crests downward toward the viewer
    p.y -= h * 0.75;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    float dist = max(-mvPos.z, 1.0);

    float depthFade = smoothstep(32.0, 5.5, dist) * smoothstep(1.2, 4.2, dist);
    vCrest = clamp((h + 1.8) / 3.6, 0.0, 1.0);
    vAlpha = uOpacity * depthFade * (0.45 + 0.55 * vCrest);

    float size = mix(2.0, 4.4, vCrest);
    gl_PointSize = clamp(size * uPixelRatio * (18.0 / dist), 1.4, 9.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const oceanFragmentShader = /* glsl */ `
  precision highp float;

  uniform vec3 uColorViolet;
  uniform vec3 uColorEmber;
  uniform vec3 uColorLight;

  varying float vCrest;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float soft = pow(max(1.0 - d * 2.0, 0.0), 1.8);
    vec3 col = mix(mix(uColorViolet, uColorLight, 0.55), uColorEmber, smoothstep(0.38, 0.92, vCrest));
    col = mix(col, uColorLight, smoothstep(0.75, 1.0, vCrest) * 0.55);

    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;

export const cloudVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const cloudFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uOpacity;
  uniform float uMotion;
  uniform float uSunProgress;
  uniform vec3 uColorShadow;
  uniform vec3 uColorEmber;
  uniform vec3 uColorDawn;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise2D(p);
      p = p * 2.04 + vec2(3.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    if (uOpacity <= 0.005) discard;
    vec2 centered = vUv - vec2(0.5);
    float radial = smoothstep(0.52, 0.12, length(centered));

    vec2 drift = vec2(uTime * 0.03 * uMotion, uTime * 0.014 * uMotion);
    float n = fbm(vUv * 4.2 + drift);
    float n2 = fbm(vUv * 7.8 - drift * 0.6 + vec2(5.2, 1.7));
    float density = smoothstep(0.32, 0.78, n * 0.72 + n2 * 0.34) * radial;

    // Warm sunlit crests transitioning to soft dawn cream as sunrise climbs
    float rimLight = smoothstep(0.36, 0.85, n2 + (1.0 - vUv.y) * 0.28);
    vec3 baseCol = mix(uColorShadow, uColorEmber, 0.42 + uSunProgress * 0.25);
    vec3 litCol = mix(uColorEmber, uColorDawn, 0.45 + uSunProgress * 0.52);
    vec3 col = mix(baseCol, litCol, rimLight);

    gl_FragColor = vec4(col, density * uOpacity);
  }
`;

export const sunVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const sunFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uOpacity;
  uniform float uDawnMix;
  uniform vec3 uColorEmber;
  uniform vec3 uColorDawn;

  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.005) discard;
    float d = length(vUv - vec2(0.5)) * 2.0;
    if (d > 1.0) discard;

    // Soft glowing sun disc + warm atmospheric halo (never harsh clipping white)
    float disc = smoothstep(0.36, 0.26, d);
    float halo = pow(max(1.0 - d, 0.0), 2.5) * 0.72;

    vec3 haloCol = mix(uColorEmber, uColorDawn, 0.28 + uDawnMix * 0.45);
    vec3 discCol = mix(mix(uColorEmber, uColorDawn, 0.78), uColorDawn, uDawnMix * 0.7);
    vec3 col = mix(haloCol, discCol, disc);

    float alpha = clamp((halo + disc * 0.92) * uOpacity, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

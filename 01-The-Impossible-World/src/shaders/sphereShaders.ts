export const sphereVertexShader = /* glsl */ `
  attribute vec3 aShardCenter;
  attribute vec3 aShardDir;
  attribute vec3 aShardAxis;
  attribute float aShardSpeed;
  attribute float aShardSpin;
  attribute float aShardDelay;
  attribute float aIsInner;

  uniform float uBreak;

  varying vec3 vObjPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjViewDir;
  varying vec3 vWorldTangent;
  varying vec3 vWorldBitangent;
  varying float vIsInner;
  varying float vShardBreak;

  // Rodrigues' rotation formula (universal GLSL ES 1.00)
  vec3 rotateAroundAxis(vec3 v, vec3 axis, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
  }

  void main() {
    // Original object-space coordinates keep the Voronoi cracks welded onto each shard
    vObjPos = position;
    vIsInner = aIsInner;

    float localT = clamp((uBreak - aShardDelay) / max(1.0 - aShardDelay, 0.001), 0.0, 1.0);
    // Smooth cubic ease-out so shards burst visibly and drift in frame for >1.5s
    float eased = 1.0 - pow(max(1.0 - localT, 0.0), 2.35);
    vShardBreak = localT;

    vec3 axis = normalize(aShardAxis);
    vec3 localOffset = position - aShardCenter;
    float spinAngle = eased * aShardSpin;
    vec3 rotatedOffset = rotateAroundAxis(localOffset, axis, spinAngle);
    vec3 rotatedNormal = rotateAroundAxis(normalize(normal), axis, spinAngle);

    vec3 displacedPos = aShardCenter + rotatedOffset + aShardDir * (eased * aShardSpeed);

    vec4 worldPosition = modelMatrix * vec4(displacedPos, 1.0);
    vWorldPos = worldPosition.xyz;
    mat3 m3 = mat3(modelMatrix);
    vWorldNormal = normalize(m3 * rotatedNormal);

    // Precompute tangent frame & object-space view direction in VERTEX shader
    // (avoids referencing vertex-only modelMatrix in the fragment shader!)
    vec3 nDir = normalize(position);
    vec3 refUp = abs(nDir.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 objT = normalize(cross(refUp, nDir));
    vec3 objB = normalize(cross(nDir, objT));
    vWorldTangent = normalize(m3 * rotateAroundAxis(objT, axis, spinAngle));
    vWorldBitangent = normalize(m3 * rotateAroundAxis(objB, axis, spinAngle));

    vec3 worldToCam = cameraPosition - worldPosition.xyz;
    vec3 objToCam = vec3(
      dot(m3[0], worldToCam),
      dot(m3[1], worldToCam),
      dot(m3[2], worldToCam)
    );
    vObjViewDir = normalize(objToCam);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const sphereFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uHover;
  uniform float uEnergy;
  uniform float uPulseSurge;
  uniform float uBreak;
  uniform vec3 uColorDusk;
  uniform vec3 uColorViolet;
  uniform vec3 uColorEmber;
  uniform vec3 uColorLight;
  uniform vec3 uLightDir;

  varying vec3 vObjPos;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vObjViewDir;
  varying vec3 vWorldTangent;
  varying vec3 vWorldBitangent;
  varying float vIsInner;
  varying float vShardBreak;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }

  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }

  float noise3D(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), u.x),
        mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), u.x),
        u.y
      ),
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), u.x),
        mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), u.x),
        u.y
      ),
      u.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    mat3 rot = mat3(
      0.80,  0.60,  0.00,
     -0.60,  0.80,  0.00,
      0.00,  0.00,  1.00
    );
    for (int i = 0; i < 3; i++) {
      v += a * noise3D(p);
      p = rot * p * 2.07 + vec3(13.7, 7.3, 5.1);
      a *= 0.5;
    }
    return v;
  }

  float voronoiEdge(vec3 x) {
    vec3 n = floor(x);
    vec3 f = fract(x);

    vec3 mr = vec3(0.0);
    vec3 mg = vec3(0.0);

    float md = 8.0;
    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 g = vec3(float(i), float(j), float(k));
          vec3 o = hash33(n + g);
          vec3 r = g + o - f;
          float d = dot(r, r);
          if (d < md) {
            md = d;
            mr = r;
            mg = g;
          }
        }
      }
    }

    md = 8.0;
    for (int k = -1; k <= 1; k++) {
      for (int j = -1; j <= 1; j++) {
        for (int i = -1; i <= 1; i++) {
          vec3 g = mg + vec3(float(i), float(j), float(k));
          vec3 o = hash33(n + g);
          vec3 r = g + o - f;
          vec3 diff = r - mr;
          float dd = dot(diff, diff);
          if (dd > 0.00001) {
            md = min(md, dot(0.5 * (mr + r), normalize(diff)));
          }
        }
      }
    }
    return md;
  }

  void main() {
    vec3 W = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uLightDir);

    // Hide solid shard inner walls until the sphere actually starts breaking
    // (guarantees zero seam artifacts before the break)
    if (vIsInner > 0.25) {
      if (uBreak < 0.005) discard;
      float ndv = max(dot(W, V), 0.0);
      float rim = pow(max(1.0 - ndv, 0.0001), 2.0);
      float coolDown = mix(1.0, 0.48, smoothstep(0.18, 1.0, vShardBreak));

      if (vIsInner > 0.8) {
        // Dark volcanic fracture cross-section glowing hot orange #FF8A1F along the rim
        float edgeHeat = smoothstep(0.15, 0.95, 1.0 - ndv);
        vec3 wallColor = mix(vec3(0.03, 0.02, 0.05), uColorEmber * 1.15, 0.28 + 0.55 * coolDown * (0.45 + 0.55 * edgeHeat));
        gl_FragColor = vec4(wallColor, 1.0);
      } else {
        // Solid dark obsidian inner plate with subtle violet & ember bounce
        vec3 backCol = vec3(0.014, 0.014, 0.032) + uColorViolet * (0.14 + rim * 0.42);
        backCol += uColorEmber * 0.28 * coolDown * (0.3 + 0.7 * max(dot(W, L), 0.0));
        gl_FragColor = vec4(backCol, 1.0);
      }
      return;
    }

    // Outer seamless spherical obsidian shell
    vec3 nDir = normalize(vObjPos);

    vec3 warp = vec3(
      fbm3(nDir * 1.42 + vec3(1.2, 4.1, 2.7)),
      fbm3(nDir * 1.42 + vec3(5.3, 1.9, 6.4)),
      fbm3(nDir * 1.42 + vec3(8.7, 3.2, 0.8))
    ) - 0.5;

    float ridgeVar = fbm3(nDir * 3.0 + warp * 1.35);
    float primaryWidth = mix(0.018, 0.052, smoothstep(0.26, 0.8, ridgeVar));
    float secondaryWidth = mix(0.009, 0.024, smoothstep(0.42, 0.88, ridgeVar));

    vec3 pw = nDir * 1.48 + warp * 0.58;
    float d1 = voronoiEdge(pw);

    vec3 pw2 = nDir * 2.95 + warp * 0.88;
    float d2 = voronoiEdge(pw2);
    float branchMask = 1.0 - smoothstep(0.02, 0.38, d1);

    float primary = 1.0 - smoothstep(0.0, primaryWidth, d1);
    float secondary = (1.0 - smoothstep(0.0, secondaryWidth, d2)) * branchMask * 0.92;
    float bevel = 1.0 - smoothstep(primaryWidth * 0.35, primaryWidth * 2.8, d1);

    // Recessed parallax seam (object-space view dir passed from vertex shader)
    vec3 innerPos = normalize(nDir - normalize(vObjViewDir) * 0.026);
    float dInner = voronoiEdge(innerPos * 1.48 + warp * 0.58);
    float innerPrimary = 1.0 - smoothstep(0.0, primaryWidth * 0.85, dInner);

    // Stone micro-relief normal perturbation using precomputed world tangent frame
    float micro = fbm3(nDir * 9.5);
    vec3 refUp = abs(nDir.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 objT = normalize(cross(refUp, nDir));
    vec3 objB = normalize(cross(nDir, objT));
    float eps = 0.022;
    float h0 = ridgeVar * 0.25 + micro * 0.1;
    float hx = fbm3((nDir + objT * eps) * 3.0 + warp * 1.35) * 0.25;
    float hy = fbm3((nDir + objB * eps) * 3.0 + warp * 1.35) * 0.25;
    vec3 N = normalize(
      W + (normalize(vWorldTangent) * (h0 - hx) + normalize(vWorldBitangent) * (h0 - hy)) * 2.0
    );

    // Near-black obsidian shading with a crisp, readable rim light
    float ndl = max(dot(N, L), 0.0);
    float ndv = max(dot(N, V), 0.0);
    float fresnelSharp = pow(max(1.0 - ndv, 0.0001), 2.8);
    float fresnelSoft = pow(max(1.0 - ndv, 0.0001), 1.65);

    vec3 H = normalize(L + V);
    float specPow = mix(72.0, 24.0, mix(0.22, 0.42, micro));
    float spec = pow(max(dot(N, H), 0.0001), specPow);

    vec3 L2 = normalize(vec3(-0.75, -0.35, -0.45));
    float rimBack = pow(max(dot(N, L2), 0.0001), 1.8) * fresnelSoft;

    vec3 stoneColor = vec3(0.008, 0.009, 0.02) + uColorDusk * (0.04 * ridgeVar + 0.012);
    stoneColor += uColorDusk * ndl * 0.16;
    // Crisp near-black obsidian with a clear violet + pale edge rim light
    stoneColor += uColorViolet * (fresnelSharp * 0.95 + rimBack * 0.58);
    stoneColor += uColorLight * fresnelSharp * 0.24;
    stoneColor += mix(uColorLight, uColorViolet, 0.48) * spec * 0.26;

    // Rich glowing orange #FF8A1F cracks with slow breathing pulse
    float lipGlow = pow(max(bevel, 0.0001), 2.1) * (0.7 + 0.3 * ridgeVar);

    float wave = sin(uTime * 0.72 + nDir.y * 2.8 + nDir.x * 1.9 + ridgeVar * 3.0) * 0.5 + 0.5;
    float slowBreath = sin(uTime * 0.52) * 0.5 + 0.5;
    float pulse = mix(0.84, 1.32, slowBreath * 0.6 + wave * 0.4);
    pulse += uHover * 0.28 + uEnergy * 0.38 + uPulseSurge * 0.95;

    float fissure = max(max(primary, secondary * 0.92), innerPrimary * 0.68);
    float hotCore = pow(max(primary, innerPrimary * 0.76), 2.5);
    float veinEdge = smoothstep(0.05, 0.72, fissure) * (1.0 - hotCore * 0.38);

    vec3 emberDeep = mix(uColorViolet, uColorEmber, 0.85);
    vec3 emberHot = mix(uColorEmber, uColorLight, 0.48);

    vec3 crackEmission = emberDeep * lipGlow * 0.42 * pulse;
    crackEmission += uColorEmber * veinEdge * 1.55 * pulse;
    crackEmission += emberHot * hotCore * 1.65 * pulse;

    float creaseAO = 1.0 - smoothstep(0.0, 0.72, bevel) * (1.0 - fissure) * 0.55;
    vec3 color = stoneColor * creaseAO + crackEmission;

    // Subtle ember glint along silhouette on hover / break build-up
    color += uColorEmber * fresnelSharp * (0.22 * uHover + 0.48 * uPulseSurge);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export const atmosphereVertexShader = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const atmosphereFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uPulseSurge;
  uniform float uOpacity;
  uniform vec3 uColorViolet;
  uniform vec3 uColorEmber;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float viewDot = clamp(dot(-N, V), 0.0, 1.0);
    float falloff = pow(max(viewDot, 0.0001), 3.6);
    float breath = sin(uTime * 0.52) * 0.1 + 0.9;

    vec3 col = mix(uColorViolet, uColorEmber, 0.14 + uPulseSurge * 0.25);
    float alpha = (falloff * 0.34 * breath + falloff * uPulseSurge * 0.18) * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`;

export const coreBurstVertexShader = /* glsl */ `
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const coreBurstFragmentShader = /* glsl */ `
  precision highp float;

  uniform float uIntensity;
  uniform vec3 uColorEmber;
  uniform vec3 uColorViolet;
  uniform vec3 uColorLight;

  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    // Compact warm orange center glow — sits strictly behind shards, never white
    float facing = clamp(dot(N, V), 0.0, 1.0);
    float halo = pow(max(facing, 0.0001), 2.1);
    float heart = pow(max(facing, 0.0001), 4.2);

    vec3 col = mix(uColorViolet * 0.3, uColorEmber, halo);
    col = mix(col, mix(uColorEmber, uColorLight, 0.36), heart * 0.55);

    float alpha = clamp(halo * uIntensity, 0.0, 0.95);
    gl_FragColor = vec4(col * (0.95 + uIntensity * 0.45), alpha);
  }
`;

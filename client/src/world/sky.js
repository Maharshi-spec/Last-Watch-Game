import * as THREE from 'three';

export const MOODS = [
  {
    name: 'Golden Sunset',
    skyTop: 0xD98236, skyMid: 0xF5B552, horizon: 0xFFE996,
    cloudLight: 0xFFF7C2, cloudShadow: 0xDF8F42,
    sunColor: 0xFFF5B8, sunDir: [-0.55, 0.22, -0.80],
    dirColor: 0xFFD07A, dirInt: 2.3,
    hemiSky: 0xFFCA7A, hemiGround: 0x3D2316, hemiInt: 0.95,
    atmoMid: 0xCC7030, atmoHorizon: 0xFFCC68, atmoSun: 0xFFF2A8,
    fogDensity: 0.0020, heightFogY: 16.0, heightFogStr: 0.58,
    rayColor: 0xFFE28A, rayOpacity: 0.16,
    waterDeep: 0x5C3B28, waterShallow: 0xB87A42,
    lakeReflection: 0xFF7428, lakeReflectionStrength: 0.78,
    moteColor: 0xFFE699, grassTint: 0xFFE09E, exposure: 1.05
  },
  {
    name: 'Alpine Day',
    skyTop: 0x2F8AD6, skyMid: 0x6EC2F0, horizon: 0xD6F0F5,
    cloudLight: 0xFFFFFF, cloudShadow: 0xB8D8EA,
    sunColor: 0xFFFBE6, sunDir: [0.42, 0.62, -0.66],
    dirColor: 0xFFF3D6, dirInt: 2.4,
    hemiSky: 0x9BD8FF, hemiGround: 0x5A472F, hemiInt: 1.05,
    atmoMid: 0x7AB4C4, atmoHorizon: 0xCFE8E8, atmoSun: 0xFFF6D6,
    fogDensity: 0.00145, heightFogY: 10.0, heightFogStr: 0.30,
    rayColor: 0xFFF6D4, rayOpacity: 0.08,
    waterDeep: 0x236880, waterShallow: 0x5DB3B8,
    moteColor: 0xFFFBE0, grassTint: 0xBCEEB4, exposure: 1.02
  },
  {
    name: 'Fiery Dusk',
    skyTop: 0x7A2518, skyMid: 0xC94C1E, horizon: 0xFF9F38,
    cloudLight: 0xFFD27D, cloudShadow: 0x9E3618,
    sunColor: 0xFFF4B0, sunDir: [0.05, 0.13, -0.99],
    dirColor: 0xFF9138, dirInt: 2.4,
    hemiSky: 0xE6642E, hemiGround: 0x281012, hemiInt: 0.85,
    atmoMid: 0x8F2E1E, atmoHorizon: 0xF57E2E, atmoSun: 0xFFE28A,
    fogDensity: 0.0021, heightFogY: 14.0, heightFogStr: 0.50,
    rayColor: 0xFFB85C, rayOpacity: 0.22,
    waterDeep: 0x4D1E18, waterShallow: 0xD46A28,
    moteColor: 0xFFBC6B, grassTint: 0xFFAF6B, exposure: 1.08
  },
  {
    name: 'Cool Morning',
    skyTop: 0x2F6B7A, skyMid: 0x6AA3A6, horizon: 0xE8ECD0,
    cloudLight: 0xF5F7E4, cloudShadow: 0x7BA6A8,
    sunColor: 0xFFF9DC, sunDir: [0.68, 0.28, 0.68],
    dirColor: 0xFFE4A8, dirInt: 2.2,
    hemiSky: 0x80BDC2, hemiGround: 0x242A3A, hemiInt: 0.92,
    atmoMid: 0x5E8C96, atmoHorizon: 0xD6E4C8, atmoSun: 0xFFF2BF,
    fogDensity: 0.0018, heightFogY: 16.0, heightFogStr: 0.45,
    rayColor: 0xEBF5C8, rayOpacity: 0.14,
    waterDeep: 0x224F5E, waterShallow: 0x5B9E96,
    moteColor: 0xF0F5C6, grassTint: 0xCCEBC4, exposure: 1.04
  },
  {
    name: 'Twilight Mist',
    skyTop: 0x182348, skyMid: 0x266A82, horizon: 0x8AF5E5,
    cloudLight: 0xADFCEB, cloudShadow: 0x2D5378,
    sunColor: 0xD6FFF8, sunDir: [-0.35, 0.20, -0.91],
    dirColor: 0x7CE6E0, dirInt: 1.55,
    hemiSky: 0x52B8C4, hemiGround: 0x16142E, hemiInt: 0.85,
    atmoMid: 0x2B4973, atmoHorizon: 0x7DEFE0, atmoSun: 0xC4FFF2,
    fogDensity: 0.0023, heightFogY: 22.0, heightFogStr: 0.72,
    rayColor: 0x8EF7E8, rayOpacity: 0.19,
    waterDeep: 0x142A47, waterShallow: 0x45B5B8,
    moteColor: 0x99FFF0, grassTint: 0x76D6CB, exposure: 1.06
  },
  {
    name: 'Crimson Twilight',
    skyTop: 0x102C3A, skyMid: 0x235A61, horizon: 0xF06A42,
    cloudLight: 0xFF9864, cloudShadow: 0x193849,
    sunColor: 0xFF782B, sunDir: [-0.48, 0.12, -0.86],
    dirColor: 0xE57952, dirInt: 1.8,
    hemiSky: 0x427882, hemiGround: 0x11182B, hemiInt: 0.72,
    atmoMid: 0x254A50, atmoHorizon: 0xD85E52, atmoSun: 0xFF9A5A,
    fogDensity: 0.0025, heightFogY: 19.0, heightFogStr: 0.68,
    rayColor: 0xF49BA0, rayOpacity: 0.11,
    waterDeep: 0x102B32, waterShallow: 0x355D56,
    lakeReflection: 0xFF5729, lakeReflectionStrength: 0.94,
    moteColor: 0xFFD2B4, grassTint: 0xE89578, exposure: 1.0
  }
];

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Create sky dome, atmospheric scattering shader injector, lights, god-ray shafts & pollen motes.
 */
export function createSkySystem(scene, options = {}) {
  const mapW = options.mapW ?? 2500;
  const mapH = options.mapH ?? 2000;
  const darkForest = options.darkForest ?? { X: 1920, Y: 1510, RX: 455, RY: 365 };
  const shadowSize = options.shadowMapSize ?? 2048;
  let exposureMultiplier = 1.0;
  let fogScale = 1.0;
  let baseExposure = MOODS[0].exposure;
  let baseFogDensity = MOODS[0].fogDensity;

  const atmoUniforms = {
    uAtmoMid:     { value: new THREE.Color(MOODS[0].atmoMid) },
    uAtmoHorizon: { value: new THREE.Color(MOODS[0].atmoHorizon) },
    uAtmoSun:     { value: new THREE.Color(MOODS[0].atmoSun) },
    uAtmoSunDir:  { value: new THREE.Vector3(...MOODS[0].sunDir).normalize() },
    uFogDensity:  { value: MOODS[0].fogDensity },
    uHeightFogY:  { value: MOODS[0].heightFogY },
    uHeightFogStr:{ value: MOODS[0].heightFogStr },
    uGrassTint:   { value: new THREE.Color(MOODS[0].grassTint) },
    uUnderwater:  { value: 0.0 },
    uTime:        { value: 0.0 }
  };

  function applyFirewatchAtmosphere(mat, { windAmp = 0.0, windFreq = 1.6 } = {}) {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, atmoUniforms);

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `
          #include <common>
          uniform float uTime;
          varying vec3 vAtmoWorldPos;
        `)
        .replace('#include <begin_vertex>', `
          #include <begin_vertex>
          ${windAmp > 0 ? `
            vec4 wOrigin = vec4(0.0, 0.0, 0.0, 1.0);
            #ifdef USE_INSTANCING
              wOrigin = instanceMatrix * wOrigin;
            #endif
            wOrigin = modelMatrix * wOrigin;
            float swayH = max(0.0, position.y * 0.08);
            float sway = sin(uTime * ${windFreq.toFixed(2)} + wOrigin.x * 0.09 + wOrigin.z * 0.07 + position.y * 0.35);
            transformed.x += sway * ${windAmp.toFixed(3)} * swayH;
            transformed.z += cos(uTime * ${(windFreq * 0.8).toFixed(2)} + wOrigin.z * 0.11) * ${(windAmp * 0.65).toFixed(3)} * swayH;
          ` : ''}
        `)
        .replace('#include <project_vertex>', `
          #include <project_vertex>
          vec4 atmoWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            atmoWp = instanceMatrix * atmoWp;
          #endif
          atmoWp = modelMatrix * atmoWp;
          vAtmoWorldPos = atmoWp.xyz;
        `);

      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `
          #include <common>
          uniform vec3 uAtmoMid;
          uniform vec3 uAtmoHorizon;
          uniform vec3 uAtmoSun;
          uniform vec3 uAtmoSunDir;
          uniform float uFogDensity;
          uniform float uHeightFogY;
          uniform float uHeightFogStr;
          uniform vec3 uGrassTint;
          uniform float uUnderwater;
          varying vec3 vAtmoWorldPos;
        `)
        .replace('#include <tonemapping_fragment>', `
          {
            vec3 toFrag = vAtmoWorldPos - cameraPosition;
            float dist = length(toFrag);
            vec3 vDir = toFrag / max(dist, 0.0001);
            float sunAmt = max(dot(vDir, normalize(uAtmoSunDir)), 0.0);

            // Harmonize ground/foliage color with active biome mood tint
            gl_FragColor.rgb *= mix(vec3(1.0), uGrassTint, 0.28);

            float distFog = 1.0 - exp(-pow(dist * uFogDensity, 1.38));
            float hFactor = exp(-max(0.0, vAtmoWorldPos.y - uHeightFogY) * 0.045);
            float hFog = (1.0 - exp(-dist * uFogDensity * 2.4)) * hFactor * uHeightFogStr;
            float fogAmt = clamp(max(distFog, hFog), 0.0, 0.96);

            vec3 fogCol = mix(uAtmoMid, uAtmoHorizon, clamp(dist * 0.00135, 0.0, 1.0));
            fogCol = mix(fogCol, uAtmoSun, pow(sunAmt, 3.5) * 0.62);

            // Dense teal-blue underwater fog & light attenuation when submerged
            if (uUnderwater > 0.01) {
              float uwFog = 1.0 - exp(-dist * 0.058);
              vec3 uwCol = mix(vec3(0.04, 0.20, 0.27), vec3(0.09, 0.42, 0.48), clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0));
              fogCol = mix(fogCol, uwCol, uUnderwater);
              fogAmt = mix(fogAmt, clamp(uwFog, 0.0, 0.97), uUnderwater);
            }

            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogCol, fogAmt);
            vec2 mapPos = vec2(vAtmoWorldPos.x + ${(mapW * 0.5).toFixed(1)}, ${(mapH * 0.5).toFixed(1)} - vAtmoWorldPos.z);
            float darkDist = length((mapPos - vec2(${darkForest.X.toFixed(1)}, ${darkForest.Y.toFixed(1)})) / vec2(${darkForest.RX.toFixed(1)}, ${darkForest.RY.toFixed(1)}));
            float canopyShade = 1.0 - smoothstep(0.78, 1.08, darkDist);
            gl_FragColor.rgb *= mix(1.0, 0.40, canopyShade);
          }
          #include <tonemapping_fragment>
        `);
    };
    return mat;
  }

  const skyUniforms = {
    uTopColor:     { value: new THREE.Color(MOODS[0].skyTop) },
    uMidColor:     { value: new THREE.Color(MOODS[0].skyMid) },
    uHorizonColor: { value: new THREE.Color(MOODS[0].horizon) },
    uCloudLight:   { value: new THREE.Color(MOODS[0].cloudLight) },
    uCloudShadow:  { value: new THREE.Color(MOODS[0].cloudShadow) },
    uSunColor:     { value: new THREE.Color(MOODS[0].sunColor) },
    uSunDir:       { value: new THREE.Vector3(...MOODS[0].sunDir).normalize() },
    uTime:         atmoUniforms.uTime
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uCloudLight;
      uniform vec3 uCloudShadow;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.02 + vec2(13.1, 7.4);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        sky = mix(sky, uTopColor, smoothstep(0.20, 0.85, h));

        vec3 sDir = normalize(uSunDir);
        float sDot = max(dot(d, sDir), 0.0);
        sky += uSunColor * pow(sDot, 5.0) * 0.42;
        sky += uSunColor * pow(sDot, 42.0) * 0.65;
        float sunDisc = smoothstep(0.9986, 0.9994, sDot);
        sky = mix(sky, uSunColor * 1.9, sunDisc);

        if (d.y > 0.01) {
          vec2 uv = d.xz / (d.y + 0.22);
          vec2 drift = vec2(uTime * 0.004, uTime * 0.0015);
          float n1 = fbm(uv * 0.85 + drift);
          float n2 = fbm(uv * 1.75 - drift * 1.2 + vec2(4.2, 1.8));
          float cloudVal = n1 * 0.72 + n2 * 0.28;

          float mask = smoothstep(0.50, 0.56, cloudVal);
          float shade = smoothstep(0.46, 0.66, n1 + (sDot * 0.16));
          vec3 cCol = mix(uCloudShadow, uCloudLight, shade);
          cCol += uSunColor * pow(sDot, 4.0) * 0.32;

          float horizonFade = smoothstep(0.015, 0.16, d.y);
          sky = mix(sky, cCol, mask * horizonFade * 0.88);
        }

        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(3200, 32, 20), skyMat);
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  const hemiLight = new THREE.HemisphereLight(MOODS[0].hemiSky, MOODS[0].hemiGround, MOODS[0].hemiInt);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(MOODS[0].dirColor, MOODS[0].dirInt);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(shadowSize, shadowSize);
  dirLight.shadow.camera.near = 20;
  dirLight.shadow.camera.far = 1200;
  const sExt = 260;
  dirLight.shadow.camera.left = -sExt;
  dirLight.shadow.camera.right = sExt;
  dirLight.shadow.camera.top = sExt;
  dirLight.shadow.camera.bottom = -sExt;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);
  scene.add(dirLight.target);

  // Volumetric God-Ray Light Shafts
  const rayUniforms = {
    uColor:   { value: new THREE.Color(MOODS[0].rayColor) },
    uOpacity: { value: MOODS[0].rayOpacity },
    uTime:    atmoUniforms.uTime
  };
  const rayMat = new THREE.ShaderMaterial({
    uniforms: rayUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float edgeX = sin(vUv.x * 3.14159);
        float edgeY = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float bands = 0.65 + 0.35 * sin(vUv.x * 18.0 + uTime * 0.35);
        float alpha = pow(edgeX, 1.6) * edgeY * bands * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

  const godRayGroup = new THREE.Group();
  godRayGroup.name = 'GodRays';
  scene.add(godRayGroup);

  function buildGodRays(lake, mapToWorld, getTerrainHeightMap) {
    const raySpots = [
      [lake.X, lake.Y + 15, 55, 85],
      [lake.X - 30, lake.Y + 25, 45, 80],
      [lake.X + 32, lake.Y + 10, 48, 80],
      [885, 370, 26, 52],
      [860, 355, 22, 48],
      [910, 385, 24, 50],
      [355, 745, 42, 75], // Moved Burned Snags clearing (350, 740)
      [325, 725, 36, 70],
      [610, 460, 48, 82],
      [565, 495, 42, 76]
    ];
    raySpots.forEach(([X, Y, w, h], idx) => {
      const { x, z } = mapToWorld(X, Y);
      const baseY = getTerrainHeightMap(X, Y);
      const planeGeo = new THREE.PlaneGeometry(w, h);
      for (let k = 0; k < 2; k++) {
        const plane = new THREE.Mesh(planeGeo, rayMat);
        plane.position.set(x, baseY + h * 0.42, z);
        plane.rotation.set(0.32, k * 1.1 + idx * 0.5, -0.35);
        godRayGroup.add(plane);
      }
    });
  }

  // Sunlit pollen motes around active viewer
  const moteCount = options.isGpu === false ? 160 : 320;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3]     = (hash2(i, 1) - 0.5) * 65;
    motePos[i * 3 + 1] = hash2(i, 2) * 26;
    motePos[i * 3 + 2] = (hash2(i, 3) - 0.5) * 65;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: MOODS[0].moteColor,
    size: 0.16,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  scene.add(motePoints);

  const _sunDirVec = new THREE.Vector3();
  const _targetSunDir = new THREE.Vector3();
  const _cTmp = new THREE.Color();
  let currentMood = 0;

  function applyMood(idx, hooks = {}) {
    currentMood = ((idx % MOODS.length) + MOODS.length) % MOODS.length;
    const m = MOODS[currentMood];

    skyUniforms.uTopColor.value.setHex(m.skyTop);
    skyUniforms.uMidColor.value.setHex(m.skyMid);
    skyUniforms.uHorizonColor.value.setHex(m.horizon);
    skyUniforms.uCloudLight.value.setHex(m.cloudLight);
    skyUniforms.uCloudShadow.value.setHex(m.cloudShadow);
    skyUniforms.uSunColor.value.setHex(m.sunColor);

    _sunDirVec.set(m.sunDir[0], m.sunDir[1], m.sunDir[2]).normalize();
    skyUniforms.uSunDir.value.copy(_sunDirVec);
    atmoUniforms.uAtmoSunDir.value.copy(_sunDirVec);

    atmoUniforms.uAtmoMid.value.setHex(m.atmoMid);
    atmoUniforms.uAtmoHorizon.value.setHex(m.atmoHorizon);
    atmoUniforms.uAtmoSun.value.setHex(m.atmoSun);
    atmoUniforms.uGrassTint.value.setHex(m.grassTint);
    baseFogDensity = m.fogDensity;
    atmoUniforms.uFogDensity.value = baseFogDensity * fogScale;
    atmoUniforms.uHeightFogY.value = m.heightFogY;
    atmoUniforms.uHeightFogStr.value = m.heightFogStr;

    dirLight.color.setHex(m.dirColor);
    dirLight.intensity = m.dirInt;
    hemiLight.color.setHex(m.hemiSky);
    hemiLight.groundColor.setHex(m.hemiGround);
    hemiLight.intensity = m.hemiInt;

    rayUniforms.uColor.value.setHex(m.rayColor);
    rayUniforms.uOpacity.value = m.rayOpacity;
    moteMat.color.setHex(m.moteColor);

    if (hooks.grassUniforms) {
      hooks.grassUniforms.uSunColor.value.setHex(m.dirColor);
      hooks.grassUniforms.uHemiGround.value.setHex(m.hemiGround);
      if (hooks.grassUniforms.uMoodGrassTint) {
        hooks.grassUniforms.uMoodGrassTint.value.setHex(m.grassTint);
      }
    }
    if (hooks.waterUniforms) {
      hooks.waterUniforms.uDeepColor.value.setHex(m.waterDeep);
      hooks.waterUniforms.uShallowColor.value.setHex(m.waterShallow);
      hooks.waterUniforms.uLakeReflection.value.setHex(m.lakeReflection || 0x000000);
      hooks.waterUniforms.uLakeReflectionStrength.value = m.lakeReflectionStrength || 0;
    }
    if (hooks.renderer) {
      baseExposure = m.exposure;
      hooks.renderer.toneMappingExposure = baseExposure * exposureMultiplier;
    }
    return currentMood;
  }

  /**
   * Smoothly blends all sky, lighting, fog, water, and grass colors toward targetIdx.
   */
  function blendToMood(targetIdx, dt, hooks = {}) {
    currentMood = ((targetIdx % MOODS.length) + MOODS.length) % MOODS.length;
    const m = MOODS[currentMood];
    const k = Math.min(1, dt * 1.45);

    skyUniforms.uTopColor.value.lerp(_cTmp.setHex(m.skyTop), k);
    skyUniforms.uMidColor.value.lerp(_cTmp.setHex(m.skyMid), k);
    skyUniforms.uHorizonColor.value.lerp(_cTmp.setHex(m.horizon), k);
    skyUniforms.uCloudLight.value.lerp(_cTmp.setHex(m.cloudLight), k);
    skyUniforms.uCloudShadow.value.lerp(_cTmp.setHex(m.cloudShadow), k);
    skyUniforms.uSunColor.value.lerp(_cTmp.setHex(m.sunColor), k);

    _targetSunDir.set(m.sunDir[0], m.sunDir[1], m.sunDir[2]).normalize();
    skyUniforms.uSunDir.value.lerp(_targetSunDir, k).normalize();
    atmoUniforms.uAtmoSunDir.value.copy(skyUniforms.uSunDir.value);

    atmoUniforms.uAtmoMid.value.lerp(_cTmp.setHex(m.atmoMid), k);
    atmoUniforms.uAtmoHorizon.value.lerp(_cTmp.setHex(m.atmoHorizon), k);
    atmoUniforms.uAtmoSun.value.lerp(_cTmp.setHex(m.atmoSun), k);
    atmoUniforms.uGrassTint.value.lerp(_cTmp.setHex(m.grassTint), k);
    baseFogDensity += (m.fogDensity - baseFogDensity) * k;
    atmoUniforms.uFogDensity.value = baseFogDensity * fogScale;
    atmoUniforms.uHeightFogY.value += (m.heightFogY - atmoUniforms.uHeightFogY.value) * k;
    atmoUniforms.uHeightFogStr.value += (m.heightFogStr - atmoUniforms.uHeightFogStr.value) * k;

    dirLight.color.lerp(_cTmp.setHex(m.dirColor), k);
    dirLight.intensity += (m.dirInt - dirLight.intensity) * k;
    hemiLight.color.lerp(_cTmp.setHex(m.hemiSky), k);
    hemiLight.groundColor.lerp(_cTmp.setHex(m.hemiGround), k);
    hemiLight.intensity += (m.hemiInt - hemiLight.intensity) * k;

    rayUniforms.uColor.value.lerp(_cTmp.setHex(m.rayColor), k);
    rayUniforms.uOpacity.value += (m.rayOpacity - rayUniforms.uOpacity.value) * k;
    moteMat.color.lerp(_cTmp.setHex(m.moteColor), k);

    if (hooks.grassUniforms) {
      hooks.grassUniforms.uSunColor.value.copy(dirLight.color);
      hooks.grassUniforms.uHemiGround.value.copy(hemiLight.groundColor);
      if (hooks.grassUniforms.uMoodGrassTint) {
        hooks.grassUniforms.uMoodGrassTint.value.copy(atmoUniforms.uGrassTint.value);
      }
    }
    if (hooks.waterUniforms) {
      hooks.waterUniforms.uDeepColor.value.lerp(_cTmp.setHex(m.waterDeep), k);
      hooks.waterUniforms.uShallowColor.value.lerp(_cTmp.setHex(m.waterShallow), k);
      hooks.waterUniforms.uLakeReflection.value.lerp(_cTmp.setHex(m.lakeReflection || 0x000000), k);
      hooks.waterUniforms.uLakeReflectionStrength.value += ((m.lakeReflectionStrength || 0) - hooks.waterUniforms.uLakeReflectionStrength.value) * k;
    }
    if (hooks.renderer) {
      baseExposure += (m.exposure - baseExposure) * k;
      hooks.renderer.toneMappingExposure = baseExposure * exposureMultiplier;
    }
    return currentMood;
  }

  function setUnderwater(val) {
    atmoUniforms.uUnderwater.value = val;
  }

  function setExposureMultiplier(mult, renderer) {
    exposureMultiplier = Math.max(0.5, Math.min(2.0, Number(mult) || 1.0));
    if (renderer) renderer.toneMappingExposure = baseExposure * exposureMultiplier;
  }

  function setFogScale(scale) {
    fogScale = Math.max(0.4, Math.min(2.5, Number(scale) || 1.0));
    atmoUniforms.uFogDensity.value = baseFogDensity * fogScale;
  }

  function setShadowQuality(level, renderer) {
    if (!renderer) return;
    if (level === 'Off') {
      renderer.shadowMap.enabled = false;
      dirLight.castShadow = false;
      return;
    }
    const size = level === 'Low' ? 512 : (level === 'Medium' ? 1024 : 2048);
    renderer.shadowMap.enabled = true;
    dirLight.castShadow = true;
    if (dirLight.shadow.mapSize.x !== size || dirLight.shadow.mapSize.y !== size) {
      if (dirLight.shadow.map) {
        dirLight.shadow.map.dispose();
        dirLight.shadow.map = null;
      }
      dirLight.shadow.mapSize.set(size, size);
    }
    renderer.shadowMap.needsUpdate = true;
  }

  function update(elapsed, focusPos) {
    atmoUniforms.uTime.value = elapsed;
    if (focusPos) {
      skyDome.position.copy(focusPos);
      dirLight.target.position.set(focusPos.x, 0, focusPos.z);
      dirLight.position.set(
        focusPos.x + atmoUniforms.uAtmoSunDir.value.x * 460,
        atmoUniforms.uAtmoSunDir.value.y * 460 + 80,
        focusPos.z + atmoUniforms.uAtmoSunDir.value.z * 460
      );
      motePoints.position.set(focusPos.x, Math.max(0, focusPos.y - 6), focusPos.z);
    }
    motePoints.rotation.y = elapsed * 0.015;
  }

  return {
    MOODS,
    atmoUniforms,
    skyUniforms,
    rayUniforms,
    applyFirewatchAtmosphere,
    skyDome,
    hemiLight,
    dirLight,
    godRayGroup,
    motePoints,
    buildGodRays,
    applyMood,
    blendToMood,
    setUnderwater,
    setExposureMultiplier,
    setFogScale,
    setShadowQuality,
    update,
    getCurrentMood: () => currentMood
  };
}

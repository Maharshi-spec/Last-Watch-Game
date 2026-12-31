import * as THREE from 'three';

/**
 * Create reflective animated river & Silent Lake surface + 25 m waterfall curtain & 30 m plunge pool foam.
 */
export function createRiverSystem(scene, terrain, skySystem, options = {}) {
  const { MAP_W, MAP_H, WATER_LEVEL, RIVER_PTS, LAKE, WATERFALL, FORDS, mapToWorld, worldToMap, getRiverInfo, getTerrainHeightMap } = terrain;
  const { atmoUniforms, skyUniforms, MOODS } = skySystem;

  const lakeCenterWorld = mapToWorld(LAKE.X, LAKE.Y);
  const waterUniforms = {
    uTime:        atmoUniforms.uTime,
    uDeepColor:   { value: new THREE.Color(MOODS[0].waterDeep) },
    uShallowColor:{ value: new THREE.Color(MOODS[0].waterShallow) },
    uLakeCenter:  { value: new THREE.Vector2(lakeCenterWorld.x, lakeCenterWorld.z) },
    uLakeRadius:  { value: LAKE.R },
    uLakeReflection: { value: new THREE.Color(MOODS[0].lakeReflection || 0x000000) },
    uLakeReflectionStrength: { value: MOODS[0].lakeReflectionStrength || 0 },
    uSkyTop:      skyUniforms.uTopColor,
    uSkyHorizon:  skyUniforms.uHorizonColor,
    uSunColor:    skyUniforms.uSunColor,
    uSunDir:      atmoUniforms.uAtmoSunDir,
    uAtmoMid:     atmoUniforms.uAtmoMid,
    uAtmoHorizon: atmoUniforms.uAtmoHorizon,
    uAtmoSun:     atmoUniforms.uAtmoSun,
    uFogDensity:  atmoUniforms.uFogDensity,
    uHeightFogY:  atmoUniforms.uHeightFogY,
    uHeightFogStr:atmoUniforms.uHeightFogStr
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.14 + uTime * 1.4) * 0.06 + cos(wp.z * 0.16 + uTime * 1.1) * 0.05;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec2 uLakeCenter;
      uniform float uLakeRadius;
      uniform vec3 uLakeReflection;
      uniform float uLakeReflectionStrength;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uAtmoMid;
      uniform vec3 uAtmoHorizon;
      uniform vec3 uAtmoSun;
      uniform float uFogDensity;
      uniform float uHeightFogY;
      uniform float uHeightFogStr;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz;
        float w1 = sin(p.x * 0.42 + uTime * 1.8) * cos(p.y * 0.36 - uTime * 1.3);
        float w2 = sin(p.x * 0.85 - p.y * 0.65 + uTime * 2.4);
        float w3 = cos(p.x * 1.7 + p.y * 1.4 - uTime * 3.1);
        vec3 N = normalize(vec3((w1 * 0.14 + w2 * 0.08 + w3 * 0.04), 1.0, (w2 * 0.14 - w1 * 0.10 + w3 * 0.04)));

        vec3 toFrag = vWorldPos - cameraPosition;
        float dist = length(toFrag);
        vec3 V = -toFrag / max(dist, 0.0001);
        vec3 L = normalize(uSunDir);

        if (!gl_FrontFacing) {
          // Underwater look-up: Snell's window refraction + rippled teal reflection
          vec3 Ndown = normalize(vec3(-N.x, -1.0, -N.z));
          float upAngle = clamp(dot(V, vec3(0.0, -1.0, 0.0)), 0.0, 1.0);
          float snell = smoothstep(0.42, 0.85, upAngle);
          vec3 skyThrough = mix(uSkyHorizon, uSunColor, 0.35 + 0.45 * pow(max(dot(-V, L), 0.0), 4.0));
          vec3 uwRefl = mix(vec3(0.04, 0.25, 0.32), skyThrough, snell);
          float uwFog = clamp(1.0 - exp(-dist * 0.055), 0.0, 0.96);
          vec3 uwCol = mix(uwRefl, vec3(0.05, 0.26, 0.33), uwFog);
          gl_FragColor = vec4(uwCol, 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 R = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, clamp(R.y * 1.4, 0.0, 1.0));

        vec3 H = normalize(L + V);
        float specBroad = pow(max(dot(N, H), 0.0), 28.0) * 0.75;
        float specSharp = pow(max(dot(N, H), 0.0), 190.0) * 2.4;

        vec3 baseWater = mix(uDeepColor, uShallowColor, 0.35 + 0.25 * w1);
        vec3 col = mix(baseWater, skyRefl, clamp(0.28 + fresnel * 0.68, 0.0, 0.92));
        col += uSunColor * (specBroad + specSharp);

        vec3 vDir = toFrag / max(dist, 0.0001);
        float sunAmt = max(dot(vDir, L), 0.0);
        float distFog = 1.0 - exp(-pow(dist * uFogDensity, 1.38));
        float hFactor = exp(-max(0.0, vWorldPos.y - uHeightFogY) * 0.045);
        float hFog = (1.0 - exp(-dist * uFogDensity * 2.4)) * hFactor * uHeightFogStr;
        float fogAmt = clamp(max(distFog, hFog), 0.0, 0.96);

        vec3 fogCol = mix(uAtmoMid, uAtmoHorizon, clamp(dist * 0.00135, 0.0, 1.0));
        fogCol = mix(fogCol, uAtmoSun, pow(sunAmt, 3.5) * 0.62);

        vec3 finalColor = mix(col, fogCol, fogAmt);
        vec2 lakeDelta = p - uLakeCenter;
        float lakeMask = 1.0 - smoothstep(uLakeRadius * 0.72, uLakeRadius, length(lakeDelta));
        float sunPath = exp(-abs(lakeDelta.x) * 0.075) * (0.72 + 0.28 * sin(lakeDelta.y * 0.16 + uTime * 1.7));
        float rippleGlint = 0.78 + 0.22 * sin(p.x * 0.38 + p.y * 0.21 + uTime * 2.2);
        finalColor = mix(finalColor, uDeepColor, lakeMask * 0.42 * step(0.01, uLakeReflectionStrength));
        finalColor = mix(finalColor, uLakeReflection, lakeMask * sunPath * rippleGlint * uLakeReflectionStrength);

        gl_FragColor = vec4(finalColor, 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const waterSegX = options.isGpu === false ? 70 : 110;
  const waterSegZ = options.isGpu === false ? 56 : 90;
  const waterGeo = new THREE.PlaneGeometry(MAP_W - 10, MAP_H - 10, waterSegX, waterSegZ);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  scene.add(waterMesh);

  // Waterfall Curtain & Foam (25 m drop, 30 m plunge pool at 2398, 1095)
  const waterfallFlowMat = new THREE.ShaderMaterial({
    uniforms: { uTime: atmoUniforms.uTime },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float edgeFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        float flow = vUv.y * 13.0 + uTime * 2.8;
        float strands = smoothstep(0.30, 0.92, sin(vUv.x * 92.0 + sin(flow * 0.42) * 3.2));
        float shimmer = 0.5 + 0.5 * sin(flow + vUv.x * 18.0);
        float foam = 1.0 - smoothstep(0.0, 0.22, vUv.y);
        vec3 water = mix(vec3(0.13, 0.54, 0.61), vec3(0.64, 0.88, 0.82), strands * 0.45 + shimmer * 0.18);
        water = mix(water, vec3(0.88, 0.96, 0.86), foam * 0.78);
        float alpha = edgeFade * (0.50 + strands * 0.22 + foam * 0.25);
        gl_FragColor = vec4(water, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  let waterfallSample = 0;
  for (let i = 1; i < RIVER_PTS.length; i++) {
    if (Math.hypot(RIVER_PTS[i][0] - WATERFALL.lipX, RIVER_PTS[i][1] - WATERFALL.lipY)
      < Math.hypot(RIVER_PTS[waterfallSample][0] - WATERFALL.lipX, RIVER_PTS[waterfallSample][1] - WATERFALL.lipY)) {
      waterfallSample = i;
    }
  }
  const riverBefore = RIVER_PTS[Math.max(0, waterfallSample - 1)];
  const riverAfter = RIVER_PTS[Math.min(RIVER_PTS.length - 1, waterfallSample + 1)];
  const waterfallYaw = Math.atan2(riverAfter[0] - riverBefore[0], riverBefore[1] - riverAfter[1]);
  const waterfallAt = mapToWorld(WATERFALL.lipX, WATERFALL.lipY);
  const waterfallHeight = WATERFALL.drop ?? (WATERFALL.crestH - WATER_LEVEL);

  const waterfallCurtain = new THREE.Mesh(
    new THREE.PlaneGeometry(19, waterfallHeight),
    waterfallFlowMat
  );
  waterfallCurtain.position.set(waterfallAt.x, WATER_LEVEL + waterfallHeight * 0.5, waterfallAt.z);
  waterfallCurtain.rotation.y = waterfallYaw;
  scene.add(waterfallCurtain);

  const waterfallFoam = new THREE.Mesh(
    new THREE.PlaneGeometry(25, 7),
    new THREE.MeshBasicMaterial({
      color: 0xc8eee2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const waterfallPool = mapToWorld(WATERFALL.poolX, WATERFALL.poolY);
  waterfallFoam.rotation.order = 'YXZ';
  waterfallFoam.rotation.set(waterfallYaw, -Math.PI / 2, 0);
  waterfallFoam.position.set(waterfallPool.x, WATER_LEVEL + 0.12, waterfallPool.z);
  scene.add(waterfallFoam);

  function isWaterAtWorld(x, z) {
    const { X, Y } = worldToMap(x, z);
    if (getTerrainHeightMap(X, Y) < WATER_LEVEL - 0.1) return true;
    const dLake = Math.hypot(X - LAKE.X, Y - LAKE.Y);
    if (dLake < LAKE.R - 4) return true;
    if (Math.hypot(X - WATERFALL.poolX, Y - WATERFALL.poolY) < WATERFALL.poolR) return true;
    const r = getRiverInfo(X, Y);
    if (r.dist < r.halfW - 1) {
      // Check shallow 1 m fords (wadeable)
      for (const f of FORDS) {
        if (Math.hypot(X - f.X, Y - f.Y) < f.R - 4) return false;
      }
      return true;
    }
    return false;
  }

  // Underwater Environment: Submerged Lakebed/Riverbed Rocks, Swaying Aquatic Reeds & Rising Bubbles
  const uwRockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const uwRockMat = skySystem.applyFirewatchAtmosphere(
    new THREE.MeshStandardMaterial({ color: 0x4b584d, flatShading: true, roughness: 0.92 })
  );
  const reedGeo = new THREE.ConeGeometry(0.14, 2.4, 4);
  reedGeo.translate(0, 1.2, 0);
  const reedMat = skySystem.applyFirewatchAtmosphere(
    new THREE.MeshStandardMaterial({ color: 0x2a664c, flatShading: true, roughness: 0.85 }),
    { windAmp: 0.42, windFreq: 1.9 }
  );

  const uwDummy = new THREE.Object3D();
  const uwRocks = [];
  const uwReeds = [];
  const hashUW = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  // Scatter underwater rocks & reeds in Silent Lake & deepened River channel
  for (let i = 0; i < 420; i++) {
    let X, Y;
    if (i < 220) {
      const a = hashUW(i, 1) * Math.PI * 2;
      const r = Math.sqrt(hashUW(i, 2)) * (LAKE.R - 12);
      X = LAKE.X + Math.cos(a) * r;
      Y = LAKE.Y + Math.sin(a) * r;
    } else {
      const seg = Math.floor(hashUW(i, 3) * (RIVER_PTS.length - 1));
      const t = hashUW(i, 4);
      const ax = RIVER_PTS[seg][0], ay = RIVER_PTS[seg][1];
      const bx = RIVER_PTS[seg + 1][0], by = RIVER_PTS[seg + 1][1];
      X = ax + (bx - ax) * t + (hashUW(i, 5) - 0.5) * 32;
      Y = ay + (by - ay) * t + (hashUW(i, 6) - 0.5) * 32;
    }
    const h = getTerrainHeightMap(X, Y);
    if (h > WATER_LEVEL - 1.1) continue;
    const { x, z } = mapToWorld(X, Y);
    if (i % 3 === 0) {
      const sc = 0.65 + hashUW(i, 7) * 1.4;
      uwDummy.position.set(x, h + sc * 0.2, z);
      uwDummy.rotation.set(hashUW(i, 8), hashUW(i, 9) * 6.28, 0);
      uwDummy.scale.set(sc * 1.2, sc * 0.7, sc);
      uwDummy.updateMatrix();
      uwRocks.push(uwDummy.matrix.clone());
    } else {
      const sc = 0.7 + hashUW(i, 10) * 0.9;
      uwDummy.position.set(x, h - 0.1, z);
      uwDummy.rotation.set(0, hashUW(i, 11) * 6.28, 0);
      uwDummy.scale.set(sc, sc * (0.8 + hashUW(i, 12) * 0.7), sc);
      uwDummy.updateMatrix();
      uwReeds.push(uwDummy.matrix.clone());
    }
  }
  if (uwRocks.length) {
    const rInst = new THREE.InstancedMesh(uwRockGeo, uwRockMat, uwRocks.length);
    uwRocks.forEach((m, i) => rInst.setMatrixAt(i, m));
    rInst.instanceMatrix.needsUpdate = true;
    scene.add(rInst);
  }
  if (uwReeds.length) {
    const kInst = new THREE.InstancedMesh(reedGeo, reedMat, uwReeds.length);
    uwReeds.forEach((m, i) => kInst.setMatrixAt(i, m));
    kInst.instanceMatrix.needsUpdate = true;
    scene.add(kInst);
  }

  // Rising underwater air bubbles & silt particles
  const bubbleCount = 180;
  const bubblePos = new Float32Array(bubbleCount * 3);
  for (let i = 0; i < bubbleCount; i++) {
    bubblePos[i * 3] = (hashUW(i, 21) - 0.5) * 26;
    bubblePos[i * 3 + 1] = hashUW(i, 22) * 7.0;
    bubblePos[i * 3 + 2] = (hashUW(i, 23) - 0.5) * 26;
  }
  const bubbleGeo = new THREE.BufferGeometry();
  bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
  const bubbleMat = new THREE.PointsMaterial({
    color: 0xaef6ff,
    size: 0.18,
    transparent: true,
    opacity: 0.68,
    depthWrite: false
  });
  const bubblePoints = new THREE.Points(bubbleGeo, bubbleMat);
  bubblePoints.frustumCulled = false;
  bubblePoints.visible = false;
  scene.add(bubblePoints);

  function updateUnderwater(dt, camPos) {
    const submerged = camPos.y < WATER_LEVEL && isWaterAtWorld(camPos.x, camPos.z);
    bubblePoints.visible = submerged;
    if (!submerged) return false;
    bubblePoints.position.set(camPos.x, WATER_LEVEL - 7.0, camPos.z);
    const attr = bubbleGeo.attributes.position;
    for (let i = 0; i < bubbleCount; i++) {
      let y = attr.getY(i) + dt * (1.1 + (i % 4) * 0.35);
      if (y > 6.8) y = 0.0;
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
    return true;
  }

  return {
    waterUniforms,
    waterMesh,
    waterfallCurtain,
    waterfallFoam,
    WATER_LEVEL,
    updateUnderwater,
    isWaterAtWorld
  };
}

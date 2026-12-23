import * as THREE from 'three';

const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|softpipe|basic render driver|software|angle.*warp/i;

/**
 * Inspect WebGL capabilities to decide GPU vs CPU/RAM rendering profile.
 */
export function detectGraphicsProfile(renderer) {
  const gl = renderer.getContext();
  const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  let rendererName = 'Unknown WebGL';
  let vendorName = '';

  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      rendererName = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || rendererName;
      vendorName = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || '';
    } else {
      rendererName = gl.getParameter(gl.RENDERER) || rendererName;
      vendorName = gl.getParameter(gl.VENDOR) || '';
    }
  } catch {
    // Blocked by privacy settings; rely on feature checks below.
  }

  const isSoftwareFallback = SOFTWARE_RENDERER_RE.test(rendererName);
  const supportsFloatTex = isWebGL2
    ? !!gl.getExtension('EXT_color_buffer_float') || true
    : !!gl.getExtension('OES_texture_float');
  const supportsHalfFloatTex = isWebGL2 || !!gl.getExtension('OES_texture_half_float');
  const maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
  const deviceDpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 4) : 4;
  const memGb = typeof navigator !== 'undefined' ? (navigator.deviceMemory || 4) : 4;

  const isGpu = !isSoftwareFallback && maxTexSize >= 4096;

  return {
    mode: isGpu ? 'gpu' : 'ram',
    isGpu,
    isSoftwareFallback,
    isWebGL2,
    rendererName,
    vendorName,
    supportsFloatTex,
    supportsHalfFloatTex,
    maxTexSize,
    cores,
    memGb,
    shadowMapSize: isGpu ? 2048 : 1024,
    maxGrassTufts: isGpu ? 15376 : 4624,
    detailTreeDist: isGpu ? 300 : 210,
    maxRenderDist: isGpu ? 1950 : 1250,
    minPixelRatio: isGpu ? 0.58 : 0.45,
    maxPixelRatio: isGpu ? Math.min(deviceDpr, 1.85) : Math.min(deviceDpr, 1.0)
  };
}

/**
 * Create a WebGLRenderer preferring discrete GPU, falling back cleanly to RAM/software mode.
 */
export function createAdaptiveRenderer(options = {}) {
  const baseOpts = {
    canvas: options.canvas,
    antialias: options.antialias ?? true,
    powerPreference: 'high-performance',
    stencil: false
  };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer(baseOpts);
  } catch {
    renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: false,
      powerPreference: 'low-power',
      stencil: false
    });
  }

  const profile = detectGraphicsProfile(renderer);
  renderer.setPixelRatio(profile.maxPixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = options.exposure ?? 1.05;
  renderer.shadowMap.enabled = options.shadows ?? true;
  renderer.shadowMap.type = profile.isGpu ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
  if (options.width && options.height) {
    renderer.setSize(options.width, options.height);
  }
  return { renderer, profile };
}

/**
 * Dynamically scales pixel ratio: crisp high-res up close, lower pixel rate from high/top-down views.
 */
export function createAdaptivePixelController(renderer, profile, options = {}) {
  let currentRatio = profile.maxPixelRatio;
  let smoothRatio = profile.maxPixelRatio;
  let lastEvalAt = -10;
  let manualBias = 1.0;

  const minRatio = options.minPixelRatio ?? profile.minPixelRatio;
  const maxRatio = options.maxPixelRatio ?? profile.maxPixelRatio;
  const camDir = new THREE.Vector3();

  function setManualQualityBias(bias) {
    manualBias = Math.max(0.5, Math.min(1.0, bias));
  }

  function update(elapsed, camera, groundY = 0, fpsHint = 60) {
    if (elapsed - lastEvalAt < 0.16) return currentRatio;
    lastEvalAt = elapsed;

    const altitude = Math.max(0, camera.position.y - groundY);
    camera.getWorldDirection(camDir);
    // Downward view tilt increases (0 = horizontal, 1 = straight top-down)
    const topDownFactor = THREE.MathUtils.clamp(-camDir.y, 0, 1);

    // Distance/altitude blend: near player = 0, long aerial/top-down = 1
    const altBlend = THREE.MathUtils.smoothstep(altitude, 18, 220);
    const farBlend = THREE.MathUtils.clamp(altBlend * 0.78 + topDownFactor * 0.35, 0, 1);

    let target = THREE.MathUtils.lerp(maxRatio, minRatio, farBlend) * manualBias;

    // Gentle frame-rate safety guard when FPS dips
    if (fpsHint < 32) {
      target *= 0.84;
    } else if (fpsHint < 44) {
      target *= 0.92;
    }
    target = THREE.MathUtils.clamp(target, minRatio * 0.85, maxRatio);

    smoothRatio += (target - smoothRatio) * 0.38;
    if (Math.abs(smoothRatio - currentRatio) > 0.035) {
      currentRatio = smoothRatio;
      renderer.setPixelRatio(currentRatio);
    }
    return currentRatio;
  }

  function getCurrentRatio() {
    return currentRatio;
  }

  return { update, setManualQualityBias, getCurrentRatio };
}

/**
 * Multi-camera front-view frustum culler (supports singleplayer & multiplayer viewports).
 */
export function createViewCuller(maxViews = 4) {
  const frustums = Array.from({ length: maxViews }, () => new THREE.Frustum());
  const projScreens = Array.from({ length: maxViews }, () => new THREE.Matrix4());
  const viewPositions = Array.from({ length: maxViews }, () => new THREE.Vector3());
  let activeCount = 0;

  function update(cameras) {
    const list = Array.isArray(cameras) ? cameras : [cameras];
    activeCount = Math.min(list.length, frustums.length);
    for (let i = 0; i < activeCount; i++) {
      const cam = list[i];
      cam.updateMatrixWorld();
      projScreens[i].multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustums[i].setFromProjectionMatrix(projScreens[i]);
      viewPositions[i].copy(cam.position);
    }
  }

  function isBoxVisible(box, maxDistSq = Infinity) {
    for (let i = 0; i < activeCount; i++) {
      if (maxDistSq < Infinity && box.distanceToPoint(viewPositions[i]) ** 2 > maxDistSq) {
        continue;
      }
      if (frustums[i].intersectsBox(box)) return true;
    }
    return false;
  }

  function isSphereVisible(sphere, maxDistSq = Infinity) {
    for (let i = 0; i < activeCount; i++) {
      if (maxDistSq < Infinity) {
        const dx = sphere.center.x - viewPositions[i].x;
        const dy = sphere.center.y - viewPositions[i].y;
        const dz = sphere.center.z - viewPositions[i].z;
        const maxR = Math.sqrt(maxDistSq) + sphere.radius;
        if (dx * dx + dy * dy + dz * dz > maxR * maxR) continue;
      }
      if (frustums[i].intersectsSphere(sphere)) return true;
    }
    return false;
  }

  function minDistanceSq(point) {
    let best = Infinity;
    for (let i = 0; i < activeCount; i++) {
      const d = viewPositions[i].distanceToSquared(point);
      if (d < best) best = d;
    }
    return best;
  }

  return { update, isBoxVisible, isSphereVisible, minDistanceSq };
}

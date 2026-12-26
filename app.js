/**
 * VR Passthrough SBS Engine - High Performance 60 FPS WebGL
 * + Snap Camera Kit Web (@snap/camera-kit) AR Lens Pipeline
 * + Brown-Conrady Radial Distortion & Stereoscopic Optical Calibration
 */

import { bootstrapCameraKit, createMediaStreamSource } from '@snap/camera-kit';

// ==========================================================================
// 1. CONFIGURATION & STATE
// ==========================================================================
const SNAP_STAGING_TOKEN = 'eyJhbGciOiJIUzI1NiIsImtpZCI6IkNhbnZhc1MyU0hNQUNQcm9kIiwidHlwIjoiSldUIn0.eyJhdWQiOiJjYW52YXMtY2FudmFzYXBpIiwiaXNzIjoiY2FudmFzLXMyc3Rva2VuIiwibmJmIjoxNzkzODcyNTk3LCJzdWIiOiI3NzIyOGQ3MS05ZDZlLTRhNGQtOWY0NS03NjJlYzhjODBiYmF-U1RBR0lOR34yMjZjOWJmYi1hYzFhLTQ3M2EtYmNiOS1kOWZmZDdmYjA3ZjYifQ.qNBQfFVV-kHEdKSKN9cBihid3oso1JbeYaAwlDbDti4';
const SNAP_PRODUCTION_TOKEN = 'eyJhbGciOiJIUzI1NiIsImtpZCI6IkNhbnZhc1MyU0hNQUNQcm9kIiwidHlwIjoiSldUIn0.eyJhdWQiOiJjYW52YXMtY2FudmFzYXBpIiwiaXNzIjoiY2FudmFzLXMyc3Rva2VuIiwibmJmIjoxNzkzODcyNTk3LCJzdWIiOiI3NzIyOGQ3MS05ZDZlLTRhNGQtOWY0NS03NjJlYzhjODBiYmF-UFJPRFVDVElPTn43NzVlMTk3Yy1jZDNkLTRjMWEtOGU2NS1kNmFlNDE0MDdiYjUifQ.VP-O-dT3C35-9al1-KiuTthGesDG8dGMnAvRnRrCXWo';
const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const SNAP_API_TOKEN = isLocalHost ? SNAP_STAGING_TOKEN : SNAP_PRODUCTION_TOKEN;
const SNAP_LENS_GROUP_IDS = [
  'b48ce40a-c79d-4a88-8010-2470e7b015f1'
  // Add additional Lens Group IDs from the Snap Camera Kit Portal here
];

const DEFAULTS = {
  // Optical Lens Calibration (Brown-Conrady Radial Distortion)
  distance: 0.00,        // IPD optical center shift (-0.25 to 0.25)
  curve: 0.32,           // Barrel curvature distortion (-0.80 to 0.90)
  edgeRadius: 1.15,      // Circular aperture lens mask (0.50 to 1.80)
  edgeSoftness: 0.18,    // Edge vignette feathering (0.01 to 0.50)
  zoom: 1.10,            // Spatial FOV scale (0.60 to 2.20)
  vertOffset: 0.00,      // Vertical lens alignment (-0.20 to 0.20)
  dividerWidth: 4,       // Central divider bar width in px (0 to 40)
  brightness: 0.05,      // Passthrough brightness boost (-0.20 to 0.30)
  showGuides: true,      // Optical alignment reticles
  rotation: 0,           // 0, 90, 180, 270 degrees
  mirror: false          // Horizontal mirror
};

const PRESETS = {
  cardboard: {
    distance: 0.00,
    curve: 0.32,
    edgeRadius: 1.15,
    edgeSoftness: 0.18,
    zoom: 1.10,
    vertOffset: 0.00,
    dividerWidth: 4
  },
  vrbox: {
    distance: 0.04,
    curve: 0.55,
    edgeRadius: 0.95,
    edgeSoftness: 0.22,
    zoom: 1.25,
    vertOffset: 0.00,
    dividerWidth: 8
  },
  flat: {
    distance: 0.00,
    curve: 0.00,
    edgeRadius: 1.80,
    edgeSoftness: 0.02,
    zoom: 1.00,
    vertOffset: 0.00,
    dividerWidth: 2
  },
  wide: {
    distance: 0.02,
    curve: 0.20,
    edgeRadius: 1.40,
    edgeSoftness: 0.25,
    zoom: 1.35,
    vertOffset: 0.00,
    dividerWidth: 6
  }
};

const state = { ...DEFAULTS };

// Restore saved state
try {
  const saved = localStorage.getItem('sbs_vr_config_clean_v1');
  if (saved) Object.assign(state, JSON.parse(saved));
} catch (e) {
  console.warn('LocalStorage unavailable:', e);
}

// ==========================================================================
// 2. DOM ELEMENTS
// ==========================================================================
const canvas = document.getElementById('glCanvas');
const video = document.getElementById('cameraVideo');
const snapCanvas = document.getElementById('snapCanvas');
const hudOverlay = document.getElementById('hudOverlay');
const vrFloatingTrigger = document.getElementById('vrFloatingTrigger');
const centerDividerLine = document.getElementById('centerDividerLine');
const camStatusBadge = document.getElementById('camStatusBadge');
const snapStatusBadge = document.getElementById('snapStatusBadge');
const toastEl = document.getElementById('toastNotification');
const modalNotice = document.getElementById('modalNotice');
const cameraSelect = document.getElementById('cameraSelect');
const lensPillsContainer = document.getElementById('lensPillsContainer');
const btnNextLens = document.getElementById('btnNextLens');

// Sliders and labels
const sliders = {
  distance: document.getElementById('sliderDistance'),
  curve: document.getElementById('sliderCurve'),
  edgeRadius: document.getElementById('sliderEdgeRadius'),
  edgeSoftness: document.getElementById('sliderEdgeSoftness'),
  zoom: document.getElementById('sliderZoom'),
  vertOffset: document.getElementById('sliderVertOffset'),
  dividerWidth: document.getElementById('sliderDividerWidth'),
  brightness: document.getElementById('sliderBrightness')
};

const valLabels = {
  distance: document.getElementById('valDistance'),
  curve: document.getElementById('valCurve'),
  edgeRadius: document.getElementById('valEdgeRadius'),
  edgeSoftness: document.getElementById('valEdgeSoftness'),
  zoom: document.getElementById('valZoom'),
  vertOffset: document.getElementById('valVertOffset'),
  dividerWidth: document.getElementById('valDividerWidth'),
  brightness: document.getElementById('valBrightness')
};

// Header action buttons
const btnFlipCam = document.getElementById('btnFlipCam');
const btnRotate = document.getElementById('btnRotate');
const rotateLabel = document.getElementById('rotateLabel');
const btnMirror = document.getElementById('btnMirror');
const btnTorch = document.getElementById('btnTorch');
const btnGuides = document.getElementById('btnGuides');
const btnFullscreen = document.getElementById('btnFullscreen');
const btnCloseHud = document.getElementById('btnCloseHud');
const btnResetAll = document.getElementById('btnResetAll');
const btnGrantCam = document.getElementById('btnGrantCam');
const btnTestPattern = document.getElementById('btnTestPattern');

// ==========================================================================
// 3. WEBGL SHADERS (Brown-Conrady SBS Distortion Pipeline)
// ==========================================================================
let gl = null;
let shaderProgram = null;
let videoTexture = null;

// Runtime references
let isUsingTestPattern = false;
let testPatternCanvas = null;
let testPatternCtx = null;
let currentStream = null;
let currentVideoTrack = null;
let torchActive = false;
let currentFacingMode = 'environment';
let wakeLock = null;
let toastTimer = null;
let lastTapTime = 0;

// Snap Camera Kit runtime state
let cameraKit = null;
let snapSession = null;
let snapInitPromise = null;
let snapLenses = [];
let activeLensIndex = -1; // -1 = Passthrough (No Filter)
let isCameraKitActive = false;

// Vertex Shader
const vsSource = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = (a_position + 1.0) * 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

// Fragment Shader (Brown-Conrady SBS Lens Distortion & Optical Alignment)
const fsSource = `
  precision highp float;

  varying vec2 v_uv;
  uniform sampler2D u_texture;     // Camera / Snap Camera Kit stream texture
  uniform vec2 u_resolution;
  uniform vec2 u_videoSize;
  uniform float u_rotation;        // Radians: 0, 90, 180, 270 deg
  uniform float u_mirror;          // 1.0 = mirrored, 0.0 = normal
  uniform float u_ipd;             // Distance / Optical center offset
  uniform float u_curve;           // Curvature (Brown-Conrady polynomial)
  uniform float u_edgeRadius;      // Lens circular border radius
  uniform float u_edgeSoftness;    // Feathering
  uniform float u_zoom;            // FOV / scale
  uniform float u_vertOffset;      // Vertical lens shift
  uniform float u_dividerWidth;    // Divider gap (normalized)
  uniform float u_brightness;      // Color tuning
  uniform float u_showGuides;      // Optical center reticles

  void main() {
    // 1. Central Physical Barrier Divider
    float distFromCenter = abs(v_uv.x - 0.5);
    if (distFromCenter < (u_dividerWidth * 0.5)) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // 2. Identify Eye Half (Left Eye: x < 0.5, Right Eye: x >= 0.5)
    bool isLeft = v_uv.x < 0.5;
    float eyeU = isLeft ? (v_uv.x / 0.5) : ((v_uv.x - 0.5) / 0.5);
    float eyeV = v_uv.y;

    // Eye Aspect Ratio: (Screen Width / 2) / Screen Height
    float eyeAspect = (u_resolution.x * 0.5) / max(u_resolution.y, 1.0);

    // Coordinate centered at (0, 0) in eye space [-1.0, 1.0]
    vec2 eyeCoord = vec2((eyeU * 2.0 - 1.0) * eyeAspect, eyeV * 2.0 - 1.0);

    // Apply IPD (Distance) and Vertical Offset to optical center
    vec2 opticalCenter = vec2(isLeft ? -u_ipd : u_ipd, u_vertOffset);
    vec2 p = eyeCoord - opticalCenter;

    // Distance from optical center
    float r = length(p);

    // 3. Lens Edge Mask & Vignette (Circular Aperture)
    float edgeMask = 1.0 - smoothstep(max(u_edgeRadius - u_edgeSoftness, 0.0), u_edgeRadius, r);
    if (edgeMask <= 0.001) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }

    // 4. Radial Lens Curvature Distortion (Brown-Conrady Polynomial)
    float r2 = r * r;
    float r4 = r2 * r2;
    float k1 = u_curve;
    float k2 = u_curve * 0.45;
    float distortionFactor = 1.0 + (k1 * r2) + (k2 * r4);

    vec2 distortedP = p * distortionFactor;

    // Apply Zoom / Scale
    distortedP /= max(u_zoom, 0.1);

    // 5. Map to Video Camera Aspect Ratio
    float vidAspect = max(u_videoSize.x, 1.0) / max(u_videoSize.y, 1.0);
    if (abs(sin(u_rotation)) > 0.5) {
      vidAspect = max(u_videoSize.y, 1.0) / max(u_videoSize.x, 1.0);
    }

    vec2 sampleCoord = distortedP;
    sampleCoord.x /= vidAspect;

    // Orientation rotation (0, 90, 180, 270)
    float cosR = cos(u_rotation);
    float sinR = sin(u_rotation);
    mat2 rotMat = mat2(cosR, -sinR, sinR, cosR);
    sampleCoord = rotMat * sampleCoord;

    // Horizontal mirror if requested
    if (u_mirror > 0.5) {
      sampleCoord.x = -sampleCoord.x;
    }

    // Map from centered [-1, 1] to UV texture coordinates [0, 1]
    vec2 finalUV = sampleCoord * 0.5 + vec2(0.5, 0.5);

    // Invert Y for correct camera texture orientation
    finalUV.y = 1.0 - finalUV.y;

    vec4 texColor;
    if (finalUV.x < 0.0 || finalUV.x > 1.0 || finalUV.y < 0.0 || finalUV.y > 1.0) {
      texColor = vec4(0.0, 0.0, 0.0, 1.0);
    } else {
      texColor = texture2D(u_texture, finalUV);
    }

    // Brightness & Contrast adjustment
    vec3 finalRGB = texColor.rgb;
    finalRGB = (finalRGB - 0.5) * 1.05 + 0.5 + u_brightness;
    finalRGB = clamp(finalRGB, 0.0, 1.0);

    // Apply soft circular lens edge mask
    finalRGB *= edgeMask;

    // 6. Optical Alignment Crosshair Guides (Centering Reticles)
    if (u_showGuides > 0.5) {
      float lineDistX = abs(p.x);
      float lineDistY = abs(p.y);

      if (r < 0.28) {
        if ((lineDistX < 0.003 && r > 0.02) || (lineDistY < 0.003 && r > 0.02)) {
          finalRGB = mix(finalRGB, vec3(0.0, 0.95, 1.0), 0.85);
        }
      }

      float ringDist = abs(r - 0.25);
      if (ringDist < 0.003) {
        finalRGB = mix(finalRGB, vec3(0.9, 0.2, 0.9), 0.7);
      }

      if (r < 0.007) {
        finalRGB = vec3(0.0, 1.0, 0.6);
      }
    }

    gl_FragColor = vec4(finalRGB, 1.0);
  }
`;

// ==========================================================================
// 4. INITIALIZE WEBGL CONTEXT
// ==========================================================================
function initWebGL() {
  gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }) ||
       canvas.getContext('experimental-webgl');

  if (!gl) {
    showToast('WebGL not supported on this browser/device');
    return false;
  }

  const vs = compileShader(gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);

  shaderProgram = gl.createProgram();
  gl.attachShader(shaderProgram, vs);
  gl.attachShader(shaderProgram, fs);
  gl.linkProgram(shaderProgram);

  if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
    console.error('Shader Link Error:', gl.getProgramInfoLog(shaderProgram));
    return false;
  }

  gl.useProgram(shaderProgram);

  // Fullscreen quad buffer
  const positionBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
  const vertices = new Float32Array([
    -1.0, -1.0,
     1.0, -1.0,
    -1.0,  1.0,
    -1.0,  1.0,
     1.0, -1.0,
     1.0,  1.0
  ]);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

  const aPosition = gl.getAttribLocation(shaderProgram, 'a_position');
  gl.enableVertexAttribArray(aPosition);
  gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

  // Camera / Snap Texture
  videoTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, videoTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  window.addEventListener('resize', handleResize);
  handleResize();

  return true;
}

function compileShader(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader Compile Error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function handleResize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const displayWidth = Math.round(window.innerWidth * dpr);
  const displayHeight = Math.round(window.innerHeight * dpr);

  if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
    canvas.width = displayWidth;
    canvas.height = displayHeight;
  }
  if (gl) {
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
}

// ==========================================================================
// 5. SNAP CAMERA KIT WEB PIPELINE & LENS SWITCHER
// ==========================================================================
function withElapsedBadge(promise, label, title = '') {
  const startedAt = Date.now();
  setSnapBadge(`${label}...`, 'status-badge warn', title);
  const timerId = setInterval(() => {
    const secs = Math.round((Date.now() - startedAt) / 1000);
    setSnapBadge(`${label}... (${secs}s)`, 'status-badge warn', title);
  }, 1000);
  return promise.finally(() => clearInterval(timerId));
}

function setSnapBadge(text, className, title = '') {
  if (!snapStatusBadge) return;
  snapStatusBadge.textContent = text;
  snapStatusBadge.className = className;
  snapStatusBadge.title = title;
}

async function ensureCameraKitSession() {
  if (snapSession && snapLenses.length > 0) return true;
  if (snapInitPromise) return snapInitPromise;

  snapInitPromise = (async () => {
    try {
      if (snapCanvas && (snapCanvas.width !== 1280 || snapCanvas.height !== 720)) {
        snapCanvas.width = 1280;
        snapCanvas.height = 720;
      }

      if (!cameraKit) {
        cameraKit = await withElapsedBadge(
          bootstrapCameraKit({ apiToken: SNAP_API_TOKEN }),
          'Snap: Downloading Engine',
          'Bootstrapping @snap/camera-kit WASM engine'
        );
      }

      // Run session creation and lens group fetch in parallel
      const sessionPromise = snapSession
        ? Promise.resolve(snapSession)
        : cameraKit.createSession({ liveRenderTarget: snapCanvas });
      const lensesPromise = cameraKit.lensRepository.loadLensGroups(SNAP_LENS_GROUP_IDS);

      const [resolvedSession, lensResult] = await withElapsedBadge(
        Promise.all([sessionPromise, lensesPromise]),
        'Snap: Fetching lenses',
        'Creating Camera Kit session and loading lens groups'
      );

      if (!snapSession) {
        snapSession = resolvedSession;
        snapSession.events.addEventListener('error', ({ detail }) => {
          console.error('Snap session error:', detail?.error, detail?.lens);
          const errName = detail?.error?.name || 'LensError';
          const errMsg = detail?.error?.message || String(detail?.error || '');
          showToast(`Snap ${errName}: ${errMsg || 'Lens failed on camera'}`);
        });
      }
      const { lenses, errors } = lensResult || {};

      if (Array.isArray(errors) && errors.length > 0) {
        console.warn('Snap loadLensGroups partial errors:', errors);
      }

      snapLenses = Array.isArray(lenses) ? lenses : [];
      renderLensPills();

      if (snapLenses.length > 0) {
        setSnapBadge(`Snap Lenses: ${snapLenses.length} Ready`, 'status-badge snap-badge snap-active');
        // Pre-cache lens binaries in background for instant switching on mobile
        cameraKit.lensRepository.cacheLensContent(snapLenses).catch(() => {});
      } else if (Array.isArray(errors) && errors.length > 0) {
        const msg = errors[0]?.message || String(errors[0]);
        if (/permission denied|\[7\]/i.test(msg)) {
          setSnapBadge(
            'Snap Permission Denied: Add Vercel domain & attach Lens Group to Production in Snap Portal',
            'status-badge warn',
            `${msg} (click to retry)`
          );
        } else {
          setSnapBadge(`Snap Error: ${msg}`, 'status-badge warn', `${msg} (click to retry)`);
        }
        showToast(`Snap Lens Error: ${msg}`);
      } else {
        setSnapBadge('Snap Lenses: 0 Found (click to retry)', 'status-badge warn', 'No lenses returned for configured group IDs');
      }

      return true;
    } catch (err) {
      console.error('Snap Camera Kit unavailable (falling back to raw passthrough):', err);
      isCameraKitActive = false;
      const msg = err?.message || String(err);
      setSnapBadge(`Snap Error: ${msg}`, 'status-badge warn', `${msg} (click to retry)`);
      showToast(`Snap Kit Error: ${msg} — click badge to retry`);
      renderLensPills();
      return false;
    } finally {
      snapInitPromise = null;
    }
  })();

  return snapInitPromise;
}

async function attachStreamToCameraKit(stream) {
  const ready = await ensureCameraKitSession();
  if (!ready || !snapSession) {
    isCameraKitActive = false;
    return;
  }

  try {
    const source = createMediaStreamSource(stream, {
      cameraType: currentFacingMode === 'environment' ? 'back' : 'front'
    });
    await snapSession.setSource(source);
    await snapSession.play();
    try {
      await source.setRenderSize(1280, 720);
    } catch (sizeErr) {
      console.warn('source.setRenderSize skipped:', sizeErr);
    }
    isCameraKitActive = true;
  } catch (err) {
    console.warn('Failed to attach MediaStream to Camera Kit:', err);
    isCameraKitActive = false;
    const msg = err?.message || String(err);
    setSnapBadge(`Snap Stream Error: ${msg}`, 'status-badge warn', `${msg} (click to retry)`);
  }
}

function renderLensPills() {
  if (!lensPillsContainer) return;
  lensPillsContainer.innerHTML = '';

  const passthroughBtn = document.createElement('button');
  passthroughBtn.className = `lens-pill${activeLensIndex === -1 ? ' active' : ''}`;
  passthroughBtn.dataset.lensIndex = '-1';
  passthroughBtn.textContent = 'Passthrough (No Filter)';
  passthroughBtn.addEventListener('click', () => selectLens(-1));
  lensPillsContainer.appendChild(passthroughBtn);

  snapLenses.forEach((lens, index) => {
    const btn = document.createElement('button');
    btn.className = `lens-pill${activeLensIndex === index ? ' active' : ''}`;
    btn.dataset.lensIndex = String(index);

    if (lens.iconUrl) {
      const img = document.createElement('img');
      img.src = lens.iconUrl;
      img.alt = '';
      img.className = 'lens-pill-icon';
      btn.appendChild(img);
    }

    const label = document.createElement('span');
    label.textContent = lens.name || `Lens ${index + 1}`;
    btn.appendChild(label);

    btn.addEventListener('click', () => selectLens(index));
    lensPillsContainer.appendChild(btn);
  });
}

function updateActiveLensPill() {
  if (!lensPillsContainer) return;
  lensPillsContainer.querySelectorAll('.lens-pill').forEach((pill) => {
    const idx = parseInt(pill.dataset.lensIndex, 10);
    pill.classList.toggle('active', idx === activeLensIndex);
  });
}

async function selectLens(index) {
  if (index < 0 || index >= snapLenses.length) {
    activeLensIndex = -1;
    updateActiveLensPill();
    if (snapSession) {
      try {
        await snapSession.removeLens();
      } catch (e) {
        console.warn('removeLens error:', e);
      }
    }
    snapStatusBadge.textContent = snapLenses.length > 0
      ? 'Passthrough (No Filter)'
      : snapStatusBadge.textContent;
    showToast('Passthrough (No Filter)');
    return;
  }

  if (!snapSession) {
    showToast('Snap Camera Kit not active');
    return;
  }

  const lens = snapLenses[index];
  try {
    // Ensure the live MediaStream is attached & playing before applying a Lens
    if (!isCameraKitActive && currentStream) {
      await attachStreamToCameraKit(currentStream);
    }
    if (!snapSession.playing?.live) {
      await snapSession.play();
    }
    setSnapBadge(`Loading lens: ${lens.name || index + 1}...`, 'status-badge warn');
    await snapSession.applyLens(lens);
    activeLensIndex = index;
    updateActiveLensPill();
    const name = lens.name || `Lens ${index + 1}`;
    snapStatusBadge.textContent = `Lens: ${name}`;
    snapStatusBadge.className = 'status-badge snap-badge snap-active';
    showToast(`Lens: ${name}`);
  } catch (err) {
    console.error('Failed to apply Lens:', err);
    const msg = err?.message || String(err);
    setSnapBadge(`Lens Error: ${msg}`, 'status-badge warn', msg);
    showToast(`Failed to load Lens: ${msg}`);
  }
}

function cycleLens(direction = 1) {
  if (snapLenses.length === 0) {
    showToast('No Snap Lenses loaded');
    return;
  }
  // Cycle through [-1 (Passthrough), 0, 1, ..., snapLenses.length - 1]
  const totalSlots = snapLenses.length + 1;
  const currentSlot = activeLensIndex + 1;
  const nextSlot = (currentSlot + direction + totalSlots) % totalSlots;
  selectLens(nextSlot - 1);
}

// ==========================================================================
// 6. VIRTUAL 3D CYBER TEST SCENE (Fallback when camera is blocked/pending)
// ==========================================================================
function initTestPattern() {
  testPatternCanvas = document.createElement('canvas');
  testPatternCanvas.width = 1280;
  testPatternCanvas.height = 720;
  testPatternCtx = testPatternCanvas.getContext('2d');
}

function updateTestPattern(time) {
  if (!testPatternCtx) initTestPattern();
  const ctx = testPatternCtx;
  const w = testPatternCanvas.width;
  const h = testPatternCanvas.height;

  const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7);
  bgGrad.addColorStop(0, '#0f172a');
  bgGrad.addColorStop(1, '#020617');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(0, 242, 254, 0.28)';
  ctx.lineWidth = 1.5;
  const step = 42;
  const offset = (time * 50) % step;

  for (let x = offset; x < w; x += step) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = offset; y < h; y += step) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(time * 0.4);
  ctx.strokeStyle = '#ff2a55';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 160, 0, Math.PI * 1.5);
  ctx.stroke();

  ctx.rotate(-time * 0.8);
  ctx.strokeStyle = '#00f2fe';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 100, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VR PASSTHROUGH TEST SCENE', w / 2, h / 2 - 20);

  ctx.fillStyle = '#8b9bb4';
  ctx.font = '20px "JetBrains Mono", monospace';
  ctx.fillText('Snap Camera Kit SBS Ready', w / 2, h / 2 + 25);
}

// ==========================================================================
// 7. CAMERA STREAMING (Auto 1080p @ 60fps with Graceful Mobile/Laptop Fallback)
// ==========================================================================
async function startCamera(deviceId = null) {
  if (currentStream) {
    currentStream.getTracks().forEach(track => track.stop());
    currentStream = null;
  }

  const baseTarget = deviceId
    ? { deviceId: { exact: deviceId } }
    : { facingMode: { ideal: currentFacingMode } };

  const constraintTiers = [
    {
      audio: false,
      video: {
        ...baseTarget,
        width: { ideal: 1920, min: 1280 },
        height: { ideal: 1080, min: 720 },
        frameRate: { ideal: 60, min: 30 }
      }
    },
    {
      audio: false,
      video: {
        ...baseTarget,
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 }
      }
    },
    {
      audio: false,
      video: deviceId ? { deviceId: { exact: deviceId } } : true
    }
  ];

  try {
    camStatusBadge.textContent = 'Connecting...';
    camStatusBadge.className = 'status-badge warn';

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera API requires HTTPS or localhost.');
    }

    let stream = null;
    let lastErr = null;
    for (const constraints of constraintTiers) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (tierErr) {
        lastErr = tierErr;
        if (tierErr.name === 'OverconstrainedError' || tierErr.name === 'NotFoundError') {
          continue;
        }
        throw tierErr;
      }
    }
    if (!stream) {
      throw lastErr || new Error('Unable to access camera stream.');
    }

    currentStream = stream;
    video.srcObject = stream;
    await video.play();

    // Ensure metadata/dimensions are ready for accurate status display
    if (!video.videoWidth || !video.videoHeight) {
      await new Promise((resolve) => {
        const onMeta = () => {
          video.removeEventListener('loadedmetadata', onMeta);
          resolve();
        };
        video.addEventListener('loadedmetadata', onMeta, { once: true });
        setTimeout(resolve, 1500);
      });
    }

    currentVideoTrack = stream.getVideoTracks()[0];
    isUsingTestPattern = false;
    modalNotice.classList.add('hidden');

    const settings = currentVideoTrack.getSettings ? currentVideoTrack.getSettings() : {};
    const actualW = video.videoWidth || settings.width || 1920;
    const actualH = video.videoHeight || settings.height || 1080;
    const actualFps = settings.frameRate ? Math.round(settings.frameRate) : 60;
    const resText = `${actualW}x${actualH} @ ${actualFps}fps`;

    camStatusBadge.textContent = `${resText} (Live)`;
    camStatusBadge.className = 'status-badge live';

    showToast(`Camera Live: ${resText}`);
    enumerateCameras();
    checkTorchSupport();

    // Wire the live MediaStream into Snap Camera Kit
    await attachStreamToCameraKit(stream);
  } catch (err) {
    console.warn('Camera failed, using Virtual Test Scene:', err);
    camStatusBadge.textContent = 'Virtual Test';
    camStatusBadge.className = 'status-badge warn';
    isUsingTestPattern = true;
    isCameraKitActive = false;

    initTestPattern();
    showCameraErrorModal(err);
  }
}

async function enumerateCameras() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter(d => d.kind === 'videoinput');

    cameraSelect.innerHTML = '';
    videoDevices.forEach((device, index) => {
      const option = document.createElement('option');
      option.value = device.deviceId;
      option.textContent = device.label || `Camera ${index + 1} (${device.deviceId.slice(0, 5)}...)`;
      if (currentVideoTrack && currentVideoTrack.getSettings().deviceId === device.deviceId) {
        option.selected = true;
      }
      cameraSelect.appendChild(option);
    });
  } catch (e) {}
}

function showCameraErrorModal(err) {
  const modalTitle = document.getElementById('modalTitle');
  const modalMessage = document.getElementById('modalMessage');
  modalTitle.textContent = 'Camera Insecure or Blocked';
  modalMessage.textContent = `${err.message || 'Permission denied.'} You can use the Virtual 3D Test Scene to test all VR calibration controls.`;
  modalNotice.classList.remove('hidden');
}

async function checkTorchSupport() {
  btnTorch.style.display = 'none';
  if (!currentVideoTrack) return;
  try {
    const capabilities = currentVideoTrack.getCapabilities ? currentVideoTrack.getCapabilities() : {};
    if (capabilities.torch) btnTorch.style.display = 'inline-flex';
  } catch (e) {}
}

async function toggleTorch() {
  if (!currentVideoTrack) return;
  try {
    torchActive = !torchActive;
    await currentVideoTrack.applyConstraints({
      advanced: [{ torch: torchActive }]
    });
    btnTorch.classList.toggle('active', torchActive);
    showToast(torchActive ? 'Torch ON' : 'Torch OFF');
  } catch (e) {
    showToast('Flashlight not supported');
  }
}

// ==========================================================================
// 8. FULLSCREEN VR & SCREEN WAKE LOCK
// ==========================================================================
async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (document.documentElement.webkitRequestFullscreen) {
        await document.documentElement.webkitRequestFullscreen();
      }

      if (screen.orientation && screen.orientation.lock) {
        try { await screen.orientation.lock('landscape'); } catch (e) {}
      }

      requestWakeLock();
      btnFullscreen.innerHTML = `
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"></path>
        </svg>
        <span>Exit VR</span>
      `;
      showToast('VR Fullscreen active. Screen sleep prevented.');
    } else {
      if (document.exitFullscreen) await document.exitFullscreen();
      btnFullscreen.innerHTML = `
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path>
        </svg>
        <span>Enter VR</span>
      `;
      releaseWakeLock();
    }
  } catch (err) {
    showToast('Fullscreen: ' + err.message);
  }
}

async function requestWakeLock() {
  if ('wakeLock' in navigator) {
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
  }
}

function releaseWakeLock() {
  if (wakeLock) {
    wakeLock.release().then(() => { wakeLock = null; });
  }
}

// ==========================================================================
// 9. HUD VISIBILITY, TOUCH GESTURES & HARDWARE LENS CYCLING
// ==========================================================================
function toggleHUD(show) {
  const isHidden = typeof show === 'boolean' ? !show : !hudOverlay.classList.contains('hidden');
  if (isHidden) {
    hudOverlay.classList.add('hidden');
    document.body.classList.add('hud-hidden');
  } else {
    hudOverlay.classList.remove('hidden');
    document.body.classList.remove('hud-hidden');
  }
}

function setupTouchGestures() {
  canvas.addEventListener('click', (e) => {
    if (hudOverlay.contains(e.target) && !hudOverlay.classList.contains('hidden')) return;

    const now = performance.now();
    if (now - lastTapTime < 350) {
      // Double tap: toggle optical reticles
      state.showGuides = !state.showGuides;
      btnGuides.classList.toggle('active', state.showGuides);
      showToast(state.showGuides ? 'Optical Guides: ON' : 'Optical Guides: OFF');
    } else {
      // Single tap: toggle HUD
      toggleHUD();
    }
    lastTapTime = now;
  });

  vrFloatingTrigger.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHUD(true);
  });

  btnCloseHud.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHUD(false);
    showToast('HUD hidden. Tap screen to reopen.');
  });
}

function setupHardwareLensControls() {
  // Keyboard arrow keys & Bluetooth media/volume keys
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement ? document.activeElement.tagName : '';
    const isFormControl = (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA');

    if (e.key === 'MediaTrackNext' || e.key === 'AudioVolumeUp' || e.key === 'VolumeUp') {
      e.preventDefault();
      cycleLens(1);
    } else if (e.key === 'MediaTrackPrevious' || e.key === 'AudioVolumeDown' || e.key === 'VolumeDown') {
      e.preventDefault();
      cycleLens(-1);
    } else if (!isFormControl && e.key === 'ArrowRight') {
      e.preventDefault();
      cycleLens(1);
    } else if (!isFormControl && e.key === 'ArrowLeft') {
      e.preventDefault();
      cycleLens(-1);
    }
  });

  // Bluetooth media session next/previous track handlers
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('nexttrack', () => cycleLens(1));
      navigator.mediaSession.setActionHandler('previoustrack', () => cycleLens(-1));
    } catch (e) {}
  }
}

// ==========================================================================
// 10. SLIDERS & CONTROLS BINDING
// ==========================================================================
function updateSliderDisplay(key) {
  const val = state[key];
  const slider = sliders[key];
  const label = valLabels[key];

  if (slider) slider.value = val;
  if (label) {
    if (key === 'distance' || key === 'vertOffset') {
      label.textContent = (val >= 0 ? '+' : '') + Number(val).toFixed(3);
    } else if (key === 'curve') {
      label.textContent = (val >= 0 ? '+' : '') + Number(val).toFixed(2);
    } else if (key === 'zoom') {
      label.textContent = Number(val).toFixed(2) + 'x';
    } else if (key === 'dividerWidth') {
      label.textContent = Math.round(val) + 'px';
    } else {
      label.textContent = Number(val).toFixed(2);
    }
  }

  if (key === 'dividerWidth') {
    centerDividerLine.style.width = Math.max(val, 0) + 'px';
  }
}

function syncAllSliders() {
  Object.keys(sliders).forEach(key => updateSliderDisplay(key));
  btnGuides.classList.toggle('active', state.showGuides);
  if (btnMirror) btnMirror.classList.toggle('active', !!state.mirror);
  rotateLabel.textContent = `${state.rotation}°`;
}

function saveState() {
  try {
    localStorage.setItem('sbs_vr_config_clean_v1', JSON.stringify(state));
  } catch (e) {}
}

function bindControls() {
  // Quick Next Lens button
  if (btnNextLens) {
    btnNextLens.addEventListener('click', () => cycleLens(1));
  }

  // Click Snap status badge to retry loading if stuck/errored/empty
  if (snapStatusBadge) {
    snapStatusBadge.style.cursor = 'pointer';
    snapStatusBadge.addEventListener('click', () => {
      if (snapInitPromise || (snapSession && snapLenses.length > 0 && isCameraKitActive)) return;
      if (currentStream) {
        attachStreamToCameraKit(currentStream);
      } else {
        ensureCameraKitSession();
      }
    });
  }

  // Sliders
  Object.keys(sliders).forEach(key => {
    const slider = sliders[key];
    if (!slider) return;
    slider.addEventListener('input', (e) => {
      state[key] = parseFloat(e.target.value);
      updateSliderDisplay(key);
      saveState();
    });
  });

  // Mini Reset Buttons
  document.querySelectorAll('.btn-mini-reset').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.getAttribute('data-reset');
      if (key && DEFAULTS[key] !== undefined) {
        state[key] = DEFAULTS[key];
        updateSliderDisplay(key);
        saveState();
        showToast(`Reset ${key}`);
      }
    });
  });

  // Reset All
  btnResetAll.addEventListener('click', () => {
    Object.assign(state, DEFAULTS);
    syncAllSliders();
    saveState();
    showToast('Reset all sliders to defaults');
  });

  // Headset Presets
  document.querySelectorAll('.preset-chip[data-preset]').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.preset-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      const p = PRESETS[chip.getAttribute('data-preset')];
      if (p) {
        Object.assign(state, p);
        syncAllSliders();
        saveState();
        showToast(`Preset: ${chip.textContent.trim()}`);
      }
    });
  });

  // Flip Camera (Rear <-> Front)
  btnFlipCam.addEventListener('click', () => {
    currentFacingMode = (currentFacingMode === 'environment') ? 'user' : 'environment';
    startCamera();
    showToast(`Camera: ${currentFacingMode === 'environment' ? 'Rear' : 'Front'}`);
  });

  // Rotate 90°
  btnRotate.addEventListener('click', () => {
    state.rotation = (state.rotation + 90) % 360;
    rotateLabel.textContent = `${state.rotation}°`;
    saveState();
    showToast(`Rotated: ${state.rotation}°`);
  });

  // Mirror Stream
  btnMirror.addEventListener('click', () => {
    state.mirror = !state.mirror;
    btnMirror.classList.toggle('active', state.mirror);
    saveState();
    showToast(state.mirror ? 'Mirror ON' : 'Mirror OFF');
  });

  // Flashlight / Torch
  btnTorch.addEventListener('click', toggleTorch);

  // Alignment Reticles
  btnGuides.addEventListener('click', () => {
    state.showGuides = !state.showGuides;
    btnGuides.classList.toggle('active', state.showGuides);
    saveState();
    showToast(state.showGuides ? 'Guides ON' : 'Guides OFF');
  });

  // Fullscreen VR
  btnFullscreen.addEventListener('click', toggleFullscreen);

  // Camera Selector
  cameraSelect.addEventListener('change', (e) => startCamera(e.target.value));

  // Modal buttons
  btnGrantCam.addEventListener('click', () => startCamera());
  btnTestPattern.addEventListener('click', () => {
    modalNotice.classList.add('hidden');
    isUsingTestPattern = true;
    showToast('Virtual 3D Test Scene active');
  });
}

function showToast(msg) {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// ==========================================================================
// 11. RENDER LOOP: 60 FPS VR SBS SHADER
// ==========================================================================
function render(now) {
  // 1. Upload Video / Snap Camera Kit Texture to GPU
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, videoTexture);

  let vidWidth = 1280;
  let vidHeight = 720;

  if (
    !isUsingTestPattern &&
    isCameraKitActive &&
    activeLensIndex >= 0 &&
    snapCanvas &&
    snapCanvas.width > 0 &&
    snapCanvas.height > 0
  ) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, snapCanvas);
    vidWidth = snapCanvas.width;
    vidHeight = snapCanvas.height;
  } else if (!isUsingTestPattern && video.readyState >= video.HAVE_CURRENT_DATA) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    vidWidth = video.videoWidth || 1280;
    vidHeight = video.videoHeight || 720;
  } else {
    updateTestPattern(now * 0.001);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, testPatternCanvas);
    vidWidth = testPatternCanvas.width;
    vidHeight = testPatternCanvas.height;
  }

  // 2. Execute Fullscreen VR SBS Distortion Shader
  gl.useProgram(shaderProgram);

  gl.uniform2f(gl.getUniformLocation(shaderProgram, 'u_resolution'), canvas.width, canvas.height);
  gl.uniform2f(gl.getUniformLocation(shaderProgram, 'u_videoSize'), vidWidth, vidHeight);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_rotation'), (state.rotation * Math.PI) / 180.0);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_mirror'), state.mirror ? 1.0 : 0.0);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_ipd'), state.distance);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_curve'), state.curve);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_edgeRadius'), state.edgeRadius);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_edgeSoftness'), state.edgeSoftness);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_zoom'), state.zoom);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_vertOffset'), state.vertOffset);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_dividerWidth'), (state.dividerWidth / window.innerWidth));
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_brightness'), state.brightness);
  gl.uniform1f(gl.getUniformLocation(shaderProgram, 'u_showGuides'), state.showGuides ? 1.0 : 0.0);
  gl.uniform1i(gl.getUniformLocation(shaderProgram, 'u_texture'), 0);

  gl.drawArrays(gl.TRIANGLES, 0, 6);

  requestAnimationFrame(render);
}

// ==========================================================================
// 12. INITIALIZATION ENTRY POINT
// ==========================================================================
async function init() {
  initTestPattern();
  const ok = initWebGL();
  if (!ok) return;

  syncAllSliders();
  bindControls();
  setupTouchGestures();
  setupHardwareLensControls();

  // Start VR render loop immediately
  requestAnimationFrame(render);

  // Request 720p Camera Feed & Initialize Snap Camera Kit
  await startCamera();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

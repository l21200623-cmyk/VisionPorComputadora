// app.js (ESM)
import { setYear, showAlert, setCounts, logLine, setCfgPreview } from './ui.js';
import { GestureCounters } from './detectors.js';

// MediaPipe Tasks Vision (Face Landmarker)
import {
  FaceLandmarker,
  FilesetResolver,
  DrawingUtils
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest";

const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const els = {
  video:  document.getElementById('video'),
  canvas: document.getElementById('canvas'),
  btnStart: document.getElementById('btnStart'),
  btnStop:  document.getElementById('btnStop'),
  btnReloadCfg: document.getElementById('btnReloadCfg'),
};

let ctx, drawingUtils;
let landmarker = null;
let animationId = null;
let running = false;
let counters = null;
let cfg = null;

setYear();

els.btnReloadCfg.addEventListener('click', loadConfig);
els.btnStart.addEventListener('click', start);
els.btnStop.addEventListener('click', stop);

// Cargar configuración (via fetch)
await loadConfig();

async function loadConfig() {
  try {
    const res = await fetch('assets/config/thresholds.json', { cache: 'no-store' });
    cfg = await res.json();
    setCfgPreview(cfg);
    counters = new GestureCounters(cfg);
    showAlert('Configuración cargada correctamente.', 'success');
  } catch (e) {
    showAlert('No se pudo cargar thresholds.json', 'danger');
    console.error(e);
  }
}

async function ensureLandmarker() {
  if (landmarker) return;

  const filesetResolver = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
  );

  landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
    baseOptions: {
      modelAssetPath: MODEL_URL
    },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: false
  });

  logLine('Face Landmarker cargado.');
}

async function start() {
  try {
    els.btnStart.disabled = true;
    await ensureLandmarker();

    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
    els.video.srcObject = stream;

    await els.video.play();

    // Canvas y utils
    els.canvas.width  = els.video.videoWidth;
    els.canvas.height = els.video.videoHeight;
    ctx = els.canvas.getContext('2d');
    drawingUtils = new DrawingUtils(ctx);

    running = true;
    els.btnStop.disabled = false;

    counters?.reset();
    setCounts({ blink: 0, brow: 0, mouth: 0 });
    logLine('Cámara iniciada.');

    loop();
  } catch (e) {
    showAlert('Error al iniciar la cámara o el modelo.', 'danger');
    console.error(e);
    els.btnStart.disabled = false;
  }
}

function stop() {
  running = false;
  cancelAnimationFrame(animationId);
  const stream = els.video.srcObject;
  if (stream) {
    stream.getTracks().forEach(t => t.stop());
  }
  els.video.srcObject = null;
  els.btnStop.disabled = true;
  els.btnStart.disabled = false;
  logLine('Cámara detenida.');
}

function loop() {
  if (!running) return;

  const now = performance.now();
  const result = landmarker.detectForVideo(els.video, now);

  // Dibujar
  ctx.save();
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  ctx.drawImage(els.video, 0, 0, els.canvas.width, els.canvas.height);

  if (result.faceLandmarks && result.faceLandmarks.length > 0) {
    // Landmarks
    for (const lm of result.faceLandmarks) {
      drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_TESSELATION, { lineWidth: 0.5 });
      drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,   { lineWidth: 1.5 });
      drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_LEFT_EYE,    { lineWidth: 1.5 });
      drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_LIPS,        { lineWidth: 1.5 });
      drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL,   { lineWidth: 1.0 });
    }
  }

  ctx.restore();

  // Contadores desde blendshapes
  if (result.faceBlendshapes && result.faceBlendshapes.length > 0 && counters) {
    const out = counters.updateFromBlendshapes(result.faceBlendshapes[0]);
    setCounts({
      blink: out.blinkCount,
      brow:  out.browCount,
      mouth: out.mouthCount
    });

    // (Opcional) Log ocasional para depurar sensibilidad
    if (Math.random() < 0.01) {
      logLine(`scores → blink:${out.blinkVal.toFixed(2)} brow:${out.browVal.toFixed(2)} mouth:${out.mouthVal.toFixed(2)}`);
    }
  }

  animationId = requestAnimationFrame(loop);
}

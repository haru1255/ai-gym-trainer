import { FilesetResolver, PoseLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs";
import { LandmarkSmoother, RangeOfMotionTracker, analysePose, meanVisibility } from "./movement.js";

const VERSION = "0.2.0";
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const VISIBILITY_THRESHOLD = 0.45;

const els = {
  video: document.querySelector("#cameraVideo"),
  canvas: document.querySelector("#poseCanvas"),
  stage: document.querySelector("#cameraStage"),
  placeholder: document.querySelector("#cameraPlaceholder"),
  start: document.querySelector("#startButton"),
  stop: document.querySelector("#stopButton"),
  flip: document.querySelector("#switchButton"),
  install: document.querySelector("#installButton"),
  status: document.querySelector("#statusMessage"),
  live: document.querySelector("#liveIndicator"),
  liveLabel: document.querySelector("#liveLabel"),
  modelStatus: document.querySelector("#modelStatus"),
  frameReadout: document.querySelector("#frameReadout"),
  fps: document.querySelector("#fpsReadout"),
  poseStatus: document.querySelector("#poseStatus"),
  poseDetail: document.querySelector("#poseDetail"),
  confidenceBar: document.querySelector("#confidenceBar"),
  confidenceValue: document.querySelector("#confidenceValue"),
  leftKnee: document.querySelector("#leftKnee"),
  rightKnee: document.querySelector("#rightKnee"),
  leftElbow: document.querySelector("#leftElbow"),
  rightElbow: document.querySelector("#rightElbow"),
  leftHip: document.querySelector("#leftHip"),
  rightHip: document.querySelector("#rightHip"),
  torsoLean: document.querySelector("#torsoLean"),
  kneeAsymmetry: document.querySelector("#kneeAsymmetry"),
  leftKneeRom: document.querySelector("#leftKneeRom"),
  rightKneeRom: document.querySelector("#rightKneeRom"),
  angleBasis: document.querySelector("#angleBasis"),
  resetRom: document.querySelector("#resetRomButton"),
};

const ctx = els.canvas.getContext("2d");
let landmarker = null;
let stream = null;
let animationId = null;
let facingMode = "environment";
let lastVideoTime = -1;
let frameCounter = 0;
let fpsWindowStart = 0;
let isStarting = false;
let deferredInstallPrompt = null;
const smoother = new LandmarkSmoother({ alpha: 0.38, threshold: 0.35, jumpResponse: 0.72 });
const worldSmoother = new LandmarkSmoother({ alpha: 0.38, threshold: 0.35, jumpResponse: 0.72 });
const romTracker = new RangeOfMotionTracker();

// MediaPipe Pose landmark indices and standard body connections.
const CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,7],[0,4],[4,5],[5,6],[6,8],[9,10],
  [11,12],[11,13],[13,15],[15,17],[15,19],[15,21],[17,19],
  [12,14],[14,16],[16,18],[16,20],[16,22],[18,20],
  [11,23],[12,24],[23,24],[23,25],[25,27],[27,29],[29,31],[27,31],
  [24,26],[26,28],[28,30],[30,32],[28,32]
];

function setStatus(message, type = "neutral") {
  els.status.textContent = message;
  els.status.dataset.type = type;
}

function setLive(active) {
  els.live.classList.toggle("active", active);
  els.liveLabel.textContent = active ? "TRACKING" : "OFFLINE";
}

function setCameraButtons(active) {
  els.start.disabled = active || isStarting;
  els.stop.disabled = !active;
  els.flip.disabled = !active;
}

function clearMetrics() {
  els.poseStatus.textContent = "—";
  els.poseDetail.textContent = "Start tracking to detect your body.";
  els.confidenceBar.style.width = "0%";
  els.confidenceValue.textContent = "0%";
  [els.leftKnee, els.rightKnee, els.leftElbow, els.rightElbow, els.leftHip, els.rightHip,
    els.torsoLean, els.kneeAsymmetry].forEach((element) => { if (element) element.textContent = "—"; });
  els.leftKneeRom.textContent = "—";
  els.rightKneeRom.textContent = "—";
  els.angleBasis.textContent = "WAITING";
  els.frameReadout.textContent = "WAITING FOR CAMERA";
  els.fps.textContent = "— FPS";
  els.resetRom.disabled = true;
  smoother.reset();
  worldSmoother.reset();
  romTracker.reset();
}

function visible(point) {
  return Boolean(point) && (point.visibility ?? point.presence ?? 1) >= VISIBILITY_THRESHOLD;
}

function updateAngle(element, value) {
  element.textContent = value === null ? "—" : String(value);
}

function drawPose(landmarks) {
  const width = els.canvas.width;
  const height = els.canvas.height;
  ctx.clearRect(0, 0, width, height);
  if (!landmarks?.length) return;

  ctx.lineWidth = Math.max(2, width * 0.0032);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(200, 241, 105, 0.92)";
  ctx.shadowColor = "rgba(200, 241, 105, 0.45)";
  ctx.shadowBlur = Math.max(4, width * 0.008);

  for (const [start, end] of CONNECTIONS) {
    const a = landmarks[start];
    const b = landmarks[end];
    if (!visible(a) || !visible(b)) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * width, a.y * height);
    ctx.lineTo(b.x * width, b.y * height);
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  for (const point of landmarks) {
    if (!visible(point)) continue;
    ctx.beginPath();
    ctx.arc(point.x * width, point.y * height, Math.max(2.5, width * 0.0042), 0, Math.PI * 2);
    ctx.fillStyle = "#f4ffd8";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(point.x * width, point.y * height, Math.max(1.4, width * 0.0022), 0, Math.PI * 2);
    ctx.fillStyle = "#9dcf39";
    ctx.fill();
  }
}

function formatAngle(value) {
  return Number.isFinite(value) ? String(Math.round(value)) : "—";
}

function updateRomDisplay(snapshot) {
  const format = (range) => !range || range.samples < 2
    ? "Collecting…"
    : `${range.min}° – ${range.max}°  ·  ${range.excursion}° span`;
  els.leftKneeRom.textContent = format(snapshot.leftKnee);
  els.rightKneeRom.textContent = format(snapshot.rightKnee);
  els.resetRom.disabled = !stream;
}

function updateMetrics(landmarks, worldLandmarks) {
  if (!landmarks?.length) {
    els.poseStatus.textContent = "Not found";
    els.poseDetail.textContent = "Move fully into the camera frame.";
    els.confidenceBar.style.width = "0%";
    els.confidenceValue.textContent = "0%";
    [els.leftKnee, els.rightKnee, els.leftElbow, els.rightElbow, els.leftHip, els.rightHip,
      els.torsoLean, els.kneeAsymmetry].forEach((element) => { element.textContent = "—"; });
    els.frameReadout.textContent = "BODY NOT IN FRAME";
    return;
  }

  const { count, mean } = meanVisibility(landmarks);
  const percentage = Math.round(mean * 100);
  els.poseStatus.textContent = "Body detected";
  els.poseDetail.textContent = `${count} of 33 landmarks visible · smoothing active`;
  els.confidenceBar.style.width = `${percentage}%`;
  els.confidenceValue.textContent = `${percentage}%`;
  els.frameReadout.textContent = `${count}/33 LANDMARKS LOCKED`;

  const metrics = analysePose(landmarks, worldLandmarks);
  if (!metrics) return;
  updateAngle(els.leftKnee, formatAngle(metrics.leftKnee));
  updateAngle(els.rightKnee, formatAngle(metrics.rightKnee));
  updateAngle(els.leftElbow, formatAngle(metrics.leftElbow));
  updateAngle(els.rightElbow, formatAngle(metrics.rightElbow));
  updateAngle(els.leftHip, formatAngle(metrics.leftHip));
  updateAngle(els.rightHip, formatAngle(metrics.rightHip));
  updateAngle(els.torsoLean, formatAngle(metrics.torsoLean));
  updateAngle(els.kneeAsymmetry, formatAngle(metrics.kneeAsymmetry));
  els.angleBasis.textContent = metrics.angleBasis;
  updateRomDisplay(romTracker.update(metrics));
}

function renderLoop() {
  if (!stream || !landmarker) return;
  if (els.video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && els.video.currentTime !== lastVideoTime) {
    lastVideoTime = els.video.currentTime;
    try {
      const result = landmarker.detectForVideo(els.video, performance.now());
      const rawLandmarks = result.landmarks?.[0] ?? null;
      const landmarks = smoother.update(rawLandmarks);
      const rawWorldLandmarks = result.worldLandmarks?.[0] ?? null;
      const worldLandmarks = worldSmoother.update(rawWorldLandmarks);
      drawPose(landmarks);
      updateMetrics(landmarks, worldLandmarks);
      frameCounter += 1;
      const now = performance.now();
      if (!fpsWindowStart) fpsWindowStart = now;
      if (now - fpsWindowStart >= 1000) {
        const fps = Math.round(frameCounter * 1000 / (now - fpsWindowStart));
        els.fps.textContent = `${fps} FPS`;
        frameCounter = 0;
        fpsWindowStart = now;
      }
    } catch (error) {
      console.error("Pose inference error:", error);
      setStatus("Pose tracking encountered an error. Stop and restart the camera.", "error");
    }
  }
  animationId = requestAnimationFrame(renderLoop);
}

async function createLandmarker() {
  if (landmarker) return landmarker;
  els.modelStatus.textContent = "LOADING POSE MODEL";
  setStatus("Loading the on-device pose model. The first load needs an internet connection…");
  const vision = await FilesetResolver.forVisionTasks(WASM_URL);
  const options = {
    baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
    runningMode: "VIDEO",
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  };
  try {
    landmarker = await PoseLandmarker.createFromOptions(vision, options);
  } catch (gpuError) {
    console.warn("GPU delegate unavailable; retrying with CPU.", gpuError);
    landmarker = await PoseLandmarker.createFromOptions(vision, {
      ...options,
      baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
    });
  }
  els.modelStatus.textContent = "POSE MODEL READY";
  document.querySelector(".hud-dot")?.classList.add("ready");
  return landmarker;
}

async function openCamera(mode = facingMode) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera access is unavailable. Open this app on HTTPS (GitHub Pages) or localhost in a supported browser.");
  }
  const constraints = {
    audio: false,
    video: {
      facingMode: { ideal: mode },
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30, max: 30 },
    },
  };
  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (error) {
    if (error.name === "OverconstrainedError" || error.name === "NotFoundError") {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    } else {
      throw error;
    }
  }
  els.video.srcObject = stream;
  await new Promise((resolve) => {
    if (els.video.readyState >= 1) return resolve();
    els.video.addEventListener("loadedmetadata", resolve, { once: true });
  });
  await els.video.play();
  const track = stream.getVideoTracks()[0];
  const actualFacing = track?.getSettings?.().facingMode;
  const isFront = actualFacing ? actualFacing === "user" : mode === "user";
  els.video.classList.toggle("mirrored", isFront);
  els.canvas.classList.toggle("mirrored", isFront);
  els.stage.style.aspectRatio = `${els.video.videoWidth} / ${els.video.videoHeight}`;
  els.canvas.width = els.video.videoWidth;
  els.canvas.height = els.video.videoHeight;
  facingMode = mode;
}

async function startTracking() {
  if (isStarting || stream) return;
  isStarting = true;
  els.start.disabled = true;
  els.start.textContent = "Preparing…";
  try {
    if (!window.isSecureContext) {
      throw new Error("This page is not in a secure context. Deploy it to GitHub Pages (HTTPS), then open that HTTPS link on your phone.");
    }
    await createLandmarker();
    smoother.reset();
    worldSmoother.reset();
    romTracker.reset();
    updateRomDisplay(romTracker.snapshot());
    setStatus("Requesting camera permission…");
    await openCamera(facingMode);
    els.placeholder.classList.add("hidden");
    setLive(true);
    setCameraButtons(true);
    setStatus("Tracking is live. Keep your whole body visible inside the frame.", "success");
    lastVideoTime = -1;
    frameCounter = 0;
    fpsWindowStart = 0;
    animationId = requestAnimationFrame(renderLoop);
  } catch (error) {
    console.error(error);
    const friendly = {
      NotAllowedError: "Camera permission was denied. Allow camera access in your browser settings and try again.",
      NotFoundError: "No camera was found on this device.",
      NotReadableError: "The camera is busy in another app. Close other camera apps and retry.",
      SecurityError: "Camera access requires HTTPS or localhost.",
    }[error.name] || error.message || "Could not start tracking. Check your camera and internet connection.";
    setStatus(friendly, "error");
    els.modelStatus.textContent = landmarker ? "POSE MODEL READY" : "MODEL NOT LOADED";
    if (stream) stopTracking(false);
  } finally {
    isStarting = false;
    els.start.disabled = Boolean(stream);
    els.start.innerHTML = '<span class="button-play">▶</span> Start tracking';
  }
}

function stopTracking(updateStatus = true) {
  if (animationId) cancelAnimationFrame(animationId);
  animationId = null;
  if (stream) stream.getTracks().forEach((track) => track.stop());
  stream = null;
  els.video.pause();
  els.video.srcObject = null;
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  els.placeholder.classList.remove("hidden");
  els.video.classList.remove("mirrored");
  els.canvas.classList.remove("mirrored");
  setLive(false);
  setCameraButtons(false);
  clearMetrics();
  if (updateStatus) setStatus("Camera stopped. Your session is not being recorded.");
}

async function switchCamera() {
  if (!stream) return;
  const nextMode = facingMode === "environment" ? "user" : "environment";
  stopTracking(false);
  facingMode = nextMode;
  await startTracking();
}

els.start.addEventListener("click", startTracking);
els.stop.addEventListener("click", () => stopTracking());
els.flip.addEventListener("click", switchCamera);
els.resetRom.addEventListener("click", () => {
  romTracker.reset();
  updateRomDisplay(romTracker.snapshot());
  setStatus("Observed angle ranges reset. Continue moving to collect a new session span.", "success");
});
window.addEventListener("pagehide", () => stopTracking(false));

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  els.install.hidden = false;
});
els.install.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  els.install.hidden = true;
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.warn("Service worker registration skipped:", error);
    });
  });
}

console.info(`FormLab AI Gym Trainer ${VERSION} ready.`);

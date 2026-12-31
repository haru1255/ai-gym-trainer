/**
 * Confidence-aware pose filtering and movement measurements.
 * All angles are estimates from MediaPipe landmarks. World-coordinate
 * angles are preferred when available; image-plane angles are fallback only.
 */

export const LANDMARKS = Object.freeze({
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const confidenceOf = (point) => point?.visibility ?? point?.presence ?? 1;

export function isUsable(point, threshold = 0.45) {
  return Boolean(point)
    && Number.isFinite(point.x)
    && Number.isFinite(point.y)
    && confidenceOf(point) >= threshold;
}

/** EMA filter that responds faster to large movements and ignores weak points. */
export class LandmarkSmoother {
  constructor({ alpha = 0.38, threshold = 0.35, jumpResponse = 0.7 } = {}) {
    this.alpha = alpha;
    this.threshold = threshold;
    this.jumpResponse = jumpResponse;
    this.previous = null;
    this.missingFrames = 0;
  }

  reset() {
    this.previous = null;
    this.missingFrames = 0;
  }

  update(landmarks) {
    if (!Array.isArray(landmarks)) {
      this.missingFrames += 1;
      if (this.missingFrames > 8) this.reset();
      return null;
    }

    this.missingFrames = 0;
    const nextPrevious = Array(landmarks.length);
    const filtered = landmarks.map((point, index) => {
      const old = this.previous?.[index];
      if (!point) {
        nextPrevious[index] = old ?? null;
        return point;
      }

      if (confidenceOf(point) < this.threshold) {
        // Preserve a previously reliable coordinate while exposing this frame's
        // low confidence so renderers and angle checks can still reject it.
        if (old && confidenceOf(old) >= this.threshold) {
          nextPrevious[index] = old;
          return { ...point, x: old.x, y: old.y, z: old.z };
        }
        nextPrevious[index] = { ...point };
        return { ...point };
      }

      if (!old || confidenceOf(old) < this.threshold) {
        nextPrevious[index] = { ...point };
        return { ...point };
      }

      const displacement = Math.hypot(point.x - old.x, point.y - old.y);
      const dynamicAlpha = displacement > 0.08
        ? this.jumpResponse
        : clamp(this.alpha + displacement * 1.8, this.alpha, this.jumpResponse);
      const blend = (current, prior) => Number.isFinite(current) && Number.isFinite(prior)
        ? prior + dynamicAlpha * (current - prior)
        : current;
      const result = {
        ...point,
        x: blend(point.x, old.x),
        y: blend(point.y, old.y),
        z: blend(point.z, old.z),
      };
      nextPrevious[index] = { ...result };
      return result;
    });

    this.previous = nextPrevious;
    return filtered;
  }
}

/** Angle at joint B for points A-B-C, in degrees. Supports 2D or 3D. */
export function angleAt(a, b, c, { threeD = false, threshold = 0.35 } = {}) {
  if (![a, b, c].every((p) => isUsable(p, threshold))) return null;
  if (threeD && ![a, b, c].every((p) => Number.isFinite(p.z))) return null;

  const dimensions = threeD ? ["x", "y", "z"] : ["x", "y"];
  const v1 = dimensions.map((axis) => a[axis] - b[axis]);
  const v2 = dimensions.map((axis) => c[axis] - b[axis]);
  const dot = v1.reduce((sum, value, i) => sum + value * v2[i], 0);
  const mag1 = Math.hypot(...v1);
  const mag2 = Math.hypot(...v2);
  if (mag1 < 1e-7 || mag2 < 1e-7) return null;
  const cosine = clamp(dot / (mag1 * mag2), -1, 1);
  return Math.acos(cosine) * 180 / Math.PI;
}

const midpoint = (a, b) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  z: Number.isFinite(a.z) && Number.isFinite(b.z) ? (a.z + b.z) / 2 : undefined,
  visibility: Math.min(confidenceOf(a), confidenceOf(b)),
});

function torsoLean(landmarks) {
  const leftShoulder = landmarks[LANDMARKS.LEFT_SHOULDER];
  const rightShoulder = landmarks[LANDMARKS.RIGHT_SHOULDER];
  const leftHip = landmarks[LANDMARKS.LEFT_HIP];
  const rightHip = landmarks[LANDMARKS.RIGHT_HIP];
  if (![leftShoulder, rightShoulder, leftHip, rightHip].every((p) => isUsable(p))) return null;

  const shoulder = midpoint(leftShoulder, rightShoulder);
  const hip = midpoint(leftHip, rightHip);
  const dx = hip.x - shoulder.x;
  const dy = hip.y - shoulder.y;
  if (Math.hypot(dx, dy) < 1e-7) return null;
  return Math.abs(Math.atan2(dx, dy) * 180 / Math.PI);
}

/** Prefer world coordinates for angles; fall back to image coordinates. */
export function analysePose(imageLandmarks, worldLandmarks = null) {
  if (!Array.isArray(imageLandmarks) || imageLandmarks.length < 29) return null;
  const source = Array.isArray(worldLandmarks) && worldLandmarks.length >= 29
    ? worldLandmarks
    : imageLandmarks;
  const threeD = source === worldLandmarks;
  const get = (index) => source[index];
  const angle = (a, b, c) => angleAt(get(a), get(b), get(c), { threeD });

  const leftKnee = angle(23, 25, 27);
  const rightKnee = angle(24, 26, 28);
  const leftElbow = angle(11, 13, 15);
  const rightElbow = angle(12, 14, 16);
  const leftHip = angle(11, 23, 25);
  const rightHip = angle(12, 24, 26);

  return {
    leftKnee,
    rightKnee,
    leftElbow,
    rightElbow,
    leftHip,
    rightHip,
    torsoLean: torsoLean(imageLandmarks),
    kneeAsymmetry: leftKnee === null || rightKnee === null ? null : Math.abs(leftKnee - rightKnee),
    elbowAsymmetry: leftElbow === null || rightElbow === null ? null : Math.abs(leftElbow - rightElbow),
    angleBasis: threeD ? "WORLD 3D" : "IMAGE 2D",
  };
}

/** Tracks per-session observed angle extremes and angular excursion. */
export class RangeOfMotionTracker {
  constructor(keys = ["leftKnee", "rightKnee", "leftHip", "rightHip", "leftElbow", "rightElbow"]) {
    this.keys = keys;
    this.reset();
  }

  reset() {
    this.ranges = Object.fromEntries(this.keys.map((key) => [key, { min: null, max: null, samples: 0 }]));
  }

  update(metrics) {
    if (!metrics) return this.snapshot();
    for (const key of this.keys) {
      const value = metrics[key];
      if (!Number.isFinite(value)) continue;
      const range = this.ranges[key];
      range.min = range.min === null ? value : Math.min(range.min, value);
      range.max = range.max === null ? value : Math.max(range.max, value);
      range.samples += 1;
    }
    return this.snapshot();
  }

  snapshot() {
    return Object.fromEntries(this.keys.map((key) => {
      const range = this.ranges[key];
      return [key, {
        min: range.min === null ? null : Math.round(range.min),
        max: range.max === null ? null : Math.round(range.max),
        excursion: range.min === null ? null : Math.round(range.max - range.min),
        samples: range.samples,
      }];
    }));
  }
}

export function meanVisibility(landmarks) {
  const usable = (landmarks ?? []).filter((point) => isUsable(point, 0.45));
  if (!usable.length) return { count: 0, mean: 0 };
  const mean = usable.reduce((sum, point) => sum + confidenceOf(point), 0) / usable.length;
  return { count: usable.length, mean };
}

import type { RingCloudPrediction } from "@/lib/ringDetectionCloud";

export type InnerCircleCandidate = {
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  diameterPx: number;
  confidence: number;
  validRayPercent: number;
  status: "CANDIDATE" | "LOW_CONFIDENCE" | "NOT_FOUND";
  note: string;
};

/**
 * Experimental image-only inner-hole candidate finder.
 * It scans radial luminance transitions inside an AI ring box; it is NOT
 * a calibrated physical measurement and may fail on reflections/oblique rings.
 */
export function findInnerCircleCandidate(
  image: HTMLImageElement,
  prediction: RingCloudPrediction,
): InnerCircleCandidate {
  const canvas = document.createElement("canvas");
  const sourceW = image.naturalWidth || image.width;
  const sourceH = image.naturalHeight || image.height;
  const boxW = Math.max(1, Math.round(prediction.width));
  const boxH = Math.max(1, Math.round(prediction.height));
  const left = Math.max(0, Math.round(prediction.x - boxW / 2));
  const top = Math.max(0, Math.round(prediction.y - boxH / 2));
  const right = Math.min(sourceW, left + boxW);
  const bottom = Math.min(sourceH, top + boxH);
  canvas.width = Math.max(1, right - left);
  canvas.height = Math.max(1, bottom - top);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || canvas.width < 12 || canvas.height < 12) {
    return { centerX: prediction.x, centerY: prediction.y, radiusX: 0, radiusY: 0, diameterPx: 0, confidence: 0, validRayPercent: 0, status: "NOT_FOUND", note: "Ring ROI သေးလွန်း / Canvas မရပါ။" };
  }
  ctx.drawImage(image, left, top, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const gray = (x: number, y: number) => {
    const i = (Math.max(0, Math.min(canvas.height - 1, y)) * canvas.width + Math.max(0, Math.min(canvas.width - 1, x))) * 4;
    return 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
  };
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const maxR = Math.max(4, Math.min(canvas.width, canvas.height) * 0.44);
  const chosen: number[] = [];
  for (let a = 0; a < 360; a += 4) {
    const rad = a * Math.PI / 180;
    let bestR = 0;
    let bestGrad = 0;
    // Seek a strong luminance edge in the likely inner-hole band, avoiding
    // outer box edges. Per-image thresholding makes this a candidate heuristic.
    for (let r = Math.max(3, maxR * 0.12); r < maxR * 0.68; r += 1.5) {
      const x1 = Math.round(cx + Math.cos(rad) * r);
      const y1 = Math.round(cy + Math.sin(rad) * r);
      const x2 = Math.round(cx + Math.cos(rad) * (r + 2));
      const y2 = Math.round(cy + Math.sin(rad) * (r + 2));
      const grad = Math.abs(gray(x2, y2) - gray(x1, y1));
      if (grad > bestGrad) { bestGrad = grad; bestR = r + 1; }
    }
    if (bestGrad >= 18 && bestR > 0) chosen.push(bestR);
  }
  if (chosen.length < 45) {
    return { centerX: prediction.x, centerY: prediction.y, radiusX: 0, radiusY: 0, diameterPx: 0, confidence: 0, validRayPercent: chosen.length / 90 * 100, status: "NOT_FOUND", note: "အတွင်းဝိုင်း edge ကို လုံလောက်တဲ့ ray များမှာ မတွေ့ပါ။" };
  }
  chosen.sort((a, b) => a - b);
  const median = chosen[Math.floor(chosen.length / 2)];
  const inliers = chosen.filter(r => Math.abs(r - median) <= Math.max(4, median * 0.22));
  const radius = inliers.reduce((sum, r) => sum + r, 0) / Math.max(1, inliers.length);
  const validPercent = chosen.length / 90 * 100;
  const confidence = Math.min(0.75, (inliers.length / chosen.length) * validPercent / 100);
  const status = confidence >= 0.45 && validPercent >= 55 ? "CANDIDATE" : "LOW_CONFIDENCE";
  return {
    centerX: left + cx, centerY: top + cy, radiusX: radius, radiusY: radius,
    diameterPx: radius * 2, confidence, validRayPercent: validPercent, status,
    note: "Image edge heuristic candidate only; Caliper / calibrated reference ဖြင့် အတည်ပြုရန်။",
  };
}

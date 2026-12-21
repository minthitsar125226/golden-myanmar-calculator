export interface RingSegmentationPoint { x: number; y: number; }
export interface RingSegmentationPrediction {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  class: string;
  class_id?: number;
  detection_id?: string;
  points: RingSegmentationPoint[];
}
export interface RingSegmentationResult {
  predictions: RingSegmentationPrediction[];
  image?: { width?: number; height?: number };
  time?: number;
  inference_id?: string;
}
export async function segmentRingCloud(file: File, confidence: number): Promise<RingSegmentationResult> {
  if (!file || file.size <= 0) throw new Error("ရွေးထားသော ပုံဖိုင်မှာ အချက်အလက်မရှိပါ။");
  const apiUrl = (import.meta.env.VITE_RING_SEGMENTATION_API_URL?.trim() || "https://ring-detection-api.minthitsaraung06.workers.dev/segment");
  const body = new FormData();
  body.append("file", file, file.name || "ring-image.jpg");
  body.append("confidence", String(confidence));
  const response = await fetch(apiUrl, { method: "POST", body });
  const result = await response.json().catch(() => null) as RingSegmentationResult | { error?: string; hint?: string } | null;
  if (!response.ok) {
    const details = result && "error" in result ? result as { error?: string; hint?: string } : null;
    throw new Error([details?.error || `Segmentation API မအောင်မြင်ပါ (HTTP ${response.status})။`, details?.hint].filter(Boolean).join(" "));
  }
  if (!result || !("predictions" in result) || !Array.isArray(result.predictions)) throw new Error("Roboflow Segmentation response format မမှန်ပါ။");
  return result;
}

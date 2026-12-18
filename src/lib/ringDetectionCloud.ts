export interface RingCloudPrediction {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  class?: string;
  class_id?: number;
}

export interface RingCloudResult {
  predictions: RingCloudPrediction[];
  image?: { width?: number; height?: number };
  time?: number;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = typeof reader.result === "string" ? reader.result : "";
      const comma = value.indexOf(",");
      if (comma < 0) reject(new Error("ပုံကို Base64 ပြောင်းမရပါ။"));
      else resolve(value.slice(comma + 1));
    };
    reader.onerror = () => reject(new Error("ပုံဖိုင်ကို ဖတ်မရပါ။"));
    reader.readAsDataURL(file);
  });
}

export async function detectRingCloud(
  file: File,
  confidence: number,
): Promise<RingCloudResult> {
  const apiUrl = import.meta.env.VITE_RING_DETECTION_API_URL?.trim() || "https://ring-detection-api.minthitsaraung06.workers.dev/detect";
  if (!apiUrl) {
    throw new Error("Cloud API မသတ်မှတ်ရသေးပါ။ VITE_RING_DETECTION_API_URL ကို Worker URL ဖြင့် configure လုပ်ပါ။");
  }
  const imageBase64 = await fileToBase64(file);
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageBase64, confidence }),
  });
  const result = await response.json().catch(() => null) as RingCloudResult | { error?: string } | null;
  if (!response.ok) {
    const message = result && "error" in result && result.error
      ? result.error
      : `Cloud inference မအောင်မြင်ပါ (HTTP ${response.status})။`;
    throw new Error(message);
  }
  if (!result || !("predictions" in result) || !Array.isArray(result.predictions)) {
    throw new Error("Roboflow API response format မမှန်ပါ။");
  }
  return result;
}

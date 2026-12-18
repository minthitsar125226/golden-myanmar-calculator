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

async function fileToBase64(file: File): Promise<string> {
  if (!file || file.size <= 0) throw new Error("ရွေးထားသော ပုံဖိုင်မှာ အချက်အလက်မရှိပါ။");
  try {
    // Android WebView/Capacitor selected Files can fail FileReader; use Blob.arrayBuffer first.
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + chunkSize, bytes.length)));
    }
    return btoa(binary);
  } catch (arrayBufferError) {
    // Compatibility fallback for WebViews without File.arrayBuffer().
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const value = typeof reader.result === "string" ? reader.result : "";
        const comma = value.indexOf(",");
        if (comma < 0) reject(new Error("ပုံဖိုင်ကို Base64 ပြောင်းမရပါ။"));
        else resolve(value.slice(comma + 1));
      };
      reader.onerror = () => reject(new Error("ဖုန်းထဲမှ ပုံဖိုင်ကို ဖတ်မရပါ။ File access ကို စစ်ပြီး ပုံအသစ်ရွေးပါ။"));
      reader.onabort = () => reject(new Error("ပုံဖိုင်ဖတ်ခြင်းကို ဖုန်းက ရပ်တန့်လိုက်သည်။ ပုံအသစ်ရွေးပါ။"));
      reader.readAsDataURL(file);
    });
  }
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
    const details = result && "error" in result
      ? result as { error?: string; providerStatus?: number; providerMessage?: string; hint?: string }
      : null;
    const message = details
      ? [
          details.error || "Cloud inference မအောင်မြင်ပါ။",
          details.providerStatus ? `Roboflow HTTP ${details.providerStatus}` : `Worker HTTP ${response.status}`,
          details.providerMessage,
          details.hint,
        ].filter(Boolean).join("\\n")
      : `Cloud inference မအောင်မြင်ပါ (HTTP ${response.status})။`;
    throw new Error(message);
  }
  if (!result || !("predictions" in result) || !Array.isArray(result.predictions)) {
    throw new Error("Roboflow API response format မမှန်ပါ။");
  }
  return result;
}

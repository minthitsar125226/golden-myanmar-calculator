import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, ScanSearch, RefreshCw, Cloud, WifiOff } from "lucide-react";
import { detectRingCloud, type RingCloudPrediction } from "@/lib/ringDetectionCloud";
import { Capacitor } from "@capacitor/core";
import { ArCoreDiagnostics, type ArCoreDiagnosticResult } from "@/lib/arCoreDiagnostics";

type DisplayBox = RingCloudPrediction & { imageX: number; imageY: number; imageWidth: number; imageHeight: number };
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function mapToOriginalImage(p: RingCloudPrediction, imageWidth: number, imageHeight: number): DisplayBox {
  // Roboflow returns center-x/y and width/height in original-image pixels.
  const left = clamp((p.x - p.width / 2) / imageWidth);
  const top = clamp((p.y - p.height / 2) / imageHeight);
  const right = clamp((p.x + p.width / 2) / imageWidth);
  const bottom = clamp((p.y + p.height / 2) / imageHeight);
  return { ...p, imageX: left, imageY: top, imageWidth: Math.max(0, right - left), imageHeight: Math.max(0, bottom - top) };
}

export function RingDetectionScreen() {
  const imageRef = useRef<HTMLImageElement>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageReady, setImageReady] = useState(false);
  const [detections, setDetections] = useState<DisplayBox[]>([]);
  const [busy, setBusy] = useState(false);
  const [confidence, setConfidence] = useState(0.50);
  const [message, setMessage] = useState("");
  const [depthCheck, setDepthCheck] = useState<ArCoreDiagnosticResult | null>(null);
  const [depthBusy, setDepthBusy] = useState(false);
  const [depthMessage, setDepthMessage] = useState("");
  const apiConfigured = Boolean(import.meta.env.VITE_RING_DETECTION_API_URL?.trim() || "https://ring-detection-api.minthitsaraung06.workers.dev/detect");

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const handleImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMessage("ဓာတ်ပုံဖိုင်ကိုသာ ရွေးချယ်ပါ။"); return; }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setImageReady(false);
    setDetections([]);
    setMessage("");
  };

  const checkArCoreDepth = async () => {
    if (!Capacitor.isNativePlatform()) {
      setDepthMessage("ARCore စစ်ဆေးမှုကို Android APK ပေါ်တွင်သာ လုပ်ဆောင်နိုင်သည်။");
      return;
    }
    setDepthBusy(true);
    setDepthMessage("");
    try {
      const result = await ArCoreDiagnostics.checkDepthSupport();
      setDepthCheck(result);
      setDepthMessage(result.message);
    } catch (error) {
      setDepthCheck(null);
      setDepthMessage(error instanceof Error ? error.message : "ARCore စစ်ဆေးမှု မအောင်မြင်ပါ။");
    } finally {
      setDepthBusy(false);
    }
  };

  const requestArCoreInstall = async () => {
    if (!Capacitor.isNativePlatform()) return;
    setDepthBusy(true);
    setDepthMessage("");
    try {
      const result = await ArCoreDiagnostics.requestInstallOrUpdate();
      setDepthMessage(result.message);
    } catch (error) {
      setDepthMessage(error instanceof Error ? error.message : "ARCore Install/Update မအောင်မြင်ပါ။");
    } finally {
      setDepthBusy(false);
    }
  };

  const handleDetect = async () => {
    if (!apiConfigured) { setMessage("Cloud API URL မသတ်မှတ်ရသေးပါ။ Build environment တွင် VITE_RING_DETECTION_API_URL ကို Worker URL ဖြင့် ထည့်ပါ။"); return; }
    if (!selectedFile || !imageReady) { setMessage("ဓာတ်ပုံကို အရင်ရွေးချယ်ပါ။"); return; }
    const image = imageRef.current;
    if (!image) { setMessage("ဓာတ်ပုံကို ဖွင့်မရပါ။"); return; }
    setBusy(true); setMessage(""); setDetections([]);
    try {
      const result = await detectRingCloud(selectedFile, confidence);
      const mapped = result.predictions
        .filter((item) => (item.class || "Ring").toLowerCase() === "ring")
        .map((item) => mapToOriginalImage(item, image.naturalWidth, image.naturalHeight));
      setDetections(mapped);
      setMessage(mapped.length > 0
        ? "Cloud AI က လက်စွပ် " + mapped.length + " ခု တွေ့ရှိသည်။ ရလဒ်ကို ပုံပေါ်တွင် ပြထားသည်။"
        : "Cloud AI က လက်စွပ် မတွေ့ရှိပါ။ Confidence " + Math.round(confidence * 100) + "% ဖြင့် ထပ်စမ်းပါ သို့မဟုတ် ပိုမိုရှင်းလင်းသောပုံကို ရွေးပါ။");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Cloud AI စစ်ဆေးမှု မအောင်မြင်ပါ။");
    } finally { setBusy(false); }
  };

  return (
    <div className="h-[calc(100vh-80px)] overflow-y-auto px-4 py-6 pb-24 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center"><ScanSearch size={20} className="text-primary" /></div>
        <div><h1 className="text-lg font-bold text-foreground">AI လက်စွပ်ရှာဖွေမှု</h1><p className="text-xs text-muted-foreground">Roboflow Cloud · V2 RF-DETR Small</p></div>
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">Cloud Model အခြေအနေ</span>
          <span className={"flex items-center gap-1.5 text-xs " + (apiConfigured ? "text-emerald-500" : "text-amber-500")}>
            {apiConfigured ? <Cloud size={14} /> : <WifiOff size={14} />}{apiConfigured ? "API URL သတ်မှတ်ပြီး" : "API URL မသတ်မှတ်ရသေး"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">Roboflow V2 ကို Cloud Server မှာ inference လုပ်ပါမည်။ Internet connection လိုအပ်ပြီး ဓာတ်ပုံကို server သို့ ပို့မည်ဖြစ်သည်။</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">ARCore Depth API စစ်ဆေးမှု</h2>
            <p className="text-xs text-muted-foreground">Live Camera · Android native diagnostic</p>
          </div>
          <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${depthCheck?.depthSupported ? "bg-emerald-500/15 text-emerald-600" : "bg-muted text-muted-foreground"}`}>
            {depthCheck ? (depthCheck.depthSupported ? "Depth ရနိုင်" : "မအတည်ပြုရသေး") : "မစစ်ဆေးရသေး"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={checkArCoreDepth} disabled={depthBusy} className="rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">
            {depthBusy ? "စစ်ဆေးနေသည်…" : "ဖုန်းကို စစ်ဆေးမည်"}
          </button>
          <button type="button" onClick={requestArCoreInstall} disabled={depthBusy || !Capacitor.isNativePlatform()} className="rounded-xl border border-border px-3 py-2.5 text-xs font-semibold text-foreground disabled:opacity-50">
            ARCore Install / Update
          </button>
        </div>
        {depthMessage && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{depthMessage}</p>}
        {depthCheck && <div className="space-y-1 rounded-lg bg-muted/40 p-3 text-[11px] text-muted-foreground">
          <p>ARCore Availability: <span className="font-medium text-foreground">{depthCheck.availability ?? "N/A"}</span></p>
          <p>ARCore Supported: <span className="font-medium text-foreground">{depthCheck.supported ? "Yes" : "No"}</span></p>
          <p>DepthMode.AUTOMATIC: <span className="font-medium text-foreground">{depthCheck.depthSupported ? "Supported" : "Not supported / unavailable"}</span></p>
          <p>Diagnostic status: <span className="font-medium text-foreground">{depthCheck.status}</span></p>
        </div>}
        <p className="text-[11px] leading-relaxed text-muted-foreground">မှတ်ချက် — ဤစစ်ဆေးမှုသည် ARCore Depth feature ရရှိနိုင်မှုကိုသာ စစ်သည်။ လက်စွပ်ပေါ်တွင် တိကျသော mm တိုင်းတာနိုင်ကြောင်း အာမခံခြင်း မဟုတ်ပါ။</p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <label className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-primary/5 px-4 py-5 text-sm font-medium text-primary cursor-pointer">
          <Camera size={18} />ဓာတ်ပုံရိုက်ရန် / ပုံရွေးရန်
          <input type="file" accept="image/*" className="sr-only" onChange={handleImage} />
        </label>
        {previewUrl && <div className="relative overflow-hidden rounded-xl bg-black">
          <img ref={imageRef} src={previewUrl} alt="Ring detection input" className="block h-auto w-full"
            onLoad={() => setImageReady(true)} onError={() => { setImageReady(false); setMessage("ဓာတ်ပုံကို ဖွင့်မရပါ။"); }} />
          {detections.map((box, index) => <div key={String(index) + "-" + box.x + "-" + box.y} className="absolute border-2 border-emerald-400"
            style={{ left: (box.imageX * 100) + "%", top: (box.imageY * 100) + "%", width: (box.imageWidth * 100) + "%", height: (box.imageHeight * 100) + "%" }}>
            <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-semibold text-black">Ring {(box.confidence * 100).toFixed(1)}%</span>
          </div>)}
        </div>}
        <div className="space-y-2 rounded-xl bg-muted/40 p-3">
          <div className="flex items-center justify-between text-xs"><span className="font-medium text-foreground">AI ယုံကြည်မှုအဆင့် (Confidence)</span><span className="font-semibold tabular-nums text-primary">{Math.round(confidence * 100)}%</span></div>
          <input type="range" min="0.10" max="0.95" step="0.05" value={confidence} onChange={(event) => setConfidence(Number(event.target.value))} className="w-full accent-primary" aria-label="AI confidence threshold" />
          <p className="text-[11px] text-muted-foreground">50% ကို စတင်သတ်မှတ်ထားသည်။ မဖမ်းမိပါက 30–45% သို့ လျှော့စမ်းပြီး၊ မှားဖမ်းမှုများပါက 60–80% သို့ တိုးပါ။</p>
        </div>
        <button onClick={handleDetect} disabled={!imageReady || busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {busy ? <RefreshCw size={16} className="animate-spin" /> : <ScanSearch size={16} />}{busy ? "Cloud AI စစ်ဆေးနေသည်…" : "လက်စွပ် ရှာဖွေမည်"}
        </button>
        {message && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{message}</p>}
      </div>
      <p className="px-2 text-[11px] leading-relaxed text-muted-foreground">မှတ်ချက် — Detection box သည် AI ၏ ခန့်မှန်းရလဒ်သာဖြစ်ပြီး လက်စွပ်အရွယ်အစား၊ အလေးချိန် သို့မဟုတ် ရွှေသန့်စင်မှုကို တိုက်ရိုက်တိုင်းတာပေးခြင်း မဟုတ်ပါ။ Cloud inference အတွက် internet လိုအပ်ပြီး API usage အလိုက် ကုန်ကျစရိတ်ရှိနိုင်ပါသည်။</p>
    </div>
  );
}

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Capacitor } from "@capacitor/core";
import { Camera, ScanSearch, RefreshCw } from "lucide-react";
import { RingDetection, type RingDetectionBox } from "@/lib/ringDetection";

type RingStatus = {
  modelInstalled: boolean;
  modelBytes: number;
  loaded: boolean;
};

type DisplayBox = RingDetectionBox & {
  imageX: number;
  imageY: number;
  imageWidth: number;
  imageHeight: number;
};

function clamp(value: number) {
  return Math.max(0, Math.min(1, value));
}

function mapToOriginalImage(
  detection: RingDetectionBox,
  imageWidth: number,
  imageHeight: number,
): DisplayBox {
  const scale = Math.min(512 / imageWidth, 512 / imageHeight);
  const padX = (512 - imageWidth * scale) / 2;
  const padY = (512 - imageHeight * scale) / 2;
  const left = clamp((detection.x * 512 - padX) / scale / imageWidth);
  const top = clamp((detection.y * 512 - padY) / scale / imageHeight);
  const right = clamp(((detection.x + detection.width) * 512 - padX) / scale / imageWidth);
  const bottom = clamp(((detection.y + detection.height) * 512 - padY) / scale / imageHeight);
  return {
    ...detection,
    imageX: left,
    imageY: top,
    imageWidth: Math.max(0, right - left),
    imageHeight: Math.max(0, bottom - top),
  };
}

export function RingDetectionScreen() {
  const imageRef = useRef<HTMLImageElement>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [imageReady, setImageReady] = useState(false);
  const [status, setStatus] = useState<RingStatus | null>(null);
  const [detections, setDetections] = useState<DisplayBox[]>([]);
  const [busy, setBusy] = useState(false);
  const [confidence, setConfidence] = useState(0.50);
  const [message, setMessage] = useState("");
  const isAndroid = Capacitor.getPlatform() === "android";

  useEffect(() => {
    if (!isAndroid) return;
    let active = true;
    RingDetection.getStatus()
      .then((value) => { if (active) setStatus(value); })
      .catch(() => { if (active) setMessage("Native AI စနစ်၏ အခြေအနေကို မဖတ်နိုင်ပါ။"); });
    return () => { active = false; };
  }, [isAndroid]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setMessage("ဓာတ်ပုံဖိုင်ကိုသာ ရွေးချယ်ပါ။");
      return;
    }
    setPreviewUrl(URL.createObjectURL(file));
    setImageReady(false);
    setDetections([]);
    setMessage("");
  };

  const handleDetect = async () => {
    if (!isAndroid) {
      setMessage("Ring AI ကို Android APK တွင်သာ အသုံးပြုနိုင်ပါသည်။");
      return;
    }
    if (!status?.loaded) {
      setMessage("Settings ထဲတွင် TFLite model ကို ထည့်သွင်းပြီး Load လုပ်ပါ။");
      return;
    }
    const image = imageRef.current;
    if (!image || !imageReady) {
      setMessage("ဓာတ်ပုံကို အရင်ရွေးချယ်ပါ။");
      return;
    }

    setBusy(true);
    setMessage("");
    setDetections([]);
    try {
      const result = await RingDetection.detectImage(image, confidence);
      const mapped = result.detections.map((item) =>
        mapToOriginalImage(item, image.naturalWidth, image.naturalHeight),
      );
      setDetections(mapped);
      setMessage(
        result.count > 0
          ? `လက်စွပ် ${result.count} ခု တွေ့ရှိသည်။ ရလဒ်ကို ပုံပေါ်တွင် ပြထားသည်။`
          : `လက်စွပ် မတွေ့ရှိပါ။ Model အမြင့်ဆုံး confidence ${(result.maxConfidence * 100).toFixed(1)}%၊ threshold အထက် candidate ${result.candidatesAboveThreshold} ခု။ ပိုမိုရှင်းလင်းသောပုံ သို့မဟုတ် confidence နိမ့်၍ ထပ်စမ်းပါ။`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "AI စစ်ဆေးမှု မအောင်မြင်ပါ။");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-[calc(100vh-80px)] overflow-y-auto px-4 py-6 pb-24 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
          <ScanSearch size={20} className="text-primary" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-foreground">AI လက်စွပ်ရှာဖွေမှု</h1>
          <p className="text-xs text-muted-foreground">ဓာတ်ပုံထဲရှိ လက်စွပ်ကို အလိုအလျောက် ရှာဖွေပါ</p>
        </div>
      </div>

      {!isAndroid && (
        <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          Native Ring AI ကို Android APK တွင်သာ စမ်းသပ်အသုံးပြုနိုင်ပါသည်။
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">Model အခြေအနေ</span>
          <span className={`text-xs ${status?.loaded ? "text-emerald-500" : "text-muted-foreground"}`}>
            {status?.loaded ? "အသင့်ဖြစ်နေပြီ" : status?.modelInstalled ? "Load လုပ်ရန်လိုသည်" : "Model မရှိသေးပါ"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {status?.modelInstalled
            ? `TFLite FP16 · ${(status.modelBytes / (1024 * 1024)).toFixed(1)} MB`
            : "Settings မှတစ်ဆင့် FP16 TFLite model ကို ထည့်သွင်းပါ။"}
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <label className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-primary/5 px-4 py-5 text-sm font-medium text-primary cursor-pointer">
          <Camera size={18} />
          ဓာတ်ပုံရိုက်ရန် / ပုံရွေးရန်
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={handleImage}
          />
        </label>

        {previewUrl && (
          <div className="relative overflow-hidden rounded-xl bg-black">
            <img
              ref={imageRef}
              src={previewUrl}
              alt="Ring detection input"
              className="block h-auto w-full"
              onLoad={() => setImageReady(true)}
              onError={() => { setImageReady(false); setMessage("ဓာတ်ပုံကို ဖွင့်မရပါ။"); }}
            />
            {detections.map((box, index) => (
              <div
                key={`${index}-${box.x}-${box.y}`}
                className="absolute border-2 border-emerald-400"
                style={{
                  left: `${box.imageX * 100}%`,
                  top: `${box.imageY * 100}%`,
                  width: `${box.imageWidth * 100}%`,
                  height: `${box.imageHeight * 100}%`,
                }}
              >
                <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-semibold text-black">
                  Ring {(box.confidence * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2 rounded-xl bg-muted/40 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">AI ယုံကြည်မှုအဆင့် (Confidence)</span>
            <span className="font-semibold tabular-nums text-primary">{Math.round(confidence * 100)}%</span>
          </div>
          <input
            type="range"
            min="0.30"
            max="0.90"
            step="0.05"
            value={confidence}
            onChange={(event) => setConfidence(Number(event.target.value))}
            className="w-full accent-primary"
            aria-label="AI confidence threshold"
          />
          <p className="text-[11px] text-muted-foreground">
            50% ကို Roboflow နှင့် နှိုင်းယှဉ်စမ်းသပ်ရန် စတင်သတ်မှတ်ထားသည်။ မဖမ်းမိပါက 30–45% သို့ လျှော့စမ်းပြီး၊ မှားဖမ်းမှုများပါက 60–80% သို့ တိုးပါ။
          </p>
        </div>

        <button
          onClick={handleDetect}
          disabled={!imageReady || busy || !isAndroid}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {busy ? <RefreshCw size={16} className="animate-spin" /> : <ScanSearch size={16} />}
          {busy ? "AI စစ်ဆေးနေသည်…" : "လက်စွပ် ရှာဖွေမည်"}
        </button>
        {message && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{message}</p>}
      </div>

      <p className="px-2 text-[11px] leading-relaxed text-muted-foreground">
        မှတ်ချက် — Detection box သည် AI ၏ ခန့်မှန်းရလဒ်သာဖြစ်ပြီး လက်စွပ်အရွယ်အစား၊ အလေးချိန် သို့မဟုတ် ရွှေသန့်စင်မှုကို တိုက်ရိုက်တိုင်းတာပေးခြင်း မဟုတ်ပါ။
      </p>
    </div>
  );
}

import { useEffect, useRef, useState, type MouseEvent } from 'react';

interface Props {
  onMeasure: (diameterMm: number) => void;
}

type Point = { x: number; y: number };

function luminance(data: Uint8ClampedArray, width: number, x: number, y: number): number {
  const px = Math.max(0, Math.min(width - 1, Math.round(x)));
  const py = Math.max(0, Math.min(data.length / 4 / width - 1, Math.round(y)));
  const offset = (py * width + px) * 4;
  return data[offset] * 0.299 + data[offset + 1] * 0.587 + data[offset + 2] * 0.114;
}

/**
 * Finds the strongest circular edge around a user-selected approximate centre.
 * This is deliberately an assisted CV measurement, not a claim of fully
 * automatic object recognition. A physical reference in the same plane is
 * required to convert image pixels to millimetres.
 */
function detectInnerCircle(image: HTMLImageElement, centre: Point): { radius: number; confidence: number } | null {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, width, height);
  const data = context.getImageData(0, 0, width, height).data;
  const cx = centre.x * width;
  const cy = centre.y * height;
  const maxRadius = Math.min(cx, cy, width - cx, height - cy, Math.min(width, height) * 0.25);
  const minRadius = Math.max(8, maxRadius * 0.08);
  if (maxRadius <= minRadius) return null;

  const candidates: Array<{ radius: number; score: number }> = [];
  for (let radius = minRadius; radius <= maxRadius; radius += 1) {
    let score = 0;
    let samples = 0;
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 24) {
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const inside = luminance(data, width, cx + dx * (radius - 2), cy + dy * (radius - 2));
      const outside = luminance(data, width, cx + dx * (radius + 2), cy + dy * (radius + 2));
      score += Math.abs(outside - inside);
      samples += 1;
    }
    candidates.push({ radius, score: score / samples });
  }
  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];
  if (!best || best.score < 10) return null;
  return { radius: best.radius / scale, confidence: Math.min(1, best.score / 60) };
}

export function CameraRingScanner({ onMeasure }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoRef = useRef<HTMLImageElement>(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [centre, setCentre] = useState<Point | null>(null);
  const [radiusPx, setRadiusPx] = useState<number | null>(null);
  const [confidence, setConfidence] = useState(0);
  const [calibrationWidthPx, setCalibrationWidthPx] = useState(342);
  const [manualRadius, setManualRadius] = useState(false);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('ဤဖုန်း/Browser တွင် Camera API မရနိုင်ပါ။ HTTPS ဖြင့်ဖွင့်ထားကြောင်း စစ်ဆေးပါ။');
      return;
    }
    try {
      streamRef.current?.getTracks().forEach(track => track.stop());
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setActive(true);
      setPhotoUrl('');
      setCentre(null);
      setRadiusPx(null);
    } catch {
      setError('Camera ဖွင့်မရပါ။ Camera Permission ကို ခွင့်ပြုပြီး အခြား Camera အသုံးပြုနေသော App များကို ပိတ်ပါ။');
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(video, 0, 0);
    canvas.toBlob(blob => {
      if (!blob) return;
      setPhotoUrl(current => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(blob);
      });
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setActive(false);
      setCentre(null);
      setRadiusPx(null);
    }, 'image/jpeg', 0.95);
  };

  const scanAt = (event: MouseEvent<HTMLImageElement>) => {
    const image = event.currentTarget;
    const rect = image.getBoundingClientRect();
    const point = {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
    setCentre(point);
    const found = detectInnerCircle(image, point);
    if (found) {
      setRadiusPx(found.radius);
      setConfidence(found.confidence);
      setManualRadius(false);
    } else {
      setRadiusPx(null);
      setConfidence(0);
      setError('အတွင်းဝိုင်းအစွန်းကို အလိုအလျောက် မတွေ့ပါ။ အလင်းရောင်ပြောင်းပြီး ပြန်ရိုက်ပါ၊ သို့မဟုတ် အောက်ပါ Manual ချိန်ညှိမှုကို အသုံးပြုပါ။');
    }
  };

  const pixelsPerMm = scaleFromReference;\n  const scaleFromReference = calibrationWidthPx / 85.6;
  const diameterMm = radiusPx !== null && scaleFromReference > 0 ? radiusPx * 2 / scaleFromReference : null;

  return (
    <section className="rounded-xl border border-primary/30 bg-card p-4 space-y-3">
      <div>
        <h2 className="font-semibold text-primary">Camera Scan — လက်စွပ်တိုင်းတာရန်</h2>
        <p className="mt-1 text-xs text-muted-foreground">ကင်မရာဖြင့် ပုံဖမ်းပြီး အတွင်းဝိုင်းအစွန်းကို Computer Vision ဖြင့် ရှာဖွေပါမည်။</p>
      </div>

      {!photoUrl && (
        <div className="space-y-2">
          <video ref={videoRef} playsInline muted className={`w-full rounded-lg bg-black ${active ? 'block' : 'hidden'}`} />
          {!active && <div className="rounded-lg bg-muted p-5 text-center text-xs text-muted-foreground">လက်စွပ်ကို အလင်းကောင်းကောင်းရှိသော နေရာတွင် ပြားပြားတင်ပြီး အပေါ်မှ ရိုက်ပါ။</div>}
          <div className="flex gap-2">
            {!active ? (
              <button type="button" onClick={startCamera} className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground">Camera ဖွင့်မည်</button>
            ) : (
              <button type="button" onClick={capture} className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground">ဓာတ်ပုံရိုက်ပြီး Scan မည်</button>
            )}
          </div>
        </div>
      )}

      {photoUrl && (
        <div className="space-y-2">
          <p className="text-xs font-semibold">၁။ ဓာတ်ပုံပေါ်ရှိ လက်စွပ်အတွင်းဝိုင်း၏ အလယ်ဗဟိုကို တစ်ချက်နှိပ်ပါ</p>
          <div className="relative">
            <img ref={photoRef} src={photoUrl} alt="Captured ring for measurement" onClick={scanAt} className="w-full rounded-lg" />
            {centre && <div className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-red-500" style={{ left: `${centre.x * 100}%`, top: `${centre.y * 100}%` }} />}
            {centre && radiusPx !== null && <div className="pointer-events-none absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-500" style={{ width: `${(radiusPx * 2 / Math.max(1, (photoRef.current)?.naturalWidth || 1)) * 100}%`, left: `${centre.x * 100}%`, top: `${centre.y * 100}%` }} />}
          </div>
          <button type="button" onClick={startCamera} className="w-full rounded-lg border border-border py-2 text-xs">ဓာတ်ပုံပြန်ရိုက်မည်</button>
        </div>
      )}

      {photoUrl && (
        <div className="space-y-3 rounded-lg bg-muted/40 p-3">
          <p className="text-xs font-semibold">၂။ အရွယ်အစား Calibration</p>
          <p className="text-[11px] text-muted-foreground">လက်စွပ်နဲ့ တစ်ပြင်တည်းရှိသော Standard Bank Card (အကျယ် 85.6 mm) ကို ဓာတ်ပုံထဲတွင် ထည့်ရိုက်ပါ။ ပုံထဲက ကတ်အကျယ်ကို pixel ဖြင့်တိုင်းပြီး Slider တွင် ထည့်ပါ။ ကတ်နှင့်လက်စွပ်သည် တစ်ပြင်တည်းရှိရပါမည်။</p>
          <label className="block text-xs">ကတ်အကျယ် pixel: {calibrationWidthPx}px
            <input aria-label="Reference card width pixels" type="range" min="150" max="700" value={calibrationWidthPx} onChange={e => setCalibrationWidthPx(Number(e.target.value))} className="w-full" />
          </label>
          <p className="font-mono text-xs">Scale: {scaleFromReference.toFixed(3)} px/mm</p>
          <p className="text-[10px] text-muted-foreground">မှတ်ချက် — ပုံထဲက ကတ်အကျယ်ကို pixel နဲ့ ချိန်ရခြင်းဖြစ်ပြီး လက်ရှိအဆင့်မှာ အလိုအလျောက် marker ဖတ်ခြင်း မပါသေးပါ။</p>
          {centre && (
            <>
              <p className="text-xs font-semibold">၃။ အတွင်းဝိုင်း Scan ရလဒ်</p>
              {diameterMm !== null && !manualRadius ? (
                <div className="rounded-lg bg-background p-3">
                  <p className="text-2xl font-bold text-primary">{diameterMm.toFixed(2)} mm</p>
                  <p className="text-[10px] text-muted-foreground">အလိုအလျောက် edge detection · confidence {(confidence * 100).toFixed(0)}%</p>
                </div>
              ) : (
                <p className="text-xs text-amber-600">အတွင်းဝိုင်းကို အလိုအလျောက် မတွေ့နိုင်ပါ။ Manual ချိန်ညှိမှု လိုအပ်နိုင်သည်။</p>
              )}
              <button type="button" onClick={() => setManualRadius(true)} className="w-full rounded-lg border border-border py-2 text-xs">အတွင်းအချင်းကို ကိုယ်တိုင်ချိန်ညှိမည်</button>
              {manualRadius && (
                <label className="block text-xs">အတွင်းအချင်း pixel: {((radiusPx ?? 34) * 2).toFixed(0)} px
                  <input aria-label="Manual inner radius" type="range" min="10" max="300" value={radiusPx ?? 34} onChange={e => setRadiusPx(Number(e.target.value))} className="w-full" />
                </label>
              )}
              <button type="button" disabled={diameterMm === null || diameterMm < 8 || diameterMm > 35 || confidence < 0.15 && !manualRadius} onClick={() => diameterMm !== null && onMeasure(diameterMm)} className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40">ဤ Size ကို တွက်ချက်ရန်</button>
            </>
          )}
        </div>
      )}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <p className="text-[10px] text-muted-foreground">တိကျမှုကောင်းရန် ကွင်းကို ကင်မရာနဲ့ တစ်ပြင်တည်းထားပါ။ ကတ်ကိုလည်း ကွင်းနဲ့ တစ်ပြင်တည်းထားရပါမည်။ အလင်းပြန်မှု၊ အရိပ်၊ စောင်းနေမှုတို့ကြောင့် Scan မှားနိုင်သည်။ ဤစနစ်သည် အကူအညီပေးသော တိုင်းတာမှုဖြစ်ပြီး လက်တွေ့ Ring Mandrel ဖြင့် အတည်ပြုရန် လိုအပ်သည်။</p>
    </section>
  );
}

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { detectRingCalibration, RING_CALIBRATION_MARKER_SVG } from '@/lib/ringCalibration';
import { detectBankCardCalibration } from '@/lib/bankCardCalibration';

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

type ScanSource = HTMLImageElement | HTMLVideoElement | HTMLCanvasElement;

function sourceSize(source: ScanSource) {
  if (source instanceof HTMLVideoElement) return { width: source.videoWidth, height: source.videoHeight };
  if (source instanceof HTMLCanvasElement) return { width: source.width, height: source.height };
  return { width: source.naturalWidth, height: source.naturalHeight };
}

function detectInnerCircleFromData(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  scale: number,
  centre: Point,
): { radius: number; confidence: number } | null {
  const cx = centre.x * width;
  const cy = centre.y * height;
  const maxRadius = Math.min(cx, cy, width - cx, height - cy, Math.min(width, height) * 0.32);
  const minRadius = Math.max(6, maxRadius * 0.025);
  if (maxRadius <= minRadius) return null;

  const sampleCount = 96;
  const candidates: Array<{ radius: number; score: number; support: number }> = [];
  for (let radius = minRadius; radius <= maxRadius; radius += 1) {
    const gradients: number[] = [];
    for (let sample = 0; sample < sampleCount; sample += 1) {
      const angle = sample * Math.PI * 2 / sampleCount;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const inner = luminance(data, width, cx + dx * (radius - 2.5), cy + dy * (radius - 2.5));
      const outer = luminance(data, width, cx + dx * (radius + 2.5), cy + dy * (radius + 2.5));
      gradients.push(Math.abs(outer - inner));
    }
    const sorted = [...gradients].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length * 0.5)];
    const support = gradients.filter(value => value >= Math.max(12, median * 0.65)).length / sampleCount;
    const mean = gradients.reduce((sum, value) => sum + Math.min(value, 100), 0) / sampleCount;
    candidates.push({ radius, score: median * 0.55 + mean * 0.45, support });
  }
  const ranked = candidates.map((candidate, index) => {
    const window = candidates.slice(Math.max(0, index - 2), Math.min(candidates.length, index + 3));
    const smooth = window.reduce((sum, item) => sum + item.score, 0) / window.length;
    return { ...candidate, score: smooth * candidate.support };
  });

  // A real ring normally presents two approximately concentric boundaries:
  // the inner edge and the outer edge of the metal band. A lone circular
  // letter/logo edge is therefore not enough to accept a measurement.
  let bestPair: { innerRadius: number; score: number; innerSupport: number; outerSupport: number } | null = null;
  for (const inner of ranked) {
    if (inner.score < 7 || inner.support < 0.24) continue;
    for (const outer of ranked) {
      const ratio = outer.radius / inner.radius;
      if (ratio < 1.08 || ratio > 1.8 || outer.score < 5 || outer.support < 0.24) continue;
      const pairScore = Math.sqrt(inner.score * outer.score) *
        Math.min(inner.support, outer.support);
      if (!bestPair || pairScore > bestPair.score) {
        bestPair = {
          innerRadius: inner.radius,
          score: pairScore,
          innerSupport: inner.support,
          outerSupport: outer.support,
        };
      }
    }
  }
  if (!bestPair || bestPair.score < 5) return null;
  const support = Math.min(bestPair.innerSupport, bestPair.outerSupport);
  const confidence = Math.max(0, Math.min(1, ((support - 0.2) / 0.65) * Math.min(1, bestPair.score / 32)));
  if (confidence < 0.18) return null;
  return { radius: bestPair.innerRadius / scale, confidence };
}

function readScanImage(image: ScanSource): { data: Uint8ClampedArray; width: number; height: number; scale: number } | null {
  const dimensions = sourceSize(image);
  if (!dimensions.width || !dimensions.height) return null;
  const scale = Math.min(1, 1200 / Math.max(dimensions.width, dimensions.height));
  const width = Math.max(1, Math.round(dimensions.width * scale));
  const height = Math.max(1, Math.round(dimensions.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, width, height);
  return { data: context.getImageData(0, 0, width, height).data, width, height, scale };
}

function detectInnerCircle(image: ScanSource, centre: Point): { radius: number; confidence: number } | null {
  const scanImage = readScanImage(image);
  if (!scanImage) return null;
  return detectInnerCircleFromData(scanImage.data, scanImage.width, scanImage.height, scanImage.scale, centre);
}

function detectBestInnerCircle(image: ScanSource): { centre: Point; circle: { radius: number; confidence: number } } | null {
  // Read and downscale the source once. Reusing this pixel buffer for every
  // centre candidate avoids repeatedly allocating canvases and copying pixels.
  const scanImage = readScanImage(image);
  if (!scanImage) return null;

  let best: { centre: Point; circle: { radius: number; confidence: number } } | null = null;
  const positions = [0.24, 0.37, 0.5, 0.63, 0.76];
  for (const y of positions) {
    for (const x of positions) {
      const centre = { x, y };
      const circle = detectInnerCircleFromData(scanImage.data, scanImage.width, scanImage.height, scanImage.scale, centre);
      if (circle && (!best || circle.confidence > best.circle.confidence)) best = { centre, circle };
    }
  }
  return best && best.circle.confidence >= 0.32 ? best : null;
}

export function CameraRingScanner({ onMeasure }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoRef = useRef<HTMLImageElement>(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [centre, setCentre] = useState<Point>({ x: 0.5, y: 0.5 });
  const [radiusPx, setRadiusPx] = useState<number | null>(null);
  const [confidence, setConfidence] = useState(0);
  const [pixelsPerMm, setPixelsPerMm] = useState<number | null>(null);
  const [manualRadius, setManualRadius] = useState(false);
  const [markerBounds, setMarkerBounds] = useState<{ left: number; top: number; right: number; bottom: number } | null>(null);
  const [referenceStart, setReferenceStart] = useState<Point | null>(null);
  const [selectionMode, setSelectionMode] = useState<'ring' | 'reference'>('ring');
  const [guideDiameter, setGuideDiameter] = useState(144);
  const [liveCardFound, setLiveCardFound] = useState(false);
  const [liveRingFound, setLiveRingFound] = useState(false);
  const [liveDiameterMm, setLiveDiameterMm] = useState<number | null>(null);
  const [liveRingGeometry, setLiveRingGeometry] = useState<{ x: number; y: number; diameterPercent: number } | null>(null);
  const [liveCardBounds, setLiveCardBounds] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [captureCompared, setCaptureCompared] = useState(false);
  const [stableFrameCount, setStableFrameCount] = useState(0);
  const [autoCaptureStatus, setAutoCaptureStatus] = useState('လက်စွပ်နှင့် ဘဏ်ကတ်ကို ရှာဖွေနေသည်');
  const liveMeasurementRef = useRef<number | null>(null);
  // Freeze the live estimate at shutter time so post-capture analysis never
  // compares against a later frame or a previous scan session.
  const captureLiveMeasurementRef = useRef<number | null>(null);
  const stableFramesRef = useRef(0);
  const previousStableSampleRef = useRef<{ ringX: number; ringY: number; ringDiameter: number; cardLeft: number; cardTop: number; cardWidth: number; cardHeight: number; diameterMm: number } | null>(null);
  const autoCaptureTriggeredRef = useRef(false);
  const captureRef = useRef<() => void>(() => {});

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let lastScan = 0;
    let cancelled = false;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const scan = (time: number) => {
      if (cancelled) return;
      const video = videoRef.current;
      if (time - lastScan >= 500 && video && video.readyState >= 2 && context) {
        lastScan = time;
        try {
          // Preserve camera aspect ratio; stretching the frame corrupts circle geometry.
          const frameHeight = Math.max(1, Math.round(canvas.width * video.videoHeight / video.videoWidth));
          if (canvas.height !== frameHeight) canvas.height = frameHeight;
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
          const card = detectBankCardCalibration(imageData);
          const ring = detectBestInnerCircle(canvas);
          setLiveCardFound(Boolean(card));
          setLiveRingFound(Boolean(ring));
          const cardBounds = card ? { left: card.cardBounds.left / canvas.width * 100, top: card.cardBounds.top / canvas.height * 100, width: (card.cardBounds.right - card.cardBounds.left) / canvas.width * 100, height: (card.cardBounds.bottom - card.cardBounds.top) / canvas.height * 100 } : null;
          const ringGeometry = ring ? { x: ring.centre.x * 100, y: ring.centre.y * 100, diameterPercent: ring.circle.radius * 2 / canvas.width * 100 } : null;
          setLiveCardBounds(cardBounds);
          setLiveRingGeometry(ringGeometry);
          const liveMm = card && ring ? ring.circle.radius * 2 / card.pixelsPerMm : null;
          liveMeasurementRef.current = liveMm && liveMm >= 8 && liveMm <= 35 ? liveMm : null;
          setLiveDiameterMm(liveMeasurementRef.current);

          // Require both targets to remain in a similar position/scale across
          // consecutive frames. Small hand tremors are tolerated; large jumps reset.
          if (card && ring && cardBounds && ringGeometry && liveMeasurementRef.current !== null && card.confidence >= 0.45 && ring.circle.confidence >= 0.28 && !autoCaptureTriggeredRef.current) {
            const sample = { ringX: ringGeometry.x, ringY: ringGeometry.y, ringDiameter: ringGeometry.diameterPercent, cardLeft: cardBounds.left, cardTop: cardBounds.top, cardWidth: cardBounds.width, cardHeight: cardBounds.height, diameterMm: liveMeasurementRef.current };
            const previous = previousStableSampleRef.current;
            const stable = previous !== null && Math.abs(sample.ringX - previous.ringX) <= 4 && Math.abs(sample.ringY - previous.ringY) <= 4 && Math.abs(sample.ringDiameter - previous.ringDiameter) <= Math.max(1.5, previous.ringDiameter * 0.05) && Math.abs(sample.cardLeft - previous.cardLeft) <= 3 && Math.abs(sample.cardTop - previous.cardTop) <= 3 && Math.abs(sample.cardWidth - previous.cardWidth) <= Math.max(2, previous.cardWidth * 0.05) && Math.abs(sample.cardHeight - previous.cardHeight) <= Math.max(2, previous.cardHeight * 0.05) && Math.abs(sample.diameterMm - previous.diameterMm) <= 0.5;
            stableFramesRef.current = stable ? stableFramesRef.current + 1 : 1;
            previousStableSampleRef.current = sample;
            setStableFrameCount(stableFramesRef.current);
            setAutoCaptureStatus(stableFramesRef.current >= 5 ? 'တိုင်းတာချက် တည်ငြိမ်ပါပြီ။ အလိုအလျောက် ဓာတ်ပုံရိုက်နေသည်…' : `နှစ်ခုလုံးတွေ့ရှိပါပြီ · တည်ငြိမ်မှု ${stableFramesRef.current}/5`);
            if (stableFramesRef.current >= 5) {
              autoCaptureTriggeredRef.current = true;
              captureRef.current();
            }
          } else {
            stableFramesRef.current = 0;
            previousStableSampleRef.current = null;
            setStableFrameCount(0);
            setAutoCaptureStatus(!card ? 'ဘဏ်ကတ်ကို အပြည့်မြင်ရအောင် ချိန်ပါ' : !ring ? 'လက်စွပ်အတွင်းဝိုင်းကို ရှာဖွေနေသည်' : 'အလင်းရောင်နှင့် တည့်မတ်မှုကို ချိန်နေသည်');
          }
        } catch {
          setLiveCardFound(false);
          setLiveRingFound(false);
          setLiveCardBounds(null);
          setLiveRingGeometry(null);
          liveMeasurementRef.current = null;
          setLiveDiameterMm(null);
          stableFramesRef.current = 0;
          previousStableSampleRef.current = null;
          setStableFrameCount(0);
          setAutoCaptureStatus('ပုံရိပ်ကို ဖတ်မရပါ။ ပြန်ချိန်ပါ');
        }
      }
      frame = requestAnimationFrame(scan);
    };
    frame = requestAnimationFrame(scan);
    return () => { cancelled = true; cancelAnimationFrame(frame); };
  }, [active]);

  const startCamera = async () => {
    setError('');
    // A new scan is a new measurement session: clear every result/ref that
    // could otherwise leak into the next capture.
    liveMeasurementRef.current = null;
    captureLiveMeasurementRef.current = null;
    stableFramesRef.current = 0;
    previousStableSampleRef.current = null;
    autoCaptureTriggeredRef.current = false;
    setLiveCardFound(false);
    setLiveRingFound(false);
    setLiveDiameterMm(null);
    setLiveRingGeometry(null);
    setLiveCardBounds(null);
    setCaptureCompared(false);
    setStableFrameCount(0);
    setAutoCaptureStatus('လက်စွပ်နှင့် ဘဏ်ကတ်ကို ရှာဖွေနေသည်');
    setRadiusPx(null);
    setPixelsPerMm(null);
    setConfidence(0);
    setManualRadius(false);
    setMarkerBounds(null);
    setReferenceStart(null);
    setSelectionMode('ring');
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
      setCentre({ x: 0.5, y: 0.5 });
      setRadiusPx(null);
      setPixelsPerMm(null);
      setManualRadius(false);
      setMarkerBounds(null);
      setReferenceStart(null);
      setSelectionMode('ring');
      stableFramesRef.current = 0;
      previousStableSampleRef.current = null;
      autoCaptureTriggeredRef.current = false;
      liveMeasurementRef.current = null;
      captureLiveMeasurementRef.current = null;
      setStableFrameCount(0);
      setAutoCaptureStatus('လက်စွပ်နှင့် ဘဏ်ကတ်ကို ရှာဖွေနေသည်');
    } catch {
      setError('Camera ဖွင့်မရပါ။ Camera Permission ကို ခွင့်ပြုပြီး အခြား Camera အသုံးပြုနေသော App များကို ပိတ်ပါ။');
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    captureLiveMeasurementRef.current = liveMeasurementRef.current;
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
      setRadiusPx(null);
      setPixelsPerMm(null);
      setManualRadius(false);
      setMarkerBounds(null);
      setReferenceStart(null);
    }, 'image/jpeg', 0.96);
  };

  captureRef.current = capture;

  const analyzeImage = (image: HTMLImageElement, point: Point) => {
    const scale = Math.min(1, 1000 / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      setError('ဓာတ်ပုံကို ဖတ်မရပါ။ ပြန်ရိုက်ပါ။');
      return;
    }
    context.drawImage(image, 0, 0, width, height);
    const imageData = context.getImageData(0, 0, width, height);
    const markerCalibration = detectRingCalibration(imageData);
    const cardCalibration = markerCalibration ? null : detectBankCardCalibration(imageData);
    const calibration = markerCalibration ?? cardCalibration;
    if (calibration) {
      const originalPixelsPerMm = calibration.pixelsPerMm / scale;
      setPixelsPerMm(originalPixelsPerMm);
      const bounds = markerCalibration ? markerCalibration.markerBounds : cardCalibration!.cardBounds;
      setMarkerBounds({
        left: bounds.left / width * 100,
        top: bounds.top / height * 100,
        right: bounds.right / width * 100,
        bottom: bounds.bottom / height * 100,
      });
    } else {
      setMarkerBounds(null);
    }
    const found = detectInnerCircle(image, point);
    if (found) {
      setRadiusPx(found.radius);
      setConfidence(found.confidence * (calibration?.confidence ?? 0.75));
      setManualRadius(false);
      setError(calibration ? (markerCalibration ? 'Calibration Marker ကို အလိုအလျောက်သိရှိပြီး Scale ချိန်ပြီးပါပြီ။' : 'ဘဏ်ကတ်ကို အလိုအလျောက်သိရှိပြီး Scale ချိန်ပြီးပါပြီ။') : pixelsPerMm !== null ? '' : 'လက်စွပ်အဝိုင်းကို တွေ့ရှိပါပြီ။ ဘဏ်ကတ်ကို ပုံထဲတွင် အပြည့်မြင်ရအောင် လက်စွပ်နှင့် တစ်ပြင်တည်းထားပြီး ပြန် Scan လုပ်ပါ။');
      if (calibration && captureLiveMeasurementRef.current !== null) {
        const capturedMm = found.radius * 2 / (calibration.pixelsPerMm / scale);
        const delta = Math.abs(capturedMm - captureLiveMeasurementRef.current);
        setCaptureCompared(true);
        if (delta > 0.6) setError(`Live နှင့် ဓာတ်ပုံတိုင်းတာချက် ${delta.toFixed(2)} mm ကွာနေပါသည်။ တည့်တည့်ပြန်ရိုက်ပါ။`);
        else setError(`Live နှင့် ဓာတ်ပုံတိုင်းတာချက် ကိုက်ညီပါသည် (ကွာဟချက် ${delta.toFixed(2)} mm)။`);
      }
    } else {
      setRadiusPx(null);
      setConfidence(0);
      setError('လက်စွပ်အတွင်းဝိုင်းကို မတွေ့သေးပါ။ အလင်းရောင်ကောင်းသောနေရာတွင် ရိုက်ပြီး အတွင်းအဝိုင်းအလယ်ကို ထပ်နှိပ်ပါ။');
    }
  };

  const scanAt = (event: MouseEvent<HTMLImageElement>) => {
    const image = event.currentTarget;
    const rect = image.getBoundingClientRect();
    const point = {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
    if (selectionMode === 'reference' && pixelsPerMm === null && markerBounds === null) {
      if (!referenceStart) {
        setReferenceStart(point);
        setError('ဘဏ်ကတ်၏ ဆန့်ကျင်ဘက်အစွန်းကို ဒုတိယအကြိမ် နှိပ်ပါ (ကတ်အလျား 85.6 mm)။');
        return;
      }
      const dx = (point.x - referenceStart.x) * image.naturalWidth;
      const dy = (point.y - referenceStart.y) * image.naturalHeight;
      const distance = Math.hypot(dx, dy);
      if (distance < 30) {
        setReferenceStart(point);
        setError('အမှတ်နှစ်ခု အလွန်နီးနေပါသည်။ ဘဏ်ကတ်အလျားတစ်လျှောက် အစွန်းနှစ်ဖက်ကို ရွေးပါ။');
        return;
      }
      setPixelsPerMm(distance / 85.6);
      setReferenceStart(null);
      setSelectionMode('ring');
      setError('Scale ချိန်ပြီးပါပြီ။ လက်စွပ်အတွင်းဝိုင်းအလယ်ကို နှိပ်ပြီး အနားသတ်ကို စစ်ဆေးပါ။');
      return;
    }
    setCentre(point);
    analyzeImage(image, point);
  };

  const autoScan = () => {
    const image = photoRef.current;
    if (!image?.complete || !image.naturalWidth) return;
    const automaticRing = detectBestInnerCircle(image);
    if (!automaticRing) {
      setError('အလိုအလျောက် လက်စွပ်အတွင်းဝိုင်းကို ယုံကြည်စိတ်ချစွာ မတွေ့ပါ။ အတွင်းဝိုင်းအလယ်ကို ကိုယ်တိုင်နှိပ်ရွေးပါ။');
      return;
    }
    setCentre(automaticRing.centre);
    analyzeImage(image, automaticRing.centre);
  };

  const diameterMm = radiusPx !== null && pixelsPerMm !== null && pixelsPerMm > 0 ? radiusPx * 2 / pixelsPerMm : null;
  const markerDownload = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(RING_CALIBRATION_MARKER_SVG)}`;

  return (
    <section className="rounded-xl border border-primary/30 bg-card p-4 space-y-3">
      <div>
        <h2 className="font-semibold text-primary">Camera Scan — Marker မလိုသော Ring Scanner</h2>
        <p className="mt-1 text-xs text-muted-foreground">ကင်မရာက လက်စွပ်အတွင်းဝိုင်း၊ ဘဏ်ကတ်နှင့် Calibration Marker ကို အလိုအလျောက်ရှာဖွေပါမည်။ ကတ်ကို ပုံထဲတွင် အပြည့်မြင်ရပြီး လက်စွပ်နှင့် တစ်ပြင်တည်းရှိရပါမည်။</p>
      </div>

      <details className="rounded-lg bg-muted/40 p-3">
        <summary className="cursor-pointer text-xs font-semibold">အပိုရွေးချယ်စရာ — Printed Marker Calibration</summary>
        <div className="mt-2 space-y-2">
          <a href={markerDownload} download="goldsmith-ring-calibration-36mm.svg" className="block w-full rounded-lg border border-primary py-2 text-center text-xs font-semibold text-primary">36 mm Calibration Marker ဒေါင်းလုဒ်</a>
          <p className="text-[10px] text-muted-foreground">ပရင့်ထုတ်ရန် မလိုအပ်ပါ။ ပုံမှန်ဘဏ်ကတ်အလျား 85.6 mm ကို Reference အဖြစ်သုံးနိုင်သည်။ Marker ကို ပိုမိုနှစ်သက်သူများအတွက်သာ ထားရှိသည်။</p>
          <div className="flex justify-center rounded bg-white p-2">
            <svg viewBox="0 0 40 40" width="72" height="72" aria-label="36 millimetre calibration marker">
              <rect width="40" height="40" fill="white" />
              <rect x="2" y="2" width="36" height="36" fill="none" stroke="black" strokeWidth="3" />
              <rect x="16" y="16" width="8" height="8" fill="black" />
            </svg>
          </div>
        </div>
      </details>

      {!photoUrl && (
        <div className="space-y-2">
          <div className={`relative ${active ? 'block' : 'hidden'}`}>
            <video ref={videoRef} playsInline muted className="w-full rounded-lg bg-black" />
            {active && (
              <div className="pointer-events-none absolute inset-0">
                {liveCardBounds && <div className="absolute border-2 border-sky-400" style={{ left: liveCardBounds.left + "%", top: liveCardBounds.top + "%", width: liveCardBounds.width + "%", height: liveCardBounds.height + "%" }} />}
                {liveRingGeometry ? (
                  <div className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-emerald-400 shadow-[0_0_0_2px_rgba(0,0,0,0.35)]" style={{ left: liveRingGeometry.x + "%", top: liveRingGeometry.y + "%", width: liveRingGeometry.diameterPercent + "%" }} />
                ) : (
                  <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-amber-300/90" style={{ width: guideDiameter, height: guideDiameter }} />
                )}
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/70 px-2 py-1 text-[10px] text-white">{liveRingGeometry ? "လက်စွပ်အတွင်းဝိုင်းကို တွေ့ရှိပြီး လိုက်ချိန်ထားသည်" : "လက်စွပ်နှင့် ကတ်ကို တစ်ပြင်တည်းထားပါ"}</span>
              </div>
            )}
          </div>
          {!active && <div className="rounded-lg bg-muted p-5 text-center text-xs text-muted-foreground">လက်စွပ်အလယ်ဗဟိုကို Camera အလယ်တွင်ထားပါ။ Calibration Marker ကို ဘေးတွင် တစ်ပြင်တည်းထားပါ။</div>}
          {active && <div className="space-y-2 rounded-lg border border-primary p-2"><p className="text-center text-[11px] text-primary">Live Auto Detection · 0.5 စက္ကန့်တိုင်း စစ်ဆေးနေသည်</p><p className="text-center text-xs font-semibold" role="status">{autoCaptureStatus}</p><div className="grid grid-cols-2 gap-2 text-center text-[10px]"><p className={liveCardFound ? 'rounded bg-emerald-500/10 p-2 text-emerald-700' : 'rounded bg-amber-500/10 p-2 text-amber-700'}>ဘဏ်ကတ် {liveCardFound ? 'တွေ့ရှိ' : 'ရှာဖွေနေ'}</p><p className={liveRingFound ? 'rounded bg-emerald-500/10 p-2 text-emerald-700' : 'rounded bg-amber-500/10 p-2 text-amber-700'}>လက်စွပ်ဝိုင်း {liveRingFound ? 'တွေ့ရှိ' : 'ရှာဖွေနေ'}</p></div>{liveDiameterMm !== null && <p className="text-center text-sm font-bold text-emerald-700">Live ခန့်မှန်းချက် · {liveDiameterMm.toFixed(2)} mm</p>}<p className="text-center text-[10px] text-muted-foreground">လက်တုန်မှုအနည်းငယ်ကို ခံနိုင်ရန် ဆက်တိုက် ၅ ကြိမ် တည်ငြိမ်မှ အလိုအလျောက်ပုံရိုက်ပါမည်။ {stableFrameCount}/5</p><label className="block text-[10px] text-muted-foreground">Live Guide အရွယ်အစား · {guideDiameter}px<input aria-label="Live ring guide size" type="range" min="80" max="280" step="2" value={guideDiameter} onChange={event => setGuideDiameter(Number(event.target.value))} className="w-full" /></label></div>}
          <div className="flex gap-2">
            {!active ? (
              <button type="button" onClick={startCamera} className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground">Camera ဖွင့်မည်</button>
            ) : (
              <button type="button" onClick={capture} className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground">ယခု ကိုယ်တိုင်ရိုက်မည်</button>
            )}
          </div>
        </div>
      )}

      {photoUrl && (
        <div className="space-y-2">
          <p className="text-xs font-semibold">Auto Scan က ဘဏ်ကတ် Scale နဲ့ လက်စွပ်အတွင်းဝိုင်းကို အရင်ရှာပါမယ်။ မတွေ့ပါက အောက်ပါ Manual ခလုတ်များကို အသုံးပြုနိုင်ပါတယ်။</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={selectionMode === 'ring'} onClick={() => { setSelectionMode('ring'); setReferenceStart(null); setError('လက်စွပ်အတွင်းဝိုင်းအလယ်ကို နှိပ်ပါ။'); }} className={`min-h-12 touch-manipulation rounded-lg border px-2 py-3 text-xs font-semibold transition-colors ${selectionMode === 'ring' ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>လက်စွပ်အဝိုင်းရွေးရန်</button>
            <button type="button" aria-pressed={selectionMode === 'reference'} onClick={() => { setSelectionMode('reference'); setReferenceStart(null); setError('Scale ချိန်ရန် ဘဏ်ကတ်၏ အရှည်ဘက်အစွန်းတစ်ဖက်ကို ပုံပေါ်တွင် နှိပ်ပါ။'); }} className={`min-h-12 touch-manipulation rounded-lg border px-2 py-3 text-xs font-semibold transition-colors ${selectionMode === 'reference' ? 'border-primary bg-primary/10 text-primary' : 'border-border'}`}>ဘဏ်ကတ် Scale ချိန်ရန်</button>
          </div>
          {selectionMode === 'reference' && pixelsPerMm === null && markerBounds === null && <p className="rounded-lg border border-primary/40 bg-primary/5 p-3 text-xs leading-relaxed text-primary" role="status">{referenceStart ? 'ကတ်အရှည်ဘက်၏ ဆန့်ကျင်ဘက်အစွန်းကို ဒုတိယအကြိမ် နှိပ်ပါ။' : 'Scale ချိန်ရန် ရွေးထားပါပြီ။ ယခု ဓာတ်ပုံထဲရှိ ဘဏ်ကတ်အရှည်ဘက် အစွန်းနှစ်ဖက်ကို တစ်ဖက်စီနှိပ်ပါ။'}</p>}
          <div className="relative">
            <img ref={photoRef} src={photoUrl} alt="Captured ring and calibration marker" onLoad={autoScan} onClick={scanAt} className="w-full touch-manipulation rounded-lg" />
            {markerBounds && <div className="pointer-events-none absolute border-2 border-sky-500" style={{ left: `${markerBounds.left}%`, top: `${markerBounds.top}%`, width: `${markerBounds.right - markerBounds.left}%`, height: `${markerBounds.bottom - markerBounds.top}%` }} />}
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-amber-500" />
            {centre && radiusPx !== null && <div className="pointer-events-none absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-500" style={{ width: `${(radiusPx * 2 / Math.max(1, photoRef.current?.naturalWidth || 1)) * 100}%`, left: `${centre.x * 100}%`, top: `${centre.y * 100}%` }} />}
          </div>
          <button type="button" onClick={startCamera} className="w-full rounded-lg border border-border py-2 text-xs">ဓာတ်ပုံပြန်ရိုက်မည်</button>
        </div>
      )}

      {photoUrl && (
        <div className="space-y-3 rounded-lg bg-muted/40 p-3">
          {pixelsPerMm !== null ? (
            <p className="text-xs text-emerald-700">{markerBounds ? 'ဘဏ်ကတ် သို့မဟုတ် Calibration Marker ကို အလိုအလျောက်ဖတ်ပြီးပါပြီ' : 'Reference Scale ချိန်ပြီးပါပြီ'} · {pixelsPerMm.toFixed(2)} px/mm</p>
          ) : (
            <p className="text-xs text-amber-700">အဝိုင်းကို ရှာဖွေပြနိုင်သော်လည်း mm အရွယ်အစားတွက်ရန် ဘဏ်ကတ် Reference သို့မဟုတ် Calibration လိုအပ်ပါသည်။</p>
          )}
          {captureCompared && <p role="status" className="rounded border border-primary/30 p-2 text-xs">Live Preview နှင့် Capture ရလဒ်ကို နှိုင်းယှဉ်ပြီးပါပြီ။ ကွာဟချက်များပါက ပြန်ရိုက်ရန်လိုအပ်သည်။</p>}
          {diameterMm !== null ? (
            <div className="rounded-lg bg-background p-3">
              <p className="text-2xl font-bold text-primary">{diameterMm.toFixed(2)} mm</p>
              <p className="text-[10px] text-muted-foreground">Inner diameter · edge confidence {(confidence * 100).toFixed(0)}%</p>
            </div>
          ) : (
            <p className="text-xs text-amber-600">အတည်ပြုနိုင်သော တိုင်းတာမှု မရသေးပါ။ Marker နှင့် လက်စွပ်ကို တစ်ပြင်တည်းထားပြီး ပြန် Scan လုပ်ပါ။</p>
          )}
          <button type="button" onClick={() => setManualRadius(true)} disabled={pixelsPerMm === null} className="w-full rounded-lg border border-border py-2 text-xs disabled:opacity-40">အတွင်းအချင်းကို ကိုယ်တိုင်ချိန်ညှိမည်</button>
          {manualRadius && pixelsPerMm !== null && (
            <label className="block text-xs">အတွင်းအချင်း pixel: {((radiusPx ?? 34) * 2).toFixed(0)} px
              <input aria-label="Manual inner radius" type="range" min="6" max="800" value={radiusPx ?? 34} onChange={e => setRadiusPx(Number(e.target.value))} className="w-full" />
            </label>
          )}
          <button type="button" disabled={diameterMm === null || diameterMm < 8 || diameterMm > 35 || confidence < 0.25 && !manualRadius} onClick={() => diameterMm !== null && onMeasure(diameterMm)} className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-40">ဤ Size ကို တွက်ချက်ရန်</button>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <p className="text-[10px] text-muted-foreground">လက်စွပ်နှင့် Reference ကတ်/Marker ကို တစ်ပြင်တည်းထားပါ။ Camera ကို အပေါ်မှ တည့်တည့်ထားပါ။ Reference မပါဘဲ ပုံသဏ္ဌာန်ကို ရှာနိုင်သော်လည်း တကယ့် mm အရွယ်အစားကို မတွက်နိုင်ပါ။ Scan ရလဒ်ကို လက်တွေ့ Ring Mandrel ဖြင့် အတည်ပြုပါ။</p>
    </section>
  );
}

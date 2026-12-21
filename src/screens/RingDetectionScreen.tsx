import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import { Camera, ScanSearch, RefreshCw, Cloud, WifiOff, Ruler, RotateCcw } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { detectRingCloud, type RingCloudPrediction } from "@/lib/ringDetectionCloud";
import { segmentRingCloud, type RingSegmentationPrediction } from "@/lib/ringSegmentationCloud";
import { ArCoreDiagnostics, type ArCoreDiagnosticResult, type ArCoreDepthFrameEvent } from "@/lib/arCoreDiagnostics";
import { getClosestMyanmarRingSize, getMyanmarRingSizeTable } from "@/lib/ringSizing";
import { RingDepthMedianFilter } from "@/lib/ringDepthAssociation";
import { findInnerCircleCandidate, type InnerCircleCandidate } from "@/lib/innerCircleCandidate";


type DisplayBox = RingCloudPrediction & { imageX: number; imageY: number; imageWidth: number; imageHeight: number; arDepthMm?: number | null; arDepthValidPercent?: number };
type ImagePoint = { x: number; y: number };
type MeasureMode = "calibration" | "inner" | "";
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const DEFAULT_REFERENCE_MM = 85.6;

function mapToOriginalImage(p: RingCloudPrediction, imageWidth: number, imageHeight: number): DisplayBox {
  const left = clamp((p.x - p.width / 2) / imageWidth);
  const top = clamp((p.y - p.height / 2) / imageHeight);
  const right = clamp((p.x + p.width / 2) / imageWidth);
  const bottom = clamp((p.y + p.height / 2) / imageHeight);
  return { ...p, imageX: left, imageY: top, imageWidth: Math.max(0, right - left), imageHeight: Math.max(0, bottom - top) };
}

function distance(a: ImagePoint, b: ImagePoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function samplePolygonUniformly(points: ImagePoint[], count = 48): ImagePoint[] {
  if (points.length < 3 || count < 12) return [];
  const edges = points.map((point, index) => ({ a: point, b: points[(index + 1) % points.length] }));
  const lengths = edges.map(({ a, b }) => distance(a, b));
  const perimeter = lengths.reduce((sum, value) => sum + value, 0);
  if (!Number.isFinite(perimeter) || perimeter < 12) return [];
  return Array.from({ length: count }, (_, sampleIndex) => {
    const target = perimeter * sampleIndex / count;
    let traversed = 0;
    for (let edgeIndex = 0; edgeIndex < edges.length; edgeIndex += 1) {
      const edgeLength = lengths[edgeIndex];
      if (target <= traversed + edgeLength || edgeIndex === edges.length - 1) {
        const t = edgeLength > 0 ? Math.max(0, Math.min(1, (target - traversed) / edgeLength)) : 0;
        return {
          x: edges[edgeIndex].a.x + (edges[edgeIndex].b.x - edges[edgeIndex].a.x) * t,
          y: edges[edgeIndex].a.y + (edges[edgeIndex].b.y - edges[edgeIndex].a.y) * t,
        };
      }
      traversed += edgeLength;
    }
    return points[0];
  });
}

export function RingDetectionScreen() {
  const imageRef = useRef<HTMLImageElement>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveInferenceBusyRef = useRef(false);
  const depthFiltersRef = useRef<Map<number, RingDepthMedianFilter>>(new Map());
  const liveArCoreCloudRef = useRef(false);
  const autoMeasureHandlerRef = useRef<() => void>(() => undefined);
  const [liveAiRunning, setLiveAiRunning] = useState(false);
  const [liveAiDetections, setLiveAiDetections] = useState<DisplayBox[]>([]);
  const [liveAiInferenceMs, setLiveAiInferenceMs] = useState<number | null>(null);
  const [liveAiMessage, setLiveAiMessage] = useState("");
  const [latestArCoreFrame, setLatestArCoreFrame] = useState<{ file: File; frameId: string; width: number; height: number; capturedAtMs: number } | null>(null);
  const [autoMeasureBusy, setAutoMeasureBusy] = useState(false);
  const [autoMeasureResults, setAutoMeasureResults] = useState<Array<{ ring: number; confidence: number; status: string; diameterMm: number | null; majorDiameterMm?: number | null; minorDiameterMm?: number | null; axisRatio?: number; validPointPercent?: number; size: number | null; note?: string }>>([]);
  const [previewUrl, setPreviewUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageReady, setImageReady] = useState(false);
  const [detections, setDetections] = useState<DisplayBox[]>([]);
  const [innerCircleCandidate, setInnerCircleCandidate] = useState<InnerCircleCandidate | null>(null);
  const [segmentationPredictions, setSegmentationPredictions] = useState<RingSegmentationPrediction[]>([]);
  const [segmentationBusy, setSegmentationBusy] = useState(false);
  const [segmentationMessage, setSegmentationMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confidence, setConfidence] = useState(0.5);
  const confidenceRef = useRef(confidence);
  const [message, setMessage] = useState("");
  const [inferenceMs, setInferenceMs] = useState<number | null>(null);
  const [depthCheck, setDepthCheck] = useState<ArCoreDiagnosticResult | null>(null);
  const [depthBusy, setDepthBusy] = useState(false);
  const [depthMessage, setDepthMessage] = useState("");
  const [liveDepthBusy, setLiveDepthBusy] = useState(false);
  const [liveDepthRunning, setLiveDepthRunning] = useState(false);
  const [liveDepthFrame, setLiveDepthFrame] = useState<ArCoreDepthFrameEvent | null>(null);
  const [cloudUploadStatus, setCloudUploadStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [cloudReportId, setCloudReportId] = useState("");
  const [cloudReportUrl, setCloudReportUrl] = useState("");
  const depthReportApi = "https://depth-test-api.minthitsaraung06.workers.dev/submit";
  const [referenceMm, setReferenceMm] = useState(String(DEFAULT_REFERENCE_MM));
  const [measureMode, setMeasureMode] = useState<MeasureMode>("");
  const [calibrationPoints, setCalibrationPoints] = useState<ImagePoint[]>([]);
  const [innerPoints, setInnerPoints] = useState<ImagePoint[]>([]);
  const [pixelsPerMm, setPixelsPerMm] = useState(0);
  const [diameterMm, setDiameterMm] = useState<number | null>(null);
  const [diameterAxes, setDiameterAxes] = useState<{ horizontal: number; vertical: number; differencePercent: number } | null>(null);
  const [caliperMm, setCaliperMm] = useState("");
  const caliperValue = Number(caliperMm);
  const caliperValid = caliperMm.trim() !== "" && Number.isFinite(caliperValue) && caliperValue >= 10 && caliperValue <= 30;
  const caliperErrorMm = diameterMm !== null && caliperValid ? diameterMm - caliperValue : null;
  const caliperErrorPercent = caliperErrorMm !== null && caliperValid && caliperValue > 0 ? Math.abs(caliperErrorMm) / caliperValue * 100 : null;
  const [ringCloudStatus, setRingCloudStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [ringCloudReportId, setRingCloudReportId] = useState("");
  const [ringCloudReportUrl, setRingCloudReportUrl] = useState("");
  const apiUrl = import.meta.env.VITE_RING_DETECTION_API_URL?.trim() || "https://ring-detection-api.minthitsaraung06.workers.dev/detect";
  const apiConfigured = Boolean(apiUrl);
  const sizeTable = getMyanmarRingSizeTable();
  const closestSize = diameterMm === null ? null : getClosestMyanmarRingSize(diameterMm);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  useEffect(() => () => { liveStreamRef.current?.getTracks().forEach((track) => track.stop()); }, []);
  useEffect(() => { confidenceRef.current = confidence; }, [confidence]);

  const stopLiveAiCamera = () => {
    liveArCoreCloudRef.current = false;
    if (Capacitor.isNativePlatform()) void ArCoreDiagnostics.stopLiveDepthTest();
    setLiveAiRunning(false);
    liveStreamRef.current?.getTracks().forEach((track) => track.stop());
    liveStreamRef.current = null;
    if (liveVideoRef.current) liveVideoRef.current.srcObject = null;
    setLiveAiDetections([]);
    setLatestArCoreFrame(null);
    setAutoMeasureResults([]);
    depthFiltersRef.current.clear();
    if (Capacitor.isNativePlatform()) void ArCoreDiagnostics.updateRingDetections([], "").catch(() => undefined);
    setLiveAiMessage("Live Cloud AI Camera ပိတ်ထားသည်။");
  };

  const startLiveAiCamera = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        liveArCoreCloudRef.current = true;
        setLiveAiDetections([]);
        setLatestArCoreFrame(null);
        setAutoMeasureResults([]);
        depthFiltersRef.current.clear();
        const result = await ArCoreDiagnostics.startLiveDepthTest();
        setLiveDepthRunning(true);
        setLiveAiRunning(true);
        setLiveAiMessage("ARCore Frame တစ်ခုတည်းမှ Camera Image + Depth ကို Cloud AI သို့ပို့ပြီး AI Result နှင့်အတူ Cloud D1 တွင် သိမ်းဆည်းမည်။ 1.8 စက္ကန့်ခြားစီ စမ်းသပ် Snapshot တင်မည်။");
        setDepthMessage(result.message);
      } catch (error) {
        liveArCoreCloudRef.current = false;
        setLiveAiRunning(false);
        setLiveAiMessage(error instanceof Error ? error.message : "ARCore Cloud AI Camera မစတင်နိုင်ပါ။");
      }
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) { setLiveAiMessage("ဤ Android WebView တွင် Camera API မရနိုင်ပါ။ HTTPS / Camera permission ကို စစ်ပါ။"); return; }
    try {
      if (liveDepthRunning) await stopLiveDepthTest();
      setLiveAiDetections([]);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      liveStreamRef.current = stream;
      if (!liveVideoRef.current) throw new Error("Camera Preview element မရရှိပါ။");
      liveVideoRef.current.srcObject = stream;
      await liveVideoRef.current.play();
      setLiveAiRunning(true);
      setLiveAiMessage("Live Camera ဖွင့်ပြီးပါပြီ။ Cloud AI ကို 1.8 စက္ကန့်ခြားစီ frame ပို့စစ်နေသည်။");
    } catch (error) {
      liveStreamRef.current?.getTracks().forEach((track) => track.stop());
      liveStreamRef.current = null;
      setLiveAiRunning(false);
      setLiveAiMessage(error instanceof Error ? error.message : "Live Camera ဖွင့်မရပါ။ Permission ကိုစစ်ပါ။");
    }
  };

  useEffect(() => {
    if (!liveAiRunning) return;
    const interval = window.setInterval(async () => {
      const video = liveVideoRef.current;
      if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight || liveInferenceBusyRef.current) return;
      liveInferenceBusyRef.current = true;
      try {
        const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Camera frame canvas မရရှိပါ။");
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Camera frame JPEG ပြောင်းမရပါ။")), "image/jpeg", 0.72));
        const frameFile = new File([blob], `live-ring-${Date.now()}.jpg`, { type: "image/jpeg" });
        const result = await detectRingCloud(frameFile, confidence);
        const mapped = result.predictions.filter((p) => (p.class || "Ring").toLowerCase() === "ring").map((p) => mapToOriginalImage(p, canvas.width, canvas.height));
        setLiveAiDetections(mapped);
        setLiveAiInferenceMs(typeof result.time === "number" ? result.time * 1000 : null);
        setLiveAiMessage(mapped.length ? `Cloud AI က Live frame တွင် Ring ${mapped.length} ခု တွေ့သည်။ Confidence ${Math.round(confidence * 100)}%` : "Live frame တွင် Ring မတွေ့ပါ။ ကင်မရာကို ငြိမ်ငြိမ်ထားပြီး အလင်းကောင်းအောင်လုပ်ပါ။");
      } catch (error) {
        setLiveAiMessage(error instanceof Error ? error.message : "Live Cloud AI inference မအောင်မြင်ပါ။");
      } finally { liveInferenceBusyRef.current = false; }
    }, 1800);
    return () => window.clearInterval(interval);
  }, [liveAiRunning, confidence]);


  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => Promise<void> } | null = null;
    let cloudHandle: { remove: () => Promise<void> } | null = null;
    let active = true;
    let autoMeasureHandle: { remove: () => Promise<void> } | null = null;
    ArCoreDiagnostics.addDepthFrameListener((event) => {
      if (!active) return;
      setLiveDepthFrame(event);
      if (event.status === "SESSION_ERROR" || event.status === "STOPPED") setLiveDepthRunning(false);
      if (event.status === "DEPTH_FRAME_AVAILABLE") setLiveDepthRunning(true);
      if (!liveArCoreCloudRef.current && (event.status === "DEPTH_MEASUREMENT_COMPLETE" || event.status === "DEPTH_AUTO_CAPTURED" || event.status === "DEPTH_RETICLE_AUTO_CAPTURED")) {
        setCloudUploadStatus("uploading");
        setCloudReportId("");
        setCloudReportUrl("");
        const metrics = {
          status: event.status,
          frameCount: event.frameCount ?? null,
          width: event.width ?? null,
          height: event.height ?? null,
          validSamplePercent: event.validSamplePercent ?? null,
          averageDepthMm: event.averageDepthMm ?? null,
          centerDepthMm: event.centerDepthMm ?? null,
          reticleDepthMm: event.reticleDepthMm ?? null,
          reticleXNormalized: event.reticleXNormalized ?? null,
          reticleYNormalized: event.reticleYNormalized ?? null,
          depthMapGridWidth: event.depthMapGridWidth ?? null,
          depthMapGridHeight: event.depthMapGridHeight ?? null,
          depthMapMm: event.depthMapMm ?? null,
          cameraFocalLengthPxX: event.cameraFocalLengthPxX ?? null,
          cameraFocalLengthPxY: event.cameraFocalLengthPxY ?? null,
          cameraPrincipalPointPxX: event.cameraPrincipalPointPxX ?? null,
          cameraPrincipalPointPxY: event.cameraPrincipalPointPxY ?? null,
          cameraImageWidth: event.cameraImageWidth ?? null,
          cameraImageHeight: event.cameraImageHeight ?? null,
          cameraPoseMatrix4x4: event.cameraPoseMatrix4x4 ?? null,
          cameraGeometryAvailable: event.cameraGeometryAvailable ?? false,
          cameraGeometryError: event.cameraGeometryError ?? null,
          tap1DepthMm: event.tap1DepthMm ?? null,
          tap2DepthMm: event.tap2DepthMm ?? null,
          point1: { xMm: event.point1Xmm ?? null, yMm: event.point1Ymm ?? null, zMm: event.point1Zmm ?? null },
          point2: { xMm: event.point2Xmm ?? null, yMm: event.point2Ymm ?? null, zMm: event.point2Zmm ?? null },
          distanceMm: event.distanceMm ?? null,
          note: event.note || (event.status === "DEPTH_RETICLE_AUTO_CAPTURED" ? "Stable center reticle surface distance; not object dimensions" : "3D tap-to-tap distance; not a verified ring inner-diameter measurement"),
        };
        void fetch(depthReportApi, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ metrics, device: navigator.userAgent.slice(0, 120), appVersion: "android-arcore-diagnostics-v1", testType: event.status === "DEPTH_RETICLE_AUTO_CAPTURED" ? "live-depth-reticle-auto" : event.status === "DEPTH_AUTO_CAPTURED" ? "live-depth-auto-stable" : "live-depth-two-point" }),
        }).then(async (response) => {
          const payload = await response.json();
          if (!response.ok || !payload?.ok || !payload?.id) throw new Error(payload?.error || "Cloud upload failed");
          setCloudReportId(String(payload.id));
          setCloudReportUrl(String(payload.reportUrl || ""));
          setCloudUploadStatus("success");
        }).catch(() => setCloudUploadStatus("error"));
      }
    }).then((listener) => { handle = listener; }).catch(() => undefined);
    ArCoreDiagnostics.addAutoMeasureListener(() => {
      if (active) autoMeasureHandlerRef.current();
    }).then((listener) => { autoMeasureHandle = listener; }).catch(() => undefined);
    ArCoreDiagnostics.addCloudFrameListener(async (event) => {
      if (!active || !liveArCoreCloudRef.current || event.status !== "ARCORE_CLOUD_FRAME" || !event.imageBase64 || liveInferenceBusyRef.current) return;
      liveInferenceBusyRef.current = true;
      try {
        const bytes = Uint8Array.from(atob(event.imageBase64), (char) => char.charCodeAt(0));
        const frameFile = new File([bytes], `arcore-ring-${event.frameCount ?? Date.now()}.jpg`, { type: "image/jpeg" });
        const result = await detectRingCloud(frameFile, confidenceRef.current);
        const frameWidth = event.width || result.image?.width || 640;
        const frameHeight = event.height || result.image?.height || 480;
        const mapped = result.predictions.filter((p) => (p.class || "Ring").toLowerCase() === "ring").map((p) => mapToOriginalImage(p, frameWidth, frameHeight));
        const frameId = event.frameId || `${event.capturedAtMs ?? Date.now()}-${event.frameCount ?? "unknown"}`;
        const overlayResult = await ArCoreDiagnostics.updateRingDetections(mapped.map((box) => ({
          x: box.imageX, y: box.imageY, width: box.imageWidth,
          height: box.imageHeight, confidence: box.confidence,
        })), frameId);
        const depthEstimates = overlayResult.depthEstimates || [];
        const associated = mapped.map((box, index) => {
          const estimate = depthEstimates[index];
          let filter = depthFiltersRef.current.get(index);
          if (!filter) {
            filter = new RingDepthMedianFilter(5);
            depthFiltersRef.current.set(index, filter);
          }
          const depthStatus = estimate?.status;
          const depthAvailable = depthStatus === "DEPTH_ESTIMATE_AVAILABLE_UNVALIDATED" ||
            depthStatus === "DEPTH_ESTIMATE_AVAILABLE_UNVALIDATED_CLOSE_RANGE";
          const stableDepth = depthAvailable && typeof estimate.distanceMm === "number"
            ? filter.push(estimate.distanceMm) : null;
          return {
            ...box,
            arDepthMm: stableDepth,
            arDepthValidPercent: estimate?.validSamplePercent ?? 0,
            arDepthStatus: depthStatus ?? "DEPTH_STATUS_UNAVAILABLE",
            arDepthRangeQuality: estimate?.rangeQuality ?? null,
          };
        });
        if (!associated.length) depthFiltersRef.current.clear();
        setLiveAiDetections(associated);
        setLatestArCoreFrame({ file: frameFile, frameId, width: frameWidth, height: frameHeight, capturedAtMs: event.capturedAtMs ?? Date.now() });
        setAutoMeasureResults([]);
        setLiveAiInferenceMs(typeof result.time === "number" ? result.time * 1000 : null);
        const depthSummary = associated.filter((box) => box.arDepthMm !== null && box.arDepthMm !== undefined)
          .map((box, index) => "Ring " + (index + 1) + ": ~" + box.arDepthMm!.toFixed(0) + " mm").join(" · ");
        const status = associated.length
          ? `ARCore Frame #${event.frameCount ?? "?"} | Ring ${associated.length} ခု | ${depthSummary || "Depth sample မလုံလောက် / အကွာအဝေး မပြသ"} | Native Overlay`
          : `ARCore Frame #${event.frameCount ?? "?"} | Cloud AI မှ Ring မတွေ့`;
        setLiveAiMessage(status);
        setCloudUploadStatus("uploading");
        try {
          const depthSnapshot = {
            schema: "goldsmith-arcore-depth-grid-v1",
            unit: "millimeter",
            frameId,
            frameTimestampNs: event.frameTimestampNs ?? null,
            capturedAtMs: event.capturedAtMs ?? null,
            depthWidth: event.depthWidth ?? null,
            depthHeight: event.depthHeight ?? null,
            gridWidth: event.depthMapGridWidth ?? 24,
            gridHeight: event.depthMapGridHeight ?? 24,
            depthMapMm: event.depthMapMm ?? [],
            validSamplePercent: event.validSamplePercent ?? null,
            averageDepthMm: event.averageDepthMm ?? null,
            centerDepthMm: event.centerDepthMm ?? null,
            reticleDepthMm: event.reticleDepthMm ?? null,
            reticleXNormalized: event.reticleXNormalized ?? null,
            reticleYNormalized: event.reticleYNormalized ?? null,
            cameraFocalLengthPxX: event.cameraFocalLengthPxX ?? null,
            cameraFocalLengthPxY: event.cameraFocalLengthPxY ?? null,
            cameraPrincipalPointPxX: event.cameraPrincipalPointPxX ?? null,
            cameraPrincipalPointPxY: event.cameraPrincipalPointPxY ?? null,
            cameraImageWidth: event.cameraImageWidth ?? null,
            cameraImageHeight: event.cameraImageHeight ?? null,
            cameraPoseMatrix4x4: event.cameraPoseMatrix4x4 ?? null,
            cameraGeometryAvailable: event.cameraGeometryAvailable ?? false,
          };
          if (!event.depthMapMm?.length) throw new Error("ARCore Depth Grid မပါလာပါ။");
          const depthBase64 = btoa(JSON.stringify(depthSnapshot));
          const reportMetrics = {
            reportType: "arcore-cloud-ring-frame-v1",
            depthSamplingAlgorithm: "ring-roi-elliptical-bands-32pt-patch3x3-median-v1",
            codeRevisionLabel: "ring-depth-roi32-v1",
            model: "Roboflow RF-DETR Small V2 Cloud",
            frame: {
              frameId,
              frameCount: event.frameCount ?? null,
              frameTimestampNs: event.frameTimestampNs ?? null,
              capturedAtMs: event.capturedAtMs ?? null,
              cameraImageWidth: event.width ?? null,
              cameraImageHeight: event.height ?? null,
              depthImageWidth: event.depthWidth ?? null,
              depthImageHeight: event.depthHeight ?? null,
              depthGridWidth: event.depthMapGridWidth ?? 24,
              depthGridHeight: event.depthMapGridHeight ?? 24,
              validSamplePercent: event.validSamplePercent ?? null,
              averageDepthMm: event.averageDepthMm ?? null,
              centerDepthMm: event.centerDepthMm ?? null,
              reticleDepthMm: event.reticleDepthMm ?? null,
            },
            aiDetectionResult: {
              inferenceTimeMs: typeof result.time === "number" ? Number((result.time * 1000).toFixed(1)) : null,
              confidenceThreshold: confidenceRef.current,
              detectionCount: mapped.length,
              predictions: mapped.map((box, index) => ({
                class: box.class || "Ring",
                confidence: Number(box.confidence.toFixed(5)),
                bboxCenterX: box.x,
                bboxCenterY: box.y,
                bboxWidth: box.width,
                bboxHeight: box.height,
                normalizedBox: { x: box.imageX, y: box.imageY, width: box.imageWidth, height: box.imageHeight },
                coarseDepthEstimateMm: box.arDepthMm ?? null,
                depthBoxValidSamplePercent: box.arDepthValidPercent ?? null,
                depthSamplingPointCount: depthEstimates[index]?.sampleCount ?? null,
                depthSamplingValidPointCount: depthEstimates[index]?.validSampleCount ?? null,
                ringMedianDepthMm: depthEstimates[index]?.medianDepthMm ?? null,
                depthAssociationStatus: box.arDepthMm !== null && box.arDepthMm !== undefined
                  ? box.arDepthStatus === "DEPTH_ESTIMATE_AVAILABLE_UNVALIDATED_CLOSE_RANGE"
                    ? "ARCORE_DEPTH_SAMPLE_AVAILABLE_CLOSE_RANGE_UNVALIDATED"
                    : "ARCORE_COORDINATE_REPROJECTION_APPLIED_UNVALIDATED"
                  : box.arDepthStatus === "OUTSIDE_SUPPORTED_DEPTH_RANGE"
                    ? "RING_DEPTH_OUTSIDE_SUPPORTED_RANGE"
                    : "NO_VALID_RING_DEPTH_SAMPLE",
                depthRangeQuality: box.arDepthRangeQuality,
              })),
            },
            frameAlignment: {
              sameArCoreFrame: true,
              frameId,
              frameTimestampNs: event.frameTimestampNs ?? null,
              status: "ARCORE_COORDINATE_REPROJECTION_APPLIED_DEVICE_VALIDATION_PENDING",
              coordinateReprojectionApplied: true,
              pixelReprojectionValidated: false,
              note: "Ring boxes were mapped from CPU camera pixels to the exact paired depth image using ARCore Frame.transformCoordinates2d. Distance remains an unvalidated estimate and is not ring diameter.",
            },
          };
          const response = await fetch(depthReportApi, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              metrics: reportMetrics,
              imageBase64: event.imageBase64,
              depthBase64,
              device: navigator.userAgent.slice(0, 120),
              appVersion: "android-arcore-cloud-ai-v3-ring-roi32",
              testType: "live-arcore-cloud-frame",
            }),
          });
          const payload = await response.json();
          if (!response.ok || !payload?.ok || !payload?.id ||
              payload?.assets?.imageStored !== true || payload?.assets?.depthStored !== true) {
            throw new Error(payload?.error || "Cloud Report ထဲတွင် Image / Depth Asset နှစ်ခုလုံး မသိမ်းနိုင်ပါ။");
          }
          setCloudReportId(String(payload.id));
          const reportUrl = new URL(String(payload.reportUrl));
          reportUrl.searchParams.set("includeAssets", "1");
          setCloudReportUrl(reportUrl.toString());
          setCloudUploadStatus("success");
        } catch (uploadError) {
          setCloudUploadStatus("error");
          const detail = uploadError instanceof Error ? uploadError.message : "Cloud report upload မအောင်မြင်ပါ။";
          setLiveAiMessage(`${status} | Cloud Save Error: ${detail}`);
        }
        const nativeStatus = status + "\\nDepth distance ကို pixel mapping မအတည်ပြုမချင်း မပြသပါ။";
        void ArCoreDiagnostics.updateCloudDetectionStatus(nativeStatus).catch(() => undefined);
      } catch (error) {
        const status = error instanceof Error ? error.message : "ARCore Frame Cloud AI inference မအောင်မြင်ပါ။";
        setLiveAiDetections([]);
        depthFiltersRef.current.clear();
        void ArCoreDiagnostics.updateRingDetections([], "").catch(() => undefined);
        setLiveAiMessage(status);
        void ArCoreDiagnostics.updateCloudDetectionStatus("Cloud AI Error\n" + status).catch(() => undefined);
      } finally { liveInferenceBusyRef.current = false; }
    }).then((listener) => { cloudHandle = listener; }).catch(() => undefined);
    return () => { active = false; if (handle) void handle.remove(); if (cloudHandle) void cloudHandle.remove(); if (autoMeasureHandle) void autoMeasureHandle.remove(); };
  }, []);

  const resetMeasurement = () => {
    setMeasureMode("");
    setCalibrationPoints([]);
    setInnerPoints([]);
    setPixelsPerMm(0);
    setDiameterMm(null);
    setDiameterAxes(null);
    setRingCloudStatus("idle");
    setRingCloudReportId("");
    setRingCloudReportUrl("");
  };

  const handleImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMessage("ဓာတ်ပုံဖိုင်ကိုသာ ရွေးချယ်ပါ။"); return; }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setImageReady(false);
    setDetections([]);
    setInnerCircleCandidate(null);
    setSegmentationPredictions([]);
    setSegmentationMessage("");
    setInferenceMs(null);
    resetMeasurement();
    setMessage("");
    event.target.value = "";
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
    } finally { setDepthBusy(false); }
  };

  const startLiveDepthTest = async () => {
    if (!Capacitor.isNativePlatform()) { setDepthMessage("Live AR စမ်းသပ်မှုကို Android APK ပေါ်တွင်သာ အသုံးပြုနိုင်သည်။"); return; }
    setLiveDepthBusy(true);
    setLiveDepthFrame(null);
    try {
      const result = await ArCoreDiagnostics.startLiveDepthTest();
      setLiveDepthRunning(true);
      setDepthMessage(result.message);
    } catch (error) {
      setLiveDepthRunning(false);
      setDepthMessage(error instanceof Error ? error.message : "Live AR စတင်မရပါ။");
    } finally { setLiveDepthBusy(false); }
  };

  const stopLiveDepthTest = async () => {
    try { await ArCoreDiagnostics.stopLiveDepthTest(); } catch { /* Native close button may already have stopped it. */ }
    setLiveDepthRunning(false);
    setLiveDepthFrame(null);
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
    } finally { setDepthBusy(false); }
  };

  const runSegmentationForBoxes = async (image: HTMLImageElement, boxes: DisplayBox[]): Promise<RingSegmentationPrediction[]> => {
    if (!boxes.length) { setSegmentationMessage("Model 1 မှ လက်စွပ် Bounding Box မတွေ့ပါ။"); return []; }
    if (!image.naturalWidth || !image.naturalHeight) { setSegmentationMessage("မူရင်းပုံကို ဖတ်မရပါ။"); return []; }
    setSegmentationBusy(true);
    setSegmentationMessage("Model 1 Bounding Box များအလိုက် လက်စွပ်တစ်ကွင်းချင်း Crop လုပ်ပြီး Model 2 ကို ပို့နေသည်…");
    setSegmentationPredictions([]);
    const merged: RingSegmentationPrediction[] = [];
    const failures: string[] = boxes.length > 10 ? [`ကျန် Ring ${boxes.length - 10} ကွင်းကို Worker rate limit ကာကွယ်ရန် ယခုအကြိမ် မပို့ပါ`] : [];
    try {
      for (let index = 0; index < Math.min(boxes.length, 10); index += 1) {
        const box = boxes[index];
        const padX = Math.max(8, box.imageWidth * image.naturalWidth * 0.18);
        const padY = Math.max(8, box.imageHeight * image.naturalHeight * 0.18);
        const left = Math.max(0, Math.floor(box.imageX * image.naturalWidth - padX));
        const top = Math.max(0, Math.floor(box.imageY * image.naturalHeight - padY));
        const right = Math.min(image.naturalWidth, Math.ceil((box.imageX + box.imageWidth) * image.naturalWidth + padX));
        const bottom = Math.min(image.naturalHeight, Math.ceil((box.imageY + box.imageHeight) * image.naturalHeight + padY));
        const cropWidth = right - left;
        const cropHeight = bottom - top;
        if (cropWidth < 24 || cropHeight < 24) { failures.push(`Ring ${index + 1}: Crop အရွယ်အစား မလုံလောက်`); continue; }
        const canvas = document.createElement("canvas");
        canvas.width = cropWidth;
        canvas.height = cropHeight;
        const context = canvas.getContext("2d");
        if (!context) { failures.push(`Ring ${index + 1}: Canvas မရရှိ`); continue; }
        context.drawImage(image, left, top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
        if (!blob) { failures.push(`Ring ${index + 1}: Crop ပုံဖန်တီးမရ`); continue; }
        const cropFile = new File([blob], `ring-crop-${index + 1}.jpg`, { type: "image/jpeg" });
        try {
          const result = await segmentRingCloud(cropFile, confidence);
          const resultWidth = result.image?.width || cropWidth;
          const resultHeight = result.image?.height || cropHeight;
          const scaleX = cropWidth / resultWidth;
          const scaleY = cropHeight / resultHeight;
          for (const prediction of result.predictions) {
            merged.push({
              ...prediction,
              detection_id: `ring-${index + 1}-${prediction.detection_id || merged.length}`,
              x: left + prediction.x * scaleX,
              y: top + prediction.y * scaleY,
              width: prediction.width * scaleX,
              height: prediction.height * scaleY,
              points: (prediction.points || []).map((point) => ({ x: left + point.x * scaleX, y: top + point.y * scaleY })),
            });
          }
          if (!result.predictions.length) failures.push(`Ring ${index + 1}: Model 2 မှ Mask မတွေ့`);
        } catch (error) {
          failures.push(`Ring ${index + 1}: ${error instanceof Error ? error.message : "Segmentation မအောင်မြင်"}`);
        }
      }
      setSegmentationPredictions(merged);
      const outer = merged.filter((item) => item.class === "outer-ring").length;
      const inner = merged.filter((item) => item.class === "inner-ring").length;
      const successRings = new Set(merged.map((item) => item.detection_id?.split("-").slice(0, 2).join("-"))).size;
      setSegmentationMessage(`Auto Crop ${boxes.length} ကွင်း | Mask: Outer ${outer}, Inner ${inner} | Mask ရရှိသည့် Ring ${successRings} ကွင်း${failures.length ? ` | မအောင်မြင်မှု: ${failures.join(" ; ")}` : ""}`);
      return merged;
    } finally { setSegmentationBusy(false); }
  };

  const handleAutomaticInnerMeasurement = async () => {
    if (!Capacitor.isNativePlatform()) { setLiveAiMessage("ARCore 3D mm တိုင်းတာမှုကို Android APK ထဲတွင်သာ အသုံးပြုနိုင်သည်။"); return; }
    const frame = latestArCoreFrame;
    if (!frame || Date.now() - frame.capturedAtMs > 12000) {
      setLiveAiMessage("နောက်ဆုံး ARCore frame သက်တမ်းကုန်သွားပါပြီ။ Camera ကိုဖွင့်ပြီး frame အသစ်ရအောင် စောင့်ပါ။");
      return;
    }
    const eligible = liveAiDetections.filter((box) => box.confidence > 0.9);
    if (!eligible.length) {
      setLiveAiMessage("Confidence 90% ထက်မြင့်သော Ring မရှိပါ။ Model 1 က ပိုရှင်းလင်းစွာဖမ်းမိအောင် ချိန်ပါ။");
      return;
    }
    setAutoMeasureBusy(true);
    setAutoMeasureResults([]);
    setLiveAiMessage("90% အထက် Ring များကိုသာ crop လုပ်ပြီး Model 2 Inner Mask နှင့် ARCore 3D တိုင်းတာမှု စတင်နေသည်…");
    void ArCoreDiagnostics.updateCloudDetectionStatus("Auto Inner mm: Model 2 mask စစ်ဆေးနေသည်…").catch(() => undefined);
    try {
      const image = new Image();
      const imageUrl = URL.createObjectURL(frame.file);
      try {
        image.src = imageUrl;
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("ARCore frame ပုံကို decode မလုပ်နိုင်ပါ။"));
        });
        const results: Array<{ ring: number; confidence: number; status: string; diameterMm: number | null; majorDiameterMm?: number | null; minorDiameterMm?: number | null; axisRatio?: number; validPointPercent?: number; size: number | null; note?: string }> = [];
        for (let index = 0; index < eligible.length; index += 1) {
          const box = eligible[index];
          const predictions = await runSegmentationForBoxes(image, [box]);
          const innerMasks = predictions.filter((prediction) => prediction.class.toLowerCase() === "inner-ring" && prediction.points?.length >= 12);
          const selectedMask = innerMasks.sort((left, right) => {
            const area = (points: ImagePoint[]) => Math.abs(points.reduce((sum, point, pointIndex) => {
              const next = points[(pointIndex + 1) % points.length];
              return sum + point.x * next.y - next.x * point.y;
            }, 0)) / 2;
            return area(right.points) - area(left.points);
          })[0];
          if (!selectedMask) {
            results.push({ ring: index + 1, confidence: box.confidence, status: "INNER_MASK_NOT_FOUND", diameterMm: null, size: null, note: "Model 2 မှ inner-ring mask မရရှိပါ။" });
            continue;
          }
          const sampled = samplePolygonUniformly(selectedMask.points, 48);
          const normalized = sampled.map((point) => ({ x: point.x / frame.width, y: point.y / frame.height }));
          if (normalized.length < 12) {
            results.push({ ring: index + 1, confidence: box.confidence, status: "INSUFFICIENT_MASK_POINTS", diameterMm: null, size: null });
            continue;
          }
          const measured = await ArCoreDiagnostics.measureInnerMask(normalized, frame.frameId);
          const diameter = typeof measured.diameterMm === "number" && Number.isFinite(measured.diameterMm) ? measured.diameterMm : null;
          const size = diameter !== null && diameter >= 10 && diameter <= 30 ? getClosestMyanmarRingSize(diameter).size : null;
          results.push({ ring: index + 1, confidence: box.confidence, status: measured.status, diameterMm: diameter, majorDiameterMm: measured.majorDiameterMm, minorDiameterMm: measured.minorDiameterMm, axisRatio: measured.axisRatio, validPointPercent: measured.validPointPercent, size, note: measured.note });
        }
        setAutoMeasureResults(results);
        const ok = results.filter((item) => item.diameterMm !== null).length;
        setLiveAiMessage(`အလိုအလျောက်တိုင်းတာမှု ပြီးပါပြီ။ ${ok}/${results.length} ကွင်းတွင် 3D diameter estimate ရရှိသည်။ ရလဒ်များသည် device/caliper validation မပြုရသေးပါ။`);
        void ArCoreDiagnostics.updateCloudDetectionStatus(results.map((item) => item.diameterMm !== null ? `Ring ${item.ring}: ${item.diameterMm.toFixed(2)} mm · Size ${item.size ?? "--"} · ${item.status}` : `Ring ${item.ring}: ${item.status}`).join("\n") || "Auto Inner mm: result မရရှိပါ").catch(() => undefined);
        const compactResult = results.map((item) => item.diameterMm !== null ? `R${item.ring} ${item.diameterMm.toFixed(1)}mm S${item.size ?? "--"}` : `R${item.ring} --`).join(" | ").slice(0, 54);
        void ArCoreDiagnostics.updateAutoMeasureLabel(compactResult || "Auto Inner mm: --").catch(() => undefined);
      } finally { URL.revokeObjectURL(imageUrl); }
    } catch (error) {
      setLiveAiMessage(error instanceof Error ? error.message : "Automatic inner-ring measurement မအောင်မြင်ပါ။");
    } finally { setAutoMeasureBusy(false); }
  };

  autoMeasureHandlerRef.current = () => { void handleAutomaticInnerMeasurement(); };

  const handleSegment = async () => {
    if (!selectedFile || !imageReady) { setSegmentationMessage("ဓာတ်ပုံကို အရင်ရွေးချယ်ပါ။"); return; }
    const image = imageRef.current;
    if (!image) { setSegmentationMessage("မူရင်းပုံကို ဖတ်မရပါ။"); return; }
    await runSegmentationForBoxes(image, detections);
  };

  const handleDetect = async () => {
    if (!apiConfigured) { setMessage("Cloud API URL မသတ်မှတ်ရသေးပါ။"); return; }
    if (!selectedFile || !imageReady) { setMessage("ဓာတ်ပုံကို အရင်ရွေးချယ်ပါ။"); return; }
    const image = imageRef.current;
    if (!image || !image.naturalWidth || !image.naturalHeight) { setMessage("ဓာတ်ပုံကို ဖွင့်မရပါ။"); return; }
    setBusy(true);
    setMessage("");
    setDetections([]);
    setInferenceMs(null);
    resetMeasurement();
    try {
      const result = await detectRingCloud(selectedFile, confidence);
      const mapped = result.predictions
        .filter((item) => (item.class || "Ring").toLowerCase() === "ring")
        .map((item) => mapToOriginalImage(item, image.naturalWidth, image.naturalHeight));
      setDetections(mapped);
      setSegmentationPredictions([]);
      setSegmentationMessage("");
      if (mapped.length) {
        await runSegmentationForBoxes(image, mapped);
      } else {
        setSegmentationMessage("Model 1 မှ လက်စွပ် မတွေ့သဖြင့် Model 2 ကို မခေါ်ခဲ့ပါ။");
      }
      if (typeof result.time === "number" && Number.isFinite(result.time)) setInferenceMs(result.time * 1000);
      setRingCloudStatus("uploading"); setRingCloudReportId(""); setRingCloudReportUrl("");
      void fetch(depthReportApi, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metrics: {
            reportType: "ai-ring-detection-result",
            model: "Roboflow RF-DETR Small V2 Cloud",
            inferenceTimeMs: typeof result.time === "number" ? Number((result.time * 1000).toFixed(1)) : null,
            confidenceThreshold: confidence,
            detectionCount: mapped.length,
            predictions: mapped.map((box) => ({ class: box.class || "Ring", confidence: Number(box.confidence.toFixed(5)), bboxCenterX: box.x, bboxCenterY: box.y, bboxWidth: box.width, bboxHeight: box.height, normalizedBox: { x: box.imageX, y: box.imageY, width: box.imageWidth, height: box.imageHeight } })),
            inputImageWidthPx: image.naturalWidth,
            inputImageHeightPx: image.naturalHeight,
            imageCapturedAt: new Date().toISOString(),
            note: "AI detection output on still image; bbox is not an inner-edge segmentation mask and not directly a diameter measurement.",
          },
          device: navigator.userAgent.slice(0, 120),
          appVersion: "ring-ai-detection-report-v1",
          testType: "ai-ring-detection-result",
        }),
      }).then(async (response) => {
        const payload = await response.json();
        if (!response.ok || !payload?.ok || !payload?.id) throw new Error(payload?.error || "AI report upload failed");
        setRingCloudReportId(String(payload.id)); setRingCloudReportUrl(String(payload.reportUrl || "")); setRingCloudStatus("success");
      }).catch(() => setRingCloudStatus("error"));
      setMessage(mapped.length > 0
        ? "Cloud AI က လက်စွပ် " + mapped.length + " ခု တွေ့ရှိသည်။ အောက်တွင် Reference ဖြင့် အရွယ်အစားကို ကိုယ်တိုင်တိုင်းတာနိုင်သည်။"
        : "Cloud AI က လက်စွပ် မတွေ့ရှိပါ။ Confidence " + Math.round(confidence * 100) + "% ဖြင့် ထပ်စမ်းပါ သို့မဟုတ် ပိုမိုရှင်းလင်းသောပုံကို ရွေးပါ။");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Cloud AI စစ်ဆေးမှု မအောင်မြင်ပါ။");
    } finally { setBusy(false); }
  };

  const handleOverlayClick = (event: MouseEvent<SVGSVGElement>) => {
    if (!measureMode || !imageRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const point = {
      x: ((event.clientX - rect.left) / rect.width) * imageRef.current.naturalWidth,
      y: ((event.clientY - rect.top) / rect.height) * imageRef.current.naturalHeight,
    };

    if (measureMode === "calibration") {
      const next = [...calibrationPoints, point];
      if (next.length < 2) { setCalibrationPoints(next); return; }
      const mm = Number(referenceMm);
      const px = distance(next[0], next[1]);
      if (!Number.isFinite(mm) || mm < 10 || mm > 500 || px < 30) {
        setCalibrationPoints([]);
        setMeasureMode("");
        setMessage("Calibration မအောင်မြင်ပါ။ Reference အလျား 10–500 mm ဖြစ်ရမည်၊ ပုံပေါ်ရှိ အမှတ်နှစ်ခု အနည်းဆုံး 30 pixels ခြားရမည်။");
        return;
      }
      setCalibrationPoints(next);
      setPixelsPerMm(px / mm);
      setMeasureMode("");
      setMessage("Calibration ပြီးပါပြီ။ " + (px / mm).toFixed(2) + " pixels/mm ရရှိသည်။ အတွင်းအချင်းကို ဆက်တိုင်းပါ။");
      return;
    }

    const next = [...innerPoints, point];
    if (next.length < 4) { setInnerPoints(next); setMessage(next.length === 1 ? "ညာဘက်အတွင်းအစွန်းကို ရွေးပါ။" : next.length === 2 ? "အပေါ်ဘက်အတွင်းအစွန်းကို ရွေးပါ။" : "နောက်ဆုံး အောက်ဘက်အတွင်းအစွန်းကို ရွေးပါ။"); return; }
    setInnerPoints(next); setMeasureMode("");
    const horizontal = distance(next[0], next[1]) / pixelsPerMm;
    const vertical = distance(next[2], next[3]) / pixelsPerMm;
    const measured = (horizontal + vertical) / 2;
    const differencePercent = measured > 0 ? Math.abs(horizontal - vertical) / measured * 100 : 100;
    const naturalWidth = imageRef.current?.naturalWidth || 0, naturalHeight = imageRef.current?.naturalHeight || 0;
    const withinDetectedRing = (p: ImagePoint) => detections.some((box) => p.x >= box.imageX * naturalWidth && p.x <= (box.imageX + box.imageWidth) * naturalWidth && p.y >= box.imageY * naturalHeight && p.y <= (box.imageY + box.imageHeight) * naturalHeight);
    if (next.some((p) => !withinDetectedRing(p))) { setInnerPoints([]); setDiameterMm(null); setDiameterAxes(null); setMessage("ရွေးထားသောအမှတ်သည် AI လက်စွပ် Bounding Box အပြင်ဘက်တွင် ရှိနေသည်။ ပြန်ရွေးပါ။"); return; }
    if (![horizontal, vertical, measured].every(Number.isFinite) || horizontal < 10 || horizontal > 30 || vertical < 10 || vertical > 30) { setInnerPoints([]); setDiameterMm(null); setDiameterAxes(null); setMessage("အချင်းတန်ဖိုး 10–30 mm အတွင်း မရှိပါ။ Calibration နှင့် အမှတ် ၄ ခုကို ပြန်စစ်ပါ။"); return; }
    setDiameterMm(measured); setDiameterAxes({ horizontal, vertical, differencePercent });
    setRingCloudStatus("uploading"); setRingCloudReportId(""); setRingCloudReportUrl("");
    setMessage(differencePercent > 15 ? "သတိ: အချင်း ၂ ဘက်ကွာခြားမှု 15% ကျော်နေသည်။ ကင်မရာထောင့်/အမှတ်များကို ပြန်စစ်ပါ။" : "အတွင်းအချင်း ၂ ဘက်တိုင်းတာပြီး ပျမ်းမျှတွက်ချက်ပြီးပါပြီ။ Cloud သို့ ပို့နေသည်။ Caliper ဖြင့် အတည်ပြုပါ။");
    void (async () => {
      try {
        const image = imageRef.current;
        let imageBase64: string | undefined;
        if (image?.naturalWidth && image?.naturalHeight) {
          const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
          const context = canvas.getContext("2d");
          if (context) {
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL("image/jpeg", 0.68);
            const encoded = dataUrl.split(",")[1];
            if (encoded && encoded.length <= 1350000) imageBase64 = encoded;
          }
        }
        const metrics = {
          measurementType: "assisted-four-point-ring-inner-diameter",
          measurementMethod: "photo-calibration-manual-four-point-with-arcore-depth-context",
          integration: {
            mode: "hybrid-context",
            depthAttached: Boolean(liveDepthFrame && typeof liveDepthFrame.reticleDepthMm === "number" && liveDepthFrame.reticleDepthMm > 0),
            depthCaptureStatus: liveDepthFrame?.status ?? "NO_ARCORE_DEPTH_SAMPLE",
            depthIsCameraToSurfaceDistance: true,
            depthUsedToCalculateDiameter: false,
            reason: "ARCore reticle depth is attached as contextual sensor data only; it is not substituted for ring dimensions.",
          },
          arCoreDepthSnapshot: liveDepthFrame ? {
            status: liveDepthFrame.status,
            frameCount: liveDepthFrame.frameCount ?? null,
            width: liveDepthFrame.width ?? null,
            height: liveDepthFrame.height ?? null,
            validSamplePercent: liveDepthFrame.validSamplePercent ?? null,
            averageDepthMm: liveDepthFrame.averageDepthMm ?? null,
            centerDepthMm: liveDepthFrame.centerDepthMm ?? null,
            reticleDepthMm: liveDepthFrame.reticleDepthMm ?? null,
            reticleXNormalized: liveDepthFrame.reticleXNormalized ?? null,
            reticleYNormalized: liveDepthFrame.reticleYNormalized ?? null,
            depthMapGridWidth: liveDepthFrame.depthMapGridWidth ?? null,
            depthMapGridHeight: liveDepthFrame.depthMapGridHeight ?? null,
            depthMapMm: liveDepthFrame.depthMapMm ?? null,
            cameraFocalLengthPxX: liveDepthFrame.cameraFocalLengthPxX ?? null,
            cameraFocalLengthPxY: liveDepthFrame.cameraFocalLengthPxY ?? null,
            cameraPrincipalPointPxX: liveDepthFrame.cameraPrincipalPointPxX ?? null,
            cameraPrincipalPointPxY: liveDepthFrame.cameraPrincipalPointPxY ?? null,
            cameraImageWidth: liveDepthFrame.cameraImageWidth ?? null,
            cameraImageHeight: liveDepthFrame.cameraImageHeight ?? null,
            cameraPoseMatrix4x4: liveDepthFrame.cameraPoseMatrix4x4 ?? null,
            cameraGeometryAvailable: liveDepthFrame.cameraGeometryAvailable ?? false,
            cameraGeometryError: liveDepthFrame.cameraGeometryError ?? null,
            capturedAt: new Date().toISOString(),
            note: "Camera-to-surface distance at reticle; contextual measurement, not ring diameter.",
          } : null,
          aiDetectionResult: {
            model: "Roboflow RF-DETR Small V2 Cloud",
            inferenceTimeMs: inferenceMs,
            confidenceThreshold: confidence,
            detectionCount: detections.length,
            predictions: detections.map((box) => ({ class: box.class || "Ring", confidence: Number(box.confidence.toFixed(5)), bboxCenterX: box.x, bboxCenterY: box.y, bboxWidth: box.width, bboxHeight: box.height, normalizedBox: { x: box.imageX, y: box.imageY, width: box.imageWidth, height: box.imageHeight } })),
          },
          frameAlignment: {
            status: "NOT_SAME_CAPTURE_FRAME",
            aiImageWidthPx: naturalWidth,
            aiImageHeightPx: naturalHeight,
            arCoreCameraImageWidthPx: liveDepthFrame?.cameraImageWidth ?? null,
            arCoreCameraImageHeightPx: liveDepthFrame?.cameraImageHeight ?? null,
            arCoreFrameCount: liveDepthFrame?.frameCount ?? null,
            arCoreStatus: liveDepthFrame?.status ?? "NO_ARCORE_DEPTH_SAMPLE",
            depthGridPresent: Boolean(liveDepthFrame?.depthMapMm?.length),
            depthGridSize: liveDepthFrame?.depthMapGridWidth && liveDepthFrame?.depthMapGridHeight ? [liveDepthFrame.depthMapGridWidth, liveDepthFrame.depthMapGridHeight] : null,
            fusionEnabled: false,
            reason: "AI uses a still image while ARCore Depth streams in a separate native session; no shared timestamp/frame buffer or validated image-to-depth reprojection exists. Do not sample depth against these detections until same-frame capture and coordinate transform are implemented.",
          },
          caliperValidation: {
            provided: caliperValid,
            referenceInnerDiameterMm: caliperValid ? Number(caliperValue.toFixed(3)) : null,
            appInnerDiameterMm: Number(measured.toFixed(3)),
            signedErrorMm: caliperErrorMm !== null ? Number(caliperErrorMm.toFixed(3)) : null,
            absoluteErrorMm: caliperErrorMm !== null ? Number(Math.abs(caliperErrorMm).toFixed(3)) : null,
            absoluteErrorPercent: caliperErrorPercent !== null ? Number(caliperErrorPercent.toFixed(2)) : null,
            passAtErrorUnderOrEqual0_2mm: caliperErrorMm !== null ? Math.abs(caliperErrorMm) <= 0.2 : null,
            note: caliperValid ? "Single manually entered caliper reference; accuracy requires repeated controlled measurements." : "Caliper reference not entered at report time.",
          },
          horizontalDiameterMm: Number(horizontal.toFixed(3)),
          verticalDiameterMm: Number(vertical.toFixed(3)),
          averageInnerDiameterMm: Number(measured.toFixed(3)),
          axisDifferencePercent: Number(differencePercent.toFixed(2)),
          referenceLengthMm: Number(Number(referenceMm).toFixed(3)),
          pixelsPerMm: Number(pixelsPerMm.toFixed(5)),
          calibrationPointsPx: calibrationPoints.map((p) => ({ x: Number(p.x.toFixed(1)), y: Number(p.y.toFixed(1)) })),
          innerDiameterPointsPx: next.map((p) => ({ x: Number(p.x.toFixed(1)), y: Number(p.y.toFixed(1)) })),
          imageWidthPx: naturalWidth,
          imageHeightPx: naturalHeight,
          confidenceThreshold: confidence,
          detectionCount: detections.length,
          detections: detections.map((box) => ({ confidence: box.confidence, x: box.x, y: box.y, width: box.width, height: box.height })),
          validation: { allPointsInsideDetectionBox: true, horizontalRangeMm: [10, 30], verticalRangeMm: [10, 30], warning: differencePercent > 15 ? "axis-difference-over-15-percent" : null },
          note: "Assisted four-point photo measurement. ARCore depth, when available, is attached as contextual sensor data and is not used as ring diameter. Verify with digital caliper or ring mandrel.",
        };
        const response = await fetch(depthReportApi, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            metrics,
            device: navigator.userAgent.slice(0, 120),
            appVersion: "ring-measurement-hybrid-context-v2",
            testType: "hybrid-ring-measurement-with-depth-context",
            ...(imageBase64 ? { imageBase64 } : {}),
          }),
        });
        const payload = await response.json();
        if (!response.ok || !payload?.ok || !payload?.id) throw new Error(payload?.error || "Cloud upload failed");
        setRingCloudReportId(String(payload.id));
        setRingCloudReportUrl(String(payload.reportUrl || ""));
        setRingCloudStatus("success");
        setMessage("လက်စွပ်အတွင်းအချင်း ရလဒ်ကို Cloudflare သို့ သိမ်းဆည်းပြီးပါပြီ။ Caliper ဖြင့် အတည်ပြုပါ။");
      } catch (error) {
        setRingCloudStatus("error");
        setMessage("တိုင်းတာမှုကို ဖုန်းတွင် တွက်ချက်ပြီးပါပြီ၊ သို့သော် Cloud သို့ မပို့နိုင်ပါ။ Internet/Worker ကို စစ်ဆေးပြီး ထပ်တိုင်းပါ။ " + (error instanceof Error ? error.message : ""));
      }
    })();
  };

  return (
    <div className="h-[calc(100vh-80px)] overflow-y-auto px-4 py-6 pb-24 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center"><ScanSearch size={20} className="text-primary" /></div>
        <div><h1 className="text-lg font-bold text-foreground">AI လက်စွပ်ရှာဖွေမှု</h1><p className="text-xs text-muted-foreground">Roboflow Cloud · RF-DETR Small V2</p></div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-foreground">Cloud Model အခြေအနေ</span>
          <span className={"flex items-center gap-1.5 text-xs " + (apiConfigured ? "text-emerald-500" : "text-amber-500")}>
            {apiConfigured ? <Cloud size={14} /> : <WifiOff size={14} />}{apiConfigured ? "API URL သတ်မှတ်ပြီး" : "API URL မသတ်မှတ်ရသေး"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">Roboflow V2 ကို Cloud Server မှာ inference လုပ်ပါမည်။ Internet လိုအပ်ပြီး ဓာတ်ပုံကို server သို့ ပို့မည်ဖြစ်သည်။</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div><h2 className="text-sm font-semibold text-foreground">ARCore Depth API စစ်ဆေးမှု</h2><p className="text-xs text-muted-foreground">Android native capability diagnostic</p></div>
          <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${depthCheck?.depthSupported ? "bg-emerald-500/15 text-emerald-600" : "bg-muted text-muted-foreground"}`}>
            {depthCheck ? (depthCheck.depthSupported ? "Depth Support ရှိ" : "Depth မရ / မသေချာ") : "မစစ်ဆေးရသေး"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={checkArCoreDepth} disabled={depthBusy} className="rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-50">{depthBusy ? "စစ်ဆေးနေသည်…" : "ဖုန်းကို စစ်ဆေးမည်"}</button>
          <button type="button" onClick={requestArCoreInstall} disabled={depthBusy || !Capacitor.isNativePlatform()} className="rounded-xl border border-border px-3 py-2.5 text-xs font-semibold text-foreground disabled:opacity-50">ARCore Install / Update</button>
        </div>
        {depthMessage && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{depthMessage}</p>}
        {depthCheck && <div className="space-y-1 rounded-lg bg-muted/40 p-3 text-[11px] text-muted-foreground">
          <p>ARCore Availability: <span className="font-medium text-foreground">{depthCheck.availability ?? "N/A"}</span></p>
          <p>ARCore Supported: <span className="font-medium text-foreground">{depthCheck.supported ? "Yes" : "No"}</span></p>
          <p>DepthMode.AUTOMATIC: <span className="font-medium text-foreground">{depthCheck.depthSupported ? "Supported" : "Not supported / unavailable"}</span></p>
          <p>Diagnostic status: <span className="font-medium text-foreground">{depthCheck.status}</span></p>
        </div>}
        <p className="text-xs leading-relaxed text-muted-foreground">Live Camera ကို အောက်ပါ “Live AI + ARCore Camera ဖွင့်မည်” ခလုတ်တစ်ခုတည်းမှ စတင်ပါ။ ထို session တစ်ခုတည်းက Cloud AI snapshot နှင့် ARCore Depth event များကို ကိုင်တွယ်မည်။</p>
        <p className="text-[11px] leading-relaxed text-muted-foreground">ဤ ARCore Depth သည် Sensor စမ်းသပ်မှုဖြစ်သည်။ ရရှိထားသော နောက်ဆုံး Depth Snapshot ကို Ring တိုင်းတာမှု Cloud Report ထဲတွင်ပါ ပူးတွဲသိမ်းဆည်းမည်။ သို့သော် Camera-to-surface အကွာအဝေးကို လက်စွပ်အချင်းအဖြစ် မသုံးပါ။</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="rounded-2xl border border-primary/30 bg-card p-4 space-y-3">
        <div><h2 className="text-sm font-semibold text-foreground">Live Camera + Cloud AI Ring Detection</h2><p className="text-xs text-muted-foreground">ဖုန်း Camera preview ကို 1.8 စက္ကန့်ခြားစီ frame snapshot အဖြစ် Cloud Roboflow သို့ပို့ပြီး detection overlay ပြမည်။ Internet/Data အသုံးပြုမည်။</p></div>
        <div className="relative overflow-hidden rounded-xl bg-black">
          <video ref={liveVideoRef} autoPlay playsInline muted className="block w-full aspect-video object-contain" />
          {liveAiRunning && liveAiDetections.map((box, index) => <div key={index} className="absolute border-2 border-emerald-400 pointer-events-none" style={{ left: (box.imageX * 100) + "%", top: (box.imageY * 100) + "%", width: (box.imageWidth * 100) + "%", height: (box.imageHeight * 100) + "%" }}><span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-semibold text-black">Ring {(box.confidence * 100).toFixed(1)}%{box.arDepthMm ? " · ~" + box.arDepthMm.toFixed(0) + " mm*" : " · Depth --"}</span></div>)}
          {!liveAiRunning && <div className="absolute inset-0 flex items-center justify-center text-xs text-white/70">Live Camera ပိတ်ထားသည်</div>}
        </div>
        <div className="grid grid-cols-2 gap-2"><button type="button" onClick={startLiveAiCamera} disabled={liveAiRunning || liveDepthBusy || busy} className="rounded-xl bg-primary px-3 py-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">Live AI + ARCore Camera ဖွင့်မည်</button><button type="button" onClick={stopLiveAiCamera} disabled={!liveAiRunning} className="rounded-xl border border-border px-3 py-3 text-xs font-semibold disabled:opacity-50">Camera ပိတ်မည်</button></div>
        {liveAiInferenceMs !== null && <p className="text-[11px] text-muted-foreground">Cloud inference: {liveAiInferenceMs.toFixed(0)} ms · frame size max 640px</p>}
        {liveAiMessage && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{liveAiMessage}</p>}
        <button type="button" onClick={handleAutomaticInnerMeasurement} disabled={!liveAiRunning || !latestArCoreFrame || autoMeasureBusy || segmentationBusy} className="w-full rounded-xl bg-emerald-600 px-3 py-3 text-xs font-semibold text-white disabled:opacity-50">{autoMeasureBusy ? "Model 2 + ARCore တိုင်းတာနေသည်…" : "90% အထက် Ring များကို Auto Inner mm တိုင်းမည်"}</button>
        {autoMeasureResults.length > 0 && <div className="space-y-2 rounded-xl border border-border p-3">
          <p className="text-xs font-semibold text-foreground">Automatic Inner Diameter / Ring Size Estimate</p>
          {autoMeasureResults.map((item) => <div key={item.ring} className="rounded-lg bg-muted/40 p-2 text-[11px] space-y-1">
            <p className="font-semibold text-foreground">Ring {item.ring} · Model 1 {(item.confidence * 100).toFixed(1)}%</p>
            <p>အတွင်းအချင်း: <strong>{item.diameterMm !== null ? item.diameterMm.toFixed(2) + " mm" : "--"}</strong> · Myanmar Size: <strong>{item.size !== null ? item.size : "--"}</strong></p>
            <p className="text-muted-foreground">Status: {item.status}{item.axisRatio !== undefined ? ` · Axis ratio ${item.axisRatio.toFixed(3)}` : ""}{item.validPointPercent !== undefined ? ` · Valid ${item.validPointPercent.toFixed(0)}%` : ""}</p>
            {item.note && <p className="text-muted-foreground">{item.note}</p>}
          </div>)}
          <p className="text-[10px] leading-relaxed text-amber-600">သတိပြုရန် — ARCore depth alignment နှင့် physical caliper တိုင်းတာချက်ကို ဖုန်းပေါ်တွင် အတည်မပြုရသေးသော experimental estimate ဖြစ်သည်။ Myanmar Size table သည် လက်ရှိ project calibration anchor ကိုသာ အသုံးပြုထားသည်။</p>
        </div>}
        {cloudUploadStatus !== "idle" && <div className="rounded-lg border border-border p-3 space-y-1 text-[11px]">
          <p className="font-semibold text-foreground">ARCore Frame + Image + Depth + AI Cloud Report</p>
          <p className={cloudUploadStatus === "success" ? "text-emerald-600" : cloudUploadStatus === "error" ? "text-red-500" : "text-muted-foreground"}>
            {cloudUploadStatus === "uploading" ? "တူညီသော ARCore Frame ၏ Image၊ Depth Grid နှင့် AI ရလဒ်ကို Cloud သို့ ပို့နေသည်…" : cloudUploadStatus === "success" ? "Image + Depth + AI ရလဒ်ကို Cloud D1 တွင် သိမ်းဆည်းပြီးပါပြီ။" : "Cloud သိမ်းဆည်းမှု မအောင်မြင်ပါ။ Internet / Worker ကို စစ်ဆေးပါ။"}
          </p>
          {cloudReportId && <p className="break-all text-foreground">Report ID: {cloudReportId}</p>}
          {cloudReportUrl && <a href={cloudReportUrl} target="_blank" rel="noreferrer" className="text-primary underline">Image + Depth ပါသော Cloud Report ဖွင့်ရန်</a>}
        </div>}
        <p className="text-[10px] leading-relaxed text-amber-600">သတိ — Live Camera ဖွင့်ထားချိန်တွင် 1.8s ခြားစီ ရရှိသော Camera Image၊ Depth Grid နှင့် AI ရလဒ်များကို Cloud D1 တွင် သိမ်းဆည်းမည်။ Cloud Report link သည် ထိုပုံနှင့် Depth Data ကို ပြန်ဖတ်နိုင်သော သီးသန့် Report Link ဖြစ်သောကြောင့် အများသို့ မမျှဝေပါနှင့်။</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-primary/5 px-3 py-3 text-center text-xs font-semibold text-primary cursor-pointer">
          <ScanSearch size={17} />ဖုန်းထဲမှ ပုံရွေးရန်
          <input type="file" accept="image/*" className="sr-only" onChange={handleImage} />
        </label>
        <label className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-border bg-muted/40 px-3 py-3 text-center text-xs font-semibold text-foreground cursor-pointer">
          <Camera size={17} />ကင်မရာဖြင့် ရိုက်ရန်
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={handleImage} />
        </label>
      </div>
        {previewUrl && <div className="relative overflow-hidden rounded-xl bg-black">
          <img ref={imageRef} src={previewUrl} alt="Ring detection input" className="block h-auto w-full" onLoad={() => setImageReady(true)} onError={() => { setImageReady(false); setMessage("ဓာတ်ပုံကို ဖွင့်မရပါ။"); }} />
          {imageReady && <div className="absolute inset-0">
            {detections.map((box, index) => <div key={String(index) + "-" + box.x + "-" + box.y} className="absolute border-2 border-emerald-400 pointer-events-none" style={{ left: (box.imageX * 100) + "%", top: (box.imageY * 100) + "%", width: (box.imageWidth * 100) + "%", height: (box.imageHeight * 100) + "%" }}>
              <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-semibold text-black">Ring {(box.confidence * 100).toFixed(1)}%</span>
            </div>)}
            <svg viewBox={`0 0 ${imageRef.current?.naturalWidth || 1} ${imageRef.current?.naturalHeight || 1}`} preserveAspectRatio="none" className={`absolute inset-0 h-full w-full ${measureMode ? "cursor-crosshair" : "pointer-events-none"}`} onClick={handleOverlayClick}>
              {[{ points: calibrationPoints, color: "#ffd166" }, { points: innerPoints, color: "#42e89a" }].map((group, groupIndex) => <g key={groupIndex}>
                {(group.points.length === 2 || (groupIndex === 1 && group.points.length === 4)) && <><line x1={group.points[0].x} y1={group.points[0].y} x2={group.points[1].x} y2={group.points[1].y} stroke={group.color} strokeWidth={Math.max(4, (imageRef.current?.naturalWidth || 600) * 0.006)} strokeDasharray="12 8" />{group.points.length === 4 && <line x1={group.points[2].x} y1={group.points[2].y} x2={group.points[3].x} y2={group.points[3].y} stroke={group.color} strokeWidth={Math.max(4, (imageRef.current?.naturalWidth || 600) * 0.006)} strokeDasharray="12 8" />}</>}
                {group.points.map((point, index) => <g key={index}>
                  <circle cx={point.x} cy={point.y} r={Math.max(7, (imageRef.current?.naturalWidth || 600) * 0.012)} fill={group.color} stroke="#fff" strokeWidth="2" />
                  <text x={point.x + 10} y={point.y - 10} fill={group.color} fontSize={Math.max(20, (imageRef.current?.naturalWidth || 600) * 0.04)} fontWeight="700">{index + 1}</text>
                </g>)}
              </g>)}
              {segmentationPredictions.map((prediction, index) => prediction.points?.length > 2 && <polygon key={prediction.detection_id || `seg-${index}`} points={prediction.points.map((point) => `${point.x},${point.y}`).join(" ")} fill={prediction.class === "inner-ring" ? "rgba(59,130,246,0.16)" : "rgba(16,185,129,0.12)"} stroke={prediction.class === "inner-ring" ? "#60a5fa" : "#34d399"} strokeWidth={Math.max(2, (imageRef.current?.naturalWidth || 600) * 0.003)} />)}
              {innerCircleCandidate && innerCircleCandidate.diameterPx > 0 && <ellipse cx={innerCircleCandidate.centerX} cy={innerCircleCandidate.centerY} rx={innerCircleCandidate.radiusX} ry={innerCircleCandidate.radiusY} fill="none" stroke={innerCircleCandidate.status === "CANDIDATE" ? "#42e89a" : "#ffb703"} strokeWidth={Math.max(4, (imageRef.current?.naturalWidth || 600) * 0.006)} strokeDasharray="10 7" />}
            </svg>
          </div>}
        </div>}

        <div className="space-y-2 rounded-xl bg-muted/40 p-3">
          <div className="flex items-center justify-between text-xs"><span className="font-medium text-foreground">AI ယုံကြည်မှုအဆင့် (Confidence)</span><span className="font-semibold tabular-nums text-primary">{Math.round(confidence * 100)}%</span></div>
          <input type="range" min="0.10" max="0.95" step="0.05" value={confidence} onChange={(event) => setConfidence(Number(event.target.value))} className="w-full accent-primary" aria-label="AI confidence threshold" />
          <p className="text-[11px] text-muted-foreground">မဖမ်းမိပါက 30–45% သို့ လျှော့စမ်းပြီး၊ မှားဖမ်းမှုများပါက 60–80% သို့ တိုးပါ။</p>
        </div>
        <button onClick={handleDetect} disabled={!imageReady || busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {busy ? <RefreshCw size={16} className="animate-spin" /> : <ScanSearch size={16} />}{busy ? "Cloud AI စစ်ဆေးနေသည်…" : "လက်စွပ် ရှာဖွေမည်"}
        </button>
        <button type="button" onClick={handleSegment} disabled={!imageReady || !detections.length || segmentationBusy} className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/50 bg-sky-500/10 py-3 text-sm font-semibold text-foreground disabled:opacity-50">
          {segmentationBusy ? <RefreshCw size={16} className="animate-spin" /> : <ScanSearch size={16} />}{segmentationBusy ? "Roboflow Segmentation စစ်ဆေးနေသည်…" : "② Model 1 Box → Auto Crop → Model 2"}
        </button>
        {segmentationMessage && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{segmentationMessage}</p>}
        {segmentationPredictions.length > 0 && <p className="text-[11px] text-muted-foreground">Polygon mask: {segmentationPredictions.filter((item) => item.class === "outer-ring").length} Outer · {segmentationPredictions.filter((item) => item.class === "inner-ring").length} Inner</p>}
        {inferenceMs !== null && <p className="text-[11px] text-muted-foreground">Server inference time: {inferenceMs.toFixed(0)} ms</p>}
        {message && <p role="status" className="text-xs leading-relaxed text-muted-foreground">{message}</p>}
      </div>

      {detections.length > 0 && <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center gap-2"><Ruler size={17} className="text-primary" /><h2 className="text-sm font-semibold">လက်စွပ်အတွင်းအချင်း တိုင်းတာရန်</h2></div>
        <p className="text-xs leading-relaxed text-muted-foreground">Test Page နည်းလမ်းအတိုင်း Reference အလျားနှင့် ပုံပေါ်ရှိ လက်စွပ်အတွင်းအစွန်းကို ကိုယ်တိုင်ရွေးပြီး mm တွက်ချက်ပါမည်။ AI Bounding Box အတွင်း အမှတ် ၄ ခုကို ရွေးပြီး ထောင့်မှန် ၂ ဘက်၏ ပျမ်းမျှကို တွက်ချက်ပါမည်။</p>
        <label className="block space-y-1 text-xs"><span className="font-medium">Reference အလျား (mm)</span><input type="number" inputMode="decimal" min="10" max="500" step="0.01" value={referenceMm} onChange={(event) => setReferenceMm(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label>
        <p className="text-[11px] text-muted-foreground">ID-1 ဘဏ်ကတ်၏ အလျားကို အသုံးပြုပါက 85.60 mm ဖြစ်သည်။ Reference နှင့် လက်စွပ်သည် တစ်ပြင်တည်းရှိပြီး ကင်မရာကို မျက်နှာပြင်နှင့် တတ်နိုင်သမျှ ထောင့်မှန်ထားပါ။</p>
        <label className="block space-y-1 text-xs"><span className="font-medium">Caliper ဖြင့် တိုင်းထားသော အတွင်းအချင်း (mm) — အမှန်တကယ် Reference</span><input type="number" inputMode="decimal" min="10" max="30" step="0.01" value={caliperMm} onChange={(event) => setCaliperMm(event.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" placeholder="ဥပမာ 17.25" /><span className="text-[10px] text-muted-foreground">Measurement report တင်ချိန်တွင် ထည့်ပါ။ App-Caliper ကွာခြားချက်ကို Cloud Report ထဲတွင် သိမ်းမည်။</span></label>
        {diameterMm !== null && caliperValid && <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs space-y-1"><p>App နှင့် Caliper ကွာခြားချက်: <strong>{Math.abs(diameterMm - caliperValue).toFixed(3)} mm ({caliperErrorPercent?.toFixed(2)}%)</strong></p><p>Signed Error: {caliperErrorMm?.toFixed(3)} mm (App − Caliper)</p><p className={Math.abs(diameterMm - caliperValue) <= 0.2 ? "text-emerald-600 font-semibold" : "text-amber-600 font-semibold"}>{Math.abs(diameterMm - caliperValue) <= 0.2 ? "≤ 0.20 mm စမ်းသပ် threshold အတွင်း" : "0.20 mm threshold ကျော် — calibration/point selection ပြန်စစ်ပါ"}</p></div>}
        <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 space-y-2">
          <p className="text-xs font-semibold">Experimental AI Box + Inner Circle Edge Scan</p>
          <p className="text-[11px] text-muted-foreground">AI Ring box အတွင်း pixel luminance edge များကို radial scan လုပ်၍ အတွင်းအပေါက် candidate ကို ခန့်မှန်းမည်။ OpenCV/AI segmentation မဟုတ်သေးသော heuristic စမ်းသပ်မှုဖြစ်ပြီး အလိုအလျောက် mm တိုင်းတာချက်အဖြစ် မယူဆပါနှင့်။</p>
          <button type="button" disabled={!imageReady || detections.length === 0} onClick={() => { const image = imageRef.current; if (!image || !detections[0]) { setMessage("AI Ring detection ကို အရင်လုပ်ပါ။"); return; } const candidate = findInnerCircleCandidate(image, detections[0]); setInnerCircleCandidate(candidate); setMessage(candidate.status === "CANDIDATE" ? "Inner Circle candidate တွေ့သည်။ Caliper ဖြင့် အတည်ပြုပါ။" : "Inner Circle candidate ယုံကြည်မှုနည်း / မတွေ့ပါ။"); }} className="w-full rounded-xl border border-primary/40 px-3 py-2.5 text-xs font-semibold disabled:opacity-40">③ AI Box အတွင်း Inner Circle Candidate ရှာမည်</button>
          {innerCircleCandidate && <div className="text-xs space-y-1"><p>Status: <strong>{innerCircleCandidate.status}</strong> · Candidate confidence {(innerCircleCandidate.confidence * 100).toFixed(0)}%</p><p>Candidate diameter: {innerCircleCandidate.diameterPx.toFixed(1)} px · valid rays {innerCircleCandidate.validRayPercent.toFixed(0)}%</p><p className="text-muted-foreground">{innerCircleCandidate.note}</p></div>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { setCalibrationPoints([]); setInnerPoints([]); setPixelsPerMm(0); setDiameterMm(null); setDiameterAxes(null); setMeasureMode("calibration"); setMessage("Reference ပစ္စည်း၏ အစွန်းနှစ်ဖက်ကို ပုံပေါ်တွင် တစ်ချက်စီနှိပ်ပါ။"); }} className={`rounded-xl px-3 py-2.5 text-xs font-semibold ${measureMode === "calibration" ? "bg-primary text-primary-foreground" : "border border-border"}`}>① Reference အမှတ်ပေးရန်</button>
          <button type="button" disabled={!pixelsPerMm} onClick={() => { setInnerPoints([]); setDiameterMm(null); setDiameterAxes(null); setMeasureMode("inner"); setMessage("ဘယ်/ညာ အတွင်းအစွန်း ၂ မှတ်၊ ပြီးလျှင် အပေါ်/အောက် အတွင်းအစွန်း ၂ မှတ်ကို အစဉ်လိုက်ရွေးပါ။"); }} className={`rounded-xl px-3 py-2.5 text-xs font-semibold disabled:opacity-40 ${measureMode === "inner" ? "bg-primary text-primary-foreground" : "border border-border"}`}>② အတွင်းအချင်းရွေးရန်</button>
        </div>
        {pixelsPerMm > 0 && <p className="text-xs text-emerald-500">Calibration: {pixelsPerMm.toFixed(2)} pixels/mm</p>}
        <button type="button" onClick={() => { resetMeasurement(); setMessage("တိုင်းတာမှုကို ပြန်စပါ။"); }} className="flex items-center gap-2 text-xs text-muted-foreground"><RotateCcw size={13} /> တိုင်းတာမှု ပြန်စရန်</button>
        {diameterMm !== null && closestSize && <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-1">
          <p className="text-xs text-muted-foreground">ခန့်မှန်း အတွင်းအချင်း</p>
          <p className="text-2xl font-bold text-primary tabular-nums">{diameterMm.toFixed(2)} mm</p>
          {diameterAxes && <div className="mt-2 space-y-1 text-[11px] text-muted-foreground"><p>ဘယ်/ညာ အချင်း: {diameterAxes.horizontal.toFixed(2)} mm</p><p>အပေါ်/အောက် အချင်း: {diameterAxes.vertical.toFixed(2)} mm</p><p>၂ ဘက်ကွာခြားမှု: {diameterAxes.differencePercent.toFixed(1)}% {diameterAxes.differencePercent > 15 ? "· ပြန်တိုင်းရန်" : "· အဆင်ပြေ"}</p></div>}
          <div className="mt-3 rounded-lg border border-border p-3 space-y-1 text-[11px]">
            <p className="font-semibold text-foreground">Cloudflare သိမ်းဆည်းမှု</p>
            <p className="text-muted-foreground">Hybrid Report: Ring တိုင်းတာချက် + ရရှိနိုင်သော ARCore Depth Snapshot တစ်ခုတည်းတွင် သိမ်းမည်။</p>
            <p className={ringCloudStatus === "success" ? "text-emerald-600" : ringCloudStatus === "error" ? "text-red-500" : "text-muted-foreground"}>
              {ringCloudStatus === "uploading" ? "တိုင်းတာချက်ကို Cloudflare သို့ ပို့နေသည်…" : ringCloudStatus === "success" ? "Cloudflare D1 တွင် သိမ်းဆည်းပြီးပါပြီ" : ringCloudStatus === "error" ? "Cloud upload မအောင်မြင်ပါ။ ဖုန်းထဲရှိ ရလဒ်ကိုသာ ရရှိထားသည်။" : "Cloud upload စောင့်ဆိုင်းနေသည်"}
            </p>
            {ringCloudReportId && <p className="break-all text-foreground">Report ID: {ringCloudReportId}</p>}
            {ringCloudReportUrl && <a href={ringCloudReportUrl} target="_blank" rel="noreferrer" className="text-primary underline">Cloud Report ဖွင့်ရန်</a>}
            <p className="text-muted-foreground">ဓာတ်ပုံကို JPEG အဖြစ် 1280px အများဆုံးနှင့် ပို့ရန်ကြိုးစားမည်။ ဖိုင်ကြီးလွန်းပါက ကိန်းဂဏန်းရလဒ်များကိုသာ ပို့မည်။</p>
          </div>
          <p className="text-sm font-semibold text-emerald-500">အနီးစပ်ဆုံး မြန်မာ Size {closestSize.size}</p>
          <p className="text-[11px] text-muted-foreground">Size {closestSize.size} သတ်မှတ်အချင်း {closestSize.diameterMm.toFixed(2)} mm · ကွာခြားချက် {Math.abs(closestSize.diameterMm - diameterMm).toFixed(2)} mm</p>
        </div>}
        <div className="overflow-hidden rounded-xl border border-border">
          <div className="bg-muted/40 px-3 py-2 text-xs font-semibold">မြန်မာ Size ဇယား (စမ်းသပ်ဆဲ)</div>
          <p className="px-3 py-2 text-[10px] leading-relaxed text-muted-foreground">Size 15 = 17.89 mm ကို အခြေခံ၍ တစ်ဆင့်လျှင် ⅓ mm ခန့်မှန်းထားသော Project ဇယားဖြစ်သည်။ တရားဝင်/ဆိုင်တိုင်းသုံး စံနှုန်းဟု မယူဆပါနှင့်။</p>
          <div className="max-h-52 overflow-y-auto">
            <table className="w-full text-xs tabular-nums"><thead className="sticky top-0 bg-card"><tr className="text-muted-foreground"><th className="px-3 py-2 text-left">Size</th><th className="px-3 py-2 text-right">အချင်း mm</th><th className="px-3 py-2 text-right">စက်ဝန်း mm</th></tr></thead>
              <tbody>{sizeTable.map((item) => <tr key={item.size} className={closestSize?.size === item.size ? "bg-primary/15 text-primary font-semibold" : "border-t border-border/50"}><td className="px-3 py-1.5"> {item.size}</td><td className="px-3 py-1.5 text-right">{item.diameterMm.toFixed(2)}</td><td className="px-3 py-1.5 text-right">{item.circumferenceMm.toFixed(2)}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </div>}

      <p className="px-2 text-[11px] leading-relaxed text-muted-foreground">သတိပြုရန် — ဤနည်းသည် ဓာတ်ပုံအခြေပြု assisted measurement ဖြစ်ပြီး ARCore Depth တိုင်းတာမှု မဟုတ်ပါ။ အလင်းပြန်သောရွှေမျက်နှာပြင်၊ ကင်မရာထောင့်၊ Reference နှင့် လက်စွပ် မျက်နှာပြင်တစ်ပြင်တည်း မရှိခြင်းတို့ကြောင့် အမှားရှိနိုင်သည်။ လက်တွေ့အရွယ်အစားကို Caliper သို့မဟုတ် Ring Mandrel ဖြင့် အတည်ပြုပါ။</p>
    </div>
  );
}

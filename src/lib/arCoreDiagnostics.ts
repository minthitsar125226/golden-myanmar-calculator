import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export interface ArCoreDiagnosticResult {
  availability?: string;
  supported: boolean;
  depthSupported: boolean;
  status: string;
  message: string;
}

export interface ArCoreDepthFrameEvent {
  cloudUploadStatus?: string;
  cloudReportId?: string;
  cloudReportUrl?: string;
  status: string;
  frameCount?: number;
  width?: number;
  height?: number;
  validSamplePercent?: number;
  averageDepthMm?: number;
  centerDepthMm?: number;
  reticleDepthMm?: number;
  reticleXNormalized?: number;
  reticleYNormalized?: number;
  depthMapGridWidth?: number;
  depthMapGridHeight?: number;
  depthMapMm?: number[];
  cameraFocalLengthPxX?: number;
  cameraFocalLengthPxY?: number;
  cameraPrincipalPointPxX?: number;
  cameraPrincipalPointPxY?: number;
  cameraImageWidth?: number;
  cameraImageHeight?: number;
  cameraPoseMatrix4x4?: string;
  cameraGeometryAvailable?: boolean;
  cameraGeometryError?: string;
  message?: string;
  tap1DepthMm?: number;
  tap2DepthMm?: number;
  point1Xmm?: number;
  point1Ymm?: number;
  point1Zmm?: number;
  point2Xmm?: number;
  point2Ymm?: number;
  point2Zmm?: number;
  distanceMm?: number;
  note?: string;
}

export interface ArCoreCloudFrameEvent {
  status: string;
  frameCount?: number;
  frameId?: string;
  frameTimestampNs?: number;
  capturedAtMs?: number;
  width?: number;
  height?: number;
  imageBase64?: string;
  depthWidth?: number;
  depthHeight?: number;
  depthMapGridWidth?: number;
  depthMapGridHeight?: number;
  depthMapMm?: number[];
  validSamplePercent?: number;
  averageDepthMm?: number;
  centerDepthMm?: number;
  reticleDepthMm?: number;
  reticleXNormalized?: number;
  reticleYNormalized?: number;
  cameraFocalLengthPxX?: number;
  cameraFocalLengthPxY?: number;
  cameraPrincipalPointPxX?: number;
  cameraPrincipalPointPxY?: number;
  cameraImageWidth?: number;
  cameraImageHeight?: number;
  cameraPoseMatrix4x4?: string;
  cameraGeometryAvailable?: boolean;
  cameraGeometryError?: string;
  frameAlignment?: string;
  message?: string;
}

interface ArCoreDiagnosticsNativePlugin {
  checkDepthSupport(): Promise<ArCoreDiagnosticResult>;
  requestInstallOrUpdate(): Promise<{ status: string; message: string }>;
  startLiveDepthTest(): Promise<{ status: string; message: string }>;
  stopLiveDepthTest(): Promise<{ status: string; message: string }>;
  updateCloudDetectionStatus(options: { status: string }): Promise<{ status: string }>;
  updateAutoMeasureLabel(options: { text: string }): Promise<{ status: string }>;
  updateRingDetections(options: { boxesJson: string; frameId: string }): Promise<{ status: string; count?: number; depthEstimates?: Array<{ status: string; distanceMm: number | null; medianDepthMm: number | null; validSamplePercent: number; validSampleCount: number; sampleCount: number }> }>;
  measureInnerMask(options: { frameId: string; pointsJson: string }): Promise<{ status: string; diameterMm: number | null; majorDiameterMm?: number | null; minorDiameterMm?: number | null; axisRatio?: number; validPointCount?: number; candidatePointCount?: number; validPointPercent?: number; note?: string }>;
  addListener(
    eventName: "depthFrame",
    listenerFunc: (event: ArCoreDepthFrameEvent) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "cloudFrame",
    listenerFunc: (event: ArCoreCloudFrameEvent) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "autoMeasureRequested",
    listenerFunc: () => void,
  ): Promise<PluginListenerHandle>;
}

const NativeArCoreDiagnostics = registerPlugin<ArCoreDiagnosticsNativePlugin>("ArCoreDiagnostics");

export const ArCoreDiagnostics = {
  checkDepthSupport: () => NativeArCoreDiagnostics.checkDepthSupport(),
  requestInstallOrUpdate: () => NativeArCoreDiagnostics.requestInstallOrUpdate(),
  startLiveDepthTest: () => NativeArCoreDiagnostics.startLiveDepthTest(),
  stopLiveDepthTest: () => NativeArCoreDiagnostics.stopLiveDepthTest(),
  updateCloudDetectionStatus: (status: string) => NativeArCoreDiagnostics.updateCloudDetectionStatus({ status }),
  updateAutoMeasureLabel: (text: string) => NativeArCoreDiagnostics.updateAutoMeasureLabel({ text }),
  updateRingDetections: (boxes: Array<{ x: number; y: number; width: number; height: number; confidence: number }>, frameId: string) =>
    NativeArCoreDiagnostics.updateRingDetections({ boxesJson: JSON.stringify(boxes), frameId }),
  measureInnerMask: (points: Array<{ x: number; y: number }>, frameId: string) =>
    NativeArCoreDiagnostics.measureInnerMask({ pointsJson: JSON.stringify(points), frameId }),
  addDepthFrameListener: (listener: (event: ArCoreDepthFrameEvent) => void) =>
    NativeArCoreDiagnostics.addListener("depthFrame", listener),
  addCloudFrameListener: (listener: (event: ArCoreCloudFrameEvent) => void) =>
    NativeArCoreDiagnostics.addListener("cloudFrame", listener),
  addAutoMeasureListener: (listener: () => void) =>
    NativeArCoreDiagnostics.addListener("autoMeasureRequested", listener),
};

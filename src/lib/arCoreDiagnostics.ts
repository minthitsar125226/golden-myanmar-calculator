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
  reticleYNormalized?: number;\n  depthMapGridWidth?: number;\n  depthMapGridHeight?: number;\n  depthMapMm?: number[];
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

interface ArCoreDiagnosticsNativePlugin {
  checkDepthSupport(): Promise<ArCoreDiagnosticResult>;
  requestInstallOrUpdate(): Promise<{ status: string; message: string }>;
  startLiveDepthTest(): Promise<{ status: string; message: string }>;
  stopLiveDepthTest(): Promise<{ status: string; message: string }>;
  addListener(
    eventName: "depthFrame",
    listenerFunc: (event: ArCoreDepthFrameEvent) => void,
  ): Promise<PluginListenerHandle>;
}

const NativeArCoreDiagnostics = registerPlugin<ArCoreDiagnosticsNativePlugin>("ArCoreDiagnostics");

export const ArCoreDiagnostics = {
  checkDepthSupport: () => NativeArCoreDiagnostics.checkDepthSupport(),
  requestInstallOrUpdate: () => NativeArCoreDiagnostics.requestInstallOrUpdate(),
  startLiveDepthTest: () => NativeArCoreDiagnostics.startLiveDepthTest(),
  stopLiveDepthTest: () => NativeArCoreDiagnostics.stopLiveDepthTest(),
  addDepthFrameListener: (listener: (event: ArCoreDepthFrameEvent) => void) =>
    NativeArCoreDiagnostics.addListener("depthFrame", listener),
};

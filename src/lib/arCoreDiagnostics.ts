import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";

export interface ArCoreDiagnosticResult {
  availability?: string;
  supported: boolean;
  depthSupported: boolean;
  status: string;
  message: string;
}

export interface ArCoreDepthFrameEvent {\n  cloudUploadStatus?: string;\n  cloudReportId?: string;\n  cloudReportUrl?: string;
  status: string;
  frameCount?: number;
  width?: number;
  height?: number;
  validSamplePercent?: number;
  averageDepthMm?: number;
  centerDepthMm?: number;
  message?: string;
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

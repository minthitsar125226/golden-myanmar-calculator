import { registerPlugin } from "@capacitor/core";

export interface ArCoreDiagnosticResult {
  availability?: string;
  supported: boolean;
  depthSupported: boolean;
  status: string;
  message: string;
}

interface ArCoreDiagnosticsNativePlugin {
  checkDepthSupport(): Promise<ArCoreDiagnosticResult>;
  requestInstallOrUpdate(): Promise<{ status: string; message: string }>;
}

const NativeArCoreDiagnostics = registerPlugin<ArCoreDiagnosticsNativePlugin>("ArCoreDiagnostics");

export const ArCoreDiagnostics = {
  checkDepthSupport: () => NativeArCoreDiagnostics.checkDepthSupport(),
  requestInstallOrUpdate: () => NativeArCoreDiagnostics.requestInstallOrUpdate(),
};

import { Capacitor, registerPlugin } from '@capacitor/core';

export type ArCoreDepthSupport = {
  available: boolean;
  depthSupported: boolean;
  status:
    | 'supported'
    | 'camera_permission_required'
    | 'arcore_not_supported'
    | 'depth_not_supported'
    | 'check_failed'
    | 'checking'
    | string;
  availability?: string;
  message?: string;
};

type ArCoreDepthNativePlugin = {
  checkDepthSupport(): Promise<ArCoreDepthSupport>;
};

const ArCoreDepth = registerPlugin<ArCoreDepthNativePlugin>('ArCoreDepth');

/**
 * Checks native ARCore + Depth API support on Android.
 * This is a capability probe only; it does not start ARCore's camera session
 * or return a depth frame. Web/browser builds intentionally report unsupported.
 */
export async function checkArCoreDepthSupport(): Promise<ArCoreDepthSupport> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return {
      available: false,
      depthSupported: false,
      status: 'android_native_required',
    };
  }

  try {
    return await ArCoreDepth.checkDepthSupport();
  } catch (error) {
    return {
      available: false,
      depthSupported: false,
      status: 'plugin_call_failed',
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

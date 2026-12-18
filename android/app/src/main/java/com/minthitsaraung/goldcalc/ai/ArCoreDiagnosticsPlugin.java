package com.minthitsaraung.goldcalc.ai;

import android.Manifest;
import android.content.pm.PackageManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PermissionState;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.ar.core.ArCoreApk;
import com.google.ar.core.Config;
import com.google.ar.core.Session;

@CapacitorPlugin(
    name = "ArCoreDiagnostics",
    permissions = { @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }) }
)
public class ArCoreDiagnosticsPlugin extends Plugin {

    @PluginMethod
    public void checkDepthSupport(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermissionCallback");
            return;
        }
        performDepthCheck(call);
    }

    @PermissionCallback
    private void cameraPermissionCallback(PluginCall call) {
        if (call == null) return;
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            JSObject result = new JSObject();
            result.put("supported", false);
            result.put("depthSupported", false);
            result.put("status", "CAMERA_PERMISSION_DENIED");
            result.put("message", "ကင်မရာအသုံးပြုခွင့် မပေးထားပါ။");
            call.resolve(result);
            return;
        }
        performDepthCheck(call);
    }

    private void performDepthCheck(PluginCall call) {
        JSObject result = new JSObject();
        try {
            ArCoreApk.Availability availability =
                ArCoreApk.getInstance().checkAvailability(getContext());
            result.put("availability", availability.name());
            result.put("supported", availability.isSupported());

            if (!availability.isSupported()) {
                result.put("depthSupported", false);
                result.put("status", "ARCORE_UNSUPPORTED");
                result.put("message", "ဤစက်တွင် ARCore ကို မပံ့ပိုးပါ သို့မဟုတ် စစ်ဆေးမှု မပြီးသေးပါ။");
                call.resolve(result);
                return;
            }

            Session session = null;
            try {
                session = new Session(getContext());
                Config config = new Config(session);
                config.setDepthMode(Config.DepthMode.AUTOMATIC);
                boolean depthSupported = session.isDepthModeSupported(Config.DepthMode.AUTOMATIC);
                result.put("depthSupported", depthSupported);
                result.put("status", depthSupported ? "DEPTH_SUPPORTED" : "DEPTH_UNSUPPORTED");
                result.put("message", depthSupported
                    ? "ARCore Depth API ကို ဤစက်တွင် အသုံးပြုနိုင်သည်။"
                    : "ARCore ရှိသော်လည်း Depth API ကို မပံ့ပိုးပါ။");
            } finally {
                if (session != null) session.close();
            }
        } catch (com.google.ar.core.exceptions.UnavailableArcoreNotInstalledException e) {
            result.put("supported", false);
            result.put("depthSupported", false);
            result.put("status", "ARCORE_NOT_INSTALLED");
            result.put("message", "Google Play Services for AR ကို Install လုပ်ရန်လိုသည်။");
        } catch (com.google.ar.core.exceptions.UnavailableApkTooOldException e) {
            result.put("supported", true);
            result.put("depthSupported", false);
            result.put("status", "ARCORE_UPDATE_REQUIRED");
            result.put("message", "Google Play Services for AR ကို Update လုပ်ရန်လိုသည်။");
        } catch (com.google.ar.core.exceptions.UnavailableSdkTooOldException e) {
            result.put("supported", true);
            result.put("depthSupported", false);
            result.put("status", "SDK_UPDATE_REQUIRED");
            result.put("message", "App ၏ ARCore SDK ကို Update လုပ်ရန်လိုသည်။");
        } catch (Exception e) {
            result.put("supported", false);
            result.put("depthSupported", false);
            result.put("status", "CHECK_FAILED");
            result.put("message", e.getMessage() == null ? "ARCore စစ်ဆေးမှု မအောင်မြင်ပါ။" : e.getMessage());
        }
        call.resolve(result);
    }

    @PluginMethod
    public void requestInstallOrUpdate(PluginCall call) {
        try {
            ArCoreApk.InstallStatus status =
                ArCoreApk.getInstance().requestInstall(getActivity(), true);
            JSObject result = new JSObject();
            result.put("status", status.name());
            result.put("message", status == ArCoreApk.InstallStatus.INSTALL_REQUESTED
                ? "Google Play Services for AR Install/Update လုပ်ရန် တောင်းဆိုထားသည်။ ပြီးဆုံးပြီးနောက် ထပ်စစ်ပါ။"
                : "Google Play Services for AR အသင့်ဖြစ်နေသည်။");
            call.resolve(result);
        } catch (Exception e) {
            call.reject("ARCore Install/Update မလုပ်နိုင်ပါ: " + e.getMessage(), e);
        }
    }
}

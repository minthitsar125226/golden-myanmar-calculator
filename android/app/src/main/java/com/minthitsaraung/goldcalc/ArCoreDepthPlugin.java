package com.minthitsaraung.goldcalc;

import android.Manifest;
import android.content.pm.PackageManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.ar.core.ArCoreApk;
import com.google.ar.core.Config;
import com.google.ar.core.Session;

@CapacitorPlugin(name = "ArCoreDepth")
public class ArCoreDepthPlugin extends Plugin {

    @PluginMethod
    public void checkDepthSupport(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", false);
        result.put("depthSupported", false);
        result.put("status", "checking");

        if (getContext().checkSelfPermission(Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
            result.put("status", "camera_permission_required");
            call.resolve(result);
            return;
        }

        Session session = null;
        try {
            ArCoreApk.Availability availability =
                    ArCoreApk.getInstance().checkAvailability(getContext());
            result.put("availability", availability.name());

            if (!availability.isSupported()) {
                result.put("status", "arcore_not_supported");
                call.resolve(result);
                return;
            }

            session = new Session(getContext());
            Config config = new Config(session);
            config.setDepthMode(Config.DepthMode.AUTOMATIC);

            boolean supported = session.isDepthModeSupported(config);
            result.put("available", true);
            result.put("depthSupported", supported);
            result.put("status", supported ? "supported" : "depth_not_supported");
        } catch (Exception exception) {
            result.put("status", "check_failed");
            result.put("message", exception.getClass().getSimpleName()
                    + ": " + exception.getMessage());
        } finally {
            if (session != null) {
                session.close();
            }
        }

        call.resolve(result);
    }
}

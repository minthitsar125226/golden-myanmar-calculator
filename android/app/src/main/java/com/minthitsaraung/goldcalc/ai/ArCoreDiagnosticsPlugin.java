package com.minthitsaraung.goldcalc.ai;

import android.Manifest;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageFormat;
import android.graphics.Rect;
import android.graphics.YuvImage;
import android.media.Image;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import android.graphics.drawable.GradientDrawable;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PermissionState;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import org.json.JSONArray;
import org.json.JSONObject;
import com.google.ar.core.ArCoreApk;
import com.google.ar.core.Config;
import com.google.ar.core.CameraConfig;
import com.google.ar.core.CameraConfigFilter;
import java.util.EnumSet;
import java.util.List;
import com.google.ar.core.Frame;
import com.google.ar.core.Session;
import com.google.ar.core.exceptions.NotYetAvailableException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.ShortBuffer;
import java.util.concurrent.atomic.AtomicBoolean;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

@CapacitorPlugin(
    name = "ArCoreDiagnostics",
    permissions = { @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }) }
)
public class ArCoreDiagnosticsPlugin extends Plugin {
    private FrameLayout liveContainer;
    private GLSurfaceView liveSurface;
    private DepthRenderer renderer;
    private TextView closeButton;
    private TextView depthStatusView;
    private TextView reticleView;
    private RingOverlayView ringOverlayView;
    private TextView zoomLabelView;
    private TextView autoMeasureButtonView;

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
            ArCoreApk.Availability availability = ArCoreApk.getInstance().checkAvailability(getContext());
            result.put("availability", availability.name());
            result.put("supported", availability.isSupported());
            if (!availability.isSupported()) {
                result.put("depthSupported", false);
                result.put("status", "ARCORE_UNSUPPORTED_OR_CHECKING");
                result.put("message", "ARCore မရနိုင်သေးပါ သို့မဟုတ် စစ်ဆေးမှု မပြီးသေးပါ။");
                call.resolve(result);
                return;
            }
            Session session = null;
            try {
                session = new Session(getContext());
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
            result.put("supported", false); result.put("depthSupported", false);
            result.put("status", "ARCORE_NOT_INSTALLED");
            result.put("message", "Google Play Services for AR ကို Install လုပ်ရန်လိုသည်။");
        } catch (com.google.ar.core.exceptions.UnavailableApkTooOldException e) {
            result.put("supported", true); result.put("depthSupported", false);
            result.put("status", "ARCORE_UPDATE_REQUIRED");
            result.put("message", "Google Play Services for AR ကို Update လုပ်ရန်လိုသည်။");
        } catch (com.google.ar.core.exceptions.UnavailableSdkTooOldException e) {
            result.put("supported", true); result.put("depthSupported", false);
            result.put("status", "SDK_UPDATE_REQUIRED");
            result.put("message", "App ၏ ARCore SDK ကို Update လုပ်ရန်လိုသည်။");
        } catch (Exception e) {
            result.put("supported", false); result.put("depthSupported", false);
            result.put("status", "CHECK_FAILED");
            result.put("message", e.getMessage() == null ? "ARCore စစ်ဆေးမှု မအောင်မြင်ပါ။" : e.getMessage());
        }
        call.resolve(result);
    }

    @PluginMethod
    public void requestInstallOrUpdate(PluginCall call) {
        try {
            ArCoreApk.InstallStatus status = ArCoreApk.getInstance().requestInstall(getActivity(), true);
            JSObject result = new JSObject();
            result.put("status", status.name());
            result.put("message", status == ArCoreApk.InstallStatus.INSTALL_REQUESTED
                ? "Google Play Services for AR Install/Update လုပ်ရန် တောင်းဆိုထားသည်။ ပြီးဆုံးပြီးနောက် ထပ်စစ်ပါ။"
                : "Google Play Services for AR အသင့်ဖြစ်နေသည်။");
            call.resolve(result);
        } catch (Exception e) { call.reject("ARCore Install/Update မလုပ်နိုင်ပါ: " + e.getMessage(), e); }
    }

    @PluginMethod
    public void startLiveDepthTest(PluginCall call) {
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "liveCameraPermissionCallback");
            return;
        }
        startLiveSession(call);
    }

    @PermissionCallback
    private void liveCameraPermissionCallback(PluginCall call) {
        if (call == null) return;
        if (getPermissionState("camera") != PermissionState.GRANTED) {
            call.reject("ကင်မရာအသုံးပြုခွင့် မရရှိပါ။");
            return;
        }
        startLiveSession(call);
    }

    private void startLiveSession(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                stopLiveSessionInternal();
                ArCoreApk.Availability availability = ArCoreApk.getInstance().checkAvailability(getContext());
                if (!availability.isSupported()) {
                    call.reject("ဤဖုန်းတွင် ARCore အသင့်မဖြစ်သေးပါ။ Availability: " + availability.name());
                    return;
                }
                Session session = new Session(getContext());
                Config config = new Config(session);
                if (!session.isDepthModeSupported(Config.DepthMode.AUTOMATIC)) {
                    session.close();
                    call.reject("ဤဖုန်းတွင် ARCore Depth Mode မရရှိပါ။");
                    return;
                }
                // Prefer the highest CPU image resolution while retaining Depth support and 30 FPS.
                // ARCore GPU texture resolution is device-selected; this improves the CPU image used by AI snapshots.
                try {
                    CameraConfigFilter cameraFilter = new CameraConfigFilter(session)
                        .setTargetFps(EnumSet.of(CameraConfig.TargetFps.TARGET_FPS_30))
                        .setDepthSensorUsage(EnumSet.of(CameraConfig.DepthSensorUsage.REQUIRE_AND_USE));
                    List<CameraConfig> cameraConfigs = session.getSupportedCameraConfigs(cameraFilter);
                    CameraConfig bestConfig = null;
                    long bestPixels = -1L;
                    for (CameraConfig candidate : cameraConfigs) {
                        long pixels = (long) candidate.getImageSize().getWidth() * candidate.getImageSize().getHeight();
                        if (pixels > bestPixels) { bestPixels = pixels; bestConfig = candidate; }
                    }
                    if (bestConfig != null) session.setCameraConfig(bestConfig);
                } catch (Exception cameraConfigError) {
                    android.util.Log.w("GoldCalcCamera", "High-resolution depth camera config unavailable; using ARCore default", cameraConfigError);
                }
                config.setDepthMode(Config.DepthMode.AUTOMATIC);
                // Close-up jewelry work needs autofocus; ARCore defaults can be fixed-focus on some devices.
                config.setFocusMode(Config.FocusMode.AUTO);
                session.configure(config);

                liveContainer = new FrameLayout(getContext());
                liveContainer.setBackgroundColor(Color.BLACK);
                liveSurface = new GLSurfaceView(getContext());
                liveSurface.setEGLContextClientVersion(2);
                depthStatusView = new TextView(getContext());
                depthStatusView.setText("ARCore စတင်နေသည်...\nDepth frame စောင့်နေသည်");
                depthStatusView.setTextColor(Color.WHITE);
                depthStatusView.setTextSize(14);
                depthStatusView.setPadding(24, 18, 24, 18);
                depthStatusView.setBackgroundColor(0xCC101820);
                ringOverlayView = new RingOverlayView(getContext());
                renderer = new DepthRenderer(session, depthStatusView, ringOverlayView);
                liveSurface.setRenderer(renderer);
                liveSurface.setRenderMode(GLSurfaceView.RENDERMODE_CONTINUOUSLY);
                liveSurface.setOnTouchListener((view, event) -> {
                    if (event.getAction() == android.view.MotionEvent.ACTION_UP && renderer != null) {
                        renderer.measureTap(event.getX() / Math.max(1f, view.getWidth()), event.getY() / Math.max(1f, view.getHeight()));
                    }
                    return true;
                });
                liveContainer.addView(liveSurface, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
                // ARCore maps camera-image coordinates into the actual preview view.
                liveContainer.addView(ringOverlayView, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
                // Native digital zoom controls (1.0x–3.0x); zoom affects preview only, not measurement data.
                LinearLayout zoomControls = new LinearLayout(getContext());
                zoomControls.setOrientation(LinearLayout.HORIZONTAL);
                zoomControls.setGravity(Gravity.CENTER);
                zoomControls.setPadding(10, 6, 10, 6);
                zoomControls.setBackgroundColor(0xAA101820);
                TextView zoomOut = new TextView(getContext());
                zoomOut.setText("−"); zoomOut.setTextColor(Color.WHITE); zoomOut.setTextSize(25);
                zoomOut.setGravity(Gravity.CENTER); zoomOut.setMinWidth(52); zoomOut.setPadding(8, 4, 8, 4);
                zoomLabelView = new TextView(getContext());
                zoomLabelView.setText("1.0×"); zoomLabelView.setTextColor(Color.WHITE);
                zoomLabelView.setTextSize(15); zoomLabelView.setGravity(Gravity.CENTER);
                zoomLabelView.setMinWidth(64);
                TextView zoomIn = new TextView(getContext());
                zoomIn.setText("+"); zoomIn.setTextColor(Color.WHITE); zoomIn.setTextSize(25);
                zoomIn.setGravity(Gravity.CENTER); zoomIn.setMinWidth(52); zoomIn.setPadding(8, 4, 8, 4);
                zoomControls.addView(zoomOut); zoomControls.addView(zoomLabelView); zoomControls.addView(zoomIn);
                FrameLayout.LayoutParams zoomParams = new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
                zoomParams.topMargin = 48;
                liveContainer.addView(zoomControls, zoomParams);
                autoMeasureButtonView = new TextView(getContext());
                autoMeasureButtonView.setText("◎  Auto Inner mm တိုင်းမည်");
                autoMeasureButtonView.setTextColor(Color.WHITE);
                autoMeasureButtonView.setTextSize(14);
                autoMeasureButtonView.setGravity(Gravity.CENTER);
                autoMeasureButtonView.setPadding(24, 14, 24, 14);
                autoMeasureButtonView.setBackgroundColor(0xDD087F5B);
                FrameLayout.LayoutParams autoMeasureParams = new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                    Gravity.TOP | Gravity.CENTER_HORIZONTAL);
                autoMeasureParams.topMargin = 112;
                liveContainer.addView(autoMeasureButtonView, autoMeasureParams);
                autoMeasureButtonView.setOnClickListener(v -> {
                    JSObject request = new JSObject();
                    request.put("source", "native_arcore_overlay");
                    notifyListeners("autoMeasureRequested", request);
                });
                zoomOut.setOnClickListener(v -> changeLiveZoom(-0.25f));
                zoomIn.setOnClickListener(v -> changeLiveZoom(0.25f));
                reticleView = new TextView(getContext());
                reticleView.setText("◎\n-- mm\nCENTER");
                reticleView.setTextColor(0xFF7CFFB2);
                reticleView.setTextSize(15);
                reticleView.setGravity(Gravity.CENTER);
                reticleView.setIncludeFontPadding(false);
                reticleView.setPadding(12, 12, 12, 12);
                GradientDrawable reticleBackground = new GradientDrawable();
                reticleBackground.setShape(GradientDrawable.OVAL);
                reticleBackground.setColor(0x66101820);
                reticleBackground.setStroke(3, 0xFF7CFFB2);
                reticleView.setBackground(reticleBackground);
                liveContainer.addView(reticleView, new FrameLayout.LayoutParams(124, 124, Gravity.CENTER));
                closeButton = new TextView(getContext());
                closeButton.setText("✕  ပိတ်မည်");
                closeButton.setTextColor(Color.WHITE);
                closeButton.setTextSize(15);
                closeButton.setPadding(28, 18, 28, 18);
                closeButton.setBackgroundColor(0xCC202020);
                FrameLayout.LayoutParams closeParams = new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                    Gravity.TOP | Gravity.END);
                closeParams.setMargins(0, 48, 20, 0);
                liveContainer.addView(closeButton, closeParams);
                FrameLayout.LayoutParams statusParams = new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                    Gravity.BOTTOM);
                statusParams.setMargins(16, 0, 16, 36);
                liveContainer.addView(depthStatusView, statusParams);
                closeButton.setOnClickListener(v -> { stopLiveSessionInternal(); emitStopped(); });
                getActivity().addContentView(liveContainer, new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
                // Dynamically-added GLSurfaceViews do not reliably receive Activity onResume;
                // explicitly resume it so the GL thread can render the AR camera texture.
                liveSurface.onResume();
                JSObject result = new JSObject();
                result.put("status", "CAMERA_SESSION_STARTING");
                result.put("message", "AR Camera Session စတင်နေသည်။ Depth frame ရရှိမှုကို စောင့်ကြည့်ပါ။");
                call.resolve(result);
            } catch (Exception e) {
                stopLiveSessionInternal();
                call.reject("AR Camera Session မစတင်နိုင်ပါ: " + e.getMessage(), e);
            }
        });
    }

    private void changeLiveZoom(float delta) {
        DepthRenderer active = renderer;
        if (active == null) return;
        float value = active.adjustZoom(delta);
        getActivity().runOnUiThread(() -> { if (zoomLabelView != null) zoomLabelView.setText(String.format(java.util.Locale.US, "%.1f×", value)); });
    }

    @PluginMethod
    public void updateCloudDetectionStatus(PluginCall call) {
        String status = call.getString("status", "Cloud AI frame result မရရှိသေးပါ။");
        getActivity().runOnUiThread(() -> {
            if (depthStatusView != null) depthStatusView.setText(status);
            JSObject result = new JSObject(); result.put("status", "UPDATED"); call.resolve(result);
        });
    }

    @PluginMethod
    public void updateRingDetections(PluginCall call) {
        String boxesJson = call.getString("boxesJson", "[]");
        String frameId = call.getString("frameId", "");
        try {
            JSONArray boxes = new JSONArray(boxesJson);
            DepthRenderer currentRenderer = renderer;
            JSONArray depthEstimates = currentRenderer == null
                ? new JSONArray() : currentRenderer.setRingBoxes(boxes, frameId);
            JSObject result = new JSObject();
            result.put("status", currentRenderer == null ? "CAMERA_NOT_RUNNING" : "OVERLAY_UPDATED");
            result.put("count", boxes.length());
            result.put("depthEstimates", depthEstimates);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Ring overlay data မမှန်ပါ: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void measureInnerMask(PluginCall call) {
        String frameId = call.getString("frameId", "");
        String pointsJson = call.getString("pointsJson", "[]");
        try {
            JSONArray points = new JSONArray(pointsJson);
            DepthRenderer currentRenderer = renderer;
            JSObject result = currentRenderer == null
                ? new JSObject() : currentRenderer.measureInnerMask(points, frameId);
            if (currentRenderer == null) {
                result.put("status", "CAMERA_NOT_RUNNING");
                result.put("diameterMm", JSONObject.NULL);
            }
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Inner mask depth measurement မအောင်မြင်ပါ: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void updateAutoMeasureLabel(PluginCall call) {
        String text = call.getString("text", "◎  Auto Inner mm တိုင်းမည်");
        getActivity().runOnUiThread(() -> {
            if (autoMeasureButtonView != null) autoMeasureButtonView.setText(text);
            JSObject result = new JSObject();
            result.put("status", autoMeasureButtonView == null ? "CAMERA_NOT_RUNNING" : "UPDATED");
            call.resolve(result);
        });
    }

    @PluginMethod
    public void stopLiveDepthTest(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopLiveSessionInternal();
            emitStopped();
            JSObject result = new JSObject();
            result.put("status", "STOPPED");
            result.put("message", "AR Camera စမ်းသပ်မှု ပိတ်ပြီးပါပြီ။");
            call.resolve(result);
        });
    }

    private void emitStopped() {
        JSObject data = new JSObject();
        data.put("status", "STOPPED");
        data.put("message", "AR Camera စမ်းသပ်မှု ပိတ်ပြီးပါပြီ။");
        notifyListeners("depthFrame", data);
    }

    private void stopLiveSessionInternal() {
        // Keep a stable renderer reference: the queued GL-thread callback may run
        // after the plugin fields are cleared below. Referencing the mutable field
        // from that callback could skip Session.close() and leak the ARCore camera.
        final DepthRenderer rendererToClose = renderer;
        final GLSurfaceView surfaceToStop = liveSurface;
        if (surfaceToStop != null) {
            if (rendererToClose != null) {
                surfaceToStop.queueEvent(rendererToClose::closeSession);
            }
            surfaceToStop.onPause();
        } else if (rendererToClose != null) {
            // Defensive cleanup if the surface was detached before shutdown.
            rendererToClose.closeSession();
        }
        if (liveContainer != null && liveContainer.getParent() instanceof android.view.ViewGroup) {
            ((android.view.ViewGroup) liveContainer.getParent()).removeView(liveContainer);
        }
        reticleView = null;
        ringOverlayView = null;
        liveSurface = null;
        liveContainer = null;
        closeButton = null;
        depthStatusView = null;
        autoMeasureButtonView = null;
        renderer = null;
    }

    @Override
    protected void handleOnPause() {
        if (liveSurface != null) {
            if (renderer != null) liveSurface.queueEvent(() -> renderer.pauseSession());
            liveSurface.onPause();
        }
    }

    @Override
    protected void handleOnResume() {
        if (liveSurface != null) {
            liveSurface.onResume();
            if (renderer != null) liveSurface.queueEvent(() -> renderer.resumeSession());
        }
    }

    @Override
    protected void handleOnDestroy() {
        stopLiveSessionInternal();
    }

    private final class RingOverlayView extends View {
        private final Paint boxPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private volatile float[][] mappedBoxes = new float[0][];

        RingOverlayView(Context context) {
            super(context);
            setWillNotDraw(false);
            setClickable(false);
            boxPaint.setColor(0xFF31E89B);
            boxPaint.setStyle(Paint.Style.STROKE);
            boxPaint.setStrokeWidth(5f);
            labelPaint.setColor(Color.WHITE);
            labelPaint.setTextSize(34f);
            labelPaint.setStyle(Paint.Style.FILL);
            labelPaint.setShadowLayer(5f, 1f, 2f, Color.BLACK);
        }

        void setMappedBoxes(float[][] boxes) {
            mappedBoxes = boxes;
            postInvalidateOnAnimation();
        }

        @Override protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float[][] boxes = mappedBoxes;
            for (int i = 0; i < boxes.length; i++) {
                float[] box = boxes[i];
                if (box == null || box.length < 6) continue;
                RectF rect = new RectF(box[0], box[1], box[2], box[3]);
                if (rect.width() < 2 || rect.height() < 2) continue;
                canvas.drawRoundRect(rect, 10f, 10f, boxPaint);
                String label = "Ring " + Math.round(Math.max(0f, Math.min(1f, box[4])) * 100f) +
                    "%" + (box[5] > 0 ? " · ~" + Math.round(box[5]) + " mm" : " · Depth --");
                canvas.drawText(label, Math.max(8f, rect.left), Math.max(38f, rect.top - 12f), labelPaint);
            }
        }
    }

    private static final class DepthSnapshot {
        final int depthWidth, depthHeight, cameraImageWidth, cameraImageHeight;
        final int[] depthMm;
        final float[] depthUvCorners;
        final float fx, fy, cx, cy;

        DepthSnapshot(int depthWidth, int depthHeight, int cameraImageWidth, int cameraImageHeight,
            int[] depthMm, float[] depthUvCorners, float fx, float fy, float cx, float cy) {
            this.depthWidth = depthWidth;
            this.depthHeight = depthHeight;
            this.cameraImageWidth = cameraImageWidth;
            this.cameraImageHeight = cameraImageHeight;
            this.depthMm = depthMm;
            this.depthUvCorners = depthUvCorners;
            this.fx = fx; this.fy = fy; this.cx = cx; this.cy = cy;
        }

        float[] mapImageNormalizedToDepthUv(float u, float v) {
            float[] c = depthUvCorners;
            float topU = c[0] * (1 - u) + c[2] * u;
            float topV = c[1] * (1 - u) + c[3] * u;
            float bottomU = c[4] * (1 - u) + c[6] * u;
            float bottomV = c[5] * (1 - u) + c[7] * u;
            return new float[]{topU * (1 - v) + bottomU * v, topV * (1 - v) + bottomV * v};
        }
    }

    private final class DepthRenderer implements GLSurfaceView.Renderer {
        private static final String VERTEX =
            "attribute vec4 aPosition; attribute vec2 aTexCoord; varying vec2 vTexCoord; " +
            "void main(){ gl_Position=aPosition; vTexCoord=aTexCoord; }";
        private static final String FRAGMENT =
            "#extension GL_OES_EGL_image_external : require\n" +
            "precision mediump float; uniform samplerExternalOES sTexture; uniform float uZoom; varying vec2 vTexCoord; " +
            "void main(){ vec2 uv=(vTexCoord-vec2(0.5))/uZoom+vec2(0.5); gl_FragColor=texture2D(sTexture,clamp(uv,0.0,1.0)); }";
        private final Session session;
        private final TextView statusView;
        private final RingOverlayView overlayView;
        private volatile float[][] ringBoxes = new float[0][];
        private long lastOverlayUpdateMs = 0;
        private final java.util.LinkedHashMap<String, DepthSnapshot> depthSnapshots = new java.util.LinkedHashMap<>();
        private final AtomicBoolean closed = new AtomicBoolean(false);
        private final FloatBuffer vertices = ByteBuffer.allocateDirect(8 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        private final FloatBuffer texCoords = ByteBuffer.allocateDirect(8 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        private int program, textureId;
        private int positionHandle, texHandle, samplerHandle, zoomHandle;
        private volatile float liveZoom = 1.0f;
        private long lastEventMs = 0;
        private long lastCloudFrameMs = 0;
        private int frameCount = 0;
        private int stableFrames = 0;
        private long stableSinceMs = 0;
        private float previousAverageMm = 0f, previousCenterMm = 0f;
        private float previousReticleMm = 0f;
        private long reticleStableSinceMs = 0;
        private long lastAutoCaptureMs = 0;
        private final AtomicBoolean tapPending = new AtomicBoolean(false);
        private volatile float tapX = -1f, tapY = -1f;
        private float firstX = -1f, firstY = -1f, firstDepth = 0f;
        private volatile int tapStage = 0;
        private int viewWidth = 1, viewHeight = 1;

        DepthRenderer(Session session, TextView statusView, RingOverlayView overlayView) {
            this.session = session;
            this.statusView = statusView;
            this.overlayView = overlayView;
            vertices.put(new float[]{-1f,-1f, 1f,-1f, -1f,1f, 1f,1f}).position(0);
            texCoords.put(new float[]{0f,1f, 1f,1f, 0f,0f, 1f,0f}).position(0);
        }

        @Override public void onSurfaceCreated(GL10 gl, EGLConfig config) {
            GLES20.glClearColor(0f,0f,0f,1f);
            int[] textures = new int[1];
            GLES20.glGenTextures(1, textures, 0);
            textureId = textures[0];
            GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textureId);
            GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
            GLES20.glTexParameteri(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
            session.setCameraTextureNames(new int[]{textureId});
            program = createProgram(VERTEX, FRAGMENT);
            positionHandle = GLES20.glGetAttribLocation(program, "aPosition");
            texHandle = GLES20.glGetAttribLocation(program, "aTexCoord");
            samplerHandle = GLES20.glGetUniformLocation(program, "sTexture");
            zoomHandle = GLES20.glGetUniformLocation(program, "uZoom");
            try { session.resume(); }
            catch (Exception e) { emitError("ARCore Session resume မအောင်မြင်ပါ: " + e.getMessage()); }
        }

        @Override public void onSurfaceChanged(GL10 gl, int width, int height) {
            GLES20.glViewport(0, 0, width, height);
            viewWidth = Math.max(1, width); viewHeight = Math.max(1, height);
            try { session.setDisplayGeometry(getActivity().getWindowManager().getDefaultDisplay().getRotation(), width, height); }
            catch (Exception ignored) {}
        }

        @Override public void onDrawFrame(GL10 gl) {
            GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
            if (closed.get()) return;
            try {
                Frame frame = session.update();
                updateRingOverlay(frame);
                vertices.position(0);
                texCoords.clear();
                frame.transformCoordinates2d(
                    com.google.ar.core.Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES,
                    vertices,
                    com.google.ar.core.Coordinates2d.TEXTURE_NORMALIZED,
                    texCoords);
                vertices.position(0);
                texCoords.position(0);
                GLES20.glUseProgram(program);
                vertices.position(0); texCoords.position(0);
                GLES20.glEnableVertexAttribArray(positionHandle);
                GLES20.glVertexAttribPointer(positionHandle, 2, GLES20.GL_FLOAT, false, 0, vertices);
                GLES20.glEnableVertexAttribArray(texHandle);
                GLES20.glVertexAttribPointer(texHandle, 2, GLES20.GL_FLOAT, false, 0, texCoords);
                GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
                GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textureId);
                GLES20.glUniform1i(samplerHandle, 0);
                GLES20.glUniform1f(zoomHandle, liveZoom);
                GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
                GLES20.glDisableVertexAttribArray(positionHandle);
                GLES20.glDisableVertexAttribArray(texHandle);
                frameCount++;
                try {
                    android.media.Image depth = frame.acquireDepthImage16Bits();
                    try {
                        android.media.Image.Plane plane = depth.getPlanes()[0];
                        ByteBuffer depthBytes = plane.getBuffer().order(ByteOrder.LITTLE_ENDIAN);
                        int rowStride = plane.getRowStride(), pixelStride = plane.getPixelStride();
                        int total = depth.getWidth() * depth.getHeight(), stride = Math.max(1, total / 2500);
                        int valid = 0; long sum = 0;
                        int centerMm = readDepthMm(depthBytes, rowStride, pixelStride, depth.getWidth()/2, depth.getHeight()/2);
                        float[] reticleUv = mapReticleToDepth(frame);
                        int reticleDepthMm = readMedianDepthMm(depthBytes, rowStride, pixelStride,
                            depth.getWidth(), depth.getHeight(), reticleUv[0], reticleUv[1]);
                        for (int i=0; i<total; i+=stride) {
                            int mm = readDepthMm(depthBytes, rowStride, pixelStride, i % depth.getWidth(), i / depth.getWidth());
                            if (mm > 0) { valid++; sum += mm; }
                        }
                        long stabilityNow = System.currentTimeMillis();
                        float averageMm = valid == 0 ? 0f : (float) sum / valid;
                        double validPercent = valid * 100.0 / Math.max(1, (total + stride - 1) / stride);
                        // Capture the camera image and depth grid from this exact ARCore Frame.
                        // The common frame timestamp allows later matching; pixel reprojection still needs validation.
                        if (stabilityNow - lastCloudFrameMs >= 1800L) {
                            emitCloudFrameFromArCore(frame, depth, stabilityNow, frameCount,
                                (float) validPercent, averageMm, centerMm, reticleDepthMm, reticleUv[0], reticleUv[1]);
                        }
                        boolean depthUsable = validPercent >= 85.0 && centerMm > 0 && averageMm > 0;
                        previousAverageMm = averageMm;
                        previousCenterMm = centerMm;
                        if (tapStage > 0 && tapPending.compareAndSet(true, false)) {
                            FloatBuffer viewPoint = ByteBuffer.allocateDirect(8).order(ByteOrder.nativeOrder()).asFloatBuffer();
                            FloatBuffer imagePoint = ByteBuffer.allocateDirect(8).order(ByteOrder.nativeOrder()).asFloatBuffer();
                            viewPoint.put(new float[]{tapX * viewWidth, tapY * viewHeight}).position(0);
                            frame.transformCoordinates2d(com.google.ar.core.Coordinates2d.VIEW, viewPoint, com.google.ar.core.Coordinates2d.IMAGE_NORMALIZED, imagePoint);
                            float imageU = (imagePoint.get(0) - 0.5f) / liveZoom + 0.5f;
                            float imageV = (imagePoint.get(1) - 0.5f) / liveZoom + 0.5f;
                            // Reject taps transformed outside the camera image instead of silently clamping
                            // them to an edge pixel, which can produce wildly incorrect 3D points.
                            boolean tapInsideImage = imageU >= 0f && imageU < 1f && imageV >= 0f && imageV < 1f;
                            if (!tapInsideImage) {
                                updateStatus("Tap သည် AR Camera ပုံအပြင်ဘက်သို့ mapping ဖြစ်နေသည်။ Preview အတွင်း ပြန်နှိပ်ပါ။");
                            }
                            int tx = Math.max(0, Math.min(depth.getWidth()-1, (int)(imageU * depth.getWidth())));
                            int ty = Math.max(0, Math.min(depth.getHeight()-1, (int)(imageV * depth.getHeight())));
                            // Use local 5x5 median to reduce single-pixel depth noise/holes.
                            int sample = tapInsideImage ? readMedianDepthMm(depthBytes, rowStride, pixelStride,
                                depth.getWidth(), depth.getHeight(), imageU, imageV) : 0;
                            if (sample > 0) {
                                com.google.ar.core.Camera camera = frame.getCamera();
                                float[] focal = camera.getImageIntrinsics().getFocalLength(), principal = camera.getImageIntrinsics().getPrincipalPoint();
                                int[] imageSize = camera.getImageIntrinsics().getImageDimensions();
                                float u = imageU * imageSize[0], v = imageV * imageSize[1], z = sample / 1000f;
                                float pointX = (u - principal[0]) / focal[0] * z, pointY = (v - principal[1]) / focal[1] * z;
                                if (tapStage == 1) {
                                    firstX = pointX; firstY = pointY; firstDepth = z; tapStage = 2;
                                    updateStatus("Point 1 Depth: " + sample + " mm\\nဒုတိယအမှတ်ကို နှိပ်ပါ");
                                } else {
                                    float dx = pointX-firstX, dy = pointY-firstY, dz = z-firstDepth;
                                    float distanceMm = (float)(Math.sqrt(dx*dx+dy*dy+dz*dz)*1000f);
                                    tapStage = 0;
                                    JSObject measurement = new JSObject();
                                    measurement.put("status", "DEPTH_MEASUREMENT_COMPLETE");
                                    measurement.put("frameCount", frameCount);
                                    measurement.put("width", depth.getWidth());
                                    measurement.put("height", depth.getHeight());
                                    measurement.put("validSamplePercent", valid * 100.0 / Math.max(1, (total + stride - 1) / stride));
                                    measurement.put("averageDepthMm", valid == 0 ? 0 : sum / valid);
                                    measurement.put("centerDepthMm", centerMm);
                                    measurement.put("tap1DepthMm", firstDepth * 1000f);
                                    measurement.put("tap2DepthMm", sample);
                                    measurement.put("point1Xmm", firstX * 1000f);
                                    measurement.put("point1Ymm", firstY * 1000f);
                                    measurement.put("point1Zmm", firstDepth * 1000f);
                                    measurement.put("point2Xmm", pointX * 1000f);
                                    measurement.put("point2Ymm", pointY * 1000f);
                                    measurement.put("point2Zmm", z * 1000f);
                                    measurement.put("distanceMm", distanceMm);
                                    measurement.put("tap1DepthSampling", "5x5_VALID_DEPTH_MEDIAN");
                                    measurement.put("tap2DepthSampling", "5x5_VALID_DEPTH_MEDIAN");
                                    measurement.put("tap2ImageUNormalized", imageU);
                                    measurement.put("tap2ImageVNormalized", imageV);
                                    measurement.put("tap2DepthPixelX", tx);
                                    measurement.put("tap2DepthPixelY", ty);
                                    measurement.put("measurementQuality", distanceMm >= 10f && distanceMm <= 30f
                                        ? "PLAUSIBLE_RING_SCALE_BUT_UNVALIDATED"
                                        : "OUTSIDE_RING_SCALE_REVIEW_REQUIRED");
                                    measurement.put("isRingDiameter", false);
                                    measurement.put("qualityNote", "3D tap distance is a diagnostic only; plausible 10-30 mm range is not proof of ring inner diameter. Depth is 5x5 valid-pixel median.");
                                    notifyListeners("depthFrame", measurement);
                                    updateStatus("ARCore 3D tap distance: " + String.format(java.util.Locale.US, "%.1f", distanceMm) + " mm\\n"
                                        + (distanceMm >= 10f && distanceMm <= 30f ? "Plausible ring-scale range (not validated)" : "Range မဖြစ်နိုင်ပါ — tap/Depth ပြန်စစ်ပါ") 
                                        + "\\nCloud သို့ ပို့နေသည်...\\nRing diameter အဖြစ် မယူဆပါနှင့်။");
                                }
                            } else updateStatus("ရွေးထားသောနေရာ Depth မရပါ။ နောက်နေရာနှိပ်ပါ");
                        }
                        long now = System.currentTimeMillis();
                        if (now - lastEventMs > 500) {
                            lastEventMs = now;
                            updateReticle(reticleDepthMm);
                            JSObject data = new JSObject();
                            data.put("status", "DEPTH_FRAME_AVAILABLE");
                            data.put("frameCount", frameCount);
                            data.put("width", depth.getWidth());
                            data.put("height", depth.getHeight());
                            data.put("validSamplePercent", validPercent);
                            data.put("averageDepthMm", averageMm);
                            data.put("centerDepthMm", centerMm);
                            data.put("reticleDepthMm", reticleDepthMm);
                            attachCameraGeometry(data, frame);
                            notifyListeners("depthFrame", data);
                            updateStatus("Depth ရရှိနေသည် | Reticle: " + (reticleDepthMm > 0 ? reticleDepthMm + " mm" : "မရသေး")
                                + "\nValid: " + String.format(java.util.Locale.US, "%.1f%%", validPercent)
                                + " | Resolution: " + depth.getWidth() + " × " + depth.getHeight());
                        }
                        if (reticleDepthMm > 0 && validPercent >= 85.0) {
                            boolean stable = previousReticleMm > 0 && Math.abs(reticleDepthMm - previousReticleMm) <= 20;
                            if (stable) {
                                if (reticleStableSinceMs == 0) reticleStableSinceMs = now;
                            } else reticleStableSinceMs = now;
                            if (reticleStableSinceMs > 0 && now - reticleStableSinceMs >= 1500 && now - lastAutoCaptureMs >= 5000) {
                                lastAutoCaptureMs = now;
                                JSObject automatic = new JSObject();
                                automatic.put("status", "DEPTH_RETICLE_AUTO_CAPTURED");
                                automatic.put("frameCount", frameCount);
                                automatic.put("width", depth.getWidth());
                                automatic.put("height", depth.getHeight());
                                automatic.put("validSamplePercent", validPercent);
                                automatic.put("averageDepthMm", averageMm);
                                automatic.put("centerDepthMm", centerMm);
                                automatic.put("reticleDepthMm", reticleDepthMm);
                                automatic.put("reticleXNormalized", reticleUv[0]);
                                automatic.put("reticleYNormalized", reticleUv[1]);
                                automatic.put("depthMapGridWidth", 24);
                                automatic.put("depthMapGridHeight", 24);
                                automatic.put("depthMapMm", buildDepthGrid(depthBytes, rowStride, pixelStride, depth.getWidth(), depth.getHeight(), 24, 24));
                                attachCameraGeometry(automatic, frame);
                                automatic.put("note", "Stable center-reticle surface range in millimeters; camera intrinsics/pose metadata attached for later calibrated geometry; not ring diameter");
                                notifyListeners("depthFrame", automatic);
                                updateStatus("Reticle Auto Record ပြီးပါပြီ\n" + reticleDepthMm + " mm | Cloud သို့ ပို့နေသည်...");
                            }
                        } else reticleStableSinceMs = 0;
                        previousReticleMm = reticleDepthMm;
                    } finally { depth.close(); }
                } catch (NotYetAvailableException e) {
                    long now = System.currentTimeMillis();
                    if (now - lastEventMs > 1500) {
                        lastEventMs = now;
                        JSObject data = new JSObject();
                        data.put("status", "WAITING_FOR_DEPTH");
                        data.put("frameCount", frameCount);
                        data.put("message", "Depth frame မရသေးပါ။ ဖုန်းကို ဖြည်းဖြည်းရွှေ့ပြီး မျက်နှာပြင်ကို စကင်ဖတ်ပါ။");
                        notifyListeners("depthFrame", data);
                        updateStatus("Depth frame စောင့်နေသည်\nဖုန်းကို ဖြည်းဖြည်းရွှေ့ပြီး ပတ်ဝန်းကျင်ကို စကင်ဖတ်ပါ");
                    }
                }
            } catch (Exception e) {
                emitError(e.getMessage());
                updateStatus("ARCore Error\n" + (e.getMessage() == null ? "မသိရှိသော အမှား" : e.getMessage()));
            }
        }

        JSONArray setRingBoxes(JSONArray boxes, String frameId) {
            float[][] parsed = new float[boxes.length()][];
            JSONArray estimates = new JSONArray();
            DepthSnapshot snapshot;
            synchronized (depthSnapshots) { snapshot = depthSnapshots.get(frameId); }
            for (int i = 0; i < boxes.length(); i++) {
                JSONObject box = boxes.optJSONObject(i);
                if (box == null) {
                    estimates.put(depthUnavailable("INVALID_BOX"));
                    continue;
                }
                float x = (float) box.optDouble("x", -1);
                float y = (float) box.optDouble("y", -1);
                float width = (float) box.optDouble("width", -1);
                float height = (float) box.optDouble("height", -1);
                float confidence = (float) box.optDouble("confidence", 0);
                if (!Float.isFinite(x) || !Float.isFinite(y) || !Float.isFinite(width) ||
                    !Float.isFinite(height) || x < 0 || y < 0 || width <= 0 || height <= 0 ||
                    x + width > 1.001f || y + height > 1.001f) {
                    estimates.put(depthUnavailable("INVALID_BOX"));
                    continue;
                }
                JSObject estimate = snapshot == null
                    ? depthUnavailable("FRAME_SNAPSHOT_EXPIRED")
                    : sampleRingDepth(snapshot, x, y, width, height);
                float distanceMm = (float) estimate.optDouble("distanceMm", 0);
                parsed[i] = new float[]{x, y, width, height, confidence, distanceMm};
                estimates.put(estimate);
            }
            ringBoxes = parsed;
            return estimates;
        }

        JSObject measureInnerMask(JSONArray points, String frameId) {
            DepthSnapshot snapshot;
            synchronized (depthSnapshots) { snapshot = depthSnapshots.get(frameId); }
            if (snapshot == null) return maskMeasurementUnavailable("FRAME_SNAPSHOT_EXPIRED");
            if (points == null || points.length() < 12) return maskMeasurementUnavailable("INSUFFICIENT_MASK_POINTS");
            if (!Float.isFinite(snapshot.fx) || !Float.isFinite(snapshot.fy) ||
                snapshot.fx <= 0 || snapshot.fy <= 0 || snapshot.cameraImageWidth <= 0 ||
                snapshot.cameraImageHeight <= 0) return maskMeasurementUnavailable("CAMERA_INTRINSICS_UNAVAILABLE");

            java.util.ArrayList<double[]> cloud = new java.util.ArrayList<>();
            int candidates = 0;
            for (int i = 0; i < points.length(); i++) {
                JSONObject point = points.optJSONObject(i);
                if (point == null) continue;
                double u = point.optDouble("x", -1), v = point.optDouble("y", -1);
                if (!Double.isFinite(u) || !Double.isFinite(v) || u < 0 || u > 1 || v < 0 || v > 1) continue;
                float[] uv = snapshot.mapImageNormalizedToDepthUv((float)u, (float)v);
                if (uv == null || !Float.isFinite(uv[0]) || !Float.isFinite(uv[1]) ||
                    uv[0] < 0 || uv[0] >= 1 || uv[1] < 0 || uv[1] >= 1) continue;
                candidates++;
                int dx = Math.min(snapshot.depthWidth - 1, Math.max(0, (int)(uv[0] * snapshot.depthWidth)));
                int dy = Math.min(snapshot.depthHeight - 1, Math.max(0, (int)(uv[1] * snapshot.depthHeight)));
                int[] patch = new int[9]; int count = 0;
                for (int oy=-1; oy<=1; oy++) for (int ox=-1; ox<=1; ox++) {
                    int px = Math.max(0, Math.min(snapshot.depthWidth-1, dx+ox));
                    int py = Math.max(0, Math.min(snapshot.depthHeight-1, dy+oy));
                    int mm = snapshot.depthMm[py * snapshot.depthWidth + px];
                    if (mm >= 100 && mm <= 5000) patch[count++] = mm;
                }
                if (count < 5) continue;
                java.util.Arrays.sort(patch, 0, count);
                double z = patch[count/2] / 1000.0;
                double imageX = u * (snapshot.cameraImageWidth - 1);
                double imageY = v * (snapshot.cameraImageHeight - 1);
                double x = (imageX - snapshot.cx) / snapshot.fx * z;
                double y = (imageY - snapshot.cy) / snapshot.fy * z;
                cloud.add(new double[]{x, y, z});
            }
            double validPercent = candidates == 0 ? 0 : cloud.size() * 100.0 / candidates;
            if (candidates < 12 || cloud.size() < 10 || validPercent < 60) {
                JSObject unavailable = maskMeasurementUnavailable("INSUFFICIENT_INNER_MASK_DEPTH");
                unavailable.put("candidatePointCount", candidates);
                unavailable.put("validPointCount", cloud.size());
                unavailable.put("validPointPercent", validPercent);
                return unavailable;
            }

            // Fit a 3D plane by the smallest eigenvector of the point covariance.
            double[] center = new double[3];
            for (double[] p : cloud) for (int k=0;k<3;k++) center[k] += p[k] / cloud.size();
            double[][] cov = new double[3][3];
            for (double[] p : cloud) for (int a=0;a<3;a++) for (int b=0;b<3;b++)
                cov[a][b] += (p[a]-center[a])*(p[b]-center[b]) / cloud.size();
            double[][] vectors = {{1,0,0},{0,1,0},{0,0,1}};
            for (int iter=0; iter<24; iter++) {
                int p=0,q=1;
                if (Math.abs(cov[0][2]) > Math.abs(cov[p][q])) { p=0; q=2; }
                if (Math.abs(cov[1][2]) > Math.abs(cov[p][q])) { p=1; q=2; }
                if (Math.abs(cov[p][q]) < 1e-12) break;
                double angle=0.5*Math.atan2(2*cov[p][q], cov[q][q]-cov[p][p]);
                double c=Math.cos(angle), sn=Math.sin(angle);
                double app=c*c*cov[p][p]-2*sn*c*cov[p][q]+sn*sn*cov[q][q];
                double aqq=sn*sn*cov[p][p]+2*sn*c*cov[p][q]+c*c*cov[q][q];
                for(int k=0;k<3;k++) if(k!=p && k!=q) {
                    double akp=c*cov[k][p]-sn*cov[k][q], akq=sn*cov[k][p]+c*cov[k][q];
                    cov[k][p]=cov[p][k]=akp; cov[k][q]=cov[q][k]=akq;
                }
                cov[p][p]=app; cov[q][q]=aqq; cov[p][q]=cov[q][p]=0;
                for(int k=0;k<3;k++) {
                    double vp=c*vectors[k][p]-sn*vectors[k][q], vq=sn*vectors[k][p]+c*vectors[k][q];
                    vectors[k][p]=vp; vectors[k][q]=vq;
                }
            }
            int normal=0;
            if(cov[1][1]<cov[normal][normal]) normal=1;
            if(cov[2][2]<cov[normal][normal]) normal=2;
            int axisA=(normal+1)%3, axisB=(normal+2)%3;
            double[] a={vectors[0][axisA],vectors[1][axisA],vectors[2][axisA]};
            double[] b={vectors[0][axisB],vectors[1][axisB],vectors[2][axisB]};
            double meanA=0,meanB=0,varianceA=0,varianceB=0,cross=0;
            for(double[] point:cloud) {
                double[] d={point[0]-center[0],point[1]-center[1],point[2]-center[2]};
                double pa=d[0]*a[0]+d[1]*a[1]+d[2]*a[2], pb=d[0]*b[0]+d[1]*b[1]+d[2]*b[2];
                meanA+=pa/cloud.size(); meanB+=pb/cloud.size();
            }
            for(double[] point:cloud) {
                double[] d={point[0]-center[0],point[1]-center[1],point[2]-center[2]};
                double pa=d[0]*a[0]+d[1]*a[1]+d[2]*a[2]-meanA, pb=d[0]*b[0]+d[1]*b[1]+d[2]*b[2]-meanB;
                varianceA+=pa*pa/cloud.size(); varianceB+=pb*pb/cloud.size(); cross+=pa*pb/cloud.size();
            }
            double trace=varianceA+varianceB, disc=Math.sqrt(Math.max(0,(varianceA-varianceB)*(varianceA-varianceB)+4*cross*cross));
            double lambda1=(trace+disc)/2, lambda2=(trace-disc)/2;
            if (!(lambda1>0 && lambda2>0)) return maskMeasurementUnavailable("INNER_MASK_ELLIPSE_FIT_FAILED");
            double majorMm=2*Math.sqrt(2*lambda1)*1000, minorMm=2*Math.sqrt(2*lambda2)*1000;
            double equivalentMm=Math.sqrt(majorMm*minorMm);
            JSObject result=new JSObject();
            result.put("status","AUTO_3D_INNER_MASK_DIAMETER_UNVALIDATED");
            result.put("diameterMm",equivalentMm);
            result.put("majorDiameterMm",majorMm);
            result.put("minorDiameterMm",minorMm);
            result.put("axisRatio",minorMm/majorMm);
            result.put("validPointCount",cloud.size());
            result.put("candidatePointCount",candidates);
            result.put("validPointPercent",validPercent);
            result.put("note","3D ellipse estimate from same-frame ARCore depth samples along Model 2 inner-mask contour; requires device/caliper validation.");
            return result;
        }

        private JSObject maskMeasurementUnavailable(String status) {
            JSObject result = new JSObject();
            result.put("status", status);
            result.put("diameterMm", JSONObject.NULL);
            result.put("majorDiameterMm", JSONObject.NULL);
            result.put("minorDiameterMm", JSONObject.NULL);
            result.put("validPointCount", 0);
            result.put("candidatePointCount", 0);
            result.put("validPointPercent", 0);
            return result;
        }

        private JSObject depthUnavailable(String status) {
            JSObject result = new JSObject();
            result.put("status", status);
            result.put("distanceMm", JSONObject.NULL);
            result.put("medianDepthMm", JSONObject.NULL);
            result.put("validSamplePercent", 0);
            result.put("validSampleCount", 0);
            result.put("sampleCount", 32);
            return result;
        }

        private JSObject sampleRingDepth(DepthSnapshot snapshot, float x, float y, float width, float height) {
            java.util.ArrayList<Integer> samples = new java.util.ArrayList<>();
            int candidates = 0;
            // Probe two elliptical bands around the predicted ring boundary (32 points total).
            // This gives sparse ARCore depth grids more chances to intersect the ring surface
            // while avoiding the usually hollow center of a ring detection box.
            final float[] radii = new float[]{0.36f, 0.47f};
            for (float radius : radii) {
                for (int point = 0; point < 16; point++) {
                    double angle = (Math.PI * 2.0 * point) / 16.0;
                    float u = x + width * (0.5f + (float) Math.cos(angle) * radius);
                    float v = y + height * (0.5f + (float) Math.sin(angle) * radius);
                    float[] uv = snapshot.mapImageNormalizedToDepthUv(u, v);
                    if (uv == null || !Float.isFinite(uv[0]) || !Float.isFinite(uv[1]) ||
                        uv[0] < 0 || uv[0] >= 1 || uv[1] < 0 || uv[1] >= 1) continue;
                    candidates++;
                    int cx = Math.min(snapshot.depthWidth - 1, Math.max(0, (int) (uv[0] * snapshot.depthWidth)));
                    int cy = Math.min(snapshot.depthHeight - 1, Math.max(0, (int) (uv[1] * snapshot.depthHeight)));
                    int[] patch = new int[9];
                    int count = 0;
                    for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
                        int px = Math.max(0, Math.min(snapshot.depthWidth - 1, cx + dx));
                        int py = Math.max(0, Math.min(snapshot.depthHeight - 1, cy + dy));
                        int value = snapshot.depthMm[py * snapshot.depthWidth + px];
                        if (value >= 50 && value <= 10000) patch[count++] = value;
                    }
                    if (count >= 3) {
                        java.util.Arrays.sort(patch, 0, count);
                        samples.add(patch[count / 2]);
                    }
                }
            }
            double validPercent = candidates == 0 ? 0 : samples.size() * 100.0 / candidates;
            JSObject result = new JSObject();
            result.put("sampleCount", candidates);
            result.put("validSampleCount", samples.size());
            result.put("validSamplePercent", validPercent);
            if (candidates < 16 || samples.size() < 10 || validPercent < 50) {
                result.put("status", "INSUFFICIENT_RING_DEPTH_SAMPLES");
                result.put("distanceMm", JSONObject.NULL);
                result.put("medianDepthMm", JSONObject.NULL);
                return result;
            }
            java.util.Collections.sort(samples);
            int middle = samples.size() / 2;
            float medianDepthMm = samples.size() % 2 == 1 ? samples.get(middle)
                : (samples.get(middle - 1) + samples.get(middle)) / 2f;
            float centerU = (x + width * 0.5f) * (snapshot.cameraImageWidth - 1);
            float centerV = (y + height * 0.5f) * (snapshot.cameraImageHeight - 1);
            if (!Float.isFinite(snapshot.fx) || !Float.isFinite(snapshot.fy) ||
                snapshot.fx <= 0 || snapshot.fy <= 0) {
                result.put("status", "CAMERA_INTRINSICS_UNAVAILABLE");
                result.put("distanceMm", JSONObject.NULL);
                result.put("medianDepthMm", medianDepthMm);
                return result;
            }
            float zMeters = medianDepthMm / 1000f;
            float pointX = (centerU - snapshot.cx) / snapshot.fx * zMeters;
            float pointY = (centerV - snapshot.cy) / snapshot.fy * zMeters;
            float distanceMm = (float) (Math.sqrt(pointX * pointX + pointY * pointY + zMeters * zMeters) * 1000f);
            result.put("medianDepthMm", medianDepthMm);
            // Close-up jewelry work often places the ring closer than ARCore's
            // preferred 0.5–5 m depth range. Keep usable raw estimates visible,
            // but explicitly mark sub-500 mm values as lower-confidence/unvalidated.
            if (medianDepthMm < 100 || medianDepthMm > 5000) {
                result.put("status", "OUTSIDE_SUPPORTED_DEPTH_RANGE");
                result.put("distanceMm", JSONObject.NULL);
                result.put("rangeQuality", "OUTSIDE_100_TO_5000_MM");
            } else if (medianDepthMm < 500) {
                result.put("status", "DEPTH_ESTIMATE_AVAILABLE_UNVALIDATED_CLOSE_RANGE");
                result.put("distanceMm", distanceMm);
                result.put("rangeQuality", "BELOW_ARCORE_OPTIMAL_RANGE_500_MM");
                result.put("qualityNote", "Raw ARCore depth estimate at close range (<500 mm); not physically calibrated and not ring diameter.");
            } else {
                result.put("status", "DEPTH_ESTIMATE_AVAILABLE_UNVALIDATED");
                result.put("distanceMm", distanceMm);
                result.put("rangeQuality", "ARCORE_OPTIMAL_RANGE_500_TO_5000_MM");
            }
            return result;
        }

        float adjustZoom(float delta) {
            liveZoom = Math.max(1.0f, Math.min(3.0f, Math.round((liveZoom + delta) * 4f) / 4f));
            return liveZoom;
        }

        private void updateRingOverlay(Frame frame) {
            long now = System.currentTimeMillis();
            if (now - lastOverlayUpdateMs < 80) return;
            lastOverlayUpdateMs = now;
            float[][] boxes = ringBoxes;
            if (boxes.length == 0) {
                overlayView.setMappedBoxes(new float[0][]);
                return;
            }
            float[][] mapped = new float[boxes.length][];
            for (int i = 0; i < boxes.length; i++) {
                float[] box = boxes[i];
                if (box == null) continue;
                FloatBuffer imagePoints = ByteBuffer.allocateDirect(8 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
                FloatBuffer viewPoints = ByteBuffer.allocateDirect(8 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
                float left = box[0], top = box[1], right = left + box[2], bottom = top + box[3];
                imagePoints.put(new float[]{left, top, right, top, right, bottom, left, bottom}).position(0);
                frame.transformCoordinates2d(
                    com.google.ar.core.Coordinates2d.IMAGE_NORMALIZED, imagePoints,
                    com.google.ar.core.Coordinates2d.VIEW, viewPoints);
                float minX = Float.MAX_VALUE, minY = Float.MAX_VALUE;
                float maxX = -Float.MAX_VALUE, maxY = -Float.MAX_VALUE;
                for (int point = 0; point < 4; point++) {
                    float x = (viewPoints.get(point * 2) - viewWidth * 0.5f) * liveZoom + viewWidth * 0.5f;
                    float y = (viewPoints.get(point * 2 + 1) - viewHeight * 0.5f) * liveZoom + viewHeight * 0.5f;
                    minX = Math.min(minX, x); minY = Math.min(minY, y);
                    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
                }
                if (Float.isFinite(minX) && Float.isFinite(minY) &&
                    Float.isFinite(maxX) && Float.isFinite(maxY)) {
                    mapped[i] = new float[]{minX, minY, maxX, maxY, box[4], box[5]};
                }
            }
            overlayView.setMappedBoxes(mapped);
        }

        // Camera JPEG and depth grid are emitted from the same ARCore Frame and timestamp.
        // The shared frame ID is authoritative for capture pairing; image/depth pixel reprojection remains unvalidated.
        private void emitCloudFrameFromArCore(Frame frame, Image depthImage, long capturedAtMs,
            int capturedFrameCount, float validSamplePercent, float averageDepthMm,
            int centerDepthMm, int reticleDepthMm, float reticleX, float reticleY) {
            if (capturedAtMs - lastCloudFrameMs < 1800L) return;
            Image image = null;
            Bitmap decoded = null;
            Bitmap scaled = null;
            try {
                image = frame.acquireCameraImage();
                int width = image.getWidth(), height = image.getHeight();
                Image.Plane[] planes = image.getPlanes();
                ByteBuffer y = planes[0].getBuffer(), u = planes[1].getBuffer(), v = planes[2].getBuffer();
                int yRow = planes[0].getRowStride(), yPixel = planes[0].getPixelStride();
                int uRow = planes[1].getRowStride(), uPixel = planes[1].getPixelStride();
                int vRow = planes[2].getRowStride(), vPixel = planes[2].getPixelStride();
                byte[] nv21 = new byte[width * height + width * height / 2];
                int out = 0;
                for (int row = 0; row < height; row++) for (int col = 0; col < width; col++)
                    nv21[out++] = y.get(row * yRow + col * yPixel);
                for (int row = 0; row < height / 2; row++) for (int col = 0; col < width / 2; col++) {
                    nv21[out++] = v.get(row * vRow + col * vPixel);
                    nv21[out++] = u.get(row * uRow + col * uPixel);
                }

                YuvImage yuv = new YuvImage(nv21, ImageFormat.NV21, width, height, null);
                ByteArrayOutputStream rawJpeg = new ByteArrayOutputStream();
                if (!yuv.compressToJpeg(new Rect(0, 0, width, height), 70, rawJpeg)) return;
                decoded = BitmapFactory.decodeByteArray(rawJpeg.toByteArray(), 0, rawJpeg.size());
                if (decoded == null) return;
                int maxEdge = 640;
                float scale = Math.min(1f, maxEdge / (float)Math.max(decoded.getWidth(), decoded.getHeight()));
                scaled = scale < 1f
                    ? Bitmap.createScaledBitmap(decoded, Math.max(1, Math.round(decoded.getWidth() * scale)),
                        Math.max(1, Math.round(decoded.getHeight() * scale)), true)
                    : decoded;
                ByteArrayOutputStream jpeg = new ByteArrayOutputStream();
                scaled.compress(Bitmap.CompressFormat.JPEG, 68, jpeg);

                Image.Plane depthPlane = depthImage.getPlanes()[0];
                ByteBuffer depthBytes = depthPlane.getBuffer().duplicate().order(ByteOrder.LITTLE_ENDIAN);
                int depthWidth = depthImage.getWidth(), depthHeight = depthImage.getHeight();
                JSONArray depthGrid = buildDepthGrid(depthBytes, depthPlane.getRowStride(),
                    depthPlane.getPixelStride(), depthWidth, depthHeight, 24, 24);
                String frameId = capturedAtMs + "-" + capturedFrameCount;

                // Capture the official ARCore CPU-image -> depth-texture coordinate transform
                // for this exact frame. A different image/depth aspect ratio implies cropping.
                float[] cpuCorners = new float[]{0, 0, width - 1, 0, 0, height - 1, width - 1, height - 1};
                float[] depthUvCorners = new float[8];
                frame.transformCoordinates2d(com.google.ar.core.Coordinates2d.IMAGE_PIXELS,
                    cpuCorners, com.google.ar.core.Coordinates2d.TEXTURE_NORMALIZED, depthUvCorners);
                int[] depthPixels = new int[depthWidth * depthHeight];
                for (int dy = 0; dy < depthHeight; dy++) for (int dx = 0; dx < depthWidth; dx++) {
                    depthPixels[dy * depthWidth + dx] = readDepthMm(depthBytes,
                        depthPlane.getRowStride(), depthPlane.getPixelStride(), dx, dy);
                }
                float[] focal = frame.getCamera().getImageIntrinsics().getFocalLength();
                float[] principal = frame.getCamera().getImageIntrinsics().getPrincipalPoint();
                DepthSnapshot snapshot = new DepthSnapshot(depthWidth, depthHeight, width, height,
                    depthPixels, depthUvCorners, focal[0], focal[1], principal[0], principal[1]);
                synchronized (depthSnapshots) {
                    depthSnapshots.put(frameId, snapshot);
                    while (depthSnapshots.size() > 8) {
                        String oldest = depthSnapshots.keySet().iterator().next();
                        depthSnapshots.remove(oldest);
                    }
                }

                JSObject event = new JSObject();
                event.put("status", "ARCORE_CLOUD_FRAME");
                event.put("frameCount", capturedFrameCount);
                event.put("frameId", frameId);
                event.put("frameTimestampNs", frame.getTimestamp());
                event.put("capturedAtMs", capturedAtMs);
                event.put("width", Math.min(width, Math.round(width * scale)));
                event.put("height", Math.min(height, Math.round(height * scale)));
                event.put("imageBase64", Base64.encodeToString(jpeg.toByteArray(), Base64.NO_WRAP));
                event.put("depthWidth", depthWidth);
                event.put("depthHeight", depthHeight);
                event.put("depthMapGridWidth", 24);
                event.put("depthMapGridHeight", 24);
                event.put("depthMapMm", depthGrid);
                event.put("validSamplePercent", validSamplePercent);
                event.put("averageDepthMm", averageDepthMm);
                event.put("centerDepthMm", centerDepthMm);
                event.put("reticleDepthMm", reticleDepthMm);
                event.put("reticleXNormalized", reticleX);
                event.put("reticleYNormalized", reticleY);
                event.put("frameAlignment", "SAME_FRAME_ARCORE_IMAGE_TO_DEPTH_TRANSFORM_CAPTURED");
                attachCameraGeometry(event, frame);
                notifyListeners("cloudFrame", event);
                lastCloudFrameMs = capturedAtMs;
            } catch (NotYetAvailableException ignored) {
                // Camera image can lag the current ARCore frame; retry on a later frame.
            } catch (Exception e) {
                JSObject event = new JSObject();
                event.put("status", "CLOUD_FRAME_ERROR");
                event.put("message", e.getMessage() == null ? "ARCore paired image/depth capture failed" : e.getMessage());
                notifyListeners("cloudFrame", event);
            } finally {
                if (image != null) image.close();
                if (scaled != null && scaled != decoded) scaled.recycle();
                if (decoded != null) decoded.recycle();
            }
        }

        // Compact, evenly sampled depth image snapshot for later 2D ring-mask association.
        // Values are millimeters; 0 means ARCore reported an invalid/no-depth pixel.
        private JSONArray buildDepthGrid(ByteBuffer data, int rowStride, int pixelStride,
            int sourceWidth, int sourceHeight, int gridWidth, int gridHeight) {
            JSONArray grid = new JSONArray();
            for (int gy = 0; gy < gridHeight; gy++) {
                int sy = Math.min(sourceHeight - 1, Math.max(0, (int)(((gy + 0.5f) / gridHeight) * sourceHeight)));
                for (int gx = 0; gx < gridWidth; gx++) {
                    int sx = Math.min(sourceWidth - 1, Math.max(0, (int)(((gx + 0.5f) / gridWidth) * sourceWidth)));
                    grid.put(readDepthMm(data, rowStride, pixelStride, sx, sy));
                }
            }
            return grid;
        }

        private void attachCameraGeometry(JSObject data, Frame frame) {
            try {
                float[] focalLength = new float[2];
                float[] principalPoint = new float[2];
                int[] imageDimensions = new int[2];
                frame.getCamera().getImageIntrinsics().getFocalLength(focalLength, 0);
                frame.getCamera().getImageIntrinsics().getPrincipalPoint(principalPoint, 0);
                frame.getCamera().getImageIntrinsics().getImageDimensions(imageDimensions, 0);
                float[] poseMatrix = new float[16];
                frame.getCamera().getPose().toMatrix(poseMatrix, 0);
                data.put("cameraFocalLengthPxX", focalLength[0]);
                data.put("cameraFocalLengthPxY", focalLength[1]);
                data.put("cameraPrincipalPointPxX", principalPoint[0]);
                data.put("cameraPrincipalPointPxY", principalPoint[1]);
                data.put("cameraImageWidth", imageDimensions[0]);
                data.put("cameraImageHeight", imageDimensions[1]);
                data.put("cameraPoseMatrix4x4", java.util.Arrays.toString(poseMatrix));
                data.put("cameraGeometryAvailable", true);
            } catch (Exception e) {
                data.put("cameraGeometryAvailable", false);
                data.put("cameraGeometryError", e.getMessage() == null ? "Camera intrinsics/pose unavailable" : e.getMessage());
            }
        }

        private float[] mapReticleToDepth(Frame frame) {
            FloatBuffer viewPoint = ByteBuffer.allocateDirect(8).order(ByteOrder.nativeOrder()).asFloatBuffer();
            FloatBuffer imagePoint = ByteBuffer.allocateDirect(8).order(ByteOrder.nativeOrder()).asFloatBuffer();
            viewPoint.put(new float[]{viewWidth * 0.5f, viewHeight * 0.5f}).position(0);
            frame.transformCoordinates2d(com.google.ar.core.Coordinates2d.VIEW, viewPoint,
                com.google.ar.core.Coordinates2d.IMAGE_NORMALIZED, imagePoint);
            float imageU = (imagePoint.get(0) - 0.5f) / liveZoom + 0.5f;
            float imageV = (imagePoint.get(1) - 0.5f) / liveZoom + 0.5f;
            return new float[]{Math.max(0f, Math.min(1f, imageU)),
                Math.max(0f, Math.min(1f, imageV))};
        }

        private int readMedianDepthMm(ByteBuffer data, int rowStride, int pixelStride,
            int width, int height, float normalizedX, float normalizedY) {
            int cx = Math.max(0, Math.min(width - 1, (int)(normalizedX * width)));
            int cy = Math.max(0, Math.min(height - 1, (int)(normalizedY * height)));
            int[] samples = new int[25];
            int count = 0;
            for (int dy = -2; dy <= 2; dy++) for (int dx = -2; dx <= 2; dx++) {
                int x = Math.max(0, Math.min(width - 1, cx + dx));
                int y = Math.max(0, Math.min(height - 1, cy + dy));
                int value = readDepthMm(data, rowStride, pixelStride, x, y);
                if (value > 0) samples[count++] = value;
            }
            if (count == 0) return 0;
            java.util.Arrays.sort(samples, 0, count);
            return samples[count / 2];
        }

        private void updateReticle(int depthMm) {
            getActivity().runOnUiThread(() -> {
                if (reticleView != null) reticleView.setText("◎\n" + (depthMm > 0 ? depthMm + " mm" : "-- mm") + "\nCENTER");
            });
        }

        private int readDepthMm(ByteBuffer data, int rowStride, int pixelStride, int x, int y) {
            int offset = y * rowStride + x * pixelStride;
            if (offset < 0 || offset + 1 >= data.limit()) return 0;
            return data.getShort(offset) & 0xFFFF;
        }

        void measureTap(float x, float y) {
            tapX = x; tapY = y;
            if (tapStage == 0) tapStage = 1;
            else tapStage = 2;
            tapPending.set(true);
            updateStatus(tapStage == 1 ? "ပထမအမှတ်ကို Depth ဖတ်နေသည်..." : "ဒုတိယအမှတ်ကို Depth ဖတ်နေသည်...");
        }
        void pauseSession() { try { session.pause(); } catch (Exception ignored) {} }
        void resumeSession() { try { session.resume(); } catch (Exception e) { emitError(e.getMessage()); } }

        void closeSession() {
            if (closed.compareAndSet(false, true)) {
                try { session.pause(); } catch (Exception ignored) {}
                session.close();
            }
        }
        private void updateStatus(String text) {
            getActivity().runOnUiThread(() -> { if (statusView != null) statusView.setText(text); });
        }
        private void emitError(String message) {
            JSObject data = new JSObject();
            data.put("status", "SESSION_ERROR");
            data.put("message", message == null ? "ARCore frame error" : message);
            notifyListeners("depthFrame", data);
        }
        private int createProgram(String vertex, String fragment) {
            int vs = compileShader(GLES20.GL_VERTEX_SHADER, vertex);
            int fs = compileShader(GLES20.GL_FRAGMENT_SHADER, fragment);
            int p = GLES20.glCreateProgram();
            GLES20.glAttachShader(p, vs); GLES20.glAttachShader(p, fs); GLES20.glLinkProgram(p);
            int[] status = new int[1]; GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, status, 0);
            if (status[0] == 0) throw new RuntimeException("AR Camera shader link failed");
            return p;
        }
        private int compileShader(int type, String source) {
            int shader = GLES20.glCreateShader(type);
            GLES20.glShaderSource(shader, source); GLES20.glCompileShader(shader);
            int[] status = new int[1]; GLES20.glGetShaderiv(shader, GLES20.GL_COMPILE_STATUS, status, 0);
            if (status[0] == 0) throw new RuntimeException("AR Camera shader compile failed: " + GLES20.glGetShaderInfoLog(shader));
            return shader;
        }
    }
}

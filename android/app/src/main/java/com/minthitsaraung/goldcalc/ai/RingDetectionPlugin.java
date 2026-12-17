package com.minthitsaraung.goldcalc.ai;

import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.List;

@CapacitorPlugin(name = "RingDetection")
public class RingDetectionPlugin extends Plugin {
    private RingDetector detector;

    @PluginMethod
    public void getStatus(PluginCall call) {
        java.io.File model = RingDetector.modelFile(getContext());
        JSObject result = new JSObject();
        result.put("platform", "android-native");
        result.put("runtime", "tensorflow-lite");
        result.put("modelFile", RingDetector.MODEL_FILE);
        result.put("modelInstalled", model.isFile());
        result.put("modelBytes", model.isFile() ? model.length() : 0);
        result.put("loaded", detector != null);
        call.resolve(result);
    }

    @PluginMethod
    public synchronized void loadModel(PluginCall call) {
        try {
            if (detector != null) detector.close();
            detector = RingDetector.create(getContext());
            JSObject result = new JSObject();
            result.put("loaded", true);
            result.put("inputSize", RingDetector.INPUT_SIZE);
            result.put("inputLayout", "NHWC");
            result.put("inputColor", "RGB");
            result.put("inputDtype", "float32");
            call.resolve(result);
        } catch (Exception error) {
            detector = null;
            call.reject("Ring model could not be loaded: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public synchronized void detectTensor(PluginCall call) {
        if (detector == null) {
            call.reject("Ring model is not loaded. Call loadModel() first.");
            return;
        }
        String encoded = call.getString("tensorBase64");
        if (encoded == null || encoded.isEmpty()) {
            call.reject("tensorBase64 is required.");
            return;
        }
        Float requestedThreshold = call.getFloat("confidence");
        float threshold = requestedThreshold == null ? RingDetector.DEFAULT_CONFIDENCE : requestedThreshold;
        try {
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            if (bytes.length != RingDetector.INPUT_FLOATS * 4) {
                call.reject("Invalid tensor byte length. Expected " + (RingDetector.INPUT_FLOATS * 4) + " bytes.");
                return;
            }
            ByteBuffer buffer = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
            float[] tensor = new float[RingDetector.INPUT_FLOATS];
            for (int i = 0; i < tensor.length; i++) tensor[i] = buffer.getFloat();
            List<RingDetector.Detection> detections = detector.detect(tensor, threshold);
            JSArray array = new JSArray();
            for (RingDetector.Detection detection : detections) {
                JSObject item = new JSObject();
                item.put("className", "Ring");
                item.put("classId", 0);
                item.put("confidence", detection.score);
                item.put("x", detection.x);
                item.put("y", detection.y);
                item.put("width", detection.width);
                item.put("height", detection.height);
                array.put(item);
            }
            JSObject result = new JSObject();
            result.put("detections", array);
            result.put("count", detections.size());
            result.put("confidenceThreshold", threshold);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Ring detection failed: " + error.getMessage(), error);
        }
    }

    @Override
    protected synchronized void handleOnDestroy() {
        if (detector != null) {
            detector.close();
            detector = null;
        }
        super.handleOnDestroy();
    }
}
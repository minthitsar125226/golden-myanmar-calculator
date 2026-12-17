package com.minthitsaraung.goldcalc.ai;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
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
    public void chooseAndInstallModel(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        startActivityForResult(call, intent, "handleModelFile");
    }

    @ActivityCallback
    private void handleModelFile(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null
            || result.getData().getData() == null) {
            call.reject("Model file selection was cancelled.");
            return;
        }
        Uri uri = result.getData().getData();
        File target = RingDetector.modelFile(getContext());
        File directory = target.getParentFile();
        File temporary = new File(directory, RingDetector.MODEL_FILE + ".part");
        try {
            if (!directory.exists() && !directory.mkdirs()) {
                throw new IllegalStateException("Could not create private model directory.");
            }
            try (InputStream input = getContext().getContentResolver().openInputStream(uri);
                 FileOutputStream output = new FileOutputStream(temporary)) {
                if (input == null) throw new IllegalStateException("Could not open selected model file.");
                byte[] buffer = new byte[1024 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                output.getFD().sync();
            }
            RingDetector.verifyModelFile(temporary);
            if (detector != null) {
                detector.close();
                detector = null;
            }
            if (target.exists() && !target.delete()) {
                throw new IllegalStateException("Could not replace the previous model file.");
            }
            if (!temporary.renameTo(target)) {
                throw new IllegalStateException("Could not move the verified model into app storage.");
            }
            JSObject response = new JSObject();
            response.put("installed", true);
            response.put("modelBytes", target.length());
            response.put("sha256Verified", true);
            call.resolve(response);
        } catch (Exception error) {
            temporary.delete();
            call.reject("Model installation failed: " + error.getMessage(), error);
        }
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
            result.put("confidenceThreshold", threshold);\n            result.put("maxConfidence", detector.getLastMaxConfidence());\n            result.put("candidatesAboveThreshold", detector.getLastCandidatesAboveThreshold());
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
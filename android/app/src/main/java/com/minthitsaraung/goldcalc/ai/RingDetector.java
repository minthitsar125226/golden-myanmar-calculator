package com.minthitsaraung.goldcalc.ai;

import android.content.Context;
import org.tensorflow.lite.Interpreter;
import java.io.File;
import java.io.FileInputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.MappedByteBuffer;
import java.nio.channels.FileChannel;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class RingDetector implements AutoCloseable {
    public static final String MODEL_FILE = "rfdetr-small_gs_patched_fp16.tflite";
    public static final int INPUT_SIZE = 512;
    public static final int INPUT_FLOATS = INPUT_SIZE * INPUT_SIZE * 3;
    public static final float DEFAULT_CONFIDENCE = 0.39f;
    private static final long EXPECTED_MODEL_BYTES = 58515100L;
    private static final String EXPECTED_SHA256 = "e4b7551050591d3fdda285a916db62c83295114e8c1d5f52632e488e8e00f3b7";
    private static final int MAX_DETECTIONS = 300;
    private static final float NMS_IOU_THRESHOLD = 0.50f;
    private final Interpreter interpreter;\n    private volatile float lastMaxConfidence = 0f;\n    private volatile int lastCandidatesAboveThreshold = 0;\n    public float getLastMaxConfidence() { return lastMaxConfidence; }\n    public int getLastCandidatesAboveThreshold() { return lastCandidatesAboveThreshold; }

    private RingDetector(Interpreter interpreter) { this.interpreter = interpreter; }

    public static File modelFile(Context context) {
        return new File(new File(context.getFilesDir(), "ring-detector"), MODEL_FILE);
    }

    public static RingDetector create(Context context) throws Exception {
        File model = modelFile(context);
        if (!model.isFile()) throw new IllegalStateException("Ring model is not installed: " + model.getAbsolutePath());
        verifyModelFile(model);
        MappedByteBuffer mapped;
        try (FileInputStream stream = new FileInputStream(model); FileChannel channel = stream.getChannel()) {
            mapped = channel.map(FileChannel.MapMode.READ_ONLY, 0, channel.size());
        }
        Interpreter.Options options = new Interpreter.Options()
            .setNumThreads(Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors())));
        Interpreter runtime = new Interpreter(mapped, options);
        int[] in = runtime.getInputTensor(0).shape();
        int[] logits = runtime.getOutputTensor(0).shape();
        int[] boxes = runtime.getOutputTensor(1).shape();
        boolean valid = in.length == 4 && in[0] == 1 && in[1] == 512 && in[2] == 512 && in[3] == 3
            && runtime.getInputTensor(0).dataType() == org.tensorflow.lite.DataType.FLOAT32
            && logits.length == 3 && logits[0] == 1 && logits[1] == 300 && logits[2] == 2
            && boxes.length == 3 && boxes[0] == 1 && boxes[1] == 300 && boxes[2] == 4;
        if (!valid) {
            runtime.close();
            throw new IllegalStateException("Unexpected TFLite input/output tensor schema.");
        }
        return new RingDetector(runtime);
    }

    public synchronized List<Detection> detect(float[] input, float threshold) {
        if (input == null || input.length != INPUT_FLOATS) throw new IllegalArgumentException("Expected 512x512 RGB NHWC FLOAT32 tensor.");
        if (threshold < 0f || threshold > 1f) throw new IllegalArgumentException("Confidence must be between 0 and 1.");
        ByteBuffer inputBuffer = ByteBuffer.allocateDirect(INPUT_FLOATS * 4).order(ByteOrder.nativeOrder());
        for (float value : input) {
            if (!Float.isFinite(value)) throw new IllegalArgumentException("Input contains NaN or infinity.");
            inputBuffer.putFloat(value);
        }
        inputBuffer.rewind();
        float[][][] logits = new float[1][MAX_DETECTIONS][2];
        float[][][] boxes = new float[1][MAX_DETECTIONS][4];
        Map<Integer, Object> outputs = new HashMap<>();
        outputs.put(0, logits);
        outputs.put(1, boxes);
        interpreter.runForMultipleInputsOutputs(new Object[]{inputBuffer}, outputs);

        List<Detection> candidates = new ArrayList<>();\n        float maxScore = 0f;\n        int aboveThreshold = 0;
        for (int i = 0; i < MAX_DETECTIONS; i++) {
            float score = softmax(logits[0][i][0], logits[0][i][1]);
            if (!Float.isFinite(score)) continue;\n            maxScore = Math.max(maxScore, score);\n            if (score >= threshold) aboveThreshold++;\n            if (score < threshold) continue;
            float cx = boxes[0][i][0], cy = boxes[0][i][1];
            float width = boxes[0][i][2], height = boxes[0][i][3];
            if (!Float.isFinite(cx) || !Float.isFinite(cy) || !Float.isFinite(width)
                || !Float.isFinite(height) || width <= 0f || height <= 0f) continue;
            float left = clamp(cx - width / 2f), top = clamp(cy - height / 2f);
            float right = clamp(cx + width / 2f), bottom = clamp(cy + height / 2f);
            if (right > left && bottom > top) candidates.add(new Detection(score, left, top, right - left, bottom - top));
        }
        lastMaxConfidence = maxScore;\n        lastCandidatesAboveThreshold = aboveThreshold;\n        Collections.sort(candidates, Comparator.comparingDouble(d -> -d.score));
        List<Detection> selected = new ArrayList<>();
        for (Detection candidate : candidates) {
            boolean overlap = false;
            for (Detection accepted : selected) if (iou(candidate, accepted) > NMS_IOU_THRESHOLD) { overlap = true; break; }
            if (!overlap) selected.add(candidate);
        }
        return selected;
    }

    private static float softmax(float foreground, float background) {
        float max = Math.max(foreground, background);
        double a = Math.exp(foreground - max), b = Math.exp(background - max);
        return (float)(a / (a + b));
    }
    private static float clamp(float v) { return Math.max(0f, Math.min(1f, v)); }
    private static float iou(Detection a, Detection b) {
        float x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
        float x2 = Math.min(a.x + a.width, b.x + b.width);
        float y2 = Math.min(a.y + a.height, b.y + b.height);
        float intersection = Math.max(0f, x2 - x1) * Math.max(0f, y2 - y1);
        float union = a.width * a.height + b.width * b.height - intersection;
        return union <= 0f ? 0f : intersection / union;
    }
    public static void verifyModelFile(File file) throws Exception {
        if (!file.isFile() || file.length() != EXPECTED_MODEL_BYTES) {
            throw new IllegalStateException("Invalid model file size; expected " + EXPECTED_MODEL_BYTES + " bytes.");
        }
        if (!EXPECTED_SHA256.equalsIgnoreCase(sha256(file))) {
            throw new IllegalStateException("Model SHA-256 mismatch; refusing to install this file.");
        }
    }

    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[1024 * 1024];
        try (FileInputStream input = new FileInputStream(file)) {
            int count;
            while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
        }
        StringBuilder out = new StringBuilder();
        for (byte value : digest.digest()) out.append(String.format("%02x", value & 0xff));
        return out.toString();
    }
    @Override public synchronized void close() { interpreter.close(); }

    public static final class Detection {
        public final float score, x, y, width, height;
        Detection(float score, float x, float y, float width, float height) {
            this.score = score; this.x = x; this.y = y; this.width = width; this.height = height;
        }
    }
}
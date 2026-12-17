import { registerPlugin } from "@capacitor/core";

export interface RingDetectionBox {
  className: "Ring";
  classId: 0;
  confidence: number;
  /** Normalized coordinates in the 512x512 model input space. */
  x: number;
  y: number;
  width: number;
  height: number;
}

interface RingDetectionNativePlugin {
  getStatus(): Promise<{
    platform: string;
    runtime: string;
    modelFile: string;
    modelInstalled: boolean;
    modelBytes: number;
    loaded: boolean;
  }>;
  chooseAndInstallModel(): Promise<{
    installed: boolean;
    modelBytes: number;
    sha256Verified: boolean;
  }>;
  loadModel(): Promise<{
    loaded: boolean;
    inputSize: number;
    inputLayout: "NHWC";
    inputColor: "RGB";
    inputDtype: "float32";
  }>;
  detectTensor(options: {
    tensorBase64: string;
    confidence?: number;
  }): Promise<{
    detections: RingDetectionBox[];
    count: number;
    confidenceThreshold: number;
    maxConfidence: number;
    candidatesAboveThreshold: number;
  }>;
}

const NativeRingDetection = registerPlugin<RingDetectionNativePlugin>("RingDetection");
const SIZE = 512;
const MEAN = [0.485, 0.456, 0.406] as const;
const STD = [0.229, 0.224, 0.225] as const;

/**
 * Prepare RGB NHWC FLOAT32 input with the model's ImageNet normalization.
 * Uses aspect-fit with black padding, following the dataset's fit resize mode.
 */
export function prepareRingTensor(image: HTMLImageElement | HTMLCanvasElement): Float32Array {
  const isCanvas = typeof HTMLCanvasElement !== "undefined" && image instanceof HTMLCanvasElement;
  const sourceWidth = isCanvas ? (image as HTMLCanvasElement).width : (image as HTMLImageElement).naturalWidth;
  const sourceHeight = isCanvas ? (image as HTMLCanvasElement).height : (image as HTMLImageElement).naturalHeight;
  if (!sourceWidth || !sourceHeight) throw new Error("ရွှေလက်စွပ်ပုံကို ဖတ်မရပါ။");

  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Image processing ကို စတင်၍မရပါ။");

  context.fillStyle = "black";
  context.fillRect(0, 0, SIZE, SIZE);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  const scale = Math.min(SIZE / sourceWidth, SIZE / sourceHeight);
  const width = Math.round(sourceWidth * scale);
  const height = Math.round(sourceHeight * scale);
  const left = Math.floor((SIZE - width) / 2);
  const top = Math.floor((SIZE - height) / 2);
  context.drawImage(image, left, top, width, height);

  const pixels = context.getImageData(0, 0, SIZE, SIZE).data;
  const tensor = new Float32Array(SIZE * SIZE * 3);
  let offset = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    tensor[offset++] = ((pixels[i] / 255) - MEAN[0]) / STD[0];
    tensor[offset++] = ((pixels[i + 1] / 255) - MEAN[1]) / STD[1];
    tensor[offset++] = ((pixels[i + 2] / 255) - MEAN[2]) / STD[2];
  }
  return tensor;
}

function floatTensorToBase64(tensor: Float32Array): string {
  const bytes = new Uint8Array(tensor.buffer, tensor.byteOffset, tensor.byteLength);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
  }
  return btoa(binary);
}

export const RingDetection = {
  getStatus: () => NativeRingDetection.getStatus(),
  chooseAndInstallModel: () => NativeRingDetection.chooseAndInstallModel(),
  loadModel: () => NativeRingDetection.loadModel(),
  async detectImage(
    image: HTMLImageElement | HTMLCanvasElement,
    confidence = 0.50,
  ): Promise<{ detections: RingDetectionBox[]; count: number; confidenceThreshold: number; maxConfidence: number; candidatesAboveThreshold: number }> {
    const tensor = prepareRingTensor(image);
    return NativeRingDetection.detectTensor({
      tensorBase64: floatTensorToBase64(tensor),
      confidence,
    });
  },
};

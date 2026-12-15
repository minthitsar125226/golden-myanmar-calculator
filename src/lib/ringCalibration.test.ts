import { describe, expect, it } from 'vitest';
import { detectRingCalibration } from './ringCalibration';

function markerImage(): ImageData {
  const width = 120;
  const height = 120;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 255; pixels[i + 1] = 255; pixels[i + 2] = 255; pixels[i + 3] = 255;
  }
  const rect = (left: number, top: number, right: number, bottom: number) => {
    for (let y = top; y <= bottom; y += 1) for (let x = left; x <= right; x += 1) {
      const i = (y * width + x) * 4;
      pixels[i] = 0; pixels[i + 1] = 0; pixels[i + 2] = 0;
    }
  };
  rect(10, 10, 109, 109);
  for (let y = 18; y <= 101; y += 1) for (let x = 18; x <= 101; x += 1) {
    const i = (y * width + x) * 4;
    pixels[i] = 255; pixels[i + 1] = 255; pixels[i + 2] = 255;
  }
  rect(49, 49, 70, 70);
  return { width, height, data: pixels } as unknown as ImageData;
}

describe('detectRingCalibration', () => {
  it('detects the 36 mm square frame and central fiducial', () => {
    const result = detectRingCalibration(markerImage());
    expect(result).not.toBeNull();
    expect(result?.pixelsPerMm).toBeCloseTo(100 / 36, 1);
    expect(result?.confidence).toBeGreaterThan(0.9);
  });

  it('rejects a plain image without the central fiducial', () => {
    const image = markerImage();
    for (let y = 49; y <= 70; y += 1) for (let x = 49; x <= 70; x += 1) {
      const i = (y * image.width + x) * 4;
      image.data[i] = 255; image.data[i + 1] = 255; image.data[i + 2] = 255;
    }
    expect(detectRingCalibration(image)).toBeNull();
  });
});

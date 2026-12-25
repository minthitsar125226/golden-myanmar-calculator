import { describe, expect, it } from 'vitest';
import { detectBankCardCalibration } from './bankCardCalibration';

function cardImage(clipped = false): ImageData {
  const width = 400;
  const height = 300;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 35; data[i + 1] = 38; data[i + 2] = 36; data[i + 3] = 255;
  }
  const left = clipped ? 0 : 45;
  const top = 70;
  const cardWidth = 270;
  const cardHeight = 170;
  for (let y = top; y < top + cardHeight; y += 1) {
    for (let x = left; x < left + cardWidth; x += 1) {
      const offset = (y * width + x) * 4;
      data[offset] = 242; data[offset + 1] = 242; data[offset + 2] = 238;
    }
  }
  return { width, height, data } as unknown as ImageData;
}

describe('detectBankCardCalibration', () => {
  it('detects a fully visible bank card and returns a physical pixel scale', () => {
    const result = detectBankCardCalibration(cardImage());
    expect(result).not.toBeNull();
    expect(result?.pixelsPerMm).toBeCloseTo(270 / 85.6, 1);
    expect(result?.confidence).toBeGreaterThan(0.45);
  });

  it('detects a dark-coloured card against a light background', () => {
    const width = 400;
    const height = 300;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 238; data[i + 1] = 238; data[i + 2] = 238; data[i + 3] = 255;
    }
    for (let y = 70; y < 240; y += 1) {
      for (let x = 45; x < 315; x += 1) {
        const offset = (y * width + x) * 4;
        data[offset] = 42; data[offset + 1] = 48; data[offset + 2] = 58;
      }
    }
    const result = detectBankCardCalibration({ width, height, data } as unknown as ImageData);
    expect(result).not.toBeNull();
    expect(result?.pixelsPerMm).toBeCloseTo(270 / 85.6, 1);
  });

  it('rejects a clipped card instead of reporting an unsafe measurement', () => {
    expect(detectBankCardCalibration(cardImage(true))).toBeNull();
  });

  it('rejects a dark image without a card', () => {
    const image = cardImage();
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i] = 30; image.data[i + 1] = 30; image.data[i + 2] = 30;
    }
    expect(detectBankCardCalibration(image)).toBeNull();
  });
});

export interface BankCardCalibration {
  pixelsPerMm: number;
  cardBounds: { left: number; top: number; right: number; bottom: number };
  confidence: number;
}

interface BrightComponent {
  minX: number; minY: number; maxX: number; maxY: number; area: number;
}

/**
 * Finds a fully visible, light-coloured ISO/IEC 7810 ID-1 bank card.
 * The detector deliberately rejects clipped/ambiguous cards rather than
 * returning a misleading physical measurement.
 */
export function detectBankCardCalibration(image: ImageData): BankCardCalibration | null {
  const { width, height, data } = image;
  if (!width || !height || data.length < width * height * 4) return null;

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const components: BrightComponent[] = [];
  const luminance = (pixel: number) => {
    const offset = pixel * 4;
    return data[offset] * 0.299 + data[offset + 1] * 0.587 + data[offset + 2] * 0.114;
  };

  for (let start = 0; start < total; start += 1) {
    if (visited[start]) continue;
    visited[start] = 1;
    if (luminance(start) < 165) continue;

    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    let minX = width; let minY = height; let maxX = 0; let maxY = 0; let area = 0;

    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = Math.floor(index / width);
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      area += 1;

      const neighbours = [
        x > 0 ? index - 1 : -1,
        x + 1 < width ? index + 1 : -1,
        y > 0 ? index - width : -1,
        y + 1 < height ? index + width : -1,
      ];
      for (const next of neighbours) {
        if (next < 0 || visited[next]) continue;
        visited[next] = 1;
        if (luminance(next) >= 165) queue[tail++] = next;
      }
    }

    if (area >= total * 0.025) components.push({ minX, minY, maxX, maxY, area });
  }

  const candidates = components.map(component => {
    const cardWidth = component.maxX - component.minX + 1;
    const cardHeight = component.maxY - component.minY + 1;
    const aspect = Math.max(cardWidth, cardHeight) / Math.max(1, Math.min(cardWidth, cardHeight));
    const fill = component.area / (cardWidth * cardHeight);
    const areaRatio = component.area / total;
    const margin = Math.min(component.minX, component.minY, width - 1 - component.maxX, height - 1 - component.maxY);
    const aspectError = Math.abs(aspect - (85.6 / 53.98));
    return { ...component, cardWidth, cardHeight, aspect, fill, areaRatio, margin, aspectError };
  }).filter(candidate =>
    candidate.aspectError <= 0.22 &&
    candidate.fill >= 0.48 &&
    candidate.areaRatio >= 0.025 &&
    candidate.areaRatio <= 0.78 &&
    candidate.margin >= Math.min(width, height) * 0.005
  ).sort((a, b) => b.areaRatio * (1 - b.aspectError) - a.areaRatio * (1 - a.aspectError));

  const best = candidates[0];
  if (!best) return null;

  const horizontalScale = best.cardWidth / 85.6;
  const verticalScale = best.cardHeight / 53.98;
  const pixelsPerMm = (horizontalScale + verticalScale) / 2;
  if (!Number.isFinite(pixelsPerMm) || pixelsPerMm <= 0) return null;

  const aspectConfidence = Math.max(0, 1 - best.aspectError / 0.22);
  const fillConfidence = Math.min(1, Math.max(0, (best.fill - 0.48) / 0.4));
  const confidence = Math.min(aspectConfidence, 0.55 + fillConfidence * 0.4);
  if (confidence < 0.45) return null;

  return {
    pixelsPerMm,
    cardBounds: { left: best.minX, top: best.minY, right: best.maxX, bottom: best.maxY },
    confidence,
  };
}

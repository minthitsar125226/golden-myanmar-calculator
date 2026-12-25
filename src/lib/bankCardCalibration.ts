export interface BankCardCalibration {
  pixelsPerMm: number;
  cardBounds: { left: number; top: number; right: number; bottom: number };
  confidence: number;
}

interface CardCandidate {
  minX: number; minY: number; maxX: number; maxY: number; area: number;
  cardWidth: number; cardHeight: number; aspectError: number;
  fill: number; areaRatio: number; margin: number; polarity: 'light' | 'dark';
}

/**
 * Finds a fully visible ISO/IEC 7810 ID-1 card.
 *
 * Two conservative segmentation passes support both light and dark card
 * designs. This remains an axis-aligned detector: it intentionally rejects
 * rotated/perspective cards rather than silently returning a bad scale.
 */
export function detectBankCardCalibration(image: ImageData): BankCardCalibration | null {
  const { width, height, data } = image;
  if (!width || !height || data.length < width * height * 4) return null;

  const total = width * height;
  const luminance = new Uint8Array(total);
  for (let pixel = 0; pixel < total; pixel += 1) {
    const offset = pixel * 4;
    luminance[pixel] = Math.round(data[offset] * 0.299 + data[offset + 1] * 0.587 + data[offset + 2] * 0.114);
  }

  const collect = (threshold: number, polarity: 'light' | 'dark'): CardCandidate[] => {
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    const components: CardCandidate[] = [];
    const matches = (value: number) => polarity === 'light' ? value >= threshold : value <= threshold;

    for (let start = 0; start < total; start += 1) {
      if (visited[start]) continue;
      visited[start] = 1;
      if (!matches(luminance[start])) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      let minX = width; let minY = height; let maxX = 0; let maxY = 0; let area = 0;

      while (head < tail) {
        const index = queue[head++];
        const x = index % width;
        const y = Math.floor(index / width);
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        area += 1;

        const left = x > 0 ? index - 1 : -1;
        const right = x + 1 < width ? index + 1 : -1;
        const up = y > 0 ? index - width : -1;
        const down = y + 1 < height ? index + width : -1;
        if (left >= 0 && !visited[left]) { visited[left] = 1; if (matches(luminance[left])) queue[tail++] = left; }
        if (right >= 0 && !visited[right]) { visited[right] = 1; if (matches(luminance[right])) queue[tail++] = right; }
        if (up >= 0 && !visited[up]) { visited[up] = 1; if (matches(luminance[up])) queue[tail++] = up; }
        if (down >= 0 && !visited[down]) { visited[down] = 1; if (matches(luminance[down])) queue[tail++] = down; }
      }

      if (area < total * 0.025) continue;
      const cardWidth = maxX - minX + 1;
      const cardHeight = maxY - minY + 1;
      const aspect = Math.max(cardWidth, cardHeight) / Math.max(1, Math.min(cardWidth, cardHeight));
      const fill = area / (cardWidth * cardHeight);
      const areaRatio = area / total;
      const margin = Math.min(minX, minY, width - 1 - maxX, height - 1 - maxY);
      const aspectError = Math.abs(aspect - (85.6 / 53.98));
      if (
        aspectError <= 0.22 &&
        fill >= 0.48 &&
        areaRatio >= 0.025 &&
        areaRatio <= 0.78 &&
        margin >= Math.min(width, height) * 0.005
      ) {
        components.push({ minX, minY, maxX, maxY, area, cardWidth, cardHeight, aspectError, fill, areaRatio, margin, polarity });
      }
    }
    return components;
  };

  const candidates = [
    ...collect(165, 'light'),
    ...collect(90, 'dark'),
  ].sort((a, b) => {
    const scoreA = a.areaRatio * (1 - a.aspectError / 0.22) * Math.min(1, a.fill / 0.75);
    const scoreB = b.areaRatio * (1 - b.aspectError / 0.22) * Math.min(1, b.fill / 0.75);
    return scoreB - scoreA;
  });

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

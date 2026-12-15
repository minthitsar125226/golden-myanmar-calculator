export interface RingCalibration {
  pixelsPerMm: number;
  markerBounds: { left: number; top: number; right: number; bottom: number };
  confidence: number;
}

interface Component {
  minX: number; minY: number; maxX: number; maxY: number; area: number;
}

export function detectRingCalibration(image: ImageData): RingCalibration | null {
  const { width, height, data } = image;
  if (!width || !height) return null;
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  const components: Component[] = [];
  const luminance = (index: number) => data[index] * 0.299 + data[index + 1] * 0.587 + data[index + 2] * 0.114;

  for (let start = 0; start < width * height; start += 1) {
    if (visited[start]) continue;
    visited[start] = 1;
    if (luminance(start * 4) > 75) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    let minX = width; let minY = height; let maxX = 0; let maxY = 0; let area = 0;
    while (head < tail) {
      const index = queue[head++];
      const x = index % width;
      const y = Math.floor(index / width);
      minX = Math.min(minX, x); minY = Math.min(minY, y);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); area += 1;
      const neighbours = [x > 0 ? index - 1 : -1, x + 1 < width ? index + 1 : -1, y > 0 ? index - width : -1, y + 1 < height ? index + width : -1];
      for (const next of neighbours) {
        if (next < 0 || visited[next] || luminance(next * 4) > 75) continue;
        visited[next] = 1;
        queue[tail++] = next;
      }
    }
    if (area >= 8) components.push({ minX, minY, maxX, maxY, area });
  }

  const frames = components.filter(c => {
    const w = c.maxX - c.minX + 1;
    const h = c.maxY - c.minY + 1;
    const ratio = w / h;
    const fill = c.area / (w * h);
    return w >= 30 && h >= 30 && ratio >= 0.82 && ratio <= 1.22 && fill >= 0.12 && fill <= 0.55;
  });

  for (const frame of frames) {
    const fw = frame.maxX - frame.minX + 1;
    const fh = frame.maxY - frame.minY + 1;
    const cx = (frame.minX + frame.maxX) / 2;
    const cy = (frame.minY + frame.maxY) / 2;
    const centre = components.find(c => {
      if (c === frame) return false;
      const w = c.maxX - c.minX + 1;
      const h = c.maxY - c.minY + 1;
      const ccx = (c.minX + c.maxX) / 2;
      const ccy = (c.minY + c.maxY) / 2;
      return Math.abs(ccx - cx) < fw * 0.12 && Math.abs(ccy - cy) < fh * 0.12 &&
        w / fw >= 0.12 && w / fw <= 0.32 && h / fh >= 0.12 && h / fh <= 0.32 &&
        c.area / (w * h) > 0.65;
    });
    if (!centre) continue;
    const mmWidth = (fw + fh) / 2 / 36;
    if (!Number.isFinite(mmWidth) || mmWidth <= 0) return null;
    const aspectError = Math.abs(fw - fh) / Math.max(fw, fh);
    return {
      pixelsPerMm: mmWidth,
      markerBounds: { left: frame.minX, top: frame.minY, right: frame.maxX, bottom: frame.maxY },
      confidence: Math.max(0, Math.min(1, 1 - aspectError * 3)),
    };
  }
  return null;
}

export const RING_CALIBRATION_MARKER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="40mm" viewBox="0 0 40 40"><rect width="40" height="40" fill="#fff"/><rect x="2" y="2" width="36" height="36" fill="none" stroke="#000" stroke-width="3"/><rect x="16" y="16" width="8" height="8" fill="#000"/></svg>`;

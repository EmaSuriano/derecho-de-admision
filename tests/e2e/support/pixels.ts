import { PNG } from 'pngjs';

/** A coarse colour census of a screenshot: how many pixels are clearly blue, red or yellow (used for club colours). */
export function census(png: Buffer): { blue: number; red: number; yellow: number; total: number } {
  const img = PNG.sync.read(png);
  const out = { blue: 0, red: 0, yellow: 0, total: img.width * img.height };
  for (let i = 0; i < img.data.length; i += 4) {
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    if (b > r + 50 && b > g + 20) out.blue++;
    else if (r > g + 70 && r > b + 70) out.red++;
    else if (r > 200 && g > 160 && b < 90) out.yellow++;
  }
  return out;
}

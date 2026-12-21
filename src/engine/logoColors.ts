function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function rgbToHex(r: number, g: number, b: number): string {
  return toHex(r, g, b);
}

export function extractPaletteFromCanvas(canvas: HTMLCanvasElement, maxColors = 6): string[] {
  const size = 96;
  const sample = document.createElement("canvas");
  sample.width = size;
  sample.height = size;
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(canvas, 0, 0, size, size);
  const data = ctx.getImageData(0, 0, size, size).data;

  // Quantize RGB into 16-level buckets and count opaque pixels
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = `${r >> 4}-${g >> 4}-${b >> 4}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += r;
      existing.g += g;
      existing.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
  }

  const ranked = Array.from(buckets.values())
    .map((entry) => ({
      count: entry.count,
      rgb: [entry.r / entry.count, entry.g / entry.count, entry.b / entry.count] as [number, number, number],
    }))
    .sort((a, b) => b.count - a.count);

  const picked: Array<[number, number, number]> = [];
  for (const candidate of ranked) {
    if (picked.every((existing) => colorDistance(existing, candidate.rgb) >= 38)) {
      picked.push(candidate.rgb);
      if (picked.length >= maxColors) break;
    }
  }

  return picked.map(([r, g, b]) => toHex(r, g, b));
}

export async function loadLogoToCanvas(file: File, maxDimension = 640): Promise<{ canvas: HTMLCanvasElement; palette: string[] }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not load logo image."));
      element.src = objectUrl;
    });
    const natW = Math.max(img.naturalWidth || 512, 1);
    const natH = Math.max(img.naturalHeight || 512, 1);
    const scale = Math.min(1, maxDimension / Math.max(natW, natH));
    const width = Math.max(1, Math.round(natW * scale));
    const height = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas context unavailable.");
    ctx.drawImage(img, 0, 0, width, height);

    const palette = extractPaletteFromCanvas(canvas, 6);
    return { canvas, palette };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export type QRQuality =
  | "Excellent"
  | "Good"
  | "Risky"
  | "Unscannable";

export interface ScoreResult {
  score: number;
  quality: QRQuality;
  reservedArea: number;
}

interface Input {
  logoCoverage: number;
  errorCorrection: "L" | "M" | "Q" | "H";
}

export function calculateScore({
  logoCoverage,
  errorCorrection,
}: Input): ScoreResult {

  const eccCapacity = {
    L: 7,
    M: 15,
    Q: 25,
    H: 30,
  };

  const capacity = eccCapacity[errorCorrection];

  // Reserve area dibuat sedikit lebih besar dari area logo
  const reservedArea = Math.round(
    logoCoverage * 1.35
  );

  // Semakin besar reserve dibanding kemampuan ECC,
  // semakin turun nilainya.
  const usage = reservedArea / capacity;

  let score = Math.round(
    100 - usage * 50
  );

  score = Math.max(0, Math.min(100, score));

  let quality: QRQuality = "Excellent";

  if (score < 95) quality = "Good";
  if (score < 80) quality = "Risky";
  if (score < 60) quality = "Unscannable";

  return {
    score,
    quality,
    reservedArea,
  };
}
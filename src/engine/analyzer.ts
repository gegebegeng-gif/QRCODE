export type ErrorCorrection = "L" | "M" | "Q" | "H";

export interface AnalyzeInput {
  url: string;
  logoSize: number;
}

export interface AnalyzeResult {
  version: number;
  modules: number;
  errorCorrection: ErrorCorrection;

  logoSize: number;

  logoCoverage: number;
  reservedArea: number;

  safeMargin: number;

  score: number;

  quality:
    | "Excellent"
    | "Good"
    | "Risky"
    | "Unscannable";
}

export function analyzeQR({
  url,
  logoSize,
}: AnalyzeInput): AnalyzeResult {

  const length = url.length;

  let version = 2;

  if (length > 40) version = 3;
  if (length > 70) version = 4;
  if (length > 120) version = 5;
  if (length > 180) version = 6;
  if (length > 250) version = 7;
  if (length > 350) version = 8;

  if (logoSize > 0.30) version++;
  if (logoSize > 0.35) version++;
  if (logoSize > 0.40) version++;

  const modules = 21 + (version - 1) * 4;

  let errorCorrection: ErrorCorrection = "M";

  if (logoSize >= 0.22)
    errorCorrection = "Q";

  if (logoSize >= 0.28)
    errorCorrection = "H";

  const logoCoverage = Math.round(
    logoSize * logoSize * 100
  );

  // Area kosong di sekitar logo.
// Semakin besar logo, semakin besar pula area aman.
const reservedArea = Math.round(
  logoCoverage * 1.5
);

// Margin relatif terhadap ukuran logo.
const safeMargin = Math.max(
  8,
  Math.round(logoSize * 40)
);

  let score = 100;

  score -= Math.max(0, logoCoverage - 8);

  if (errorCorrection === "M")
    score -= 8;

  if (errorCorrection === "Q")
    score -= 2;

  score = Math.max(0, Math.min(100, score));

  let quality: AnalyzeResult["quality"] =
    "Excellent";

  if (score < 95)
    quality = "Good";

  if (score < 80)
    quality = "Risky";

  if (score < 60)
    quality = "Unscannable";

  return {
  version,
  modules,
  errorCorrection,

  logoSize,

  logoCoverage,
  reservedArea,
  safeMargin,

  score,
  quality,
};
}
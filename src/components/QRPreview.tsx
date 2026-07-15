import { useEffect, useImperativeHandle, useRef, forwardRef } from "react";
import QRCodeStyling from "qr-code-styling";
import type { AnalyzeResult, ErrorCorrection } from "../engine/analyzer";
import type { CornerDotType, CornerFrameType } from "./CornerStylePicker";

type DotType = "square"| "rounded" | "dots" | "classy" | "extra-rounded";

type Props = {
  url: string;
  logo: File | null;
  analysis: AnalyzeResult;
  errorCorrection: ErrorCorrection;
  dotStyle: DotType;
  cornerStyle: CornerFrameType;
  cornerDotStyle: CornerDotType;
  qrColor: string;
  backgroundColor: string;
};

export type QRPreviewHandle = {
  download: (format: "svg" | "png") => Promise<void>;
};

const QRPreview = forwardRef<QRPreviewHandle, Props>(function QRPreview({
  url,
  logo,
  analysis,
  errorCorrection,
  dotStyle,
  cornerStyle,
  cornerDotStyle,
  qrColor,
  backgroundColor,
}: Props, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QRCodeStyling | null>(null);
  const cachedPngRef = useRef<Blob | null>(null);
  const cachedSvgRef = useRef<Blob | null>(null);
  const bleed = 24;

  const usesCustomCornerShape = cornerStyle === "leaf" || cornerDotStyle === "rounded" || cornerDotStyle === "classy";
  const renderedCornerStyle = cornerStyle === "leaf" ? "square" : cornerStyle;
  const renderedCornerDotStyle = cornerDotStyle === "rounded" || cornerDotStyle === "classy" ? "square" : cornerDotStyle;

  const refreshExportBlobs = async () => {
    cachedPngRef.current = null;
    cachedSvgRef.current = null;

    const qr = qrRef.current;
    if (!qr) return;

    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const canvas = containerRef.current?.querySelector("canvas");
      if (canvas) {
        const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (png) cachedPngRef.current = png;
      }
    } catch {
      // Keep fallback download behavior for the first click.
    }

    try {
      cachedSvgRef.current = await getSvgBlob(qr);
    } catch {
      // Keep fallback download behavior for the first click.
    }
  };

  const updateQr = async (image?: string) => {
    qrRef.current?.update({
      data: url,
      image,
      qrOptions: {
        errorCorrectionLevel: errorCorrection,
      },
      dotsOptions: { color: qrColor, type: dotStyle },
      backgroundOptions: { color: backgroundColor },
      cornersSquareOptions: { color: qrColor, type: renderedCornerStyle },
      cornersDotOptions: { color: qrColor, type: renderedCornerDotStyle },
      imageOptions: {
        imageSize: Math.max(0.18, Math.min(0.55, analysis.logoSize)),
        margin: Math.max(Math.round(analysis.reservedArea / 3), bleed / 2),
        hideBackgroundDots: true,
        saveAsBlob: false,
        crossOrigin: "anonymous",
      },
    });

    await refreshExportBlobs();
  };

  useImperativeHandle(ref, () => ({
    download: (format) => {
      if (!qrRef.current) return Promise.resolve();

      const cachedBlob = format === "png" ? cachedPngRef.current : cachedSvgRef.current;
      if (cachedBlob) {
        saveBlob(cachedBlob, `brand-qr.${format}`);
        return Promise.resolve();
      }

      return (format === "png"
        ? previewCanvasToPng(containerRef.current)
        : getSvgBlob(qrRef.current))
        .then((blob) => {
          saveBlob(blob, `brand-qr.${format}`);
        });
    },
  }));

  useEffect(() => {
    if (!qrRef.current) {
      qrRef.current = new QRCodeStyling({
        qrOptions: {errorCorrectionLevel: errorCorrection},
        width: 320 + bleed * 2,
        height: 320 + bleed * 2,
        data: url,
        dotsOptions: { color: qrColor, type: dotStyle },
        backgroundOptions: { color: backgroundColor },
        cornersSquareOptions: { color: qrColor, type: renderedCornerStyle },
        cornersDotOptions: { color: qrColor, type: renderedCornerDotStyle },
        imageOptions: {
          imageSize: Math.max(0.18, Math.min(0.55, analysis.logoSize)),
          margin: Math.max(analysis.safeMargin, bleed / 2),
          hideBackgroundDots: true,
          saveAsBlob: false,
          crossOrigin: "anonymous",
        },
      });
      qrRef.current.append(containerRef.current!);
    }

    if (usesCustomCornerShape) {
      qrRef.current.applyExtension((svg) => applyCustomCorners(svg, cornerStyle === "leaf", cornerDotStyle));
    } else {
      qrRef.current.deleteExtension();
    }

    if (logo) {
      let cancelled = false;
      void logoToSafeDataUrl(logo).then((image) => {
        if (!cancelled) updateQr(image);
      }).catch(() => {
        if (!cancelled) updateQr();
      });
      return () => { cancelled = true; };
    } else {
      void updateQr();
    }
  }, [url, logo, analysis, errorCorrection, dotStyle, cornerStyle, cornerDotStyle, qrColor, backgroundColor, renderedCornerStyle, renderedCornerDotStyle, usesCustomCornerShape]);

  return <div ref={containerRef} style={{ padding: bleed }} />;
});

function applyCustomCorners(svg: SVGElement, useLeafFrame: boolean, dotStyle: CornerDotType) {
  const document = svg.ownerDocument;

  if (useLeafFrame) {
    svg.querySelectorAll('clipPath[id^="clip-path-corners-square-color-"]').forEach((clipPath) => {
      const original = clipPath.firstElementChild;
      const dimensions = original ? getSquareDimensions(original) : null;
      if (!original || !dimensions) return;

      const { x, y, size } = dimensions;
      const module = size / 7;
      const outerRadius = module * 2.25;
      const innerOffset = module;
      const innerSize = size - innerOffset * 2;
      const innerRadius = module * 1.65;
      const frame = document.createElementNS("http://www.w3.org/2000/svg", "path");
      const transform = original.getAttribute("transform");

      frame.setAttribute("clip-rule", "evenodd");
      frame.setAttribute("d", roundedLeafRing(x, y, size, outerRadius, innerOffset, innerSize, innerRadius));
      if (transform) frame.setAttribute("transform", transform);
      clipPath.replaceChildren(frame);
    });
  }

  if (dotStyle === "rounded" || dotStyle === "classy") {
    svg.querySelectorAll('clipPath[id^="clip-path-corners-dot-color-"]').forEach((clipPath) => {
      const original = clipPath.firstElementChild;
      if (!original) return;
      const x = Number(original.getAttribute("x"));
      const y = Number(original.getAttribute("y"));
      const size = Number(original.getAttribute("width"));
      if (![x, y, size].every(Number.isFinite)) return;

      const dot = document.createElementNS("http://www.w3.org/2000/svg", dotStyle === "classy" ? "path" : "rect");
      const transform = original.getAttribute("transform");
      if (dotStyle === "classy") {
        dot.setAttribute("d", roundedLeaf(x, y, size, size * 0.32));
      } else {
        dot.setAttribute("x", String(x));
        dot.setAttribute("y", String(y));
        dot.setAttribute("width", String(size));
        dot.setAttribute("height", String(size));
        dot.setAttribute("rx", String(size * 0.32));
        dot.setAttribute("ry", String(size * 0.32));
      }
      if (transform) dot.setAttribute("transform", transform);
      clipPath.replaceChildren(dot);
    });
  }
}

function getSquareDimensions(element: Element) {
  const match = element.getAttribute("d")?.match(/M\s*([\d.-]+)\s+([\d.-]+)v\s*([\d.-]+)h\s*([\d.-]+)/);
  if (!match) return null;
  const [, x, y, height, width] = match.map(Number);
  return { x, y, size: Math.min(Math.abs(width), Math.abs(height)) };
}

function roundedLeafRing(x: number, y: number, size: number, outerRadius: number, innerOffset: number, innerSize: number, innerRadius: number) {
  const outerRight = x + size;
  const outerBottom = y + size;
  const innerX = x + innerOffset;
  const innerY = y + innerOffset;
  const innerRight = innerX + innerSize;
  const innerBottom = innerY + innerSize;

  return [
    `M ${x} ${y} H ${outerRight - outerRadius}`,
    `A ${outerRadius} ${outerRadius} 0 0 1 ${outerRight} ${y + outerRadius}`,
    `V ${outerBottom - outerRadius}`,
    `A ${outerRadius} ${outerRadius} 0 0 1 ${outerRight - outerRadius} ${outerBottom}`,
    `H ${x + outerRadius}`,
    `A ${outerRadius} ${outerRadius} 0 0 1 ${x} ${outerBottom - outerRadius}`,
    `V ${y} Z`,
    `M ${innerX} ${innerY} H ${innerRight - innerRadius}`,
    `A ${innerRadius} ${innerRadius} 0 0 1 ${innerRight} ${innerY + innerRadius}`,
    `V ${innerBottom - innerRadius}`,
    `A ${innerRadius} ${innerRadius} 0 0 1 ${innerRight - innerRadius} ${innerBottom}`,
    `H ${innerX + innerRadius}`,
    `A ${innerRadius} ${innerRadius} 0 0 1 ${innerX} ${innerBottom - innerRadius}`,
    `V ${innerY} Z`,
  ].join(" ");
}

function roundedLeaf(x: number, y: number, size: number, radius: number) {
  const right = x + size;
  const bottom = y + size;
  return [
    `M ${x} ${y} H ${right - radius}`,
    `A ${radius} ${radius} 0 0 1 ${right} ${y + radius}`,
    `V ${bottom - radius}`,
    `A ${radius} ${radius} 0 0 1 ${right - radius} ${bottom}`,
    `H ${x + radius}`,
    `A ${radius} ${radius} 0 0 1 ${x} ${bottom - radius}`,
    `V ${y} Z`,
  ].join(" ");
}

export default QRPreview;

function saveBlob(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.style.display = "none";
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Safari may not start reading the object URL immediately after click.
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}

async function getSvgBlob(qr: QRCodeStyling): Promise<Blob> {
  const rawSvg = await qr.getRawData("svg");
  if (!rawSvg) {
    throw new Error("QR code could not be prepared for download.");
  }

  if (rawSvg instanceof Blob) {
    return rawSvg;
  }

  if (typeof rawSvg === "string") {
    return new Blob([rawSvg], { type: "image/svg+xml" });
  }

  return new Blob([rawSvg], { type: "image/svg+xml" });
}

async function previewCanvasToPng(container: HTMLDivElement | null): Promise<Blob> {
  // The displayed canvas is already fully composed by qr-code-styling,
  // including local logo files. Exporting it avoids browser failures when an
  // SVG with an embedded logo is drawn into a second canvas.
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  const canvas = container?.querySelector("canvas");
  if (!canvas) throw new Error("QR preview is not ready to download yet.");

  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!png) throw new Error("QR PNG could not be created.");
  return png;
}

async function logoToSafeDataUrl(file: File): Promise<string> {
  // Rasterising SVG uploads here prevents their XML (or external SVG
  // references) from being embedded into the QR library's intermediate SVG.
  // A base64 PNG is safe to render both in preview and in downloaded files.
  if (file.type !== "image/svg+xml" && !file.name.toLowerCase().endsWith(".svg")) {
    return readFileAsDataUrl(file);
  }

  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Logo SVG could not be read."));
      element.src = sourceUrl;
    });
    const size = Math.min(1024, Math.max(image.naturalWidth, image.naturalHeight, 1));
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Logo could not be prepared.");
    context.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Logo could not be read."));
    reader.readAsDataURL(file);
  });
}

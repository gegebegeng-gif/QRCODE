import { useEffect, useRef, useState, type PointerEvent } from "react";
import { loadLogoToCanvas, rgbToHex } from "../engine/logoColors";

export type ColorTarget = "qr" | "bg";

type Props = {
  logo: File | null;
  target: ColorTarget;
  currentColor: string;
  onTargetChange: (target: ColorTarget) => void;
  onApply: (target: ColorTarget, hex: string) => void;
  onClose: () => void;
  onUploadClick: () => void;
  onScreenPick?: () => void;
};

type SampleState = {
  hex: string;
  xRatio: number;
  yRatio: number;
  transparent: boolean;
};

export default function LogoColorPickerModal({
  logo,
  target,
  currentColor,
  onTargetChange,
  onApply,
  onClose,
  onUploadClick,
  onScreenPick,
}: Props) {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingRef = useRef(false);

  const [palette, setPalette] = useState<string[]>([]);
  const [sample, setSample] = useState<SampleState | null>(null);
  const [selectedHex, setSelectedHex] = useState(currentColor.toUpperCase());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSelectedHex(currentColor.toUpperCase());
  }, [currentColor, target]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!logo) {
      sourceCanvasRef.current = null;
      setPalette([]);
      setSample(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    void loadLogoToCanvas(logo, 640)
      .then(({ canvas, palette: extracted }) => {
        if (cancelled) return;
        sourceCanvasRef.current = canvas;
        setPalette(extracted);
        setSample(null);
        const display = displayCanvasRef.current;
        if (display) {
          display.width = canvas.width;
          display.height = canvas.height;
          const ctx = display.getContext("2d");
          if (ctx) {
            ctx.clearRect(0, 0, display.width, display.height);
            ctx.drawImage(canvas, 0, 0);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setError("Could not read this logo file. Try PNG, JPG, or SVG.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [logo]);

  const sampleAtClientPoint = (clientX: number, clientY: number) => {
    const display = displayCanvasRef.current;
    const source = sourceCanvasRef.current;
    if (!display || !source) return;
    const rect = display.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const xRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const yRatio = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    const px = Math.min(source.width - 1, Math.max(0, Math.floor(xRatio * source.width)));
    const py = Math.min(source.height - 1, Math.max(0, Math.floor(yRatio * source.height)));

    const ctx = source.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const pixel = ctx.getImageData(px, py, 1, 1).data;
    const alpha = pixel[3] / 255;
    // Composite against white for translucent pixels so sampled hex matches the light QR frame
    const r = pixel[0] * alpha + 255 * (1 - alpha);
    const g = pixel[1] * alpha + 255 * (1 - alpha);
    const b = pixel[2] * alpha + 255 * (1 - alpha);
    const hex = rgbToHex(r, g, b);

    setSample({ hex, xRatio, yRatio, transparent: pixel[3] < 20 });
    setSelectedHex(hex);
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    isDraggingRef.current = true;
    sampleAtClientPoint(event.clientX, event.clientY);
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingRef.current) return;
    sampleAtClientPoint(event.clientX, event.clientY);
  };

  const handlePointerUp = () => {
    isDraggingRef.current = false;
  };

  return (
    <div className="picker-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="picker-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="logo-picker-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="picker-modal-head">
          <div>
            <h3 id="logo-picker-title">Pick color from logo</h3>
            <p className="picker-modal-subtitle">Tap or drag on the logo, or choose a swatch below.</p>
          </div>
          <button type="button" className="picker-close-button" onClick={onClose} aria-label="Close color picker">
            ×
          </button>
        </div>

        <div className="picker-target-toggle" role="tablist" aria-label="Color target">
          <button
            type="button"
            role="tab"
            aria-selected={target === "qr"}
            className={target === "qr" ? "active" : ""}
            onClick={() => onTargetChange("qr")}
          >
            QR ink
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={target === "bg"}
            className={target === "bg" ? "active" : ""}
            onClick={() => onTargetChange("bg")}
          >
            Canvas
          </button>
        </div>

        {!logo ? (
          <div className="picker-empty">
            <p>Upload a brand logo first to sample colors directly from the image.</p>
            <button
              type="button"
              className="download-button primary"
              onClick={() => {
                onClose();
                onUploadClick();
              }}
            >
              Upload logo
            </button>
            {onScreenPick && (
              <button
                type="button"
                className="picker-secondary-link"
                onClick={() => {
                  onClose();
                  onScreenPick();
                }}
              >
                Or pick from anywhere on screen
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="picker-canvas-stage">
              {loading && <div className="picker-status">Loading logo…</div>}
              {error && <div className="picker-status error">{error}</div>}
              <div className="picker-canvas-wrap" style={{ opacity: loading || error ? 0 : 1 }}>
                <canvas
                  ref={displayCanvasRef}
                  className="picker-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                />
                {sample && (
                  <>
                    <span
                      className="picker-reticle"
                      style={{
                        left: `${sample.xRatio * 100}%`,
                        top: `${sample.yRatio * 100}%`,
                        background: sample.hex,
                      }}
                    />
                    <span
                      className="picker-loupe"
                      style={{
                        left: `${Math.min(84, Math.max(16, sample.xRatio * 100))}%`,
                        top: `${sample.yRatio * 100}%`,
                        transform: sample.yRatio < 0.22
                          ? "translate(-50%, 20px)"
                          : "translate(-50%, calc(-100% - 20px))",
                      }}
                    >
                      <span className="picker-loupe-swatch" style={{ background: sample.hex }} />
                      {sample.transparent ? "Clear → #FFF" : sample.hex}
                    </span>
                  </>
                )}
              </div>
            </div>

            {palette.length > 0 && (
              <div className="picker-palette-block">
                <span className="picker-palette-label">Detected logo colors</span>
                <div className="picker-swatch-row">
                  {palette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`picker-swatch ${selectedHex === hex ? "selected" : ""}`}
                      style={{ background: hex }}
                      title={`Use ${hex}`}
                      aria-label={`Use logo color ${hex}`}
                      onClick={() => {
                        setSelectedHex(hex);
                        setSample(null);
                      }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="picker-selected-bar">
              <span className="picker-selected-swatch" style={{ background: selectedHex }} />
              <span className="picker-selected-hex">{selectedHex}</span>
              {onScreenPick && (
                <button
                  type="button"
                  className="picker-screen-button"
                  onClick={() => {
                    onClose();
                    onScreenPick();
                  }}
                >
                  Screen picker
                </button>
              )}
            </div>

            <div className="picker-modal-actions">
              <button type="button" className="download-button" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="download-button primary"
                onClick={() => {
                  onApply(target, selectedHex);
                  onClose();
                }}
              >
                Use for {target === "qr" ? "QR ink" : "Canvas"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

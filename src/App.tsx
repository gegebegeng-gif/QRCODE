// src/App.tsx
import { useEffect, useRef, useState } from "react";
import { HexColorInput, HexColorPicker } from "react-colorful";
import QRPreview, { type QRPreviewHandle } from "./components/QRPreview";
import LogoUploader from "./components/LogoUploader";
import LogoColorPickerModal, { type ColorTarget } from "./components/LogoColorPickerModal";
import { loadLogoToCanvas } from "./engine/logoColors";
import CornerStylePicker, { type CornerDotType, type CornerFrameType } from "./components/CornerStylePicker";
import ScorePanel from "./components/ScorePanel";
import { analyzeQR, type ErrorCorrection } from "./engine/analyzer";
import "./App.css";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const supportsEyeDropper = typeof window !== "undefined" && "EyeDropper" in window;

export default function App() {
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPalette, setLogoPalette] = useState<string[]>([]);
  const [pickerTarget, setPickerTarget] = useState<ColorTarget | null>(null);
  const [url, setUrl] = useState("https://google.com");
  const [dotStyle, setDotStyle] = useState<"rounded" | "square" | "dots" | "classy" | "extra-rounded">("rounded");
  const [qrColor, setQrColor] = useState("#000000");
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [logoSize, setLogoSize] = useState(0.4);
  const [errorCorrection, setErrorCorrection] = useState<ErrorCorrection>("Q");
  const [cornerStyle, setCornerStyle] = useState<CornerFrameType>("extra-rounded");
  const [cornerDotStyle, setCornerDotStyle] = useState<CornerDotType>("dot");
  const [isDownloading, setIsDownloading] = useState<"svg" | "png" | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const previewRef = useRef<QRPreviewHandle>(null);
  const analysis = analyzeQR({ url, logoSize });

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!logo) {
      setLogoPalette([]);
      return;
    }
    let cancelled = false;
    void loadLogoToCanvas(logo, 256)
      .then(({ palette }) => {
        if (!cancelled) setLogoPalette(palette);
      })
      .catch(() => {
        if (!cancelled) setLogoPalette([]);
      });
    return () => {
      cancelled = true;
    };
  }, [logo]);

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") setInstallPrompt(null);
  };

  const applyColor = (target: ColorTarget, value: string) => {
    if (target === "qr") setQrColor(value);
    else setBackgroundColor(value);
  };

  const pickFromScreen = async (target: ColorTarget) => {
    const EyeDropperLib = (window as Window & { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
    if (!EyeDropperLib) return;
    try {
      applyColor(target, (await new EyeDropperLib().open()).sRGBHex);
    } catch {
      /* user cancelled */
    }
  };

  const openColorPicker = (target: ColorTarget) => {
    if (!logo && supportsEyeDropper) {
      void pickFromScreen(target);
      return;
    }
    setPickerTarget(target);
  };

  const download = (format: "svg" | "png") => {
    setIsDownloading(format);
    previewRef.current?.download(format).finally(() => setIsDownloading(null));
  };

  return (
    <main className="app-shell">
      <aside className="controls-panel">
        <div className="brand-row">
          <div className="brand-mark">Brand QR Studio</div>
          {installPrompt && (
            <button className="install-app-button" type="button" onClick={installApp}>
              Install app
            </button>
          )}
        </div>
        <header className="controls-heading">
          <h1>Make every scan feel on-brand.</h1>
        </header>

        <div className="control-stack">
          <div className="field">
            <label className="field-label" htmlFor="qr-url">Destination URL</label>
            <input id="qr-url" className="text-input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" />
          </div>

          <LogoUploader onChange={setLogo} />

          {logo && (
            <div className="logo-palette-card">
              <div className="card-head">
                <span className="section-label">Logo colors</span>
                <button className="logo-pick-trigger" type="button" onClick={() => setPickerTarget("qr")}>
                  <EyedropperIcon />
                  Pick from logo
                </button>
              </div>
              {logoPalette.length > 0 && (
                <div className="logo-swatch-row">
                  {logoPalette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`logo-swatch ${qrColor.toUpperCase() === hex ? "selected" : ""}`}
                      style={{ background: hex }}
                      title={`Use ${hex} for QR ink`}
                      aria-label={`Use logo color ${hex} for QR ink`}
                      onClick={() => setQrColor(hex)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="settings-card">
            <div className="card-head"><label className="section-label" htmlFor="logo-size">Logo size</label><span className="value-pill">{Math.round(logoSize * 100)}%</span></div>
            <input id="logo-size" className="range-input" type="range" min="0.15" max="0.70" step="0.01" value={logoSize} onChange={(e) => setLogoSize(Number(e.target.value))} />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="dot-style">Pattern style</label>
            <select id="dot-style" className="select-input" value={dotStyle} onChange={(e) => setDotStyle(e.target.value as typeof dotStyle)}>
              <option value="rounded">Rounded</option><option value="square">Square</option><option value="dots">Dots</option><option value="classy">Classy</option><option value="extra-rounded">Extra rounded</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="error-correction">Error correction</label>
            <select id="error-correction" className="select-input" value={errorCorrection} onChange={(e) => setErrorCorrection(e.target.value as ErrorCorrection)}>
              <option value="L">L — 7% recovery</option>
              <option value="M">M — 15% recovery</option>
              <option value="Q">Q — 25% recovery</option>
              <option value="H">H — 30% recovery</option>
            </select>
          </div>

          <CornerStylePicker frameValue={cornerStyle} dotValue={cornerDotStyle} onFrameChange={setCornerStyle} onDotChange={setCornerDotStyle} />

          <div className="color-grid">
            <ColorControl label="QR ink" color={qrColor} onChange={setQrColor} onPick={() => openColorPicker("qr")} />
            <ColorControl label="Canvas" color={backgroundColor} onChange={setBackgroundColor} onPick={() => openColorPicker("bg")} />
          </div>
        </div>
      </aside>

      <section className="preview-area">
        <div className="preview-layout">
          <div className="preview-topline"><div><p>Your live design</p><h2>Ready to share</h2></div><span className="live-indicator">Live preview</span></div>
          <div className="preview-card">
            <div className="qr-stage"><div className="qr-frame"><QRPreview ref={previewRef} url={url} logo={logo} analysis={analysis} errorCorrection={errorCorrection} dotStyle={dotStyle} cornerStyle={cornerStyle} cornerDotStyle={cornerDotStyle} qrColor={qrColor} backgroundColor={backgroundColor} /></div></div>
            <div className="download-row">
              <button className="download-button" onClick={() => download("svg")} disabled={isDownloading !== null}>{isDownloading === "svg" ? "Preparing…" : "Download SVG"}</button>
              <button className="download-button primary" onClick={() => download("png")} disabled={isDownloading !== null}>{isDownloading === "png" ? "Preparing…" : "Download PNG"}</button>
            </div>
            <ScorePanel result={analysis} errorCorrection={errorCorrection} />
          </div>
        </div>
      </section>

      {pickerTarget && (
        <LogoColorPickerModal
          logo={logo}
          target={pickerTarget}
          currentColor={pickerTarget === "qr" ? qrColor : backgroundColor}
          onTargetChange={setPickerTarget}
          onApply={applyColor}
          onClose={() => setPickerTarget(null)}
          onUploadClick={() => document.getElementById("logo-upload")?.click()}
          onScreenPick={supportsEyeDropper ? () => void pickFromScreen(pickerTarget) : undefined}
        />
      )}
    </main>
  );
}

function EyedropperIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m2 22 1-1h3l9-9" />
      <path d="M3 21v-3l9-9" />
      <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
    </svg>
  );
}

function ColorControl({ label, color, onChange, onPick }: { label: string; color: string; onChange: (value: string) => void; onPick: () => void }) {
  return <div className="color-card">
    <div className="card-head">
      <span className="section-label">{label}</span>
      <button className="eyedropper-button" type="button" onClick={onPick} title={`Pick ${label} color from logo`} aria-label={`Pick ${label} color from logo`}>
        <EyedropperIcon />
      </button>
    </div>
    <HexColorPicker className="color-picker" color={color} onChange={onChange} />
    <div className="color-code">
      <span className="color-dot" style={{ background: color }} />
      <HexColorInput className="color-hex-input" color={color} onChange={onChange} prefixed aria-label={`${label} hex color`} />
    </div>
  </div>;
}

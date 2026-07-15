import type { AnalyzeResult, ErrorCorrection } from "../engine/analyzer";

type Props = {
  result: AnalyzeResult;
  errorCorrection?: ErrorCorrection;
};

export default function ScorePanel({ result, errorCorrection = result.errorCorrection }: Props) {
  const color =
    result.quality === "Excellent"
      ? "#16a34a"
      : result.quality === "Good"
      ? "#eab308"
      : result.quality === "Risky"
      ? "#f97316"
      : "#dc2626";

  return (
    <div style={{ padding: 16, background: "#f8f8fc", borderRadius: 16, border: "1px solid #e2e4eb" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 13 }}><div><div style={{ color: "#303a4d", fontSize: 13, fontWeight: 750 }}>Scan quality</div><div style={{ marginTop: 3, color: "#778093", fontSize: 11 }}>Design safety estimate</div></div><span style={{ padding: "5px 9px", color, background: `${color}14`, borderRadius: 999, fontSize: 12, fontWeight: 800 }}>{result.quality}</span></div>

      <table style={{ width: "100%", color: "#626b7d", fontSize: 12, borderCollapse: "collapse" }}>
        <tbody>
          <tr>
            <td>Version</td>
            <td>{result.version}</td>
          </tr>

          <tr>
            <td>Modules</td>
            <td>{result.modules} × {result.modules}</td>
          </tr>

          <tr>
            <td>ECC</td>
            <td>{errorCorrection}</td>
          </tr>

          <tr>
            <td>Logo Coverage</td>
            <td>{result.logoCoverage}%</td>
          </tr>

          <tr>
            <td>Reserved Area</td>
            <td>{result.reservedArea}%</td>
          </tr>

          <tr>
            <td>Score</td>
            <td>{result.score}/100</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

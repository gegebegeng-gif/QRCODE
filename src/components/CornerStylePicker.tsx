export type CornerFrameType = "dot" | "square" | "leaf" | "extra-rounded";
export type CornerDotType = "dot" | "square" | "classy" | "rounded";

type Props = {
  frameValue: CornerFrameType;
  dotValue: CornerDotType;
  onFrameChange: (value: CornerFrameType) => void;
  onDotChange: (value: CornerDotType) => void;
};

export default function CornerStylePicker({
  frameValue,
  dotValue,
  onFrameChange,
  onDotChange,
}: Props) {
  return (
    <div className="corner-grid">
      <div className="field">
        <label className="field-label" htmlFor="corner-frame">Corner frame</label>
        <select id="corner-frame" value={frameValue} onChange={(e) => onFrameChange(e.target.value as CornerFrameType)} className="select-input">
          <option value="square">Square</option>
          <option value="dot">Circle</option>
          <option value="leaf">Leaf</option>
          <option value="extra-rounded">Round</option>
        </select>
      </div>

      <div className="field">
        <label className="field-label" htmlFor="corner-dot-type">Corner dot type</label>
        <select id="corner-dot-type" value={dotValue} onChange={(e) => onDotChange(e.target.value as CornerDotType)} className="select-input">
          <option value="dot">Circle</option>
          <option value="square">Square</option>
          <option value="classy">Leaf</option>
          <option value="rounded">Rounded</option>
        </select>
      </div>
    </div>
  );
}

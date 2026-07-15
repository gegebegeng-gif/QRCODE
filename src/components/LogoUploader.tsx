import type { ChangeEvent } from "react";

type Props = {
  onChange: (file: File | null) => void;
};

export default function LogoUploader({ onChange }: Props) {
  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) {
      onChange(null);
      return;
    }

    onChange(e.target.files[0]);
  };

  return (
    <div className="field">
      <label className="field-label" htmlFor="logo-upload">Brand logo <span style={{ color: "#8991a3", fontWeight: 500 }}>(optional)</span></label>

      <input
        type="file"
        accept=".png,.jpg,.jpeg,.svg"
        id="logo-upload"
        onChange={handleChange}
        className="text-input"
      />
    </div>
  );
}

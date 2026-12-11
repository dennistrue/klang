import { saveSupportSound } from "../core/audioSettings";
import type { SupportSound } from "../core/audioSettings";

export function SupportSoundSelect({
  value,
  onChange,
  disabled,
}: {
  value: SupportSound;
  onChange: (value: SupportSound) => void;
  disabled?: boolean;
}) {
  return (
    <label className="support-sound-control">
      Support sound
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const sound = event.target.value === "sine" ? "sine" : "piano";
          saveSupportSound(sound);
          onChange(sound);
        }}
      >
        <option value="piano">Piano</option>
        <option value="sine">Sine tone</option>
      </select>
    </label>
  );
}

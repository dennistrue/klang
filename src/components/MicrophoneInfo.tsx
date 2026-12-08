import { Mic, ChevronDown } from "./Icons";

export function MicrophoneStatus({ name }: { name: string | null }) {
  if (name === null) return null;
  return (
    <div className="microphone-status" role="status">
      <Mic size={14} />
      <span>Microphone: {name}</span>
    </div>
  );
}

export function MicrophoneGuide() {
  return (
    <details className="help-details microphone-guide">
      <summary>
        <Mic size={17} /> Where to place your microphone{" "}
        <ChevronDown size={16} />
      </summary>
      <div>
        <p>
          <strong>Phone microphone:</strong> Hold or place your iPhone about
          20–30 cm from your mouth, slightly to one side, with the screen facing
          you. A stand helps. Keep the bottom clear of your hands and other
          surfaces; avoid blowing directly into the microphone. Sing at a normal
          volume in a quiet room.
        </p>
        <p>
          <strong>Headset microphone:</strong> Wear your headset normally. With
          Bluetooth, iOS may select the headset microphone even if you hold your
          phone nearby. Distance to the phone then matters less. Test the
          microphone in Settings using the equipment you plan to sing with.
        </p>
        <p>
          <strong>Which iPhone microphone?</strong> iPhone has several
          microphones, but iOS decides which microphone or combination the
          browser uses. Safari generally does not let the app select individual
          built-in microphones. We show the name reported by the browser; a
          generic name cannot identify the physical microphone.
        </p>
      </div>
    </details>
  );
}

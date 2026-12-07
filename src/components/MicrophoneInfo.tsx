import { Mic, ChevronDown } from "lucide-react";

export function MicrophoneStatus({ name }: { name: string | null }) {
  if (name === null) return null;
  return (
    <div className="microphone-status" role="status">
      <Mic size={14} />
      <span>Mikrofon: {name}</span>
    </div>
  );
}

export function MicrophoneGuide() {
  return (
    <details className="help-details microphone-guide">
      <summary>
        <Mic size={17} /> Sådan placerer du mikrofonen <ChevronDown size={16} />
      </summary>
      <div>
        <p>
          <strong>Telefonens mikrofon:</strong> Hold eller stil iPhone ca. 20–30
          cm fra munden, lidt til siden. Lad kanten i bunden være fri, og syng
          med normal styrke.
        </p>
        <p>
          <strong>Headsettets mikrofon:</strong> Lad headsettet sidde normalt.
          Med Bluetooth kan iOS vælge headsettets mikrofon, selv om du holder
          telefonen tæt på.
        </p>
        <p>
          Vi viser mikrofonens navn, når den er tændt. Et generisk navn afslører
          ikke altid den fysiske mikrofon. iOS vælger lydruten; Safari lader
          normalt ikke appen vælge mellem iPhonens indbyggede mikrofoner.
        </p>
      </div>
    </details>
  );
}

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
          cm fra munden, lidt til siden, med skærmen mod dig. Stil den gerne på
          et stativ. Hold bunden fri for hænder og underlag; undgå at puste
          direkte ind i mikrofonen. Syng med normal styrke i et roligt rum.
        </p>
        <p>
          <strong>Headsettets mikrofon:</strong> Lad headsettet sidde normalt.
          Med Bluetooth kan iOS vælge headsettets mikrofon, selv om du holder
          telefonen tæt på. Så er afstanden til telefonen ikke afgørende. Test
          mikrofonen i Indstillinger med det udstyr, du vil synge med.
        </p>
        <p>
          <strong>Hvilken af iPhonens mikrofoner?</strong> iPhone har flere, men
          iOS styrer, hvilken mikrofon eller kombination browseren bruger.
          Safari lader normalt ikke appen vælge de enkelte indbyggede
          mikrofoner. Vi viser det navn, browseren oplyser; et generisk navn kan
          ikke identificere den fysiske mikrofon.
        </p>
      </div>
    </details>
  );
}

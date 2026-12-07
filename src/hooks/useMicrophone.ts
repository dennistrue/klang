import { useEffect, useState } from "react";
import type { AudioEngine } from "../core/audio";

/** Report the actual opened track; never infer a device from headphone settings. */
export function useMicrophone(engine: AudioEngine) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    engine.onMicrophoneChange = setName;
    return () => {
      engine.onMicrophoneChange = undefined;
    };
  }, [engine]);
  return name;
}

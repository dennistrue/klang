import { useEffect, useState } from "react";
import { loadSync, SYNC_CHANGED } from "../core/sync";
export function useAudioSync() {
  const [sync, setSync] = useState(loadSync);
  useEffect(() => {
    const update = () => setSync(loadSync());
    window.addEventListener(SYNC_CHANGED, update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener(SYNC_CHANGED, update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return sync;
}

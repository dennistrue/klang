import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
type Monitoring = {
  headphones: boolean;
  enabled: boolean;
  level: number;
  setHeadphones: (value: boolean) => void;
  setEnabled: (value: boolean) => void;
  setLevel: (value: number) => void;
};
const Context = createContext<Monitoring | null>(null);
/** Enabling medhør is session-only. Never restore an audible mic on reload. */
export function MonitoringProvider({ children }: { children: ReactNode }) {
  const [headphones, setHeadphonesState] = useState(false);
  const [enabled, setEnabledState] = useState(false);
  const [level, setLevelState] = useState(0.2);
  function setHeadphones(value: boolean) {
    setHeadphonesState(value);
    if (!value) setEnabledState(false);
  }
  useEffect(() => {
    const reset = () => {
      setEnabledState(false);
      setHeadphonesState(false);
    };
    const hidden = () => {
      if (document.hidden) reset();
    };
    navigator.mediaDevices?.addEventListener("devicechange", reset);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      navigator.mediaDevices?.removeEventListener("devicechange", reset);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
  return (
    <Context.Provider
      value={{
        headphones,
        enabled,
        level,
        setHeadphones,
        setEnabled: (value) => setEnabledState(value && headphones),
        setLevel: (value) => setLevelState(Math.max(0, Math.min(0.6, value))),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useMonitoring() {
  const value = useContext(Context);
  if (!value) throw new Error("MonitoringProvider missing");
  return value;
}

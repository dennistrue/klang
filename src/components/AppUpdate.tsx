import { useEffect, useRef, useState } from "react";
import { RefreshCw } from "./Icons";

// A release may download during practice, but activating/reloading is always
// explicit and only offered on navigation screens, where no recording is active.
const canUpdate = () =>
  window.location.hash === "#songs" ||
  /^(|traening|sti|practice|history|oevelser|udvikling)(\/|$)/.test(
    window.location.hash.slice(1),
  );
export function AppUpdate() {
  const registration = useRef<ServiceWorkerRegistration | null>(null);
  const requested = useRef(false);
  const [available, setAvailable] = useState(false);
  const [safe, setSafe] = useState(canUpdate);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let disposed = false,
      lastCheck = 0;
    const hadController = !!navigator.serviceWorker.controller;
    const installing = new Set<ServiceWorker>();
    const stateChanged = () => {
      // A first installation can briefly be waiting before activation. It is
      // only an update when a previous worker is already active.
      if (
        !disposed &&
        registration.current?.waiting &&
        registration.current.active
      )
        setAvailable(true);
    };
    const updateFound = () => {
      const worker = registration.current?.installing;
      if (worker) {
        installing.add(worker);
        worker.addEventListener("statechange", stateChanged);
      }
    };
    const check = () => {
      const reg = registration.current;
      if (
        !reg ||
        reg.installing ||
        document.hidden ||
        !navigator.onLine ||
        Date.now() - lastCheck < 60000
      )
        return;
      lastCheck = Date.now();
      void reg.update().catch(() => {});
    };
    const reconnected = () => {
      // A connection can drop mid-download and return before the one-minute
      // visibility throttle expires. Retry without asking the singer to reload.
      lastCheck = 0;
      check();
    };
    const changed = () => {
      if (requested.current) window.location.reload();
      else if (hadController) setAvailable(true);
    };
    const route = () => setSafe(canUpdate());
    navigator.serviceWorker.addEventListener("controllerchange", changed);
    window.addEventListener("hashchange", route);
    window.addEventListener("online", reconnected);
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, 5 * 60000);
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, {
        scope: import.meta.env.BASE_URL,
        updateViaCache: "none",
      })
      .then((reg) => {
        if (disposed) return;
        registration.current = reg;
        reg.addEventListener("updatefound", updateFound);
        updateFound();
        stateChanged();
        check();
      })
      .catch(() => {}); // Offline/unsupported installation must not block training.
    return () => {
      disposed = true;
      window.clearInterval(timer);
      registration.current?.removeEventListener("updatefound", updateFound);
      installing.forEach((worker) =>
        worker.removeEventListener("statechange", stateChanged),
      );
      navigator.serviceWorker.removeEventListener("controllerchange", changed);
      window.removeEventListener("hashchange", route);
      window.removeEventListener("online", reconnected);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  useEffect(() => {
    if (!updating) return;
    const timer = window.setTimeout(() => {
      requested.current = false;
      setUpdating(false);
      setError(
        "The update could not be activated. Try again when you are online.",
      );
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [updating]);
  function update() {
    if (!canUpdate()) return;
    setError("");
    const worker = registration.current?.waiting;
    if (!worker) {
      window.location.reload();
      return;
    }
    requested.current = true;
    setUpdating(true);
    worker.postMessage({ type: "SKIP_WAITING" });
  }
  if (!available || !safe) return null;
  return (
    <aside className="app-update" aria-label="App update">
      <div role="status">
        <strong>A new Pitch Story is ready</strong>
        <span>{error || "Your practice history will be kept."}</span>
      </div>
      <button className="secondary" disabled={updating} onClick={update}>
        <RefreshCw size={17} />
        {updating ? "Updating …" : "Update app"}
      </button>
    </aside>
  );
}

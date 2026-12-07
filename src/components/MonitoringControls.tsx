import { Headphones, Volume2, ChevronDown } from "lucide-react";
import { useId } from "react";
import { useMonitoring } from "../hooks/useMonitoring";
export function MonitoringControls({ compact = false }: { compact?: boolean }) {
  const monitoring = useMonitoring(),
    id = useId();
  return (
    <div className={`monitor-controls ${compact ? "compact" : ""}`}>
      {!compact && (
        <h2>
          <Headphones size={22} /> Hør din egen stemme
        </h2>
      )}
      <label className="headphones-check">
        <input
          type="checkbox"
          checked={monitoring.headphones}
          onChange={(event) => monitoring.setHeadphones(event.target.checked)}
        />
        Jeg bruger hovedtelefoner
      </label>
      <div className="monitor-toggle-row">
        <div>
          <strong>Medhør</strong>
          <span>Din stemme live gennem appen</span>
        </div>
        <button
          className="secondary"
          aria-label="Medhør"
          aria-pressed={monitoring.enabled}
          disabled={!monitoring.headphones}
          onClick={() => monitoring.setEnabled(!monitoring.enabled)}
        >
          <Volume2 size={17} />
          {monitoring.enabled ? "Til" : "Fra"}
        </button>
      </div>
      {monitoring.enabled && (
        <label className="monitor-level" htmlFor={id}>
          Medhørsstyrke <strong>{Math.round(monitoring.level * 100)} %</strong>
          <input
            id={id}
            type="range"
            min="0"
            max="60"
            step="5"
            value={Math.round(monitoring.level * 100)}
            onChange={(event) =>
              monitoring.setLevel(Number(event.target.value) / 100)
            }
          />
        </label>
      )}
      <details className="help-details">
        <summary>
          Om medhør <ChevronDown size={16} />
        </summary>
        <div>
          <p>
            Kun med hovedtelefoner, så lyden ikke går i ring. Medhør starter
            slukket, når du genåbner appen. Bluetooth kan give et forsinket
            ekko; kabel er bedre til medhør.
          </p>
        </div>
      </details>
    </div>
  );
}

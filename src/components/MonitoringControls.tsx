import { Headphones, Volume2, ChevronDown } from "./Icons";
import { useId } from "react";
import { useMonitoring } from "../hooks/useMonitoring";
export function HeadphoneCheck() {
  const monitoring = useMonitoring();
  return (
    <label className="headphones-check">
      <input
        type="checkbox"
        checked={monitoring.headphones}
        onChange={(event) => monitoring.setHeadphones(event.target.checked)}
      />
      I’m wearing headphones
    </label>
  );
}

export function MonitoringControls({
  compact = false,
  separateHeadphones = false,
}: {
  compact?: boolean;
  separateHeadphones?: boolean;
}) {
  const monitoring = useMonitoring(),
    id = useId();
  return (
    <div className={`monitor-controls ${compact ? "compact" : ""}`}>
      {!compact && (
        <h2>
          <Headphones size={22} /> Hear your own voice
        </h2>
      )}
      {!separateHeadphones && <HeadphoneCheck />}
      <div className="monitor-toggle-row">
        <div>
          <strong>Voice monitoring</strong>
          <span>Your voice live through the app</span>
        </div>
        <button
          className="secondary"
          aria-label="Voice monitoring"
          aria-pressed={monitoring.enabled}
          disabled={!monitoring.headphones}
          onClick={() => monitoring.setEnabled(!monitoring.enabled)}
        >
          <Volume2 size={17} />
          {monitoring.enabled ? "On" : "Off"}
        </button>
      </div>
      {monitoring.enabled && (
        <label className="monitor-level" htmlFor={id}>
          Monitoring volume{" "}
          <strong>{Math.round(monitoring.level * 100)} %</strong>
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
          About voice monitoring <ChevronDown size={16} />
        </summary>
        <div>
          <p>
            Use headphones to prevent feedback. Monitoring starts off when you
            reopen the app. Bluetooth can create a delayed echo; wired
            headphones work better for monitoring.
          </p>
        </div>
      </details>
    </div>
  );
}

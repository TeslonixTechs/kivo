import { Sparkles } from "lucide-react";

export default function LoadingState({ label = "Loading your workspace", progress, progressNote = "" }) {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="kivo-loader">
        <span /><span /><span />
        <Sparkles />
      </div>
      <strong>{label}</strong>
      {Number.isFinite(progress) && (
        <div className="loading-progress">
          <div
            className="loading-progress-track"
            role="progressbar"
            aria-label={progressNote || label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-valuetext={`${progress}%${progressNote ? `, ${progressNote}` : ""}`}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <div className="loading-progress-caption">
            <span>{progressNote}</span>
            <strong>{progress}%</strong>
          </div>
        </div>
      )}
    </div>
  );
}

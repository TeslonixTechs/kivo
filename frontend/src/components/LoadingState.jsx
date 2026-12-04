import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

export default function LoadingState({ label = "Loading your workspace", progress, progressNote = "" }) {
  const [estimatedProgress, setEstimatedProgress] = useState(0);
  const hasReportedProgress = Number.isFinite(progress);
  const currentProgress = Math.max(0, Math.min(100, hasReportedProgress ? progress : estimatedProgress));
  const currentProgressNote = progressNote || (hasReportedProgress ? "Progress" : "Estimated progress");

  useEffect(() => {
    if (hasReportedProgress) return undefined;
    const interval = window.setInterval(() => {
      setEstimatedProgress((current) => Math.min(90, current + 1));
    }, 2000);
    return () => window.clearInterval(interval);
  }, [hasReportedProgress]);

  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="kivo-loader">
        <span /><span /><span />
        <Sparkles />
      </div>
      <strong>{label}</strong>
      <div className="loading-progress">
        <div
          className="loading-progress-track"
          role="progressbar"
          aria-label={currentProgressNote || label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={currentProgress}
          aria-valuetext={`${currentProgress}%, ${currentProgressNote}`}
        >
          <span style={{ width: `${currentProgress}%` }} />
        </div>
        <div className="loading-progress-caption">
          <span>{currentProgressNote}</span>
          <strong>{currentProgress}%</strong>
        </div>
      </div>
    </div>
  );
}

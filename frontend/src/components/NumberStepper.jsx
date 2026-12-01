import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

export default function NumberStepper({ value, onChange, min, max, label, unit, disabled = false, className = "" }) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitDraft = () => {
    if (!draft.trim()) {
      setDraft(String(value));
      return;
    }
    const parsed = Number(draft);
    if (!Number.isInteger(parsed)) {
      setDraft(String(value));
      return;
    }
    const nextValue = Math.min(max, Math.max(min, parsed));
    setDraft(String(nextValue));
    onChange(nextValue);
  };

  const adjustValue = (change) => {
    const nextValue = Math.min(max, Math.max(min, value + change));
    setDraft(String(nextValue));
    onChange(nextValue);
  };

  return (
    <div className={`number-stepper ${className}`}>
      <button type="button" className="number-step-button" aria-label={`Decrease ${label}`} disabled={disabled || value <= min} onClick={() => adjustValue(-1)}>
        <ArrowDown size={18} />
      </button>
      <div className="number-stepper-value">
        <input
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step="1"
          value={draft}
          aria-label={label}
          disabled={disabled}
          onChange={(event) => {
            const nextDraft = event.currentTarget.value;
            setDraft(nextDraft);
            const parsed = Number(nextDraft);
            if (Number.isInteger(parsed) && parsed >= min && parsed <= max) onChange(parsed);
          }}
          onBlur={commitDraft}
        />
        {unit && <span>{unit}</span>}
      </div>
      <button type="button" className="number-step-button" aria-label={`Increase ${label}`} disabled={disabled || value >= max} onClick={() => adjustValue(1)}>
        <ArrowUp size={18} />
      </button>
    </div>
  );
}

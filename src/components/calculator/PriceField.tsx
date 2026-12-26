import { useState } from "react";

interface PriceFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

export function PriceField({ label, value, onChange, min = 0.01, max = 1_000_000 }: PriceFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="block min-w-0 space-y-1">
      <span className="block text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{label}</span>
      <input
        type="number" inputMode="decimal" step="any" min={min} max={max}
        value={draft ?? Number(value.toFixed(4))}
        onChange={(event) => {
          const { value, valueAsNumber } = event.currentTarget;
          setDraft(value);
          if (valueAsNumber >= min && valueAsNumber <= max) onChange(valueAsNumber);
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
        className="h-8 w-full rounded-sm border border-input bg-card px-2 font-mono text-sm invalid:border-destructive md:w-26"
      />
    </label>
  );
}

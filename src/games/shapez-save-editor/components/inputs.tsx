import { useEffect, useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import ShapeIcon from "@/games/shapez-speedrun/components/ShapeIcon";
import { type NumberKind, parseNumber, shapeKeyError } from "../engine/save";

interface NumberInputProps {
  value: number | undefined;
  kind: NumberKind;
  min?: number;
  onCommit: (value: number) => void;
  label: string;
  /** Hide the visible label (it stays available to screen readers). */
  hideLabel?: boolean;
  hint?: string;
  className?: string;
}

/** A text box for a number that only passes valid values up, and shows why when one isn't. */
export function NumberInput({ value, kind, min, onCommit, label, hideLabel, hint, className }: NumberInputProps) {
  const id = useId();
  const [text, setText] = useState(value === undefined ? "" : String(value));
  const parsed = parseNumber(text, kind, min);

  // Follow outside changes (undo, reorder) unless the box already shows that value.
  useEffect(() => {
    setText((current) => {
      const p = parseNumber(current, kind, min);
      return p.ok && p.value === value ? current : value === undefined ? "" : String(value);
    });
  }, [value, kind, min]);

  return (
    <div className={className}>
      <label htmlFor={id} className={cn("block text-xs font-medium text-slate-600 mb-1", hideLabel && "sr-only")}>
        {label}
      </label>
      <Input
        id={id}
        inputMode={kind === "int" ? "numeric" : "decimal"}
        value={text}
        disabled={value === undefined}
        placeholder={value === undefined ? "Not in this save" : undefined}
        aria-invalid={!parsed.ok}
        className={cn("h-9 font-mono text-sm", !parsed.ok && "border-red-400 focus-visible:ring-red-400")}
        onChange={(e) => {
          setText(e.target.value);
          const p = parseNumber(e.target.value, kind, min);
          if (p.ok) onCommit(p.value);
        }}
      />
      {!parsed.ok && value !== undefined ? (
        <p className="mt-1 text-xs text-red-600">{parsed.error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function SafeShapeIcon({ shapeKey, size = 32 }: { shapeKey: string; size?: number }) {
  if (shapeKeyError(shapeKey)) {
    return (
      <span
        className="inline-flex items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-400 text-xs shrink-0"
        style={{ width: size, height: size }}
        aria-hidden
      >
        ?
      </span>
    );
  }
  return <ShapeIcon shapeKey={shapeKey} size={size} className="shrink-0" />;
}

interface ShapeKeyInputProps {
  value: string;
  onCommit: (value: string) => void;
  label: string;
  /** Extra check run after the key parses, e.g. "already listed". Returns an error or null. */
  validate?: (key: string) => string | null;
  className?: string;
}

/** A shape short-key box (e.g. "CuCuCuCu:RbRb----") with a live preview. */
export function ShapeKeyInput({ value, onCommit, label, validate, className }: ShapeKeyInputProps) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const trimmed = text.trim();
  const error = trimmed === value ? null : (shapeKeyError(trimmed) ?? validate?.(trimmed) ?? null);

  return (
    <div className={cn("flex items-start gap-2 min-w-0", className)}>
      <SafeShapeIcon shapeKey={error ? "" : trimmed} size={36} />
      <div className="flex-1 min-w-0">
        <Input
          aria-label={label}
          value={text}
          spellCheck={false}
          aria-invalid={error !== null}
          className={cn("h-9 font-mono text-sm", error && "border-red-400 focus-visible:ring-red-400")}
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            const key = next.trim();
            if (!shapeKeyError(key) && !validate?.(key)) onCommit(key);
          }}
        />
        {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}

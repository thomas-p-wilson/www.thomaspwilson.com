import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertTriangle, Download, FolderOpen, RotateCcw, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { type Field, type FieldKey, FIELDS, type FtlSave, INT32_MAX, isSaveFormatError, parseSave, writeSave } from "../engine/save";

interface Loaded {
  fileName: string;
  save: FtlSave;
  values: Record<FieldKey, number>;
}

const SAVE_LOCATIONS: [string, string][] = [
  ["Windows", "Documents\\My Games\\FasterThanLight"],
  ["macOS", "~/Library/Application Support/FasterThanLight"],
  ["Linux", "~/.local/share/FasterThanLight"],
];

function parseValue(text: string): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: false, error: "Enter a number." };
  const value = Number(trimmed);
  if (!Number.isInteger(value)) return { ok: false, error: "Must be a whole number." };
  if (value < 0) return { ok: false, error: "Can't be negative." };
  if (value > INT32_MAX) return { ok: false, error: "Too large for the save file." };
  return { ok: true, value };
}

function FieldInput({
  field,
  value,
  onCommit,
  onValidityChange,
}: {
  field: Field;
  value: number;
  onCommit: (value: number) => void;
  onValidityChange: (valid: boolean) => void;
}) {
  const id = useId();
  const [text, setText] = useState(String(value));
  const parsed = parseValue(text);

  useEffect(() => onValidityChange(parsed.ok), [parsed.ok, onValidityChange]);

  // Follow outside changes (undo) unless the box already shows that value.
  useEffect(() => {
    setText((current) => {
      const p = parseValue(current);
      return p.ok && p.value === value ? current : String(value);
    });
  }, [value]);

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-slate-600 mb-1">
        {field.label}
      </label>
      <Input
        id={id}
        inputMode="numeric"
        value={text}
        aria-invalid={!parsed.ok}
        className={cn("h-9 font-mono text-sm", !parsed.ok && "border-red-400 focus-visible:ring-red-400")}
        onChange={(e) => {
          setText(e.target.value);
          const p = parseValue(e.target.value);
          if (p.ok) onCommit(p.value);
        }}
      />
      {!parsed.ok ? (
        <p className="mt-1 text-xs text-red-600">{parsed.error}</p>
      ) : field.hint ? (
        <p className="mt-1 text-xs text-slate-500">{field.hint}</p>
      ) : null}
    </div>
  );
}

function download(fileName: string, bytes: Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export default function FtlSaveEditor() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [invalid, setInvalid] = useState<ReadonlySet<FieldKey>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  const dirty =
    loaded !== null && FIELDS.some(({ key }) => loaded.values[key] !== loaded.save.values[key]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const open = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const save = parseSave(await file.arrayBuffer());
      setInvalid(new Set());
      setLoaded({ fileName: file.name, save, values: save.values });
    } catch (e) {
      setError(isSaveFormatError(e) ? e.message : "That file couldn't be opened.");
    }
  }, []);

  const validityHandlers = useMemo(
    () =>
      Object.fromEntries(
        FIELDS.map(({ key }) => [
          key,
          (valid: boolean) =>
            setInvalid((current) => {
              if (valid !== current.has(key)) return current;
              const next = new Set(current);
              if (valid) next.delete(key);
              else next.add(key);
              return next;
            }),
        ])
      ) as Record<FieldKey, (valid: boolean) => void>,
    []
  );

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept=".sav"
      className="hidden"
      onChange={(e) => {
        void open(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  if (!loaded) {
    return (
      <div className="space-y-6">
        {fileInput}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void open(e.dataTransfer.files[0]);
          }}
          className={cn(
            "flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors",
            dragging ? "border-blue-500 bg-blue-50" : "border-slate-300 bg-white"
          )}
        >
          <Upload className="w-8 h-8 text-slate-400" />
          <div>
            <p className="text-lg text-slate-800">Drop your save file here</p>
            <p className="text-sm text-slate-500">
              The <code className="font-mono">continue.sav</code> file from your FTL folder.
            </p>
          </div>
          <Button onClick={() => inputRef.current?.click()}>
            <FolderOpen className="w-4 h-4 mr-2" />
            Choose a file
          </Button>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
        </div>

        <Card>
          <CardContent className="pt-6 grid gap-6 md:grid-cols-2 text-sm text-slate-600">
            <div>
              <h2 className="font-medium text-slate-900 mb-2">Where your save is</h2>
              <dl className="space-y-1.5">
                {SAVE_LOCATIONS.map(([os, path]) => (
                  <div key={os} className="flex flex-wrap gap-x-2">
                    <dt className="w-16 shrink-0 text-slate-500">{os}</dt>
                    <dd className="font-mono text-xs break-all pt-0.5">{path}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3">
                <code className="font-mono">continue.sav</code> is the run in progress. It only exists while you have
                a run to continue. Leave <code className="font-mono">ae_prof.sav</code> alone; that's your profile.
              </p>
            </div>
            <div>
              <h2 className="font-medium text-slate-900 mb-2">Before you edit</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Your file never leaves your browser. Nothing is uploaded.</li>
                <li>Quit FTL first, or it will write over your changes when it next saves.</li>
                <li>Keep a copy of the original save until you've checked the edited one in game.</li>
                <li>Only Advanced Edition saves (FTL 1.5 and later) can be opened.</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { save, values, fileName } = loaded;

  return (
    <div className="space-y-6">
      {fileInput}
      {/* top-[69px] sits just under the site's sticky nav (Layout.tsx: py-4 row + border). */}
      <div className="sticky top-[69px] z-10 -mx-2 px-2 py-3 bg-white/90 backdrop-blur-sm border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-60">
            <p className="text-sm text-slate-900 truncate" title={save.shipName}>
              {save.shipName}
            </p>
            <p className="text-xs text-slate-500">
              Sector {save.sector} · {save.difficulty}
              {dirty ? " · unsaved changes" : " · no changes yet"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              disabled={invalid.size > 0}
              title={invalid.size > 0 ? "Fix the highlighted values first" : undefined}
              onClick={() => download("continue.sav", writeSave(save, values))}
            >
              <Download className="w-4 h-4 mr-2" />
              Download save
            </Button>
            <Button
              variant="ghost"
              disabled={!dirty}
              onClick={() => setLoaded({ ...loaded, values: save.values })}
              aria-label="Undo all changes"
              title="Undo all changes"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (!dirty || window.confirm("Close this save? Your changes haven't been downloaded.")) setLoaded(null);
              }}
              aria-label="Close save"
              title="Close save"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
        <p>
          After downloading, put the file back in your FTL folder as <code className="font-mono text-xs">continue.sav</code>,
          replacing the old one. Your browser may add a number to the name if{" "}
          {fileName === "continue.sav" ? "that file" : <code className="font-mono text-xs">continue.sav</code>} is
          already in your downloads.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Ship resources</CardTitle>
          <CardDescription>What you'd see along the top of the screen in game.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FIELDS.map((field) => (
            <FieldInput
              key={field.key}
              field={field}
              value={values[field.key]}
              onCommit={(value) =>
                setLoaded((current) => current && { ...current, values: { ...current.values, [field.key]: value } })
              }
              onValidityChange={validityHandlers[field.key]}
            />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Crew</CardTitle>
          <CardDescription>Shown for reference; crew can't be edited here yet.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2 text-sm">
            {save.crew.map((member, i) => (
              <li key={i} className="flex justify-between gap-2">
                <span className="text-slate-900 truncate">{member.name}</span>
                <span className="text-slate-500 capitalize">{member.race}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

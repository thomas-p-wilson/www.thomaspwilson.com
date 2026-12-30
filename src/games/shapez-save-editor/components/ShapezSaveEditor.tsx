import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Download, FileJson, FolderOpen, RotateCcw, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { decodeSave, encodeSave, type Json, unpackObject } from "../engine/codec";
import {
  assertLooksLikeSave,
  CAMERA_FIELDS,
  GENERAL_FIELDS,
  getNumber,
  type Path,
  setAt,
  UPGRADE_FIELDS,
} from "../engine/save";
import { NumberFieldsCard, PinnedShapesCard, StoredShapesCard, WaypointsCard } from "./sections";

interface Loaded {
  fileName: string;
  original: Json;
  save: Json;
}

const SAVE_LOCATIONS: [string, string][] = [
  ["Windows", "%APPDATA%\\shapez.io\\saves"],
  ["macOS", "~/Library/Application Support/shapez.io/saves"],
  ["Linux", "~/.local/share/shapez.io/saves"],
];

async function readSaveFile(file: File): Promise<Json> {
  const text = await file.text();
  let save: Json;
  if (file.name.toLowerCase().endsWith(".json")) {
    try {
      save = unpackObject(JSON.parse(text));
    } catch {
      throw new Error("That JSON file couldn't be read.");
    }
  } else {
    save = await decodeSave(text);
  }
  assertLooksLikeSave(save);
  return save;
}

function download(fileName: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function baseName(fileName: string): string {
  return fileName.replace(/\.(bin|json)$/i, "");
}

export default function ShapezSaveEditor() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const dirty = loaded !== null && loaded.save !== loaded.original;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const open = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const save = await readSaveFile(file);
      setLoaded({ fileName: file.name, original: save, save });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file couldn't be opened.");
    } finally {
      setBusy(false);
    }
  }, []);

  const update = useCallback((path: Path, value: Json) => {
    setLoaded((current) => (current ? { ...current, save: setAt(current.save, path, value) } : current));
  }, []);

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept=".bin,.json"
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
            <p className="text-lg text-slate-800">Drop a save file here</p>
            <p className="text-sm text-slate-500">
              A <code className="font-mono">savegame-….bin</code> file, or a <code className="font-mono">.json</code> you
              exported from this page.
            </p>
          </div>
          <Button onClick={() => inputRef.current?.click()} disabled={busy}>
            <FolderOpen className="w-4 h-4 mr-2" />
            {busy ? "Opening…" : "Choose a file"}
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
              <h2 className="font-medium text-slate-900 mb-2">Where your saves are</h2>
              <dl className="space-y-1.5">
                {SAVE_LOCATIONS.map(([os, path]) => (
                  <div key={os} className="flex flex-wrap gap-x-2">
                    <dt className="w-16 shrink-0 text-slate-500">{os}</dt>
                    <dd className="font-mono text-xs break-all pt-0.5">{path}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3">
                Each save is a <code className="font-mono">savegame-</code> file; the newest one is usually the game you
                last played. Ignore <code className="font-mono">savegames.bin</code> and{" "}
                <code className="font-mono">app_settings.bin</code>.
              </p>
            </div>
            <div>
              <h2 className="font-medium text-slate-900 mb-2">Before you edit</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>Your file never leaves your browser. Nothing is uploaded.</li>
                <li>Quit the game first, or it will write over your changes when it next saves.</li>
                <li>Keep a copy of the original save until you've checked the edited one in game.</li>
                <li>
                  With Steam Cloud on, Steam may offer to restore the old cloud copy. Choose the local file to keep your
                  edits.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { save, fileName } = loaded;
  const level = getNumber(save, ["dump", "hubGoals", "level"]);
  const version = getNumber(save, ["version"]);
  const sectionProps = { save, update };

  return (
    <div className="space-y-6">
      {fileInput}
      {/* top-[69px] sits just under the site's sticky nav (Layout.tsx: py-4 row + border). */}
      <div className="sticky top-[69px] z-10 -mx-2 px-2 py-3 bg-white/90 backdrop-blur-sm border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-60">
            <p className="font-mono text-sm text-slate-900 truncate" title={fileName}>
              {fileName}
            </p>
            <p className="text-xs text-slate-500">
              {level !== undefined && `Level ${level} · `}save version {version ?? "unknown"}
              {dirty ? " · unsaved changes" : " · no changes yet"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
          <Button onClick={() => download(`${baseName(fileName)}.bin`, encodeSave(save), "application/octet-stream")}>
            <Download className="w-4 h-4 mr-2" />
            Download save
          </Button>
          <Button
            variant="outline"
            onClick={() => download(`${baseName(fileName)}.json`, JSON.stringify(save, null, 2), "application/json")}
          >
            <FileJson className="w-4 h-4 mr-2" />
            Export JSON
          </Button>
          <Button
            variant="ghost"
            disabled={!dirty}
            onClick={() => setLoaded({ ...loaded, save: loaded.original })}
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
          After downloading, put the file back in your saves folder under the same name (
          <code className="font-mono text-xs break-all">{baseName(fileName)}.bin</code>), replacing the old one. Your
          browser may add a number to the name if a file with that name is already in your downloads. The game's save
          list may show the old level until you load and save again.
        </p>
      </div>

      <NumberFieldsCard
        title="Progress"
        description="Raising the level skips goals; lowering it replays them."
        fields={GENERAL_FIELDS}
        {...sectionProps}
      />
      <NumberFieldsCard
        title="Upgrades"
        description="How many times each upgrade has been bought; 0 means none."
        fields={UPGRADE_FIELDS}
        columns={4}
        {...sectionProps}
      />
      <StoredShapesCard {...sectionProps} />
      <PinnedShapesCard {...sectionProps} />
      <WaypointsCard {...sectionProps} />
      <NumberFieldsCard
        title="Camera"
        description="Where the view is when the save loads."
        fields={CAMERA_FIELDS}
        columns={3}
        {...sectionProps}
      />
    </div>
  );
}

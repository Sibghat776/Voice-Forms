"use client";

import { useCallback, useId, useRef, useState } from "react";
import { motion } from "motion/react";
import { Camera, ImagePlus, Loader2, RefreshCw, Trash2, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { compressImage, dataUrlBytes, formatBytes, readFileAsDataUrl, TARGET_BYTES } from "@/lib/image";

export function ImageUpload({
  value,
  onChange,
  label,
  error,
  kind = "photo",
  disabled,
}: {
  value?: string;
  onChange: (value: string) => void;
  label: string;
  error?: string;
  kind?: "stamp" | "photo" | "signature";
  disabled?: boolean;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const sourceRef = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [dragging, setDragging] = useState(false);

  const process = useCallback(
    async (source: string, nextZoom: number) => {
      setBusy(true);
      try {
        const compressed = await compressImage(source, {
          maxDim: kind === "signature" ? 900 : 1300,
          zoom: nextZoom,
        });
        onChange(compressed);
        setLocalError(null);
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : "That image could not be processed.");
      } finally {
        setBusy(false);
      }
    },
    [kind, onChange],
  );

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setBusy(true);
      try {
        const raw = await readFileAsDataUrl(file);
        sourceRef.current = raw;
        setZoom(1);
        await process(raw, 1);
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : "That image could not be read.");
        setBusy(false);
      }
    },
    [process],
  );

  const adjustZoom = (next: number) => {
    setZoom(next);
    if (sourceRef.current) void process(sourceRef.current, next);
  };

  const shownError = error || localError;

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        id={`${inputId}-camera`}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture={kind === "stamp" || kind === "photo" ? "environment" : undefined}
        className="sr-only"
        onChange={(event) => void handleFile(event.target.files?.[0])}
        tabIndex={-1}
        aria-hidden
      />
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(event) => void handleFile(event.target.files?.[0])}
        aria-label={`Upload ${label}`}
        disabled={disabled}
      />

      {value ? (
        <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3">
          <div className="relative overflow-hidden rounded-lg border border-[var(--border)] bg-[repeating-conic-gradient(#f3f1ea_0%_25%,#ffffff_0%_50%)] bg-[length:14px_14px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt={label} className="mx-auto max-h-48 w-auto object-contain" />
            {busy ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                <Loader2 className="size-5 animate-spin text-teal-700" />
              </div>
            ) : null}
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--muted)]">{formatBytes(dataUrlBytes(value))}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-400/10"
              >
                <RefreshCw className="size-3.5" /> Replace
              </button>
              <button
                type="button"
                onClick={() => {
                  sourceRef.current = null;
                  onChange("");
                }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[var(--danger)] transition hover:bg-rose-50 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="size-3.5" /> Remove
              </button>
            </div>
          </div>
          {value ? (
            <div className="mt-2 flex items-center gap-2 border-t border-[var(--border)] pt-2">
              <ZoomIn className="size-3.5 shrink-0 text-[var(--muted)]" aria-hidden />
              <label htmlFor={`${inputId}-zoom`} className="sr-only">
                Zoom {label}
              </label>
              <input
                id={`${inputId}-zoom`}
                type="range"
                min={1}
                max={2.2}
                step={0.05}
                value={zoom}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setZoom(next);
                }}
                onPointerUp={(event) => adjustZoom(Number((event.target as HTMLInputElement).value))}
                onKeyUp={(event) => adjustZoom(Number((event.target as HTMLInputElement).value))}
                className="h-1.5 w-full cursor-pointer accent-teal-700"
              />
              <span className="w-9 text-right text-[11px] tabular-nums text-[var(--muted)]">{Math.round(zoom * 100)}%</span>
            </div>
          ) : null}
        </div>
      ) : (
        <motion.div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void handleFile(event.dataTransfer.files?.[0]);
          }}
          className={cn(
            "relative flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-7 text-center transition",
            dragging ? "border-teal-600 bg-teal-50/70 dark:bg-teal-400/10" : "border-[var(--border-strong)] bg-[var(--surface-muted)]/50",
            shownError && "border-[var(--danger)]",
          )}
        >
          {busy ? (
            <Loader2 className="size-6 animate-spin text-teal-700" />
          ) : (
            <div className="flex size-10 items-center justify-center rounded-full bg-teal-50 text-teal-700 dark:bg-teal-400/10 dark:text-teal-300">
              {kind === "stamp" ? <Camera className="size-5" /> : <ImagePlus className="size-5" />}
            </div>
          )}
          <div>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-sm font-semibold text-teal-800 underline-offset-2 hover:underline dark:text-teal-300"
            >
              Choose a photo
            </button>
            <span className="text-sm text-[var(--muted)]"> or take one</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--muted)]">
            JPG, PNG or WebP. Compressed in your browser to {formatBytes(TARGET_BYTES)} or less. You can drag a file here.
          </p>
        </motion.div>
      )}

      <p className="text-xs text-[var(--muted)]" aria-live="polite">
        {shownError ? <span className="font-medium text-[var(--danger)]">{shownError}</span> : null}
      </p>
    </div>
  );
}

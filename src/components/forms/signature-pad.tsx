"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, PenLine, RotateCcw, Upload, X } from "lucide-react";
import { compressImage, readFileAsDataUrl } from "@/lib/image";

type Point = { x: number; y: number };

export function SignaturePad({
  value,
  onChange,
  label,
  error,
}: {
  value?: string;
  onChange: (value: string) => void;
  label: string;
  error?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const strokesRef = useRef<Point[][]>([]);
  const drawingRef = useRef(false);
  const drawnHereRef = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [mode, setMode] = useState<"draw" | "upload">(value ? "upload" : "draw");
  const [localError, setLocalError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#10201d";
    for (const stroke of strokesRef.current) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      if (stroke.length === 1) {
        ctx.lineTo(stroke[0].x + 0.1, stroke[0].y + 0.1);
      } else {
        for (let i = 1; i < stroke.length - 1; i += 1) {
          const mid = { x: (stroke[i].x + stroke[i + 1].x) / 2, y: (stroke[i].y + stroke[i + 1].y) / 2 };
          ctx.quadraticCurveTo(stroke[i].x, stroke[i].y, mid.x, mid.y);
        }
        const last = stroke[stroke.length - 1];
        ctx.lineTo(last.x, last.y);
      }
      ctx.stroke();
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap || mode !== "draw") return;
    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      redraw();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [mode, redraw]);

  const emit = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawnHereRef.current = true;
    onChange(canvas.toDataURL("image/png"));
  }, [onChange]);

  const position = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const start = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    strokesRef.current.push([position(event)]);
    setHasInk(true);
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const stroke = strokesRef.current[strokesRef.current.length - 1];
    const point = position(event);
    const last = stroke[stroke.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < 1.2) return;
    stroke.push(point);
    redraw();
  };

  const end = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    emit();
  };

  const undo = () => {
    strokesRef.current.pop();
    const next = strokesRef.current.length > 0;
    setHasInk(next);
    redraw();
    if (next) {
      emit();
    } else {
      drawnHereRef.current = false;
      onChange("");
    }
  };

  const clear = () => {
    strokesRef.current = [];
    setHasInk(false);
    drawnHereRef.current = false;
    redraw();
    onChange("");
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const raw = await readFileAsDataUrl(file);
      const compressed = await compressImage(raw, { maxDim: 900 });
      drawnHereRef.current = false;
      setMode("upload");
      onChange(compressed);
      setLocalError(null);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "That image could not be read.");
    }
  };

  const shownError = error || localError;

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--muted)]">
          <PenLine className="size-3.5" aria-hidden />
          <span>{mode === "draw" ? "Sign below with your finger, stylus or mouse" : "Uploaded signature"}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMode(mode === "draw" ? "upload" : "draw")}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-400/10"
          >
            <Upload className="size-3.5" /> {mode === "draw" ? "Upload instead" : "Draw instead"}
          </button>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={`Upload ${label}`}
        onChange={(event) => void upload(event.target.files?.[0])}
      />

      {mode === "draw" ? (
        <>
          <div
            ref={wrapRef}
            className="relative h-[170px] w-full overflow-hidden rounded-xl border border-[var(--border-strong)] bg-white shadow-inner"
          >
            <canvas
              ref={canvasRef}
              className="absolute inset-0 touch-none cursor-crosshair"
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              onPointerLeave={end}
              role="img"
              aria-label={`Signature pad for ${label}`}
            />
            {!hasInk ? (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-stone-400">
                <span className="font-serif text-lg italic text-stone-300">Sign here</span>
                <span className="h-px w-2/3 bg-stone-200" />
              </div>
            ) : null}
          </div>
          <div className="mt-2 flex items-center justify-between">
            <p className="text-[11px] text-[var(--muted)]">Signatures are stored with the response and printed on the PDF receipt.</p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={undo}
                disabled={!hasInk}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[var(--muted)] transition hover:bg-black/5 disabled:opacity-40 dark:hover:bg-white/10"
              >
                <RotateCcw className="size-3.5" /> Undo
              </button>
              <button
                type="button"
                onClick={clear}
                disabled={!hasInk}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[var(--muted)] transition hover:bg-black/5 disabled:opacity-40 dark:hover:bg-white/10"
              >
                <Eraser className="size-3.5" /> Clear
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-[var(--border-strong)] bg-white p-3">
          {value ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={value} alt={`Uploaded signature for ${label}`} className="mx-auto max-h-32 object-contain" />
              <div className="mt-2 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-400/10"
                >
                  <Upload className="size-3.5" /> Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange("");
                    setMode("draw");
                  }}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[var(--danger)] hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <X className="size-3.5" /> Remove
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-[var(--border-strong)] px-4 py-8 text-sm text-[var(--muted)] transition hover:border-teal-600 hover:bg-teal-50/40"
            >
              <Upload className="size-5" />
              Upload a signature image (JPG, PNG or WebP)
            </button>
          )}
        </div>
      )}

      {shownError ? (
        <p className="mt-1.5 text-xs font-medium text-[var(--danger)]" role="alert">
          {shownError}
        </p>
      ) : null}
    </div>
  );
}

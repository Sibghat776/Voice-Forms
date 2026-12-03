"use client";

import { Copy, Download, ExternalLink, MessageCircle, Share2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { SITE } from "@/lib/config";

export function ShareDialog({
  open,
  onClose,
  slug,
  title,
}: {
  open: boolean;
  onClose: () => void;
  slug: string;
  title: string;
}) {
  const { toast } = useToast();
  const url = `${SITE.canonicalUrl}/f/${slug}`;

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label} copied.`, "success");
    } catch {
      toast("Your browser blocked the clipboard. Please copy manually.", "error");
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Share this form"
      description="Send the link, share it on WhatsApp, or print the QR code."
      size="md"
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-2">
          <input
            readOnly
            value={url}
            aria-label="Public form link"
            onFocus={(event) => event.currentTarget.select()}
            className="h-9 min-w-0 flex-1 bg-transparent px-2 text-[13px] font-medium outline-none"
          />
          <Button size="sm" variant="outline" onClick={() => void copy(url, "Link")} icon={<Copy className="size-3.5" />}>
            Copy
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/public/qr?slug=${encodeURIComponent(slug)}`} alt={`QR code for ${title}`} width={148} height={148} className="size-[148px]" />
            <a
              href={`/api/public/qr?slug=${encodeURIComponent(slug)}`}
              download={`qr-${slug}.png`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 hover:underline dark:text-teal-300"
            >
              <Download className="size-3" /> Download PNG
            </a>
          </div>
          <div className="flex flex-col gap-2">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Please complete “${title}”: ${url}`)}`}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200"
            >
              <MessageCircle className="size-4" /> Share on WhatsApp
            </a>
            <a
              href={url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border)] px-3 text-sm font-semibold transition hover:border-teal-500"
            >
              <ExternalLink className="size-4" /> Open public form
            </a>
          </div>
        </div>

        <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--muted)]">
          <Share2 className="mt-0.5 size-3.5 shrink-0" />
          The QR code is safe to print on notices and invitations.
        </p>
      </div>
    </Dialog>
  );
}

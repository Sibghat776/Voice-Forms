import type { Metadata } from "next";
import type { Types } from "mongoose";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { EventModel, FormModel, SubmissionModel } from "@/models";
import { SITE } from "@/lib/config";
import type { FormField, FormSettings, FormTheme } from "@/lib/form-schema";
import { FormRunner } from "@/components/forms/form-runner";
import { isFutureDate, isPastDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

type FormLean = {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  status: "draft" | "published" | "closed";
  fields: FormField[];
  theme: FormTheme;
  settings: FormSettings;
  eventId: Types.ObjectId;
};

async function loadForm(slug: string) {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  try {
    await connectDB();
    const form = (await FormModel.findOne({ slug }).lean()) as FormLean | null;
    if (!form) return null;
    const event = await EventModel.findById(form.eventId).lean();
    return { form, event };
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadForm(slug);
  if (!data) return { title: "Form not found", robots: { index: false } };
  const title = data.form.theme?.title || data.form.title;
  const description =
    data.form.theme?.description || `Complete the ${title} form online with the Voice of Private Schools Association.`;
  return {
    title,
    description,
    alternates: { canonical: `${SITE.canonicalUrl}/f/${data.form.slug}` },
    robots: { index: data.form.status === "published", follow: true },
    openGraph: {
      title,
      description,
      url: `${SITE.canonicalUrl}/f/${data.form.slug}`,
      siteName: SITE.name,
      type: "website",
      images: [{ url: `${SITE.canonicalUrl}/f/${data.form.slug}/opengraph-image`, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

function StateCard({
  eyebrow,
  title,
  message,
  tone = "teal",
}: {
  eyebrow: string;
  title: string;
  message: string;
  tone?: "teal" | "gold" | "crimson";
}) {
  const accent = tone === "gold" ? "text-gold-700 border-gold-300" : tone === "crimson" ? "text-[var(--crimson)] border-rose-200" : "text-teal-700 border-teal-200";
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden mesh-bg px-4 py-10">
      <div className="relative w-full max-w-lg rounded-2xl border-2 border-gold-400/70 bg-white p-1.5 shadow-[var(--shadow-deep)]">
        <div className="rounded-xl border border-teal-800/20 px-6 py-10 text-center sm:px-10">
          <Image src="/logo.png" alt="Voice of Private Schools Association" width={72} height={72} className="mx-auto size-16 object-contain" />
          <p className={`mt-5 text-[10px] font-bold uppercase tracking-[0.24em] ${accent.split(" ")[0]}`}>{eyebrow}</p>
          <h1 className="mt-2 font-serif text-3xl leading-tight text-teal-950">{title}</h1>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[var(--muted)]">{message}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white transition hover:bg-teal-800 active:scale-[0.98]"
            >
              Back to Voice Forms
            </Link>
            <a
              href={`mailto:?subject=${encodeURIComponent("Voice of Private Schools Association")}`}
              className="inline-flex h-10 items-center rounded-xl border border-[var(--border-strong)] px-5 text-sm font-semibold transition hover:border-teal-500"
            >
              Contact the association
            </a>
          </div>
          <p className="mt-6 text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
            {SITE.organisation} · {SITE.canonicalUrl.replace("https://", "")}
          </p>
        </div>
      </div>
    </main>
  );
}

export default async function PublicFormPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await loadForm(slug);
  if (!data) notFound();

  const { form, event } = data;
  const eventName = event?.name ?? SITE.organisation;

  if (form.status === "draft") {
    return (
      <StateCard
        eyebrow="Not published"
        title="This form is not available yet"
        message="The organisers are still preparing this form. Please check back soon, or contact the association for the latest schedule."
        tone="gold"
      />
    );
  }

  if (form.status === "closed") {
    return (
      <StateCard
        eyebrow="Closed"
        title="This form is now closed"
        message="Responses are no longer being accepted for this form. If you have already registered, keep the reference number from your confirmation."
        tone="crimson"
      />
    );
  }

  const openAt = form.settings?.openAt;
  const closeAt = form.settings?.closeAt;
  if (openAt && isFutureDate(openAt)) {
    return (
      <StateCard
        eyebrow="Opening soon"
        title="This form has not opened yet"
        message={`The form opens on ${new Date(openAt).toLocaleString("en-PK", {
          dateStyle: "long",
          timeStyle: "short",
        })}. Please return then.`}
        tone="gold"
      />
    );
  }
  if (closeAt && isPastDate(closeAt)) {
    return (
      <StateCard
        eyebrow="Closed"
        title="The deadline has passed"
        message={`This form closed on ${new Date(closeAt).toLocaleString("en-PK", {
          dateStyle: "long",
          timeStyle: "short",
        })}. Please contact the association if you need to make changes.`}
        tone="crimson"
      />
    );
  }

  if (form.settings?.maxSubmissions) {
    const count = await SubmissionModel.countDocuments({ formId: form._id });
    if (count >= form.settings.maxSubmissions) {
      return (
        <StateCard
          eyebrow="Limit reached"
          title="This form is full"
          message="The maximum number of responses has been received. Please contact the association for further assistance."
          tone="gold"
        />
      );
    }
  }

  return (
    <FormRunner
      eventName={eventName}
      form={{
        id: String(form._id),
        slug: form.slug,
        title: form.title,
        fields: form.fields ?? [],
        theme: form.theme,
        settings: form.settings,
      }}
    />
  );
}

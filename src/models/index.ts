import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { FormField, FormSettings, FormTheme } from "@/lib/form-schema";
import { STATUSES, type SubmissionStatus } from "@/lib/config";

function model<T>(name: string, schema: Schema<T>): Model<T> {
  return (mongoose.models[name] as Model<T> | undefined) ?? mongoose.model<T>(name, schema);
}

/* ------------------------------------------------------------------ events */
export interface EventDoc {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  startDate?: Date | null;
  endDate?: Date | null;
  status: "active" | "archived";
  branding?: { primary?: string; accent?: string };
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<EventDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", maxlength: 2000 },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    status: { type: String, enum: ["active", "archived"], default: "active", index: true },
    branding: {
      primary: { type: String, default: "" },
      accent: { type: String, default: "" },
    },
  },
  { timestamps: true },
);

export const EventModel = model<EventDoc>("Event", eventSchema);

/* ------------------------------------------------------------------- forms */
export interface FormDoc {
  _id: Types.ObjectId;
  eventId: Types.ObjectId;
  title: string;
  slug: string;
  status: "draft" | "published" | "closed";
  schemaVersion: number;
  fields: FormField[];
  theme: FormTheme;
  settings: FormSettings;
  createdAt: Date;
  updatedAt: Date;
}

const formSchema = new Schema<FormDoc>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
    status: { type: String, enum: ["draft", "published", "closed"], default: "draft", index: true },
    schemaVersion: { type: Number, default: 1 },
    fields: { type: Schema.Types.Mixed, default: [] },
    theme: { type: Schema.Types.Mixed, default: {} },
    settings: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false },
);

formSchema.index({ eventId: 1, status: 1 });

export const FormModel = model<FormDoc>("Form", formSchema);

/* ------------------------------------------------------------- submissions */
export interface SubmissionDoc {
  _id: Types.ObjectId;
  formId: Types.ObjectId;
  eventId: Types.ObjectId;
  refNo: string;
  answers: Record<string, unknown>;
  files: Record<string, string>;
  status: SubmissionStatus;
  note: string;
  ipHash: string;
  userAgentFamily: string;
  consent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const submissionSchema = new Schema<SubmissionDoc>(
  {
    formId: { type: Schema.Types.ObjectId, ref: "Form", required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: "Event", required: true, index: true },
    refNo: { type: String, required: true },
    answers: { type: Schema.Types.Mixed, default: {} },
    files: { type: Schema.Types.Mixed, default: {} },
    status: { type: String, enum: STATUSES, default: "new", index: true },
    note: { type: String, default: "", maxlength: 4000 },
    ipHash: { type: String, default: "", index: true },
    userAgentFamily: { type: String, default: "unknown" },
    consent: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false },
);

submissionSchema.index({ formId: 1, createdAt: -1 });
submissionSchema.index({ formId: 1, refNo: 1 }, { unique: true });
submissionSchema.index({ eventId: 1, createdAt: -1 });
submissionSchema.index({ "answers.$**": 1 });

export const SubmissionModel = model<SubmissionDoc>("Submission", submissionSchema);

/* ---------------------------------------------------------------- counters */
export interface CounterDoc {
  formId: Types.ObjectId;
  seq: number;
}
const counterSchema = new Schema<CounterDoc>({
  formId: { type: Schema.Types.ObjectId, required: true, unique: true },
  seq: { type: Number, default: 0 },
});
export const CounterModel = model<CounterDoc>("Counter", counterSchema);

/* -------------------------------------------------------------- formEvents */
export interface FormEventDoc {
  formId: Types.ObjectId;
  type: "view" | "start" | "submit";
  sessionId: string;
  createdAt: Date;
}
const formEventSchema = new Schema<FormEventDoc>(
  {
    formId: { type: Schema.Types.ObjectId, required: true, index: true },
    type: { type: String, enum: ["view", "start", "submit"], required: true },
    sessionId: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);
formEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
formEventSchema.index({ formId: 1, type: 1, createdAt: -1 });
export const FormEventModel = model<FormEventDoc>("FormEvent", formEventSchema);

/* -------------------------------------------------------------- rateLimits */
export interface RateLimitDoc {
  key: string;
  count: number;
  expiresAt: Date;
}
const rateLimitSchema = new Schema<RateLimitDoc>({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const RateLimitModel = model<RateLimitDoc>("RateLimit", rateLimitSchema);

/* ------------------------------------------------------------------ audit */
export interface AuditDoc {
  action: string;
  target: string;
  meta?: Record<string, string | number>;
  createdAt: Date;
}
const auditSchema = new Schema<AuditDoc>(
  {
    action: { type: String, required: true, index: true },
    target: { type: String, default: "" },
    meta: { type: Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false },
);
auditSchema.index({ createdAt: -1 });
export const AuditModel = model<AuditDoc>("AuditLog", auditSchema);

/* --------------------------------------------------------------- sessions */
export interface SessionDoc {
  tokenHash: string;
  keyFingerprint: string;
  ipHash: string;
  userAgentFamily: string;
  createdAt: Date;
  lastActiveAt: Date;
  expiresAt: Date;
}
const sessionSchema = new Schema<SessionDoc>({
  tokenHash: { type: String, required: true, unique: true },
  keyFingerprint: { type: String, required: true },
  ipHash: { type: String, default: "" },
  userAgentFamily: { type: String, default: "unknown" },
  createdAt: { type: Date, default: Date.now },
  lastActiveAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const SessionModel = model<SessionDoc>("Session", sessionSchema);

/* -------------------------------------------------------------------- meta */
export interface MetaDoc {
  key: string;
  value: unknown;
}
const metaSchema = new Schema<MetaDoc>({
  key: { type: String, required: true, unique: true },
  value: { type: Schema.Types.Mixed, default: null },
});
export const MetaModel = model<MetaDoc>("Meta", metaSchema);

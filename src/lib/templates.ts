import {
  defaultSettings,
  defaultTheme,
  type FormField,
  type FormSettings,
  type FormTheme,
} from "./form-schema";

export const CONVENTION_EVENT = {
  name: "Principals' Convention 2026",
  slug: "principals-convention-2026",
  description:
    "The annual gathering of private school principals, administrators and coordinators, celebrating excellence in school education.",
  status: "active" as const,
};

export const CONVENTION_SLUG = "principals-convention-2026";

export function conventionTheme(): FormTheme {
  return {
    ...defaultTheme(),
    preset: "classic",
    bannerText: "VOICE OF PRIVATE SCHOOLS ASSOCIATION",
    title: "PRINCIPALS' CONVENTION 2026",
    subtitle: "Honouring Excellence in School Education",
    description:
      "In recognition of outstanding contributions of private schools' principals, administrators and coordinators towards promoting education.",
    sectionPill: "REGISTRATION FORM",
    organizerLines: [
      { label: "ORGANIZED BY", value: "VOICE OF PRIVATE SCHOOLS ASSOCIATION" },
      { label: "IN COLLABORATION WITH", value: "SPECTRUM PUBLISHERS" },
    ],
    logos: { vpsa: "", partner: "" },
    partnerWordmark: "Spectrum Publishers",
    footerNote: "Voice of Private Schools Association — Education First.",
  };
}

export function conventionFields(): FormField[] {
  return [
    {
      id: "school_name",
      type: "short_text",
      label: "School's Name",
      placeholder: "e.g. The Educators, Gulberg Campus",
      required: true,
      width: "full",
      helper: "",
      showIf: null,
    },
    {
      id: "person1_name",
      type: "short_text",
      label: "Person 1 — Name",
      placeholder: "Full name",
      required: true,
      width: "half",
      showIf: null,
    },
    {
      id: "person1_designation",
      type: "designation",
      label: "Person 1 — Designation",
      required: true,
      width: "half",
      options: [
        { label: "Principal", value: "Principal" },
        { label: "Administrator", value: "Administrator" },
        { label: "Coordinator", value: "Coordinator" },
      ],
      showIf: null,
    },
    {
      id: "person2_name",
      type: "short_text",
      label: "Person 2 — Name",
      placeholder: "Full name (optional)",
      required: false,
      width: "half",
      helper: "Leave blank if only one representative is attending.",
      showIf: null,
    },
    {
      id: "person2_designation",
      type: "designation",
      label: "Person 2 — Designation",
      required: false,
      width: "half",
      options: [
        { label: "Principal", value: "Principal" },
        { label: "Administrator", value: "Administrator" },
        { label: "Coordinator", value: "Coordinator" },
      ],
      showIf: { fieldId: "person2_name", operator: "filled" },
    },
    {
      id: "school_address",
      type: "long_text",
      label: "School's Address",
      placeholder: "Street, area, city",
      required: true,
      rows: 3,
      width: "full",
      showIf: null,
    },
    {
      id: "contact_no",
      type: "phone",
      label: "Contact No.",
      placeholder: "0300 1234567",
      required: true,
      width: "full",
      helper: "Pakistani mobile number. We may contact you on WhatsApp.",
      showIf: null,
    },
    {
      id: "school_stamp",
      type: "image",
      label: "School Stamp",
      required: true,
      width: "half",
      accept: "stamp",
      helper: "Photograph the stamp on plain paper, or upload a clear scan.",
      showIf: null,
    },
    {
      id: "signature",
      type: "signature",
      label: "Signature (Principal / Authorized Person)",
      required: true,
      width: "half",
      accept: "signature",
      helper: "Draw your signature in the box, or upload an image.",
      showIf: null,
    },
  ];
}

export function conventionSettings(): FormSettings {
  return {
    ...defaultSettings(),
    refPrefix: "PC26",
    uniqueFields: ["contact_no"],
    maxSubmissions: null,
    successMessage:
      "Your registration for the Principals' Convention 2026 has been received. Please keep your reference number for future correspondence.",
    allowReceipt: true,
    allowAnother: true,
    requireConsent: true,
    consentText:
      "I/We confirm that the information above is accurate and consent to the Voice of Private Schools Association using it for convention registration and records.",
    showProgress: true,
  };
}

export interface FormTemplate {
  id: string;
  name: string;
  description: string;
  title: string;
  fields: FormField[];
  theme: FormTheme;
  settings: FormSettings;
}

export function formTemplates(): FormTemplate[] {
  return [
    {
      id: "blank",
      name: "Blank form",
      description: "Start with an empty canvas and add exactly the fields you need.",
      title: "Untitled form",
      fields: [],
      theme: {
        ...defaultTheme(),
        title: "Untitled form",
        subtitle: "A new Voice Forms form",
        description: "",
        sectionPill: "Registration Form",
        organizerLines: [{ label: "ORGANIZED BY", value: "VOICE OF PRIVATE SCHOOLS ASSOCIATION" }],
      },
      settings: { ...defaultSettings(), refPrefix: "VF" },
    },
    {
      id: "school_registration",
      name: "School registration",
      description: "The Principals' Convention style registration form with stamp and signature.",
      title: "School Registration",
      fields: conventionFields(),
      theme: conventionTheme(),
      settings: conventionSettings(),
    },
  ];
}

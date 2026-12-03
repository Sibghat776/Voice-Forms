import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SITE } from "@/lib/config";
import { ToastProvider } from "@/components/ui/toast";

const inter = localFont({
  src: [
    { path: "../assets/fonts/Inter-Regular.woff2", weight: "400", style: "normal" },
    { path: "../assets/fonts/Inter-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "../assets/fonts/Inter-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-inter",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "Segoe UI", "sans-serif"],
});

const playfair = localFont({
  src: [
    { path: "../assets/fonts/PlayfairDisplay-Regular.woff2", weight: "400", style: "normal" },
    { path: "../assets/fonts/PlayfairDisplay-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-playfair",
  display: "swap",
  preload: true,
  fallback: ["Georgia", "serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.canonicalUrl),
  title: {
    default: `${SITE.name} — ${SITE.organisation}`,
    template: `%s · ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.author }],
  keywords: ["Voice Forms", "VPSA", "Principals' Convention", "school registration", "form builder"],
  alternates: { canonical: SITE.canonicalUrl },
  openGraph: {
    type: "website",
    locale: SITE.locale,
    url: SITE.canonicalUrl,
    siteName: SITE.name,
    title: `${SITE.name} — ${SITE.organisation}`,
    description: SITE.description,
    images: [{ url: "/logo.png", width: 512, height: 512, alt: SITE.organisation }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE.name} — ${SITE.organisation}`,
    description: SITE.description,
    images: ["/logo.png"],
  },
  robots: { index: true, follow: true },
  icons: { icon: "/logo.png", apple: "/logo.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0F5C5A" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1413" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem('vf-theme');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark');document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth" className={`${inter.variable} ${playfair.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[120] focus:rounded-lg focus:bg-teal-700 focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}

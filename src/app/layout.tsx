import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { AppShell } from "@/app/app-shell";
import { BRAND } from "@/brand";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Sets data-theme from the saved choice before paint so the page never flashes.
const THEME_SCRIPT = `try{var t=localStorage.getItem("${BRAND.id}-theme");if(t==="oxide"||t==="limestone")document.documentElement.dataset.theme=t}catch(e){}`;

// The brand's accent in both themes. html:root outranks the :root tokens in
// globals.css, so the order the two stylesheets load in doesn't matter.
const { light, dark } = BRAND.theme;
const darkTokens = `--accent:${dark.accent};--accent-ink:${dark.accentInk}`;
const BRAND_STYLE = [
  `html:root{--accent:${light.accent};--accent-ink:${light.accentInk}}`,
  `html:root[data-theme="oxide"]{${darkTokens}}`,
  `@media (prefers-color-scheme: dark){html:root:not([data-theme]){${darkTokens}}}`,
].join("");

export const metadata: Metadata = {
  title: BRAND.appName,
  description: `A go-to-market decision workbench for ${BRAND.company}: ${BRAND.product.oneLiner}.`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: BRAND_STYLE }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <Suspense fallback={null}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}

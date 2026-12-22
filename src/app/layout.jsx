import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { MobileNav, NavTabs } from "@/components/NavTabs";
import { BRAND_COLOR_VARS, DEFAULT_BRAND_PRIMARY_HEX } from "@/lib/config";
import { getBrandingSettings } from "@/lib/data";
import { contrastTextColor } from "@/lib/color";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata() {
  const { appTitle } = await getBrandingSettings();
  return {
    title: appTitle,
    description: `${appTitle} and budget tracker`,
  };
}

export default async function RootLayout({
  children,
}) {
  const { appTitle, colors } = await getBrandingSettings();
  const brandOverrides = BRAND_COLOR_VARS.filter(([, key]) => colors[key]).map(
    ([cssVar, key]) => [cssVar, colors[key]],
  );
  // Buttons, the today marker, and other brand-primary fills need a text
  // color that stays legible whether a chapter's primary lands dark or
  // light — computed here (not hardcoded white) since the actual hex, custom
  // or default, is only known at render time.
  const primaryTextHex = contrastTextColor(colors.primary || DEFAULT_BRAND_PRIMARY_HEX);

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex h-dvh flex-col overflow-hidden" suppressHydrationWarning>
        <style>{`:root{--color-brand-primary-ink:${primaryTextHex};${brandOverrides.map(([name, value]) => `${name}:${value};`).join("")}}`}</style>
        <header className="shrink-0 border-b border-paper-line bg-background">
          <div className="h-[3px] bg-brand-primary" />
          {/* On a phone the title and tabs give way to the bottom bar; this
              keeps the page's <h1> in the a11y tree there. Exactly one <h1>
              is present at any width. */}
          <h1 className="sr-only md:hidden">{appTitle}</h1>
          <div className="hidden items-center gap-4 px-4 py-2 md:flex">
            <h1 className="max-w-56 shrink-0 truncate text-base font-bold tracking-tight text-brand-ink lg:w-56">
              {appTitle}
            </h1>
            <NavTabs />
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
        <MobileNav />
        {/* Only for failures and for background actions with nowhere else
            to report, like a drag-to-move. Routine "Saved" stays inline. */}
        <Toaster position="bottom-center" richColors closeButton />
      </body>
    </html>
  );
}

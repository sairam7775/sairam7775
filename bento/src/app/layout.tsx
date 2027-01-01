import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./fonts.css";
import "./globals.css";
import { SeasonalBackground } from "@/components/seasonal/background";
import { BACKGROUND_COOKIE, parseBackground } from "@/components/seasonal/season";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { copy } from "@/copy";
import { Analytics, WebVitals } from "@/components/analytics/analytics";
import { ANALYTICS_COOKIE, parseConsent } from "@/lib/analytics/consent";
import { SiteNotices } from "@/components/notices/site-notices";
import { maintenanceLevel, siteBanner } from "@/lib/maintenance/switches";
import { BANNER_COOKIE } from "@/lib/maintenance/banner-cookie";

/* Fonts are self-hosted (fontsource) rather than fetched at build time, so
   a build works offline and a traveller on airport wifi never waits on a
   font CDN. Zen Maru Gothic for headlines, Zen Kaku Gothic New body, DM Mono
   data. Both Zen faces are Japanese typefaces with Latin designed to match,
   so place names in Japanese set in the same voice as the English around
   them; each weight is split by unicode-range and only the ranges a page
   uses are downloaded. fonts.css is generated from the fontsource packages
   (`npm run fonts`, src/lib/fonts/font-css.ts): one stylesheet instead of
   one per weight, about a fifth of the bytes. */

export const metadata: Metadata = {
  title: copy.meta.title,
  description: copy.meta.description,
};

const PAPER = { light: "#fbf8f3", dark: "#171213" };

/** The browser bar matches the page: the chosen theme (Settings), or the
 *  device setting when none is chosen. */
export async function generateViewport(): Promise<Viewport> {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return {
    viewportFit: "cover",
    themeColor: theme === "system"
      ? [
          { media: "(prefers-color-scheme: light)", color: PAPER.light },
          { media: "(prefers-color-scheme: dark)", color: PAPER.dark },
        ]
      : PAPER[theme],
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const jar = await cookies();
  const theme = parseTheme(jar.get(THEME_COOKIE)?.value);
  const background = parseBackground(jar.get(BACKGROUND_COOKIE)?.value);
  const consent = parseConsent(jar.get(ANALYTICS_COOKIE)?.value);
  // The emergency switches, read from the environment on every request
  // (the layout is dynamic already: it reads cookies).
  const notices = <SiteNotices level={maintenanceLevel()} banner={siteBanner()} dismissed={jar.get(BANNER_COOKIE)?.value ?? null} />;
  return (
    <html lang="en" className="h-full antialiased" data-theme={theme === "system" ? undefined : theme}>
      <body className="min-h-full flex flex-col">
        <SeasonalBackground chosen={background === "auto" ? null : background}>{notices}{children}</SeasonalBackground>
        <Analytics consent={consent} />
        {/* Page speed is measured only for visitors who allowed analytics. */}
        {consent === "yes" && <WebVitals />}
      </body>
    </html>
  );
}

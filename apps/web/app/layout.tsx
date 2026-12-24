import { DesignProfileBoundary, LocaleProvider } from "@orivilo/design-system";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getWebMessages } from "../i18n/locale";
import "./globals.css";
import { ShellHeader } from "./ShellHeader";
import { ShellHeaderGate } from "./ShellHeaderGate";

export async function generateMetadata(): Promise<Metadata> {
  const { m } = await getWebMessages();
  return { title: m.app.title, description: m.app.description };
}

/**
 * The shell is ORIVILO's own first customer (DESIGN.md §2): every screen renders inside the neutral
 * profile and follows the OS colour mode. The locale comes from the user's cookie (spec ORV-39) and
 * reaches every component through the provider. A customer preview opens its own boundary inside
 * this one (E2-11); nothing from the shell reaches it (DESIGN.md §9 item 10).
 */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale, m } = await getWebMessages();
  return (
    <html lang={locale}>
      <body className="antialiased">
        <LocaleProvider locale={locale}>
          <DesignProfileBoundary profile="neutral" mode="system">
            <div
              data-page=""
              // The app's header is not part of anything a person prints (ORV-361 row 4).
              className="min-h-dvh bg-surface-canvas font-body text-body-md text-text-primary print:[&>header]:hidden"
            >
              <ShellHeaderGate>
                <ShellHeader locale={locale} m={m} />
              </ShellHeaderGate>
              {children}
            </div>
          </DesignProfileBoundary>
        </LocaleProvider>
      </body>
    </html>
  );
}

import { Logo, type Locale } from "@orivilo/design-system";
import Link from "next/link";
import { LocaleSwitch } from "../i18n/LocaleSwitch";
import type { WebMessages } from "../i18n/messages";

const NAV_LINK = "text-text-link underline-offset-4 hover:text-text-link-hover hover:underline";

/**
 * The shell's header: the home link, Your brands, Account and the language switch. `layout.tsx` draws it
 * behind `ShellHeaderGate`; the account page draws it itself in the views that keep the shell.
 */
export function ShellHeader({ locale, m }: { locale: Locale; m: WebMessages }) {
  return (
    <header className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-3 px-4 pt-4">
      <nav aria-label={m.app.nav} className="flex items-center gap-4 text-label-md">
        <Link aria-label={m.app.home} className="-m-1 flex items-center p-1" href="/">
          <Logo decorative />
        </Link>
        <Link className={NAV_LINK} href="/business">
          {m.app.brands}
        </Link>
        <Link className={NAV_LINK} href="/account">
          {m.app.account}
        </Link>
      </nav>
      <LocaleSwitch locale={locale} label={m.app.languageSwitch} />
    </header>
  );
}

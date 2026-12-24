import { Button } from "@orivilo/design-system";
import Link from "next/link";
import { getWebMessages } from "../i18n/locale";

const TEXT_LINK = "text-text-link underline-offset-4 hover:text-text-link-hover hover:underline";

/** The front door (ORV-365): it starts a brand and links to the businesses and the report. */
export default async function Home() {
  const { m } = await getWebMessages();
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-6 px-4 py-12">
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-display-md">{m.home.headline}</h1>
        <p className="max-w-prose text-body-lg text-text-secondary">{m.home.tagline}</p>
      </div>
      <Button asChild variant="primary">
        <Link href="/business/new">{m.home.start}</Link>
      </Button>
      <p className="text-body-md">
        <Link className={TEXT_LINK} href="/business">
          {m.home.openBusiness}
        </Link>
      </p>
      <p className="text-body-md">
        <Link className={TEXT_LINK} href="/read">
          {m.home.openBrandReport}
        </Link>
      </p>
    </main>
  );
}

import { Denied, withWorkspace } from "@orivilo/auth";
import { eq, MissingEnvError, organization } from "@orivilo/db";
import { messagesFor } from "@orivilo/design-system";
import { AccountScreen } from "@orivilo/design-system/examples";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { getWebMessages } from "../../i18n/locale";
import { LocaleSwitch } from "../../i18n/LocaleSwitch";
import { accessDeps, auth } from "../../server/auth";
import { ShellHeader } from "../ShellHeader";
import { signInWithGoogle, signOut } from "./actions";
import { SignInForm } from "./SignInForm";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getWebMessages();
  return { title: messagesFor(locale).account.title };
}

type View =
  | { kind: "not-configured" }
  | { kind: "signed-out" }
  | { kind: "signed-in"; email: string; workspace: string };

/** The person and their workspace, read through the authorization helper (ORV-38 AC 2). */
async function load(): Promise<View> {
  try {
    const h = await headers();
    const session = await auth().api.getSession({ headers: h });
    if (!session) return { kind: "signed-out" };
    const workspaceId = session.session.activeOrganizationId;
    const workspace = await withWorkspace(
      accessDeps(),
      h,
      workspaceId,
      "member",
      async ({ tx }) => {
        const [row] = await tx
          .select({ name: organization.name })
          .from(organization)
          .where(eq(organization.id, workspaceId ?? ""));
        return row?.name ?? "";
      },
    );
    return { kind: "signed-in", email: session.user.email, workspace };
  } catch (error) {
    if (error instanceof MissingEnvError) return { kind: "not-configured" };
    if (error instanceof Denied) return { kind: "signed-out" };
    throw error;
  }
}

/**
 * A failed sign-in (ORV-286 `signin-failure-1`): the address has an `error` with a non-empty value.
 * Only whether it is there is read; the value is never rendered, logged or matched.
 */
const signInFailed = (error: string | string[] | undefined) =>
  [error ?? ""].flat().some((value) => value !== "");

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, m } = await getWebMessages();
  const callbackFailed = signInFailed((await searchParams)["error"]);
  const view = await load();
  // The signed-out screen leaves the shell: no header, only the language switch (ORV-347). The two
  // views that keep the shell draw its header here, because the layout's gate hides it on /account.
  if (view.kind === "signed-out") {
    return (
      <main>
        <SignInForm
          action={signInWithGoogle}
          labels={{ account: messagesFor(locale).account, wait: m.wait, failure: m.failure }}
          callbackFailed={callbackFailed}
          languageSwitch={<LocaleSwitch locale={locale} label={m.app.languageSwitch} />}
        />
      </main>
    );
  }
  return (
    <>
      <ShellHeader locale={locale} m={m} />
      <main>
        <AccountScreen
          view={
            view.kind === "not-configured"
              ? view
              : { ...view, businessesHref: "/business", signOut }
          }
        />
      </main>
    </>
  );
}

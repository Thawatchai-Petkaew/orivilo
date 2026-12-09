"use client";

import type { ReactNode } from "react";
import { DesignProfileBoundary } from "../boundary/DesignProfileBoundary";
import { Backdrop, Badge, Button, Card, Logo } from "../components/index";
import { useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { GoogleG } from "./google-g";

/**
 * The account screen (ORV-347): the sign-in screen when nobody is signed in, and the account and
 * not-configured views of the Studio shell. Every word comes from the catalog's `account` group; the
 * values only the server knows (the email, the workspace name, the filled wait and reference lines)
 * and the actions arrive as props, so the example imports no app code and reaches no network. The
 * page that renders it owns the one `main`.
 */
export interface AccountRefusal {
  /** The first sentence of the refusal: the callback failure, the limit's reason or the failure. */
  reason: string;
  /** The limit's wait, filled, kept whole on one line. */
  retry?: string | undefined;
  /** The reference line, filled, on a line of its own. */
  reference?: string | undefined;
}

export type AccountScreenView =
  | {
      kind: "signed-out";
      /** The form's action; the app passes useActionState's, a story a fixture. */
      signIn: (form: FormData) => void;
      pending: boolean;
      /** The filled line of signin-refusal-1, or null; the app computes it with signInLine. */
      refusal: AccountRefusal | null;
    }
  | { kind: "not-configured" }
  | {
      kind: "signed-in";
      email: string;
      /** Empty when the workspace has no name (row 22). */
      workspace: string;
      businessesHref: string;
      signOut: (form: FormData) => void | Promise<void>;
    };

export interface AccountScreenProps {
  view: AccountScreenView;
  /** The app's language switch, drawn at the screen's top end on the signed-out view only. */
  languageSwitch?: ReactNode;
}

/**
 * The card's place (design B2): in flow under 1024 px (a column, from 640 px a centred 25 rem
 * one), placed by its start inset and top from 1024 px up, so the server markup already holds the
 * button at its final place and a line that grows the card grows it downward.
 */
const CARD_PLACE =
  "mx-4 mt-16 sm:mx-auto sm:w-[25rem] lg:absolute lg:z-10 lg:mx-0 lg:mt-0 lg:start-10 lg:top-[calc(50%-10.5rem)] lg:w-[22rem] xl:start-12 xl:w-[24rem] min-[1440px]:start-14 min-[1440px]:w-[25rem]";

function SignedOut({
  view,
  languageSwitch,
}: {
  view: Extract<AccountScreenView, { kind: "signed-out" }>;
  languageSwitch: ReactNode;
}) {
  const { account } = useMessages();
  const { refusal } = view;
  return (
    <DesignProfileBoundary profile="neutral" mode="dark">
      <Backdrop className="min-h-dvh">
        <div data-account-screen className="relative min-h-dvh w-full overflow-hidden">
          {languageSwitch ? (
            <div className="absolute end-3 top-3 z-20 lg:end-6 lg:top-6">{languageSwitch}</div>
          ) : null}
          <div className={CARD_PLACE}>
            <Card variant="panel" data-signin-card>
              <div className="lg:p-4">
                <div data-signin-parts className="flex flex-col">
                  <div className="self-start">
                    <Logo kind="mark" height={32} />
                  </div>
                  <h1 className="m-0 mt-4 text-display-lg">{account.signInHeading}</h1>
                  <p lang="en" className="m-0 mt-2 text-body-md text-text-secondary">
                    {account.brandLine}
                  </p>
                  <form action={view.signIn} className="mt-8 flex flex-col gap-3">
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      className="w-full"
                      iconLeading={<GoogleG />}
                      loading={view.pending}
                      loadingLabel={account.signingIn}
                    >
                      {account.signInWithGoogle}
                    </Button>
                    <div
                      role="status"
                      aria-live="polite"
                      data-signin-status
                      className="flex flex-col gap-2 empty:hidden"
                    >
                      {refusal ? (
                        <>
                          <Badge variant="danger" size="sm" className="self-start">
                            {account.problem}
                          </Badge>
                          <p data-signin-line className="m-0 text-body-sm text-pretty">
                            {refusal.reason}
                            {refusal.retry ? (
                              <>
                                {" "}
                                <span className="inline-block max-w-full">{refusal.retry}</span>
                              </>
                            ) : null}
                          </p>
                          {refusal.reference ? (
                            <p className="m-0 text-body-sm text-text-secondary">
                              {refusal.reference}
                            </p>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </form>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </Backdrop>
    </DesignProfileBoundary>
  );
}

/**
 * The not-configured and signed-in views keep the shell: no boundary of their own, so the shell's
 * system mode stands (signin-dark-1), and the page column of the shell, with the mark above the
 * heading. A long email or workspace name wraps inside the column.
 */
function ShellView({ view }: { view: Exclude<AccountScreenView, { kind: "signed-out" }> }) {
  const { account } = useMessages();
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-md flex-col gap-6 px-4 pt-24 pb-12 wrap-anywhere">
      <Logo kind="stacked" height={80} />
      <h1 className="m-0 text-display-md text-balance">{account.heading}</h1>
      {view.kind === "not-configured" ? (
        <p className="m-0 text-body-md text-text-secondary">{account.notConfigured}</p>
      ) : (
        <>
          <p className="m-0 text-body-md">{fill(account.signedInAs, { email: view.email })}</p>
          <p className="m-0 text-body-md text-text-secondary">
            {view.workspace.trim() === ""
              ? account.workspaceUnnamed
              : fill(account.workspace, { name: view.workspace })}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="primary" size="lg">
              <a href={view.businessesHref}>{account.openBusinesses}</a>
            </Button>
            <form action={view.signOut}>
              <Button type="submit" variant="secondary" size="lg">
                {account.signOut}
              </Button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

export function AccountScreen({ view, languageSwitch }: AccountScreenProps) {
  return view.kind === "signed-out" ? (
    <SignedOut view={view} languageSwitch={languageSwitch} />
  ) : (
    <ShellView view={view} />
  );
}

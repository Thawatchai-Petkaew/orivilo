"use client";

import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { DesignProfileBoundary } from "../boundary/DesignProfileBoundary";
import { Backdrop, Badge, Button, Card, Logo } from "../components/index";
import { useMessages } from "../i18n/LocaleProvider";
import { fill } from "../i18n/messages/index";
import { stageLayout } from "./account-stage";
import { GoogleG } from "./google-g";
import { OriviloStage } from "./orivilo-canvas";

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
 * The card's place (design B2, ORV-352 design sections 4 and 5): in flow under 1024 px (a column,
 * from 640 px a centred 25 rem one), placed by its start inset and top from 1024 px up, so the
 * server markup already holds the button at its final place and a line that grows the card grows
 * it downward. Start and width by the viewport's width: 32 px and 21 rem from 1024, 40 px and
 * 22 rem from 1200, 48 px and 24 rem from 1280, 25 rem from 1440 with the start at 0.375 of the
 * width less 484 px (56 px at 1440), and from 2560 at half the width less 804 px. Every step after
 * `lg` is an arbitrary rem breakpoint (`min-[75rem]` and up), which Tailwind sorts after the named
 * ones and by value among themselves, so each later step overrides the one before it; 1280's own
 * step is written `min-[80rem]` rather than `xl` so the whole run is one kind, in rem. The play of
 * the story checks the card at each edge of a step (1199 and 1200, 1279 and 1280, and so on).
 */
const CARD_PLACE =
  "mx-4 mt-16 sm:mx-auto sm:w-[25rem] lg:absolute lg:z-10 lg:mx-0 lg:mt-0 lg:start-8 lg:top-[calc(50%-10.5rem)] lg:w-[21rem] min-[75rem]:start-10 min-[75rem]:w-[22rem] min-[80rem]:start-12 min-[80rem]:w-[24rem] min-[90rem]:start-[calc(37.5%-30.25rem)] min-[90rem]:w-[25rem] min-[160rem]:start-[calc(50%-50.25rem)]";

/**
 * The stage's boxes (design B7, B8 and B14). Under 1024 px the stage root is in flow under the card
 * with the height its layout gives (`--stage-h`, set once the screen is measured), and the caption
 * follows it; from 1024 px up the root fills the screen under the card (the card's `z-10` paints
 * over it, the document order keeps it after the button) and the caption stands at column A's start
 * (408 px from 1024, 480 from 1200, 528 from 1280, then 0.55 of the width less 192 px from 1440
 * and half the width less 64 px from 2560, as `FRAMES` in `account-stage.ts`), 24 px above the
 * window's foot.
 */
const STAGE_PLACE = "relative mt-10 h-(--stage-h) lg:absolute lg:inset-0 lg:mt-0 lg:h-auto";
const CAPTION_PLACE =
  "relative z-10 px-4 pt-3 pb-6 lg:absolute lg:bottom-6 lg:start-[25.5rem] lg:p-0 min-[75rem]:start-[30rem] min-[80rem]:start-[33rem] min-[90rem]:start-[calc(55%-12rem)] min-[160rem]:start-[calc(50%-4rem)]";

/** The card's own breakpoint (`lg`, 64rem): the stage picks its form from the same condition. */
const LG = "(min-width: 64rem)";

/**
 * The stage's layout once the screen is measured, and null before: the stage mounts on the client
 * only (`signin-stage-1` clause 9), so the server markup holds the card and the empty stage root.
 * The measured size gives the places and rule 3; the form (wide or narrow) follows the viewport at
 * `lg`, as the card's place does, because a classic scrollbar leaves a screen of 1024 to 1039 px
 * measuring under 1024 inside a window that is at `lg` (ORV-350 S-3). The media query is read with
 * `matchMedia`, which uses the same 64rem as the CSS; the observer and the listener are released
 * when the screen unmounts.
 */
function useStageLayout() {
  const screen = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [wide, setWide] = useState<boolean | null>(null);
  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const read = (w: number, h: number) =>
      setSize((was) => (was && was.w === w && was.h === h ? was : { w, h }));
    const observer = new ResizeObserver(([entry]) => {
      if (entry) read(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(el);
    const query = window.matchMedia(LG);
    const follow = () => setWide(query.matches);
    follow();
    query.addEventListener("change", follow);
    return () => {
      observer.disconnect();
      query.removeEventListener("change", follow);
    };
  }, []);
  const layout = useMemo(
    () => (size && wide !== null ? stageLayout(size, wide ? "wide" : "narrow") : null),
    [size, wide],
  );
  return { screen, layout };
}

/**
 * The refusal's first sentence. Where it names the button in straight quotes (the callback line),
 * the quoted name is one unit that never breaks inside itself and may still wrap as a whole.
 */
function Reason({ text, button }: { text: string; button: string }) {
  const quoted = ['"', button, '"'].join("");
  const at = text.indexOf(quoted);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="inline-block max-w-full">{quoted}</span>
      {text.slice(at + quoted.length)}
    </>
  );
}

function SignedOut({
  view,
  languageSwitch,
}: {
  view: Extract<AccountScreenView, { kind: "signed-out" }>;
  languageSwitch: ReactNode;
}) {
  const { account } = useMessages();
  const { refusal } = view;
  const { screen, layout } = useStageLayout();
  return (
    <DesignProfileBoundary profile="neutral" mode="dark">
      <Backdrop variant="stage" className="min-h-dvh">
        <div ref={screen} data-account-screen className="relative min-h-dvh w-full overflow-hidden">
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
                  <form action={view.signIn} className="mt-8 flex flex-col">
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
                      className="flex flex-col gap-2"
                    >
                      {refusal ? (
                        <>
                          <Badge variant="danger" size="sm" className="mt-3 self-start">
                            {account.problem}
                          </Badge>
                          <p data-signin-line className="m-0 text-body-sm text-pretty">
                            <Reason text={refusal.reason} button={account.signInWithGoogle} />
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
          <div
            data-signin-stage
            role="img"
            aria-label={account.stageAlt}
            className={STAGE_PLACE}
            style={
              layout?.form === "narrow"
                ? ({ "--stage-h": `${layout.height}px` } as CSSProperties)
                : undefined
            }
          >
            {layout ? <OriviloStage layout={layout} palette="swatches" samples="book" /> : null}
          </div>
          <div className={CAPTION_PLACE}>
            <p data-stage-caption className="m-0 text-body-sm text-balance text-text-secondary">
              {account.stageCaption}
            </p>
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

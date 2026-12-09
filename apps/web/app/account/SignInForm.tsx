"use client";

import { AccountScreen } from "@orivilo/design-system/examples";
import { useActionState, type ReactNode } from "react";
import type { SignInState } from "./actions";
import { signInLine, type SignInLabels } from "./sign-in-line";

/**
 * The signed-out screen (ORV-347): the design system's account example, handed the form's action,
 * its pending flag and the line a refusal gives (`signInLine`). No card or notice markup lives here.
 */
export function SignInForm({
  action,
  labels,
  callbackFailed = false,
  languageSwitch,
}: {
  action: (previous: SignInState, form: FormData) => Promise<SignInState>;
  labels: SignInLabels;
  /** The person came back from a sign-in that did not finish (ORV-286 `signin-message-1`). */
  callbackFailed?: boolean;
  /** The app's language switch, drawn at the screen's top end. */
  languageSwitch?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <AccountScreen
      view={{
        kind: "signed-out",
        signIn: formAction,
        pending,
        refusal: signInLine(state, labels, callbackFailed),
      }}
      languageSwitch={languageSwitch}
    />
  );
}

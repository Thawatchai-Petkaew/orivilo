import "server-only";
import type { OpenedProject } from "@orivilo/auth";
import {
  colourBasisNow,
  newestByNode,
  personalityNow,
  positioningGate,
  positioningNow,
  type SourceStatus,
} from "@orivilo/intent-engine";

/**
 * What the colour and the verbal draft rest on, with each source's status (ORV-363 tech notes
 * section 2, ORV-376 section 2): `agreed` is what the person gave, picked or edited, `draft` what AI
 * wrote; a skip is null. The doors read it from the database, never from the caller.
 */
export function draftSourcesOf(opened: OpenedProject) {
  const { intakeId, choice, draft } = opened.positioning;
  const gate = positioningGate({
    newestIntakeId: intakeId,
    choice,
    draftOfNewest: draft !== null,
  });
  const newest = newestByNode(opened.foundation);
  const basis = colourBasisNow(positioningNow(gate, choice, draft), newest, opened.brandDraft);
  // Read by the same rule as the basis, in the form a draft's input takes.
  const personality = personalityNow(newest, opened.brandDraft);
  const statusOf = (agreed: boolean): SourceStatus => (agreed ? "agreed" : "draft");
  return {
    newest,
    basis,
    sources: {
      personality: personality && {
        ...personality,
        status: statusOf(newest["identity-frame"] !== null),
      },
      positioning:
        basis.positioning === null
          ? null
          : {
              status: statusOf(gate.state === "given" || gate.state === "confirmed"),
              statement: basis.positioning,
            },
      coreIdea:
        basis.coreIdea === null
          ? null
          : { status: statusOf(newest["core-idea"] !== null), statement: basis.coreIdea },
    },
    /** Given or skipped by the person, or held by a brand draft. */
    known: {
      personality: newest["identity-frame"] !== null || opened.brandDraft !== null,
      coreIdea: newest["core-idea"] !== null || opened.brandDraft !== null,
    },
  };
}

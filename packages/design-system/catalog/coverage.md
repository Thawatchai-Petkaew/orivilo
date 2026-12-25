# Coverage checklist

Adapted from the public component index of Untitled UI as a checklist of what a complete three-tier catalog holds (ADR 0003 item 5). Names are ours. Status is what exists in this repository today, nothing more. Update this file in the same PR as any catalog entry.

Legend: `none` not started, `planned` entry exists, no code, `draft` code and story, `stable` gate passed (the PR that lands the entry is the gate; the owner's pass approves it).

## Base

| Component     | Status | Story               |
| ------------- | ------ | ------------------- |
| Button        | stable | E2-4                |
| Input         | stable | E2-4                |
| InputGroup    | draft  | base-input-group    |
| PasswordInput | draft  | base-password-input |
| Field         | stable | E2-4                |
| Select        | stable | base-select         |
| Checkbox      | stable | base-checkbox       |
| RadioGroup    | draft  | base-radio-group    |
| Switch        | draft  | base-switch         |
| Textarea      | stable | base-textarea       |
| Combobox      | draft  | base-combobox       |
| Badge         | stable | base-badge          |
| Tag           | draft  | base-tag            |
| Avatar        | draft  | base-avatar         |
| Tooltip       | stable | E2-4                |
| Dropdown menu | stable | base-dropdown-menu  |
| Tabs          | stable | base-tabs           |
| Breadcrumb    | draft  | base-breadcrumb     |
| Pagination    | none   |                     |
| Progress      | draft  | base-progress       |
| Spinner       | draft  | base-spinner        |
| Skeleton      | draft  | base-skeleton       |
| Collapsible   | draft  | base-collapsible    |
| Separator     | draft  | base-separator      |
| Slider        | draft  | base-slider         |
| RangeSlider   | draft  | base-range-slider   |
| Toast         | draft  | base-toast          |
| FeaturedIcon  | draft  | base-featured-icon  |
| Alert         | draft  | base-alert          |
| File upload   | draft  | base-file-upload    |
| Calendar      | draft  | base-calendar       |
| Date picker   | none   |                     |
| Popover       | stable | E2-4                |
| ContextMenu   | stable | base-context-menu   |
| ToggleGroup   | stable | base-toggle-group   |
| ScrollArea    | draft  | base-scroll-area    |
| Kbd           | stable | base-kbd            |
| Resizable     | draft  | base-resizable      |
| Logo          | stable | base-logo           |

## Application

| Component                    | Status | Story                      |
| ---------------------------- | ------ | -------------------------- |
| Dialog                       | stable | application-dialog         |
| Card                         | stable | application-card           |
| Table                        | stable | application-table          |
| Sheet                        | draft  | application-sheet          |
| Top navigation               | draft  | application-top-navigation |
| Sidebar navigation           | none   |                            |
| Page header                  | draft  | application-page-header    |
| Section header               | draft  | application-section-header |
| Empty state                  | draft  | application-empty-state    |
| Loading state                | draft  | application-loading-state  |
| Command menu                 | stable | application-command-menu   |
| Shortcut sheet               | stable | application-shortcut-sheet |
| Stat tile (Metric)           | draft  | application-stat-tile      |
| Panel                        | draft  | application-panel          |
| Row list                     | draft  | application-row-list       |
| Emphasis card (Card variant) | draft  | application-card           |
| Inverse card (Card variant)  | draft  | application-card           |
| Backdrop                     | draft  | application-backdrop       |
| Filters                      | none   |                            |
| Settings layout              | none   |                            |
| ConfirmDialog (pattern)      | draft  | application-confirm-dialog |

## Application, canvas set (ADR 0004)

| Component           | Status  | Story                             |
| ------------------- | ------- | --------------------------------- |
| CanvasBoard         | stable  | application-canvas-board          |
| CanvasNode          | stable  | application-canvas-node           |
| NodePort            | stable  | application-node-port             |
| CanvasEdge          | stable  | application-canvas-edge           |
| NodeGroup           | stable  | application-node-group            |
| NodeToolbar         | stable  | application-node-toolbar          |
| NodeQuotes          | draft   | application-node-quotes           |
| NodeStatement       | draft   | application-node-statement        |
| NodeScales          | draft   | application-node-scales           |
| NodeStateMark       | draft   | application-node-state-mark       |
| NodeParts           | draft   | application-node-parts            |
| MiniMap             | stable  | application-mini-map              |
| CanvasControls      | stable  | application-canvas-controls       |
| CanvasContextMenu   | stable  | application-canvas-context-menu   |
| BlockLibrary        | draft   | application-block-library         |
| Inspector           | draft   | application-inspector             |
| MissingInputsPrompt | draft   | application-missing-inputs-prompt |
| DirectionStudio     | draft   | application-direction-studio      |
| CanvasChat          | draft   | application-canvas-chat           |
| TaskBar             | draft   | application-task-bar              |
| EvidenceSpan        | draft   | application-evidence-span         |
| EvidenceList        | draft   | application-evidence-list         |
| CompareStrip        | planned | E4-6                              |
| VersionBadge        | planned | E4-6                              |

Commands and shortcuts for the set: `commands/canvas.yaml` (checked by `check-commands`). Blocks of the MVP path: `blocks/mvp.yaml` (checked by `check-blocks`).

## Marketing

| Component        | Status | Story |
| ---------------- | ------ | ----- |
| Hero section     | none   |       |
| Features section | none   |       |
| Pricing section  | none   |       |
| Testimonials     | none   |       |
| Logo cloud       | none   |       |
| CTA section      | none   |       |
| FAQ              | none   |       |
| Footer           | none   |       |
| Newsletter       | none   |       |
| Contact          | none   |       |

## Page examples

| Example                                                          | Tier        | Status | Story                                    |
| ---------------------------------------------------------------- | ----------- | ------ | ---------------------------------------- |
| Workspace settings form                                          | base        | stable | examples-base-settings-form              |
| Decision log overview (bento)                                    | application | stable | examples-application-decision-log        |
| Landing page                                                     | marketing   | draft  | examples-marketing-landing-page          |
| ORIVILO landing, dark, English and Thai (ORV-309)                | marketing   | draft  | examples-marketing-orivilo-landing       |
| Reference screen (handoff §19)                                   | application | stable | examples-application-workspace-reference |
| Tokens and type specimen: Inter, Anuphan, Sarabun, IBM Plex Mono | foundation  | stable | foundations-typography                   |
| Members (agent, ORV-37)                                          | application | draft  | examples-application-members-agent       |
| Business project list (ORV-281)                                  | application | draft  | examples-application-business-list       |
| Business intake (ORV-281)                                        | application | draft  | examples-application-business-intake     |
| Business board, readings (ORV-281, ORV-283)                      | application | draft  | examples-application-business-board      |
| Brand guidebook (ORV-302)                                        | application | draft  | examples-application-brand-guidebook     |
| ORIVILO canvas (ORV-274, ORV-309)                                | application | draft  | examples-prototype-orivilo-canvas        |
| Account, the sign-in screen first (ORV-347)                      | application | draft  | examples-application-account             |

Marketing has no section entries yet and will not until a story needs a generated landing page; the gap is intentional and reported here rather than implied. Its page example (E2-7) is `draft` for that reason: it is composed from Base and Application components only, and becomes `stable` when a marketing section lands with its own entry. A page example lists only the public components it uses; an inline metric or empty state in an example does not make that row above real.

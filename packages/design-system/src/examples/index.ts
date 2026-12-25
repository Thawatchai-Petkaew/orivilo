/**
 * Page examples and the reference screen (E2-7, E2-8): reference material agents read before
 * composing, and the screens the app and E2-11's preview render. Exported through the package's
 * `./examples` entry so the component index stays components only.
 */
export {
  AccountScreen,
  type AccountRefusal,
  type AccountScreenProps,
  type AccountScreenView,
} from "./account";
export { STAGE_ZOOM, stageLayout, stagePictures } from "./account-stage";
export { BrandBookScreen, type BookPictures, type BrandBookScreenProps } from "./brand-book-screen";
export { BrandBookPage, type BrandBookPageProps } from "./brand-book-page";
export { bookSaysOf, type BookSays } from "./brand-book-says";
export { BrandReportScreen, type BrandReportScreenProps } from "./brand-report";
export type { BusinessAccess } from "./business-access";
export type { ChoiceRequest } from "./business-node-view";
export { BusinessBoardScreen, type BusinessBoardScreenProps } from "./business-board";
export { BusinessIntakeScreen, type BusinessIntakeScreenProps } from "./business-intake";
export {
  BusinessListScreen,
  type BusinessListProject,
  type BusinessListScreenProps,
} from "./business-list";
export { DECISIONS, type Decision, DecisionLog, type DecisionLogProps } from "./decision-log";
export { GuidebookScreen, type GuidebookScreenProps } from "./guidebook";
export { Landing } from "./landing";
export {
  type LogoDrawAnswer,
  type LogoDrawOutcome,
  logoDrawAnswerOf,
  type LogoPickAnswer,
  logoPickAnswerOf,
} from "./logo-mark-text";
export type { LogoMarkControls } from "./logo-mark-view";
export {
  OriviloCanvas,
  type OriviloCanvasProps,
  OriviloStage,
  type OriviloStageProps,
  type StageLayout,
  type StageNodeId,
  type StagePlace,
  type StageSampleId,
  type StageSampleRecord,
  type StageView,
} from "./orivilo-canvas";
export { OriviloLanding, type OriviloLandingProps } from "./orivilo-landing";
export { SettingsForm, type SettingsFormProps } from "./settings-form";
export {
  PROJECTS,
  type Project,
  type ProjectModule,
  type ProjectStatus,
  WorkspaceScreen,
  type WorkspaceScreenProps,
} from "./workspace";

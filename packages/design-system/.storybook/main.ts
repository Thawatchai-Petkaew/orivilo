import type { StorybookConfig } from "@storybook/react-vite";
import { PUBLIC_BUILD_SETTING, storiesFor } from "./public-build.ts";

const config: StorybookConfig = {
  stories: storiesFor(process.env[PUBLIC_BUILD_SETTING]),
  addons: [
    "@storybook/addon-docs",
    "@storybook/addon-a11y",
    "@storybook/addon-vitest",
    "storybook-addon-pseudo-states",
  ],
  framework: "@storybook/react-vite",
  staticDirs: ["./static"],
};

export default config;

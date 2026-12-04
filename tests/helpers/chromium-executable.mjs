import { existsSync } from "node:fs";

// With no system installation, Playwright selects its matching browser.
export const chromiumExecutable = process.env.PLAYWRIGHT_BUNDLED
  ? undefined
  : process.env.CHROMIUM_PATH ||
    (process.platform === "linux" && existsSync("/usr/bin/chromium")
      ? "/usr/bin/chromium"
      : undefined);

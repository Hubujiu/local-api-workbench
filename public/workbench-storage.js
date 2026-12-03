import {
  workbenchLanguageKey,
  workbenchLanguages,
} from "./workbench-language.js";
import { fontScaleKey, validatedFontScale } from "./appearance-font-scale.js";
import {
  newHTTPTimeoutKey,
  validateNewHTTPTimeout,
  readNewHTTPRedirect,
} from "./send-settings.js";
import { afterSendResponseKey } from "./after-send-settings.js";
import { readWorkbenchSettings } from "./workbench-preference-model.js";
import { normalizeSidebarWidth, sidebarWidthKey } from "./sidebar-resize.js";

const choice =
  (...values) =>
  (value) =>
    values.includes(value) ? value : undefined;
const boolean = choice("true", "false");
const switchValue = choice("on");
const preferences = new Map([
  [workbenchLanguageKey, choice(...workbenchLanguages)],
  ["theme", choice("light", "dark")],
  ["send-recognize-mock", choice("off")],
  ["send-jsonify", switchValue],
  ["compact-ui", boolean],
  ["desktop-close-mode", choice("tray", "quit")],
  ["desktop-close-remember", boolean],
  ["response-layout", choice("stacked", "split")],
  [sidebarWidthKey, normalizeSidebarWidth],
  [fontScaleKey, (value) => validatedFontScale(value)?.toString()],
  [newHTTPTimeoutKey, (value) => validateNewHTTPTimeout(value)?.toString()],
  [
    "new-http-redirect",
    (value) =>
      readNewHTTPRedirect({ getItem: () => value })?.maxHops.toString(),
  ],
  [afterSendResponseKey, switchValue],
  ["after-send-example", choice("success", "failure")],
  ["after-send-pretty-response", switchValue],
  ["after-send-show-assertions", switchValue],
  [
    "local-api-workbench-defaults",
    (value) => {
      let raw;
      try {
        raw = JSON.parse(value);
      } catch {
        return;
      }
      if (raw && typeof raw === "object" && !Array.isArray(raw))
        return JSON.stringify(readWorkbenchSettings({ getItem: () => value }));
    },
  ],
]);

export function normalizeWorkbenchPreference(key, value) {
  const normalize = preferences.get(key);
  if (!normalize) return;
  if (value === null) return null;
  if (typeof value === "string" && value.length <= 2048)
    return normalize(value);
}

export async function restoreWorkbenchStorage(fallback, desktop, report) {
  if (!desktop?.readWorkbenchPreferences || !desktop?.writeWorkbenchPreference)
    return fallback;
  const values = new Map();
  try {
    for (const [key, raw] of Object.entries(
      await desktop.readWorkbenchPreferences(),
    )) {
      const value = normalizeWorkbenchPreference(key, raw);
      if (typeof value === "string") values.set(key, value);
    }
  } catch {
    report("无法读取应用偏好设置");
    return fallback;
  }
  const update = (key, value) => {
    const normalized = normalizeWorkbenchPreference(key, value);
    if (normalized === undefined) return;
    if (normalized === null) values.delete(key);
    else values.set(key, normalized);
    void desktop
      .writeWorkbenchPreference(key, normalized)
      .catch(() => report("应用偏好设置未保存"));
  };
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => update(key, String(value)),
    removeItem: (key) => update(key, null),
  };
}

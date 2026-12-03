import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildNativeWindow } from "./native-build.mjs";
import { stageNativeHelpers } from "./native-helper-build.mjs";
import { launchWorkbench } from "./native-launch.mjs";

const output = await mkdtemp(path.join(tmpdir(), "local-api-native-"));
try {
  const { executable } = await buildNativeWindow(output);
  const helpers = path.join(output, "pickers");
  await stageNativeHelpers(helpers);
  await launchWorkbench(executable, helpers);
} finally {
  await rm(output, { recursive: true, force: true });
}

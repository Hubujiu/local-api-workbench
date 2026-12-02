import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildNativeWindow } from "./native-build.mjs";
import { launchWorkbench } from "./native-launch.mjs";

const output = await mkdtemp(path.join(tmpdir(), "local-api-native-"));
try {
  const { executable } = await buildNativeWindow(output);
  await launchWorkbench(executable);
} finally {
  await rm(output, { recursive: true, force: true });
}

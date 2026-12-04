import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { nativeCLI } from "./native-sdk.mjs";

const cwd = fileURLToPath(new URL("./native-ui/", import.meta.url));
const child = spawn(await nativeCLI(), process.argv.slice(2), {
  cwd,
  stdio: "inherit",
});
process.exitCode = await new Promise((resolve, reject) => {
  child.once("error", reject);
  child.once("exit", (code) => resolve(code ?? 1));
});

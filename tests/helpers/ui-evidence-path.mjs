import { tmpdir } from "node:os";
import { join } from "node:path";

export const uiEvidencePath = (name) =>
  join(process.env.UI_SMOKE_EVIDENCE || tmpdir(), name);

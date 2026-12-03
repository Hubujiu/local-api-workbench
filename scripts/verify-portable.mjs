import {
  desktopLayout,
  nativeDesktopLayout,
} from "../desktop/build-layout.mjs";
import { verifyPortableManifest } from "./portable-integrity.mjs";

const layout = process.argv.includes("--nsh")
  ? nativeDesktopLayout()
  : desktopLayout();
const verified = await verifyPortableManifest(layout.root);
console.log(`PORTABLE_MANIFEST_INTEGRITY_PASS ${JSON.stringify(verified)}`);

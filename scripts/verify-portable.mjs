import { desktopLayout } from "../desktop/build-layout.mjs";
import { verifyPortableManifest } from "./portable-integrity.mjs";

const layout = desktopLayout();
const verified = await verifyPortableManifest(layout.root);
console.log(`PORTABLE_MANIFEST_INTEGRITY_PASS ${JSON.stringify(verified)}`);

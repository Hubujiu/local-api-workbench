import { mount, Storage } from "nsh";
import { Workbench } from "../Workbench";

mount(() => (
  <Workbench
    session={"http://127.0.0.1:4318/#token=" + "a".repeat(64)}
    desktop={{
      saveFile: async (name: string, blob: Blob) => {
        await Storage.setItem(
          "picked-response",
          JSON.stringify({
            name,
            bytes: Array.from(new Uint8Array(await blob.arrayBuffer())),
          }),
        );
        return true;
      },
    }}
  />
));

import { cleanup, mount } from "nsh";
import { Application, Window } from "nsh/desktop";
import { desktopServices } from "./desktop-services.js";
import { Workbench } from "./Workbench";

mount(() => {
  const host = desktopServices(globalThis.process?.env?.LOCAL_API_NATIVE_HOST);
  const offReopen = Application.on("reopen", host.show);
  const offQuit = Application.on("quitRequest", () => {
    host.show();
    void host.close(true);
  });
  cleanup(offReopen);
  cleanup(offQuit);
  return (
    <Window id="main" closeOnPress={false} onClosePress={() => host.close()}>
      {() => <Workbench desktop={host.desktop} />}
    </Window>
  );
});

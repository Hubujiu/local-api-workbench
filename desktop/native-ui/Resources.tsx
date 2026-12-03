import { Scroll } from "nsh";
import { DocumentWorkspace } from "./DocumentWorkspace";
import { DocumentShares } from "./DocumentShares";
import { colors } from "./controls";
import { DictionaryWorkspace } from "./DictionaryWorkspace";
import { Directory } from "./Directory";
import { Recent } from "./Recent";
import type { RecordData, Workspace } from "./workspace";

type Props = {
  w: Workspace;
  protocolBusy?: () => boolean;
  openProtocol?: (name: string, item: RecordData) => void;
};
export function Resources(p: Props) {
  const w = p.w;
  return (
    <If
      when={
        w.pane() === "docs" ||
        w.pane() === "shares" ||
        w.pane() === "dictionary"
      }
      else={
        <Scroll
          style={{
            flex: 1,
            padding: w.pane() === "recent" ? 16 : 24,
            backgroundColor: colors().bg,
          }}
        >
          <If when={w.pane() === "recent"}>
            {() => (
              <Each
                of={w.project() ? [w.project()!.id as string] : []}
                key={(id) => id}
              >
                {() => <Recent w={w} protocolBusy={p.protocolBusy} />}
              </Each>
            )}
          </If>
          <If when={w.pane() === "directory"}>
            {() => (
              <Each of={[w.activeFolder()]} key={(f) => f}>
                {() => <Directory w={w} openProtocol={p.openProtocol} />}
              </Each>
            )}
          </If>
        </Scroll>
      }
    >
      {() => (
        <Each of={w.project()?.id ? [w.project()!.id] : []} key={(id) => id}>
          {() => (
            <If
              when={w.pane() === "dictionary"}
              else={
                <If when={w.pane() === "docs"} else={<DocumentShares w={w} />}>
                  {() => (
                    <Each
                      of={
                        w.documentById(w.documentId()) ? [w.documentId()] : []
                      }
                      key={(id) => id}
                    >
                      {(id) => <DocumentWorkspace w={w} id={id()} />}
                    </Each>
                  )}
                </If>
              }
            >
              {() => <DictionaryWorkspace w={w} />}
            </If>
          )}
        </Each>
      )}
    </If>
  );
}

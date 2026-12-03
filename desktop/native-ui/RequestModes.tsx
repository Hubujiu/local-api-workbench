import { Scroll, View } from "nsh";
import { colors } from "./controls";
import { CaseWorkspace } from "./CaseWorkspace";
import { DesignResponses } from "./DesignResponses";
import { DesignParameters } from "./DesignParameters";
import { DesignMetadata } from "./DesignMetadata";
import { LoadWorkspace } from "./LoadWorkspace";
import { MockWorkspace } from "./MockWorkspace";
import { RequestOptions } from "./RequestOptions";
import { RequestSchema } from "./RequestSchema";
import type { Workspace } from "./workspace";

export function RequestModes(p: { w: Workspace; createPlan: () => void }) {
  const w = p.w;
  return (
    <Each
      of={[JSON.stringify([w.project()?.id, w.selected(), w.mode()])]}
      key={(owner) => owner}
    >
      {() => <ModeCanvas w={w} createPlan={p.createPlan} />}
    </Each>
  );
}
function ModeCanvas(p: { w: Workspace; createPlan: () => void }) {
  const w = p.w;
  let canvas: any,
    y = 0,
    max = 0;
  function scrollCanvas(dy: number) {
    y = Math.max(0, Math.min(max, y + dy));
    canvas?.scrollTo({ y, animated: false });
  }
  if (w.mode() === "接口用例")
    return <CaseWorkspace w={w} createPlan={p.createPlan} />;
  return (
    <Scroll
      ref={(v) => (canvas = v)}
      onScroll={(e) => {
        y = e.offset.y;
        max = Math.max(0, e.contentSize.height - e.size.height);
      }}
      style={{
        flex: 1,
        paddingHorizontal: 16,
        paddingBottom: 16,
        paddingTop: w.mode() === "设计" ? 16 : 0,
        backgroundColor: colors().bg,
      }}
    >
      <If when={w.mode() === "设计"}>
        {() => (
          <View style={{ gap: 24 }}>
            <DesignMetadata w={w} scrollCanvas={scrollCanvas} />
            <DesignParameters w={w} />
            <DesignResponses w={w} />
            <RequestSchema w={w} />
            <RequestOptions w={w} />
          </View>
        )}
      </If>
      <If when={w.mode() === "一键压测"}>{() => <LoadWorkspace w={w} />}</If>
      <If when={w.mode() === "Mock"}>{() => <MockWorkspace w={w} />}</If>
    </Scroll>
  );
}

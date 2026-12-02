import { View, cleanup, signal, windowSize } from "nsh";
import { Popover } from "nsh/base";
import { Button, Field, Glyph, Label, caption, colors, row } from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import type { Workspace } from "./workspace";

export function ProjectBasics(p: {
  w: Workspace;
  archive: () => Promise<void>;
}) {
  const w = p.w,
    owner = w.project()?.id;
  const path = signal(""),
    locationError = signal(""),
    field = signal<"name" | "description" | "">(""),
    value = signal(""),
    menu = signal(false);
  let nameButton: any,
    descButton: any,
    moreButton: any,
    input: any,
    submit: (() => void) | undefined,
    live = true;
  cleanup(() => {
    live = false;
  });
  const current = () => live && w.project()?.id === owner;
  async function locate() {
    locationError.set("");
    try {
      const value = await w.projectDirectory();
      if (current()) path.set(value);
    } catch (e) {
      if (current()) locationError.set((e as Error).message);
    }
  }
  void locate();
  let opened: string;
  const state = (key: string) =>
    JSON.stringify([
      w.project()?.configRevision ?? w.project()?.revision,
      w.project()?._diskFingerprint,
      w.project()?.[key],
    ]);
  function edit(key: "name" | "description") {
    opened = state(key);
    value.set(w.project()?.[key] || "");
    field.set(key);
  }
  function close() {
    const opener = field() === "name" ? nameButton : descButton;
    field.set("");
    setTimeout(() => {
      if (current()) opener?.focus();
    }, 0);
  }
  const detailStyle = () => ({
    ...row,
    gap: windowSize().width < 610 ? 8 : 16,
    minHeight: 74,
    paddingVertical: 19,
    borderBottomWidth: 1,
    borderColor: colors().line,
  });
  return (
    <View>
      <View
        style={{
          ...row,
          height: 30,
          marginBottom: 24,
          justifyContent: "space-between",
        }}
      >
        <Label id="project-basic-heading" size={20} bold>
          {caption("基本设置")}
        </Label>
        <Popover
          open={menu()}
          onOpenChange={(e) => menu.set(e.open)}
          placement="bottom"
          align="end"
          offset={4}
          closeOnEscape
          closeOnPressOutside
          popupStyle={{
            backgroundColor: colors().surface,
            borderRadius: 6,
            borderWidth: 1,
            borderColor: colors().line,
            boxShadow: colors().shadow,
            padding: 3,
          }}
          trigger={
            <Button
              id="project-more"
              onPress={() => menu.set(true)}
              title={caption("更多项目操作")}
              icon="more"
              bind={(v) => {
                moreButton = v;
              }}
            />
          }
        >
          <Button
            id="project-archive"
            label={caption("归档项目")}
            color={colors().red}
            onPress={() => {
              menu.set(false);
              w.act(async () => {
                await p.archive();
                if (current()) moreButton?.focus();
              });
            }}
          />
        </Popover>
      </View>
      <View
        testID="project-identity"
        style={{ ...row, gap: 12, minHeight: 48, marginBottom: 16 }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 8,
            backgroundColor:
              colors().bg === "#ffffff"
                ? "rgba(59,91,219,0.10)"
                : "rgba(99,128,255,0.16)",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Glyph name="folder-badge" size={32} color={colors().blue} />
        </View>
        <Label
          size={17}
          color={colors().secondary}
          wrap
          style={{ fontWeight: "600", minWidth: 0, flexShrink: 1 }}
        >
          {w.project()?.name}
        </Label>
        <Button
          id="project-edit-name"
          title={caption("编辑项目名称")}
          icon="protocol-markdown"
          style={{ width: 30, paddingHorizontal: 0 }}
          bind={(v) => {
            nameButton = v;
          }}
          onPress={() => edit("name")}
        />
      </View>
      <View testID="project-description-row" style={detailStyle()}>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <Label bold color={colors().secondary}>
            {caption("项目描述")}
          </Label>
          <If when={w.project()?.description}>
            {() => <Label wrap>{w.project()?.description}</Label>}
          </If>
        </View>
        <Button
          id="project-edit-description"
          title={caption("编辑项目描述")}
          outline
          label={caption("编辑")}
          style={{ height: 34, paddingHorizontal: 12 }}
          bind={(v) => {
            descButton = v;
          }}
          onPress={() => edit("description")}
        />
      </View>
      <View style={detailStyle()}>
        <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
          <Label bold color={colors().secondary}>
            {caption("存储位置")}
          </Label>
          <Label
            id="project-storage-path"
            wrap
            color={colors().muted}
            style={{ lineHeight: 20, minHeight: 22 }}
          >
            {locationError() || path() || caption("正在读取位置…")}
          </Label>
          <If when={locationError()}>
            {() => (
              <Button
                label={caption("重试")}
                style={{ alignSelf: "flex-start" }}
                onPress={() => void locate()}
              />
            )}
          </If>
        </View>
        <Button
          id="project-open-location"
          label={caption("打开位置")}
          outline
          icon="folder"
          style={{ height: 34, paddingHorizontal: 12 }}
          onPress={() => w.act(() => w.openLocation())}
        />
      </View>
      <If when={field()}>
        {() => (
          <ProjectDialog
            title={field() === "name" ? "项目名称" : "项目描述"}
            height={field() === "name" ? 174 : 288}
            focus={() => {
              input?.focus();
              if (field() === "name") input?.setSelection(0, value().length);
            }}
            bindSubmit={(fn) => {
              submit = fn;
            }}
            close={close}
            save={async () => {
              const key = field();
              if (!current() || !key || opened !== state(key))
                throw Error("项目已变化，请重新打开设置");
              await w.saveMetadata(key, value());
            }}
          >
            <Field
              id="project-metadata-input"
              label={caption(field() === "name" ? "项目名称" : "项目描述")}
              placeholder={caption(
                field() === "name" ? "请输入项目名称" : "请输入项目描述",
              )}
              value={value()}
              change={value.set}
              multiline={field() === "description"}
              bind={(v) => {
                input = v;
              }}
              submit={() => {
                if (field() === "name") submit?.();
              }}
              style={{ height: field() === "name" ? 36 : 154, padding: 8 }}
            />
          </ProjectDialog>
        )}
      </If>
    </View>
  );
}

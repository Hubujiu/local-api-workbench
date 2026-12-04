import { cleanup, computed, Scroll, signal, View } from "nsh";
import { Input } from "nsh/base";
import { ProjectDialog } from "./ProjectDialog";
import {
  batchMetadataChoices,
  directoryMetadataActions,
  saveDirectoryMetadata,
  type DirectoryBatchIntent,
} from "./directory-batch";
import { Button, Glyph, Label, caption, colors, points, row } from "./controls";
import type { Workspace } from "./workspace";

export function DirectoryBatchMetadata(p: {
  w: Workspace;
  intent: DirectoryBatchIntent;
  current: () => boolean;
  close: () => void;
  applied: () => void;
}) {
  const { intent } = p;
  const title = directoryMetadataActions[intent.action].title;
  const status = intent.action === "status";
  const creates = intent.action === "tag-add";
  const label = caption(status ? "状态" : "标签");
  const choices = batchMetadataChoices(intent);
  const query = signal(""),
    open = signal(false),
    selected = signal<string[]>([]);
  const chipHeight = signal(26);
  const refs = new Map<string, any>();
  let field: any;
  let mounted = true,
    interacted = false;
  let pending = () => false;
  cleanup(() => {
    mounted = false;
  });
  const refocus = () =>
    requestAnimationFrame(() => {
      if (mounted) field?.focus();
    });
  const matches = computed(() => {
    const text = query().trim().toLocaleLowerCase();
    return choices.filter(
      (choice) =>
        (!text ||
          (status ? caption(choice.label) : choice.label)
            .toLocaleLowerCase()
            .includes(text)) &&
        (status || !selected().includes(choice.value)),
    );
  });
  const draftTag = () => query().trim();
  const canCreate = () =>
    creates &&
    !!draftTag() &&
    !/[\r\n\0\uD800-\uDFFF]/u.test(draftTag()) &&
    !choices.some((choice) => choice.value === draftTag()) &&
    !selected().includes(draftTag());
  const order = () => [
    ...matches().map(({ value }) => value),
    ...(canCreate() ? [draftTag()] : []),
  ];
  const optionHeight = () =>
    Math.max(36, Math.min(138, order().length * 30 + 8));
  const currentLabel = () =>
    caption(
      choices.find((choice) => choice.value === selected()[0])?.label || "",
    );
  const edit = (text: string) => {
    interacted = true;
    if (status && selected().length) selected.set([]);
    query.set(text);
    open.set(true);
  };
  function pick(value: string) {
    if (pending()) return;
    interacted = true;
    selected.set(status ? [value] : [...new Set([...selected(), value])]);
    query.set("");
    open.set(false);
    refocus();
  }
  function focusChoice(key: string, value?: string) {
    if (pending() || !["ArrowDown", "ArrowUp", "Home", "End"].includes(key))
      return;
    interacted = true;
    open.set(true);
    const values = order();
    const index = value === undefined ? -1 : values.indexOf(value);
    const target =
      key === "End"
        ? values.at(-1)
        : key === "Home"
          ? values[0]
          : key === "ArrowDown"
            ? values[index + 1]
            : values[index < 0 ? values.length - 1 : index - 1];
    requestAnimationFrame(() => {
      if (!mounted) return;
      if (target === undefined) field?.focus();
      else refs.get(target)?.focus();
    });
  }
  function pickFirst() {
    interacted = true;
    if (!open()) {
      open.set(true);
      return;
    }
    const value = canCreate() ? draftTag() : matches()[0]?.value;
    if (value !== undefined) pick(value);
  }
  function dismissPicker() {
    if (!open()) return false;
    open.set(false);
    refocus();
    return true;
  }
  const styles = () =>
    ({
      height: 30,
      justifyContent: "flex-start",
      paddingHorizontal: 8,
      gap: 8,
      fontSize: points(13),
    }) as const;
  return (
    <ProjectDialog
      title={title}
      width={520}
      height={
        178 +
        (open() ? optionHeight() + 6 : 0) +
        (!status && selected().length ? chipHeight() + 6 : 0)
      }
      close={p.close}
      onEscape={dismissPicker}
      focus={() => {
        if (!interacted && mounted) field?.focus();
      }}
      bindPending={(value) => (pending = value)}
      canSave={!!selected().length && p.current()}
      save={async () => {
        await saveDirectoryMetadata(p.w, intent, selected(), p.current);
        p.w.say(caption(directoryMetadataActions[intent.action].receipt));
        p.applied();
      }}
    >
      <View testID="directory-batch-picker" style={{ gap: 6 }}>
        <If when={!status && selected().length}>
          {() => (
            <View
              role="group"
              accessibilityLabel={caption("已选标签")}
              onLayout={(event) =>
                chipHeight.set(Math.ceil(event.bounds.size.height))
              }
              style={{ ...row, gap: 5, flexWrap: "wrap" }}
            >
              <Each of={selected()} key={(value) => value}>
                {(value) => (
                  <Button
                    id={"directory-batch-remove-" + value()}
                    label={value()}
                    title={caption("取消选择") + " " + value()}
                    icon="close"
                    size={12}
                    selected
                    disabled={pending()}
                    style={{
                      height: 26,
                      maxWidth: 220,
                      justifyContent: "flex-start",
                    }}
                    onPress={() => {
                      selected.set(
                        selected().filter((item) => item !== value()),
                      );
                      refocus();
                    }}
                  />
                )}
              </Each>
            </View>
          )}
        </If>
        <Input
          testID="directory-batch-search"
          role="textbox"
          accessibilityLabel={label}
          accessibilityState={{ expanded: open(), hasPopup: true }}
          value={status && selected().length ? currentLabel() : query()}
          placeholder={caption(creates ? "搜索或输入标签" : "请选择")}
          ref={(v) => (field = v)}
          disabled={pending()}
          captureKeys={["ArrowDown", "ArrowUp"]}
          onKeyDown={(event) => focusChoice(event.key)}
          onPress={() => {
            if (!pending()) {
              interacted = true;
              field?.focus();
              open.set(true);
            }
          }}
          onChange={(event) => edit(event.value)}
          onSubmit={pickFirst}
          maxLength={100}
          autoCorrect={false}
          autoCapitalize="none"
          style={{
            height: 36,
            paddingHorizontal: 9,
            borderWidth: 1,
            borderRadius: 5,
            borderColor: open() ? colors().blue : colors().line,
            backgroundColor: colors().bg,
            color: colors().text,
            fontSize: points(13),
          }}
          focusStyle={{ borderColor: colors().blue }}
        />
        <If when={open()}>
          {() => (
            <Scroll
              testID="directory-batch-options"
              role="group"
              accessibilityLabel={caption(status ? "状态选项" : "标签选项")}
              style={{
                height: optionHeight(),
                borderWidth: 1,
                borderRadius: 5,
                borderColor: colors().line,
                backgroundColor: colors().surface,
                padding: 3,
              }}
            >
              <Each of={matches()} key={(choice) => choice.value}>
                {(choice) => (
                  <Button
                    id={"directory-batch-option-" + choice().value}
                    title={status ? caption(choice().label) : choice().label}
                    pressed={selected().includes(choice().value)}
                    selected={selected().includes(choice().value)}
                    disabled={pending()}
                    style={styles()}
                    bind={(v) => {
                      if (v) refs.set(choice().value, v);
                      else refs.delete(choice().value);
                    }}
                    keys={["ArrowDown", "ArrowUp", "Home", "End"]}
                    onKey={(key) => focusChoice(key, choice().value)}
                    onPress={() => pick(choice().value)}
                  >
                    <If when={choice().color}>
                      {() => (
                        <View
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 4,
                            backgroundColor: choice().color,
                          }}
                        />
                      )}
                    </If>
                    <Label style={{ flex: 1, minWidth: 0 }}>
                      {status ? caption(choice().label) : choice().label}
                    </Label>
                    <If when={selected().includes(choice().value)}>
                      {() => (
                        <Glyph name="check" size={14} color={colors().blue} />
                      )}
                    </If>
                  </Button>
                )}
              </Each>
              <If when={canCreate()}>
                {() => (
                  <Button
                    id="directory-batch-create"
                    label={caption("添加") + "「" + draftTag() + "」"}
                    icon="add"
                    disabled={pending()}
                    style={styles()}
                    bind={(v) => {
                      const value = draftTag();
                      if (v) refs.set(value, v);
                      else refs.delete(value);
                    }}
                    keys={["ArrowDown", "ArrowUp", "Home", "End"]}
                    onKey={(key) => focusChoice(key, draftTag())}
                    onPress={() => pick(draftTag())}
                  />
                )}
              </If>
              <If when={!order().length}>
                {() => (
                  <Label
                    size={12}
                    color={colors().muted}
                    style={{ padding: 7 }}
                  >
                    {caption("暂无数据")}
                  </Label>
                )}
              </If>
            </Scroll>
          )}
        </If>
      </View>
    </ProjectDialog>
  );
}

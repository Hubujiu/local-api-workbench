import {
  Scroll,
  View,
  cleanup,
  colorScheme,
  signal,
  type JSX,
  type ScrollRef,
} from "nsh";
import {
  multipartSelection,
  newMultipartTextRow,
} from "../../public/debug-pair-model.js";
import { formFileRepresentation } from "../../public/form-field-types.js";
import { Button, Choice, Field, Label, colors, points, row } from "./controls";
import { formFileControls } from "./form-files";
import { PairCommands, PairDialog, type PairCommand } from "./PairCommands";
import { ShareCheck } from "./SharePicker";
import type { RecordData, Workspace } from "./workspace";

const fieldStyle = {
  flex: 1,
  minWidth: 0,
  height: 28,
  paddingHorizontal: 1,
  borderColor: "transparent",
  backgroundColor: "transparent",
  borderRadius: 3,
};
const actionStyle = { height: 26, paddingHorizontal: 4, borderRadius: 4 };
const automatic = "自动（content-type）";

function FormCell(p: {
  width: number;
  first?: boolean;
  divider?: boolean;
  heading?: boolean;
  children?: JSX.Element;
}) {
  return (
    <View
      role={p.heading ? "columnheader" : "cell"}
      style={{
        ...row,
        flexShrink: 0,
        width: p.width,
        minWidth: 0,
        height: "100%",
        overflow: "hidden",
        justifyContent: p.first ? "flex-end" : "flex-start",
        paddingHorizontal: p.first ? 1 : 4,
        paddingRight: p.first ? 1 : 4,
        borderLeftWidth: p.first || p.divider === false ? 0 : 1,
        borderColor: colors().line,
      }}
    >
      {p.children}
    </View>
  );
}

export function DebugForm(p: { w: Workspace }) {
  const w = p.w,
    owner = w.project()!.id,
    id = w.selected(),
    bodyType = w.current()!.bodyType;
  const multipart = bodyType === "form-data",
    rows = (): RecordData[] => w.current()?.form || [];
  const viewport = signal(842),
    blank = signal(""),
    command = signal<PairCommand | null>(null);
  const refs = new Map<number, any>(),
    files = formFileControls(w);
  const scrollFocused = signal(false);
  let scroll: ScrollRef | undefined,
    offset = 0,
    mounted = true;
  cleanup(() => {
    mounted = false;
  });
  const owns = () =>
    mounted &&
    w.pane() === "apis" &&
    w.mode() === "调试" &&
    w.project()?.id === owner &&
    w.selected() === id &&
    w.parameter() === "body" &&
    w.current()?.bodyType === bodyType;
  const tableWidth = () => Math.max(670, viewport() - 2),
    compact = () => viewport() - 2 <= 820;
  const keyWidth = () =>
    Math.round(tableWidth() * (multipart ? 0.234 : compact() ? 0.27 : 0.301));
  const valueWidth = () =>
    Math.round(
      tableWidth() *
        (multipart ? (compact() ? 0.22 : 0.24) : compact() ? 0.31 : 0.328),
    );
  const mediaWidth = () =>
    Math.round(tableWidth() * (compact() ? 0.19 : 0.285));
  const actionsWidth = () =>
    multipart
      ? tableWidth() - 43 - keyWidth() - valueWidth() - mediaWidth()
      : Math.max(146, points(142));
  const detailWidth = () =>
    tableWidth() - 43 - keyWidth() - valueWidth() - actionsWidth();
  const lineHeight = () => Math.max(36, points(27) + 9);
  const all = () => multipartSelection(rows());
  const typeColor = () => (colorScheme() === "dark" ? "#e4bb80" : "#92551b");
  function write(form: RecordData[]) {
    if (owns()) w.edit({ form });
  }
  function patch(index: number, fields: RecordData) {
    if (!owns() || !rows()[index]) return;
    const next = { ...rows()[index], ...fields };
    if (Object.hasOwn(fields, "key") && fields.key !== rows()[index].key)
      delete next.schemaDefined;
    w.replacePair("form", index, next);
  }
  function name(index: number, key: string) {
    if (!owns()) return;
    if (index < rows().length) {
      patch(index, { key });
      return;
    }
    const entry = newMultipartTextRow(key);
    if (!entry) {
      blank.set(key);
      return;
    }
    write([...rows(), entry]);
    blank.set("");
  }
  function add() {
    if (!owns()) return;
    const index = rows().length;
    if (multipart) {
      write([...rows(), { key: "", value: "", enabled: true }]);
      blank.set("");
    }
    refs.get(index)?.focus();
  }
  function move(key: string) {
    const max = Math.max(0, tableWidth() - viewport() + 2);
    const next = {
      Home: 0,
      End: max,
      ArrowLeft: offset - 64,
      ArrowRight: offset + 64,
    }[key];
    if (next !== undefined)
      scroll?.scrollTo({
        x: Math.min(max, Math.max(0, next)),
        animated: false,
      });
  }
  const check = (
    on: boolean,
    mixed: boolean,
    disabled: boolean,
    label: string,
    change: () => void,
  ) => (
    <ShareCheck
      on={on}
      mixed={mixed}
      disabled={disabled}
      size={16}
      label={label}
      change={change}
    />
  );
  return (
    <>
      <Scroll style={{ flex: 1 }}>
        <View
          onLayout={(e) => viewport.set(e.bounds.size.width)}
          style={{ gap: 8, minWidth: 0 }}
        >
          <Scroll
            horizontal
            role="region"
            accessibilityLabel={
              multipart ? "表单参数，可横向滚动" : "URLencoded 参数，可横向滚动"
            }
            ref={(v) => {
              scroll = v;
            }}
            focusable
            captureKeys={
              scrollFocused()
                ? ["ArrowLeft", "ArrowRight", "Home", "End"]
                : undefined
            }
            onFocus={() => scrollFocused.set(true)}
            onBlur={() => scrollFocused.set(false)}
            onScroll={(e) => {
              offset = e.offset.x;
            }}
            onKeyDown={(e) => {
              if (scrollFocused()) move(e.key);
            }}
            style={{
              height: (rows().length + 2) * lineHeight() + 2,
              flexGrow: 0,
              flexShrink: 0,
              borderWidth: 1,
              borderColor: colors().line,
              borderRadius: 2,
              backgroundColor: colors().bg,
            }}
            focusVisibleStyle={{ outlineWidth: 2, outlineColor: colors().blue }}
          >
            <View
              role="table"
              accessibilityLabel={
                multipart ? "multipart 参数" : "URLencoded 参数"
              }
              style={{ width: tableWidth() }}
            >
              <View
                role="row"
                style={{
                  ...row,
                  height: lineHeight(),
                  borderBottomWidth: 1,
                  borderColor: colors().line,
                }}
              >
                <FormCell first heading width={43}>
                  {check(
                    all().checked,
                    all().indeterminate,
                    all().disabled,
                    "启用全部表单参数",
                    () => {
                      const enabled = !all().checked;
                      write(rows().map((v) => ({ ...v, enabled })));
                    },
                  )}
                </FormCell>
                <FormCell heading width={keyWidth()}>
                  <Label color={colors().muted}>参数名</Label>
                </FormCell>
                <FormCell heading width={valueWidth()}>
                  <Label color={colors().muted}>参数值</Label>
                </FormCell>
                <FormCell heading width={detailWidth()}>
                  <Label color={colors().muted}>
                    {multipart ? "内容类型" : "描述"}
                  </Label>
                </FormCell>
                <FormCell heading width={actionsWidth()} divider={multipart}>
                  <Label color={colors().muted}>操作</Label>
                </FormCell>
              </View>
              <Each
                of={Array.from({ length: rows().length + 1 }, (_, i) => i)}
                key={(i) => i}
              >
                {(pos) => {
                  const i = () => pos(),
                    pending = () => i() === rows().length,
                    entry = (): RecordData => rows()[i()] || {};
                  const file = () =>
                    !pending() && formFileRepresentation(entry());
                  return (
                    <View
                      role="row"
                      style={{
                        ...row,
                        height: lineHeight(),
                        borderBottomWidth: pending() ? 0 : 1,
                        borderColor: colors().line,
                      }}
                    >
                      <FormCell first width={43}>
                        <If
                          when={pending()}
                          else={check(
                            entry().enabled !== false,
                            false,
                            false,
                            "启用参数",
                            () =>
                              patch(i(), {
                                enabled: entry().enabled === false,
                              }),
                          )}
                        >
                          {() => (
                            <Button
                              label="＋"
                              title="添加表单参数"
                              color={colors().muted}
                              style={{
                                height: 26,
                                width: 23,
                                marginRight: 5,
                                paddingHorizontal: 0,
                              }}
                              onPress={add}
                            />
                          )}
                        </If>
                      </FormCell>
                      <FormCell width={keyWidth()}>
                        <Field
                          id={"debug-form-key-" + i()}
                          label={pending() ? "新表单参数名" : "参数名"}
                          bind={(v) => refs.set(i(), v)}
                          value={
                            pending() ? blank() : String(entry().key ?? "")
                          }
                          change={(v) => name(i(), v)}
                          revealStart
                          style={fieldStyle}
                        />
                        <If when={multipart || file()}>
                          {() => (
                            <View style={{ width: 64, marginLeft: 3 }}>
                              <If
                                when={pending()}
                                else={
                                  <Choice
                                    label="字段类型"
                                    id={"debug-form-type-" + i()}
                                    value={file() ? "file" : "text"}
                                    options={[
                                      { value: "text", label: "string" },
                                      {
                                        value: "file",
                                        label: "file",
                                        disabled: !multipart,
                                      },
                                    ]}
                                    color={typeColor()}
                                    menuWidth={110}
                                    style={{ height: 28, paddingHorizontal: 2 }}
                                    change={(v) =>
                                      w.act(() => files.change(i(), v))
                                    }
                                  />
                                }
                              >
                                {() => (
                                  <Label
                                    color={typeColor()}
                                    style={{ paddingHorizontal: 2 }}
                                  >
                                    string
                                  </Label>
                                )}
                              </If>
                            </View>
                          )}
                        </If>
                      </FormCell>
                      <FormCell width={valueWidth()}>
                        <If when={!pending()}>
                          {() => (
                            <If
                              when={file()}
                              else={
                                <Field
                                  id={"debug-form-value-" + i()}
                                  label="参数值"
                                  value={
                                    file() ? "" : String(entry().value ?? "")
                                  }
                                  change={(v) => {
                                    if (!file()) patch(i(), { value: v });
                                  }}
                                  revealStart
                                  style={fieldStyle}
                                />
                              }
                            >
                              {() => (
                                <If
                                  when={multipart && entry().type === "file"}
                                  else={
                                    <Label
                                      color={colors().muted}
                                      style={{ flex: 1 }}
                                    >
                                      文件数据未作为文本显示；如需文本，请转换字段。
                                    </Label>
                                  }
                                >
                                  {() => (
                                    <Button
                                      id={"debug-form-file-" + i()}
                                      title="选择参数文件"
                                      label={entry().filename || "请选择文件"}
                                      color={colors().muted}
                                      style={{
                                        flex: 1,
                                        minWidth: 0,
                                        height: 28,
                                        paddingHorizontal: 1,
                                        justifyContent: "flex-start",
                                      }}
                                      onPress={() =>
                                        w.act(() => files.pick(i()))
                                      }
                                    />
                                  )}
                                </If>
                              )}
                            </If>
                          )}
                        </If>
                      </FormCell>
                      <FormCell width={detailWidth()}>
                        <Label color={colors().muted} style={{ flex: 1 }}>
                          {multipart
                            ? entry().contentType ||
                              entry().content_type ||
                              automatic
                            : entry().description || ""}
                        </Label>
                      </FormCell>
                      <FormCell width={actionsWidth()} divider={multipart}>
                        <If when={!pending()}>
                          {() => (
                            <PairCommands
                              w={w}
                              group="form"
                              index={i()}
                              entry={entry()}
                              formTable
                              buttonStyle={actionStyle}
                              open={command.set}
                              remove={() =>
                                write(
                                  rows().filter((_, index) => index !== i()),
                                )
                              }
                            />
                          )}
                        </If>
                      </FormCell>
                    </View>
                  );
                }}
              </Each>
            </View>
          </Scroll>
          <Button
            id="generate-form-body"
            label="基于数据结构生成 JSON"
            size={11}
            color={colors().muted}
            style={{ alignSelf: "flex-start", minWidth: 145, height: 32 }}
            onPress={() => w.act(w.generateBody)}
          />
        </View>
      </Scroll>
      <If when={command()}>
        {() => (
          <PairDialog
            w={w}
            group="form"
            command={command()!}
            close={() => command.set(null)}
          />
        )}
      </If>
    </>
  );
}

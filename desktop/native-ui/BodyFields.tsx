import { Picker, View, cleanup, signal, windowSize } from "nsh";
import { unsupportedURLencodedForm } from "../../public/form-field-types.js";
import { AlertDialog } from "nsh/base";
import {
  prepareGraphQLEdit,
  readGraphQLEditor,
} from "../../public/graphql-editor.js";
import { caption, Button, Field, Label, colors, row } from "./controls";
import { NamedQueries, SchemaDirectory } from "./GraphQLWorkspace";
import type { RecordData, Workspace } from "./workspace";

export const bodyFamilies = [
  "none",
  "form-data",
  "urlencoded",
  "binary",
  "msgpack",
  "raw",
];
const maxBinary = 6 * 1024 * 1024;
function templateBody(r: RecordData) {
  return (
    r.postmanRawBody !== undefined ||
    r.graphqlVariableTemplate !== undefined ||
    Object.keys(r.bodyDynamic || {}).length > 0
  );
}
export async function changeBodyFamily(w: Workspace, family: string) {
  const r = w.current();
  if (!r || r.bodyType === family) return;
  if (family === "urlencoded" && unsupportedURLencodedForm(r.form || []))
    throw Error(
      "URLencoded 不支持文件或 multipart 分项内容类型，请先处理对应表单字段。",
    );
  if (r.bodyType !== "binary" && family !== "binary") {
    w.edit({ bodyType: family });
    return;
  }
  if (templateBody(r)) throw Error("当前正文使用动态模板，无法替换二进制内容");
  if (r.body) {
    const choice = await AlertDialog.show({
      title: "更改正文类型",
      description: "切换二进制格式会清除当前正文。",
      actions: [
        { id: "cancel", label: "取消", role: "cancel" },
        { id: "change", label: "更改", role: "destructive" },
      ],
    });
    if (choice.action !== "change" || w.current() !== r) return;
  }
  w.edit({ bodyType: family, body: "" });
}
export function BinaryBody(p: { w: Workspace }) {
  const w = p.w,
    show = signal(false);
  let revision = 0;
  cleanup(() => ++revision);
  async function pick() {
    const r = w.current();
    if (!r || templateBody(r)) return;
    const selection = ++revision;
    const [picked] = await Picker.pickFiles({
      multiple: false,
      maxSize: maxBinary,
    });
    const owns = () => revision === selection && w.current() === r;
    if (!picked || !owns()) return;
    if (picked.status === "tooLarge") throw Error("文件不能超过 6 MiB");
    if (!picked.file || !picked.size) throw Error("请选择非空文件");
    if (r.body) {
      const choice = await AlertDialog.show({
        title: "替换文件",
        description: "替换当前二进制正文？",
        actions: [
          { id: "cancel", label: "取消", role: "cancel" },
          { id: "replace", label: "替换" },
        ],
      });
      if (choice.action !== "replace" || !owns()) return;
    }
    const bytes = new Uint8Array(await picked.file.arrayBuffer());
    if (!owns()) return;
    let data = "";
    for (let i = 0; i < bytes.length; i += 8192)
      data += String.fromCharCode(...bytes.subarray(i, i + 8192));
    w.edit({ body: btoa(data) });
  }
  return (
    <View style={{ flex: 1, alignSelf: "stretch", padding: 10, gap: 8 }}>
      <View style={{ ...row, gap: 10 }}>
        <Button
          label={caption("上传文件")}
          icon="upload-body"
          outline
          disabled={templateBody(w.current() || {})}
          onPress={() => w.act(pick)}
        />
        <Button
          label={show() ? "收起 Base64" : "查看 Base64"}
          onPress={() => show.set(!show())}
        />
      </View>
      <If when={show()}>
        {() => (
          <Field
            label="Base64 正文"
            multiline
            value={w.current()?.body || ""}
            change={(v) => {
              if (!templateBody(w.current() || {})) w.edit({ body: v });
            }}
            style={{ flex: 1, fontFamily: "monospace" }}
          />
        )}
      </If>
    </View>
  );
}
export function GraphQLBody(p: { w: Workspace }) {
  const w = p.w,
    selected = signal(w.graphqlDrafts()[w.selected()]?.field || "query");
  const draft = () => w.graphqlDrafts()[w.selected()];
  const fields = (): RecordData => readGraphQLEditor(w.current() || {}) || {};
  const active = () =>
    selected() === "operationName"
      ? "operationName"
      : selected() === "variablesSource"
        ? "variablesSource"
        : "query";
  const wide = () => windowSize().width >= 1040;
  function edit(text: string) {
    const r = w.current();
    if (!r) return;
    try {
      const field = active();
      const body = prepareGraphQLEdit(r, {
        [field]: field !== "query" && text === "" ? undefined : text,
      });
      w.edit({ body });
      w.pendingGraphql(r.id);
    } catch (e) {
      w.pendingGraphql(r.id, {
        field: active(),
        text,
        error: (e as Error).message,
      });
    }
  }
  return (
    <View
      style={{
        flex: 1,
        gap: 4,
        minWidth: 0,
        minHeight: 0,
        flexDirection: windowSize().width < 790 ? "column" : "row",
        paddingVertical: 6,
      }}
    >
      <NamedQueries w={w} />
      <View
        style={{
          flex: 1,
          minWidth: 0,
          gap: 4,
          borderWidth: 1,
          borderColor: colors().line,
          padding: 5,
        }}
      >
        <View style={{ ...row, gap: 2, flexWrap: "wrap" }}>
          <Each
            of={[
              ["query", "Query"],
              ["variablesSource", "Variables"],
              ["operationName", "Operation Name"],
            ]}
          >
            {(tab) => (
              <Button
                label={tab()[1]}
                selected={selected() === tab()[0]}
                onPress={() => {
                  if (draft()) return;
                  selected.set(tab()[0]);
                }}
              />
            )}
          </Each>
          <If when={!wide()}>
            {() => (
              <Button
                label="Schema"
                selected={selected() === "schema"}
                onPress={() => {
                  if (!draft()) selected.set("schema");
                }}
              />
            )}
          </If>
        </View>
        <If
          when={!wide() && selected() === "schema"}
          else={
            <Field
              label={"GraphQL " + active()}
              multiline={active() !== "operationName"}
              value={draft()?.text ?? fields()[active()] ?? ""}
              change={edit}
              style={{ flex: 1, fontFamily: "monospace" }}
            />
          }
        >
          {() => <SchemaDirectory w={w} />}
        </If>
        <If when={draft()}>
          {() => (
            <View style={{ ...row, gap: 6 }}>
              <Label color={colors().red} wrap style={{ flex: 1 }}>
                {draft()?.error}
              </Label>
              <Button
                label="撤回"
                onPress={() => w.pendingGraphql(w.selected())}
              />
            </View>
          )}
        </If>
      </View>
      <If when={wide()}>{() => <SchemaDirectory w={w} />}</If>
    </View>
  );
}

import {
  Clipboard,
  List,
  Scroll,
  View,
  signal,
  windowSize,
  cleanup,
  reduceMotion,
  type JSX,
  type ViewRef,
} from "nsh";
import { Checkbox } from "nsh/base";
import {
  assertScopedExportPreview,
  assertScopedExportResult,
  directoryOpenAPIVersions,
  makeScopedExportInput,
  scopedExportFormats,
  scopedExportKey,
  scopedExportLabels,
  scopedExportRequest,
  scopedExportResourceGroups,
  scopedExportResources,
} from "../../public/scoped-export-model.js";
import { socketIOSchemaHasModels } from "../../public/socketio-example-schema.js";
import { adjacentTab } from "./DesignTabs";
import {
  Button,
  Glyph,
  Label,
  MenuChoice,
  caption,
  colors,
  row,
} from "./controls";
import { ProjectDialog } from "./ProjectDialog";
import type { RecordData, Workspace } from "./workspace";

type ExportResource = { kind: string; id: string; name: string };
type OpenAPIVersion = keyof typeof directoryOpenAPIVersions;
type ExportFormat = keyof typeof scopedExportFormats | OpenAPIVersion;
type FormatOption = ExportFormat | "apipost-clipboard";
type ClipboardResource = Pick<ExportResource, "id" | "name"> & {
  kind: "graphql" | "grpc" | "socketio";
};
type ResourceRef = Pick<ExportResource, "kind" | "id">;
const formatLabels = { ...scopedExportFormats, ...directoryOpenAPIVersions };
const formats = Object.entries(scopedExportFormats) as [
  ExportFormat,
  string,
  string?,
][];
const directoryFormats: [ExportFormat, string, string?][] = [
  ["apipost", "Apipost", "folder-badge"],
  ["openapi", "Swagger", "protocol-http"],
  ["postman-collection-v2.1", "Postman 2.1", "protocol-graphql"],
];
const clipboardFormat: [FormatOption, string, string] = [
  "apipost-clipboard",
  "Apipost 剪贴板",
  "copy-request",
];
const clipboardLabels = {
  graphql: {
    title: "复制 GraphQL 接口",
    summary: "将 {name} 的查询、变量、响应示例及 Schema 复制到系统剪贴板。",
  },
  grpc: {
    title: "复制 gRPC 接口",
    summary:
      "将 {name} 所选方法的 Proto、请求示例及 Metadata 行复制到系统剪贴板。Metadata 值留空。",
  },
  socketio: {
    title: "复制 Socket.IO 接口",
    summary:
      "将 {name} 的已保存定义复制到系统剪贴板，包含监听事件、消息与响应示例，以及 Ack 设置。",
  },
};
const clipboardMismatch = "剪贴板内容与所选接口不一致";
const openAPIVersions = Object.entries(directoryOpenAPIVersions).map(
  ([value, label]) => ({ value, label }),
);
const groups = scopedExportResourceGroups as [string, string, string[]][];
const groupKeys = groups.map(([id]) => id);
const kindLabel = (kind: string) =>
  caption(scopedExportLabels[kind as keyof typeof scopedExportLabels]);
const acceptLabel =
  "我已核对完整范围、必需依赖及上述警告，接受可能含敏感信息的非脱敏文件";

function ExportCheck(p: {
  id?: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  bind?: (view: ViewRef) => void;
  change: (on: boolean) => void;
  children: JSX.Element;
}) {
  return (
    <Checkbox
      ref={p.bind}
      testID={p.id}
      accessibilityLabel={p.label}
      checked={p.checked}
      disabled={p.disabled}
      onChange={(event) => p.change(event.checked)}
      style={{
        ...row,
        gap: 8,
        minHeight: 28,
        paddingHorizontal: 6,
        borderRadius: 4,
        cursor: "pointer",
      }}
      hoverStyle={{ backgroundColor: colors().hover }}
      focusVisibleStyle={{
        outlineColor: colors().blue,
        outlineWidth: 2,
        outlineOffset: -2,
      }}
      indicatorStyle={{
        height: 14,
        width: 14,
        borderRadius: 3,
        borderWidth: 1,
        borderColor: p.checked ? colors().blue : colors().edge,
        backgroundColor: p.checked ? colors().blue : colors().bg,
      }}
      indicator={
        <If when={p.checked}>
          {() => <Glyph name="check" size={10} color="#ffffff" />}
        </If>
      }
    >
      {p.children}
    </Checkbox>
  );
}

function ExportNotice(p: { children: JSX.Element }) {
  return (
    <View
      style={{
        gap: 8,
        padding: 13,
        borderRadius: 5,
        borderLeftWidth: 3,
        borderColor: colors().blue,
        backgroundColor: colors().blue + "12",
      }}
    >
      {p.children}
    </View>
  );
}

function ExportScopeRows(p: {
  id: string;
  title: string;
  items: ResourceRef[];
  names: Map<string, string>;
  empty?: string;
  pinnedDirectory?: boolean;
}) {
  return (
    <View style={{ gap: 7 }}>
      <Label id={p.id} size={15} bold>
        {p.title}
      </Label>
      <If
        when={p.items.length}
        else={
          <Label wrap color={colors().muted}>
            {p.empty || caption("无")}
          </Label>
        }
      >
        {() => (
          <List
            each={p.items}
            keyExtractor={scopedExportKey}
            style={{ height: Math.min(190, p.items.length * 24) }}
          >
            {(item) => (
              <View
                style={{
                  ...row,
                  height: 24,
                  gap: 6,
                  paddingLeft: 15,
                  minWidth: 0,
                }}
              >
                <Label size={11} color={colors().muted}>
                  •
                </Label>
                <Label size={13} style={{ flexShrink: 1, minWidth: 0 }}>
                  {p.pinnedDirectory && item().kind === "folder"
                    ? caption("目录")
                    : kindLabel(item().kind)}{" "}
                  · {p.names.get(scopedExportKey(item())) || item().id}
                </Label>
                <Label
                  size={11}
                  color={colors().muted}
                  style={{ flexShrink: 1, minWidth: 0 }}
                >
                  {item().id}
                </Label>
              </View>
            )}
          </List>
        )}
      </If>
    </View>
  );
}

export function ScopedExport(p: {
  w: Workspace;
  owner: RecordData;
  ready: () => boolean;
  close: () => void;
  directory?: { selected: ExportResource[]; clipboard?: ClipboardResource };
}) {
  const owner = p.owner,
    w = p.w;
  const resources = scopedExportResources(owner) as ExportResource[];
  const directory = p.directory;
  const directoryHTTP =
    directory?.selected.filter((item) => item.kind === "api") || [];
  const available: [FormatOption, string, string?][] = directory?.clipboard
    ? [...directoryFormats, clipboardFormat]
    : directory
      ? directoryFormats
      : formats;
  const enabled = (format: FormatOption) =>
    !directory ||
    format === "apipost" ||
    (format === "apipost-clipboard" && !!directory.clipboard) ||
    (format === "openapi" && directoryHTTP.length > 0);
  const formatKeys = available.map(([id]) => id).filter(enabled);
  const names = new Map(
    [...resources, ...(directory?.selected || [])].map((item) => [
      scopedExportKey(item),
      item.name,
    ]),
  );
  const sections = new Map(
    groups.map(([id, , kinds]) => [
      id,
      resources.filter((item) => kinds.includes(item.kind)),
    ]),
  );
  const extra = resources.filter(
    (item) => !groups.some(([, , kinds]) => kinds.includes(item.kind)),
  );
  const format = signal<FormatOption>("apipost"),
    openAPIVersion = signal<OpenAPIVersion>("openapi"),
    directoryBodyHeight = signal(0),
    clipboardBodyHeight = signal(0),
    group = signal("interface");
  const checked = signal(new Set<string>()),
    rebind = signal(false),
    accepted = signal(false);
  const controller = new AbortController();
  cleanup(() => controller.abort());
  const approval = signal<{
    input: ReturnType<typeof makeScopedExportInput>;
    preview: RecordData;
  } | null>(null);
  const graphPreview = signal<string | null>(null);
  const uncertain = signal(false);
  const formatRefs = new Map<string, any>(),
    tabRefs = new Map<string, any>();
  let pending = () => false;
  let reviewSummary: any;
  let acceptance: ViewRef | undefined;
  let scrollToTop: (() => void) | undefined;
  const clipboardItem = () =>
    format() === "apipost-clipboard" ? directory?.clipboard : undefined;
  const reviewing = () => approval() !== null || graphPreview() !== null;
  const clipboardReview = () => reviewing() && !!clipboardItem();
  const clipboardNotices = () => {
    const item = clipboardItem();
    if (item?.kind === "grpc") {
      const definition = owner.settings?.grpcDefinitions?.find(
        (entry: RecordData) => entry.id === item.id,
      );
      return Object.keys(definition?.files || {}).length
        ? ["支持把同包、同语法的本地依赖合并为一个 Proto。"]
        : [];
    }
    if (item?.kind !== "socketio") return [];
    const messages = owner.settings?.wireTabEditors?.[item.id]?.messages || [];
    const schemas = messages.flatMap((message: RecordData) => [
      message.requestSchema,
      message.response?.schema,
    ]);
    const notices: string[] = [];
    if (schemas.some((schema: RecordData) => socketIOSchemaHasModels(schema)))
      notices.push("剪贴板只携带模型引用。目标项目需要同 ID 的模型。");
    if (schemas.some((schema: RecordData) => socketIOSchemaHasModels(schema, true)))
      notices.push("Apipost 2.0.1 重新粘贴后可能隐藏有覆盖设置的字段。定义仍保留覆盖数据。");
    return notices;
  };
  const compact = () => windowSize().width < 640;
  const fourFormats = () => !!directory?.clipboard && !compact();
  const directoryHeight = () =>
    directoryBodyHeight()
      ? directoryBodyHeight() + 159
      : (compact() ? 428 + (directory?.clipboard ? 64 : 0) : 286) +
        (format() === "openapi" ? 90 : 0);
  const clipboardHeight = () =>
    (clipboardBodyHeight() || (compact() ? 124 : 92)) + 159;
  const records = () => sections.get(group()) || [];
  const activeFormat = (key: FormatOption) => {
    if (pending() || !enabled(key)) return;
    format.set(key);
    requestAnimationFrame(() => formatRefs.get(key)?.focus());
  };
  function activeGroup(key: string) {
    group.set(key);
    requestAnimationFrame(() => {
      const tab = tabRefs.get(key);
      tab?.focus();
      tab?.reveal({
        horizontal: "nearest",
        vertical: "nearest",
        animated: false,
      });
    });
  }
  function toggle(item: ExportResource, on: boolean) {
    const next = new Set(checked()),
      key = scopedExportKey(item);
    if (on) next.add(key);
    else next.delete(key);
    checked.set(next);
  }
  function requireOwner() {
    if (!p.ready() || w.project() !== owner)
      throw Error("项目已变化或有未保存修改。请保存后重新打开导出。");
  }
  function focusReview() {
    requestAnimationFrame(() => {
      if (!reviewing() || controller.signal.aborted) return;
      scrollToTop?.();
      reviewSummary?.focus();
    });
  }
  async function readGraphQLClipboard(item: ClipboardResource) {
    const data = await w.api(
      w.projectPath() + "/directory-clipboard?graphql=" + encodeURIComponent(item.id),
      "GET",
      undefined,
      controller.signal,
    );
    requireOwner();
    const text: unknown = data?.text;
    if (typeof text !== "string") throw Error(clipboardMismatch);
    let node: RecordData;
    try {
      node = JSON.parse(text);
    } catch {
      throw Error(clipboardMismatch);
    }
    if (node?.target_type !== "graphql" || node.name !== item.name)
      throw Error(clipboardMismatch);
    return text;
  }
  async function copyClipboard(text: string) {
    requireOwner();
    await Clipboard.write({ text });
    w.say(caption("复制成功"));
  }
  async function submit() {
    requireOwner();
    const copy = clipboardItem();
    if (copy?.kind === "graphql") {
      const previous = graphPreview();
      const current = await readGraphQLClipboard(copy);
      if (previous === null) {
        graphPreview.set(current);
        focusReview();
        return false;
      }
      if (previous !== current)
        throw Error("所选定义已经变化，请重新打开导出确认");
      return copyClipboard(current);
    }
    const review = approval();
    if (!review) {
      const chosenFormat = format();
      const chosen = directory
        ? chosenFormat === "openapi"
          ? directoryHTTP
          : directory.selected
        : resources.filter((item) => checked().has(scopedExportKey(item)));
      const input = makeScopedExportInput(
        chosenFormat === "apipost-clipboard"
          ? "apipost"
          : chosenFormat === "openapi"
            ? openAPIVersion()
            : chosenFormat,
        chosen,
        rebind(),
      );
      const preview = await w.api(
        w.projectPath() + "/export-preview",
        "POST",
        input,
        controller.signal,
      );
      requireOwner();
      assertScopedExportPreview(preview, input, owner);
      accepted.set(false);
      approval.set({ input, preview });
      focusReview();
      return false;
    }
    if (!copy && !accepted()) {
      requestAnimationFrame(() => {
        if (approval() !== review) return;
        acceptance?.reveal({
          vertical: "nearest",
          horizontal: "nearest",
          animated: !reduceMotion(),
        });
        acceptance?.focus();
      });
      throw Error("请先明确接受范围、依赖及敏感信息警告");
    }
    if (uncertain()) throw Error("本次下载结果尚未确认，请取消并重新预览");
    if (!copy && !w.desktop?.saveFile)
      throw Error("当前窗口无法打开系统保存对话框");
    const result = await w.api(
      w.projectPath() + "/export-selection",
      "POST",
      scopedExportRequest(review.input, review.preview),
    );
    requireOwner();
    const document = assertScopedExportResult(result, review.preview);
    if (copy) {
      const nodes = Array.isArray(document.apis)
        ? document.apis.filter((node: RecordData) => node?.target_type === copy.kind)
        : [];
      if (nodes.length !== 1 || nodes[0].name !== copy.name)
        throw Error(clipboardMismatch);
      return copyClipboard(JSON.stringify(nodes[0]));
    }
    uncertain.set(true);
    const file = new Blob([JSON.stringify(document, null, 2) + "\n"], {
      type: "application/json",
    });
    const saved = await w.desktop!.saveFile!(
      owner.name + ".selected." + review.input.format + ".json",
      file,
    );
    uncertain.set(false);
    if (saved) w.say("已导出所选定义");
    return !!saved;
  }

  function resourceRows(list: () => ExportResource[], id: string) {
    return (
      <List
        testID={id}
        each={list()}
        keyExtractor={scopedExportKey}
        style={{
          height: Math.min(list().length * 28, compact() ? 202 : 244),
          marginHorizontal: 8,
        }}
      >
        {(item) => (
          <ExportCheck
            id={"scoped-export-resource-" + item().kind + "/" + item().id}
            label={kindLabel(item().kind) + " " + item().name}
            checked={checked().has(scopedExportKey(item()))}
            change={(on) => toggle(item(), on)}
            disabled={pending()}
          >
            <Label size={13} color={colors().muted}>
              {kindLabel(item().kind)}
            </Label>
            <Label size={13} style={{ minWidth: 0, flexShrink: 1 }}>
              {item().name}
            </Label>
            <Label
              size={11}
              color={colors().muted}
              style={{ minWidth: 0, flexShrink: 1 }}
            >
              {item().id}
            </Label>
          </ExportCheck>
        )}
      </List>
    );
  }
  const review = () => approval()!.preview;
  return (
    <ProjectDialog
      title={
        clipboardReview()
          ? clipboardLabels[clipboardItem()!.kind].title
          : approval()
            ? "确认导出范围与依赖"
            : directory
              ? "导出"
              : "选择定义导出（不是完整备份）"
      }
      width={clipboardReview() ? 520 : approval() ? 640 : directory ? 620 : 972}
      height={
        clipboardReview()
          ? clipboardHeight()
          : approval()
            ? 674
            : directory
              ? directoryHeight()
              : 767
      }
      titleSize={14}
      footerHeight={66}
      padding={20}
      save={submit}
      close={p.close}
      focus={() => formatRefs.get(format())?.focus()}
      bindPending={(fn) => (pending = fn)}
      bindScrollTop={(fn) => (scrollToTop = fn)}
      submitLabel={
        clipboardReview() ? "确定复制" : approval() ? "下载所选定义" : "预览范围"
      }
      canSave={!uncertain()}
      cancelDuringSubmit={!reviewing()}
      errorKey={
        reviewing()
          ? accepted()
          : JSON.stringify([
              format(),
              openAPIVersion(),
              checked().size,
              rebind(),
            ])
      }
    >
      <If when={clipboardReview()}>
        {() => (
          <View
            testID="scoped-export-clipboard-review"
            ref={(view) => (reviewSummary = view)}
            role="group"
            focusable
            accessibilityLabel={caption(clipboardLabels[clipboardItem()!.kind].title)}
            style={{ gap: 10 }}
            focusVisibleStyle={{
              outlineColor: colors().blue,
              outlineWidth: 2,
              outlineOffset: 2,
            }}
            onLayout={(event) => {
              const height = Math.ceil(event.bounds.size.height);
              if (height && height !== clipboardBodyHeight())
                clipboardBodyHeight.set(height);
            }}
          >
            <Label wrap>
              {caption(clipboardLabels[clipboardItem()!.kind].summary).replace(
                "{name}",
                () => clipboardItem()!.name,
              )}
            </Label>
            <Label wrap color={colors().muted}>
              {caption("在 Apipost 中打开目标目录，选择「粘贴接口/文本」。")}
            </Label>
            <Each of={clipboardNotices()} key={(message) => message}>
              {(message) => (
                <Label wrap color={colors().muted}>{caption(message())}</Label>
              )}
            </Each>
          </View>
        )}
      </If>
      <If when={approval() && !clipboardItem()}>
        {() => (
          <View style={{ gap: 15 }} testID="scoped-export-confirmation">
            <View
              focusable
              role="group"
              ref={(v) => (reviewSummary = v)}
              accessibilityLabel={caption("确认导出范围与依赖")}
              focusVisibleStyle={{
                outlineWidth: 2,
                outlineColor: colors().blue,
                outlineOffset: 2,
              }}
            >
              <Label wrap>
                {caption(formatLabels[review().format as ExportFormat])} ·{" "}
                {review().documentBytes} {caption("字节")}。
                {caption(
                  "所列是定义依赖范围，格式可能省略部分配置，以以下服务端警告为准。",
                )}
              </Label>
            </View>
            <ExportScopeRows
              id="scoped-export-requested"
              title={caption("你选择的资源")}
              items={review().scope.requested}
              names={names}
            />
            <ExportScopeRows
              id="scoped-export-dependencies"
              title={
                caption("必须一起接受的依赖") +
                "（" +
                review().scope.dependencies.length +
                "）"
              }
              items={review().scope.dependencies}
              names={names}
              pinnedDirectory={!!directory}
              empty={caption("无额外资源依赖。")}
            />
            <ExportScopeRows
              id="scoped-export-included"
              title={
                caption("最终范围") +
                "（" +
                review().scope.included.length +
                "）"
              }
              items={review().scope.included}
              names={names}
              pinnedDirectory={!!directory}
            />
            <ExportNotice>
              <Each
                of={review().warnings as string[]}
                key={(message) => message}
              >
                {(message) => (
                  <Label color={colors().secondary} wrap>
                    {caption(message())}
                  </Label>
                )}
              </Each>
            </ExportNotice>
            <If when={!!review().omittedConfiguration}>
              {() => (
                <View style={{ gap: 8 }}>
                  <Label bold>{caption("Postman 未写入的配置")}</Label>
                  <Label wrap color={colors().secondary}>
                    {review().omittedConfiguration.globalVariables
                      ? caption("全局变量值存在，但不导出。")
                      : caption("无全局变量值。")}
                    {caption("占位符未解析，不能保证独立重放。")}
                  </Label>
                  <ExportScopeRows
                    id="scoped-export-omitted-environments"
                    title={caption("未导出的环境值")}
                    items={review().omittedConfiguration.environments}
                    names={names}
                  />
                </View>
              )}
            </If>
            <Label wrap size={12} color={colors().secondary}>
              {caption("未包含")} · {review().scope.omitted.join("、")}
            </Label>
            <ExportCheck
              id="scoped-export-accept"
              label={caption(acceptLabel)}
              checked={accepted()}
              change={accepted.set}
              bind={(v) => {
                acceptance = v;
              }}
              disabled={pending()}
            >
              <Label wrap style={{ flex: 1 }}>
                {caption(acceptLabel)}
              </Label>
            </ExportCheck>
            <If when={uncertain() && !pending()}>
              {() => (
                <Label wrap color={colors().red}>
                  {caption("本次下载结果尚未确认，请取消并重新预览")}
                </Label>
              )}
            </If>
          </View>
        )}
      </If>
      <If when={!reviewing()}>
        {() => (
          <View
            style={{ gap: 11, paddingTop: 12 }}
            testID="scoped-export-selection"
            onLayout={
              directory
                ? (event) => {
                    const height = Math.ceil(event.bounds.size.height);
                    if (height && height !== directoryBodyHeight())
                      directoryBodyHeight.set(height);
                  }
                : undefined
            }
          >
            <Label wrap>
              {caption(
                directory
                  ? "导出文件可包含接口中保存的凭据。使用最新版 Apipost 导入可减少版本兼容问题。"
                  : "只导出已保存的所选定义，不是完整备份；不包含执行记录、历史版本、回收站或执行计划。未保存修改请先保存，再重新打开。",
              )}
            </Label>
            <Label bold>{caption("导出类型")}</Label>
            <View
              role="radiogroup"
              accessibilityLabel={caption("导出类型")}
              style={{ flexDirection: compact() ? "column" : "row", gap: 12 }}
            >
              <Each of={available} key={(option) => option[0]}>
                {(option) => (
                  <View
                    ref={(v) => {
                      if (v) formatRefs.set(option()[0], v);
                      else formatRefs.delete(option()[0]);
                    }}
                    testID={"scoped-export-format-" + option()[0]}
                    role="radio"
                    accessibilityLabel={caption(option()[1])}
                    accessibilityState={{ checked: format() === option()[0] }}
                    focusable={
                      format() === option()[0] &&
                      !pending() &&
                      enabled(option()[0])
                    }
                    disabled={pending() || !enabled(option()[0])}
                    onPress={() => activeFormat(option()[0])}
                    captureKeys={[
                      "ArrowLeft",
                      "ArrowRight",
                      "ArrowUp",
                      "ArrowDown",
                      "Home",
                      "End",
                    ]}
                    onKeyDown={(event) => {
                      const key =
                        event.key === "ArrowDown"
                          ? "ArrowRight"
                          : event.key === "ArrowUp"
                            ? "ArrowLeft"
                            : event.key;
                      const next = adjacentTab(formatKeys, option()[0], key) as
                        | FormatOption
                        | undefined;
                      if (next) activeFormat(next);
                    }}
                    style={{
                      ...row,
                      flex:
                        fourFormats() &&
                        (option()[0] === "postman-collection-v2.1" ||
                          option()[0] === "apipost-clipboard")
                          ? 1.25
                          : 1,
                      minHeight: 52,
                      minWidth: 0,
                      padding: fourFormats() ? 8 : 11,
                      gap: fourFormats() ? 5 : 8,
                      borderWidth: 1,
                      borderRadius: 6,
                      borderColor:
                        format() === option()[0]
                          ? colors().blue
                          : colors().edge,
                      backgroundColor:
                        format() === option()[0]
                          ? colors().subtle
                          : colors().bg,
                      cursor: "pointer",
                      opacity: enabled(option()[0]) ? 1 : 0.48,
                    }}
                    hoverStyle={{ backgroundColor: colors().hover }}
                    focusVisibleStyle={{
                      outlineColor: colors().blue,
                      outlineWidth: 2,
                      outlineOffset: 2,
                    }}
                  >
                    <If when={option()[2]}>
                      {() => (
                        <Glyph
                          name={option()[2]!}
                          size={18}
                          color={colors().secondary}
                        />
                      )}
                    </If>
                    <Label size={13} wrap style={{ flex: 1 }}>
                      {caption(option()[1])}
                    </Label>
                    <View
                      style={{
                        width: 15,
                        height: 15,
                        borderWidth: 1,
                        borderRadius: 8,
                        alignItems: "center",
                        justifyContent: "center",
                        borderColor:
                          format() === option()[0]
                            ? colors().blue
                            : colors().muted,
                      }}
                    >
                      <If when={format() === option()[0]}>
                        {() => (
                          <View
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: 4,
                              backgroundColor: colors().blue,
                            }}
                          />
                        )}
                      </If>
                    </View>
                  </View>
                )}
              </Each>
            </View>
            <If when={directory && format() === "openapi"}>
              {() => (
                <View style={{ gap: 6 }}>
                  <Label bold>{caption("Swagger 版本")}</Label>
                  <MenuChoice
                    id="scoped-export-version"
                    label={caption("Swagger 版本")}
                    options={openAPIVersions}
                    value={openAPIVersion()}
                    change={(value) =>
                      openAPIVersion.set(value as OpenAPIVersion)
                    }
                    disabled={pending()}
                    style={{
                      height: 36,
                      borderWidth: 1,
                      borderColor: colors().line,
                      backgroundColor: colors().bg,
                    }}
                  />
                  <If when={directory!.selected.length > directoryHTTP.length}>
                    {() => (
                      <Label wrap color={colors().muted}>
                        {caption(
                          "Swagger 将导出 {http} 个 HTTP 接口，另有 {other} 个协议资源仅支持 Apipost 格式。",
                        )
                          .replace("{http}", String(directoryHTTP.length))
                          .replace(
                            "{other}",
                            String(
                              directory!.selected.length - directoryHTTP.length,
                            ),
                          )}
                      </Label>
                    )}
                  </If>
                </View>
              )}
            </If>
            <If when={!directory}>
              {() => (
                <>
                  <ExportNotice>
                    <Label wrap color={colors().secondary}>
                      {caption(
                        "文件不是脱敏文件：认证、URL、Header、脚本、请求体、示例及变量可能包含秘密。预览将列出必需依赖，下载前必须明确确认。无法保真的配置会明确拒绝。",
                      )}
                    </Label>
                    <If when={format() === "postman-collection-v2.1"}>
                      {() => (
                        <Label wrap color={colors().secondary}>
                          {caption(
                            "Postman 仅支持接口/目录，不含环境和全局变量值，不能保证独立重放。切换格式不自动清除已选资源；若有不兼容的选项，请在预览前手动取消。",
                          )}
                        </Label>
                      )}
                    </If>
                  </ExportNotice>
                  <ExportCheck
                    id="scoped-export-rebind"
                    label={caption("允许数据库定义仅保留重绑定信息")}
                    checked={rebind()}
                    disabled={
                      pending() ||
                      (format() === "postman-collection-v2.1" && !rebind())
                    }
                    change={rebind.set}
                  >
                    <Label wrap style={{ flex: 1 }}>
                      {caption(
                        "允许数据库定义仅保留重绑定信息（不包含运行时授权；仅原生格式）",
                      )}
                    </Label>
                  </ExportCheck>
                  <View
                    style={{
                      borderColor: colors().line,
                      borderWidth: 1,
                      borderRadius: 6,
                      paddingBottom: 6,
                    }}
                  >
                    <Label bold style={{ paddingHorizontal: 9, paddingTop: 6 }}>
                      {caption("导出范围（默认全不选）")}
                    </Label>
                    <Scroll
                      horizontal
                      scrollbar={false}
                      style={{
                        height: 40,
                        borderBottomWidth: 1,
                        borderColor: colors().line,
                      }}
                    >
                      <View
                        role="tablist"
                        accessibilityLabel={caption("资源分组")}
                        style={{
                          ...row,
                          height: 39,
                          paddingHorizontal: 8,
                          gap: 4,
                        }}
                      >
                        <Each of={groups} key={(item) => item[0]}>
                          {(item) => {
                            const selection = () =>
                              sections.get(item()[0]) || [];
                            const text = () =>
                              caption(item()[1]) +
                              " (" +
                              selection().filter((r) =>
                                checked().has(scopedExportKey(r)),
                              ).length +
                              "/" +
                              selection().length +
                              ")";
                            return (
                              <Button
                                id={"scoped-export-tab-" + item()[0]}
                                role="tab"
                                label={text()}
                                selected={group() === item()[0]}
                                bind={(v) => {
                                  if (v) tabRefs.set(item()[0], v);
                                  else tabRefs.delete(item()[0]);
                                }}
                                tabStop={group() === item()[0]}
                                onPress={() => activeGroup(item()[0])}
                                onKey={(key) => {
                                  const next = adjacentTab(
                                    groupKeys,
                                    item()[0],
                                    key,
                                  );
                                  if (next) activeGroup(next);
                                }}
                                style={{
                                  height: 37,
                                  borderRadius: 0,
                                  borderBottomWidth: 2,
                                  borderColor:
                                    group() === item()[0]
                                      ? colors().blue
                                      : "transparent",
                                  backgroundColor: "transparent",
                                }}
                              />
                            );
                          }}
                        </Each>
                      </View>
                    </Scroll>
                    <If
                      when={records().length}
                      else={
                        <Label color={colors().muted} style={{ padding: 10 }}>
                          {caption("此分组没有可选资源")}
                        </Label>
                      }
                    >
                      {() => resourceRows(records, "scoped-export-group")}
                    </If>
                    <If when={extra.length}>
                      {() => (
                        <View
                          style={{
                            borderTopWidth: 1,
                            borderColor: colors().line,
                            paddingTop: 8,
                          }}
                        >
                          <Label
                            size={13}
                            bold
                            style={{ paddingHorizontal: 10 }}
                          >
                            {caption("其他整组资源")}
                          </Label>
                          {resourceRows(() => extra, "scoped-export-extra")}
                        </View>
                      )}
                    </If>
                  </View>
                </>
              )}
            </If>
          </View>
        )}
      </If>
    </ProjectDialog>
  );
}

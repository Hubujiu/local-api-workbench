import { computed, effect, Scroll, signal, View } from "nsh";
import { Tooltip } from "nsh/base";
import {
  directoryColumns,
  directoryPage,
  directoryRows,
  filterDirectoryRows,
} from "../../public/directory-list-model.js";
import {
  Button,
  Field,
  Glyph,
  Label,
  MenuChoice,
  caption,
  colors,
  row,
} from "./controls";
import {
  DirectoryCheckbox,
  DirectoryColumnsMenu,
  DirectoryFiltersMenu,
} from "./DirectoryListMenus";
import type { DirectoryListState } from "./directory-list-state";
import { DirectoryBatchMetadata } from "./DirectoryBatchMetadata";
import { ScopedExport } from "./ScopedExport";
import { openDirectoryShare } from "./share-data";
import {
  DirectoryStructureDialog,
  type DirectoryResourceControls,
} from "./DirectoryStructureDialog";
import {
  directoryStructureActions,
  type DirectoryStructureAction,
} from "./directory-structure";
import {
  directoryMetadataActions,
  type DirectoryMetadataAction,
  type DirectorySelection,
} from "./directory-batch";
import type { RecordData, Workspace } from "./workspace";

type DirectoryAction =
  | DirectoryMetadataAction
  | DirectoryStructureAction
  | "export";
type DirectoryActionIntent = {
  action: DirectoryAction;
  owner: RecordData;
  items: DirectorySelection[];
};
const batchOptions: [DirectoryAction, { title: string; icon: string }][] = [
  ["trash", directoryStructureActions.trash],
  ["status", directoryMetadataActions.status],
  ["tag-add", directoryMetadataActions["tag-add"]],
  ["tag-remove", directoryMetadataActions["tag-remove"]],
  ["export", { title: "导出选中接口", icon: "batch-export" }],
  ["move", directoryStructureActions.move],
];

const widths: Record<string, number> = {
  name: 125,
  method: 97,
  url: 172,
  folder: 121,
  creator: 97,
  createdAt: 97,
  editor: 101,
  updatedAt: 97,
  status: 97,
  tags: 98,
};
const zero = "—";
const cellText = (record: RecordData, key: string) => {
  if (key === "folder") return caption("根目录") + "/" + record.folderLabel;
  if (key === "tags") return record.tags.join("、") || zero;
  return record[key] || zero;
};
function methodColor(name: string) {
  if (name === "POST") return colors().amber;
  if (name === "DELETE" || name === "DEL") return colors().red;
  if (["PUT", "PATCH", "SSE", "TCP"].includes(name)) return colors().blue;
  return colors().green;
}

export function DirectoryList(p: {
  w: Workspace;
  path: string;
  state: DirectoryListState;
  controls: DirectoryResourceControls;
  openProtocol?: (kind: string, row: RecordData) => void;
}) {
  const { w, state } = p;
  const viewport = signal(0),
    refreshing = signal(false),
    sharing = signal(false);
  const batch = signal<DirectoryActionIntent | null>(null);
  let batchTrigger: any, refreshButton: any, shareButton: any;
  const records = computed(() => {
    const owner = w.project()!;
    return directoryRows(p.path, {
      ...owner,
      requests: w.listedRequests(),
    }) as RecordData[];
  });
  const ordered = computed(
    () =>
      filterDirectoryRows(
        records(),
        state.search(),
        state.filters(),
        state.sort(),
      ) as RecordData[],
  );
  const page = computed(
    () =>
      directoryPage(ordered(), state.page(), state.size()) as {
        rows: RecordData[];
        page: number;
        lastPage: number;
      },
  );
  const shown = computed(() =>
    directoryColumns.filter(([key]) => !state.hidden().has(key)),
  );
  const selected = computed(() =>
    records().filter((record) => state.selected().has(record.rowKey)),
  );
  const keys = () => page().rows.map((record) => record.rowKey);
  const selectedOnPage = () =>
    keys().filter((key) => state.selected().has(key)).length;
  const all = () => keys().length > 0 && selectedOnPage() === keys().length;
  const gridWidth = () =>
    Math.max(
      viewport(),
      38 + shown().reduce((total, [key]) => total + widths[key], 0),
    );
  const cellWidth = (key: string) =>
    widths[key] +
    (key === "name"
      ? Math.max(
          0,
          viewport() -
            38 -
            shown().reduce((total, [id]) => total + widths[id], 0),
        )
      : 0);
  const pages = () => {
    const { page: current, lastPage } = page();
    return [
      ...new Set([
        1,
        ...[current - 1, current, current + 1].filter(
          (n) => n > 1 && n < lastPage,
        ),
        lastPage,
      ]),
    ].sort((a, b) => a - b);
  };
  const dismissSelection = () =>
    state.chooseRows(
      selected().map((record) => record.rowKey),
      false,
    );
  async function shareSelected() {
    const owner = w.project()?.id;
    if (
      !owner ||
      sharing() ||
      batch() ||
      w.shareEditor() ||
      w.saving() ||
      w.lifecycle()
    )
      return;
    const items = selected() as DirectorySelection[];
    const inDirectory = () =>
      w.project()?.id === owner &&
      w.pane() === "directory" &&
      w.activeFolder() === p.path;
    const ready = () =>
      inDirectory() &&
      selected().length === items.length &&
      items.every((item) => state.selected().has(item.rowKey));
    sharing.set(true);
    try {
      await openDirectoryShare(w, items, ready, () => {
        requestAnimationFrame(() => {
          if (inDirectory() && !w.shareEditor() && !batch())
            (selected().length ? shareButton : refreshButton)?.focus();
        });
      });
    } finally {
      sharing.set(false);
    }
  }
  function openBatch(action: DirectoryAction, opener: any) {
    const owner = w.project();
    const items = selected() as DirectorySelection[];
    if (!owner || !items.length || batch() || w.saving() || w.lifecycle())
      return;
    if (action === "export" && (w.dirty() || w.running())) {
      w.say(caption("请先保存项目草稿，再导出选中的定义"));
      return;
    }
    batchTrigger = opener;
    batch.set({ action, owner, items });
  }
  function closeBatch(intent: DirectoryActionIntent) {
    if (batch() !== intent) return;
    const opener = batchTrigger;
    batch.set(null);
    requestAnimationFrame(() => {
      if (
        !batch() &&
        w.project()?.id === intent.owner.id &&
        w.activeFolder() === p.path
      )
        (selected().length ? opener : refreshButton)?.focus();
    });
  }
  effect(() => {
    const present = new Set(records().map((record) => record.rowKey));
    const previous = state.selected();
    const remaining = [...previous].filter((key) => present.has(key));
    if (remaining.length !== previous.size)
      state.selected.set(new Set(remaining));
    if (state.page() !== page().page) state.page.set(page().page);
  });
  async function refresh() {
    if (refreshing() || w.saving() || w.lifecycle()) return;
    if (w.dirty()) throw Error("请先保存当前项目草稿，再刷新接口列表");
    const owner = w.project()?.id;
    refreshing.set(true);
    try {
      await w.refresh();
      if (
        w.project()?.id === owner &&
        w.pane() === "directory" &&
        w.activeFolder() === p.path
      )
        w.say("已刷新接口列表");
    } finally {
      refreshing.set(false);
    }
  }
  function open(record: RecordData) {
    if (!records().some(({ rowKey }) => rowKey === record.rowKey)) return;
    if (record.kind === "http") w.select(record.id);
    else p.openProtocol?.(record.kind, record);
  }
  function sortBy(key: string) {
    const current = state.sort();
    state.sort.set({
      key,
      direction: current?.key === key ? -current.direction : 1,
    });
  }
  return (
    <View
      testID="directory-list"
      role="group"
      accessibilityLabel={caption("目录接口列表")}
      style={{ gap: 12 }}
    >
      <View style={{ ...row, gap: 8, flexWrap: "wrap", minHeight: 37 }}>
        <View
          style={{
            ...row,
            height: 37,
            paddingLeft: 8,
            width: 275,
            maxWidth: "100%",
            flexShrink: 1,
            gap: 4,
            borderWidth: 1,
            borderColor: colors().line,
            borderRadius: 6,
          }}
        >
          <Glyph name="search" size={15} />
          <Field
            id="directory-search"
            label={caption("搜索接口名称或 URL")}
            placeholder={caption("搜索接口名称/URL")}
            value={state.search()}
            change={(query) => {
              state.search.set(query);
              state.page.set(1);
            }}
            style={{
              flex: 1,
              minWidth: 72,
              height: 34,
              paddingLeft: 3,
              borderWidth: 0,
              backgroundColor: "transparent",
            }}
          />
        </View>
        <DirectoryFiltersMenu
          rows={records()}
          settings={w.project()?.settings}
          items={state.filters()}
          update={state.updateFilter}
          add={state.addFilter}
          remove={state.removeFilter}
          clear={state.clearFilters}
        />
        <View
          testID="directory-actions-toolbar"
          style={{
            ...row,
            gap: 3,
            flexWrap: "wrap",
            justifyContent: "flex-end",
            maxWidth: viewport() ? viewport() + 2 : "100%",
            minWidth: 0,
            marginLeft: "auto",
          }}
        >
          <If when={selected().length}>
            {() => (
              <Button
                id="directory-batch-share"
                title={caption("分享选中接口")}
                icon="share"
                size={15}
                disabled={sharing() || w.saving() || w.lifecycle()}
                bind={(v) => (shareButton = v)}
                onPress={() => w.act(shareSelected)}
                style={{ width: 31, height: 33, paddingHorizontal: 0 }}
              />
            )}
          </If>
          <Button
            id="directory-refresh"
            title={caption("刷新接口列表")}
            icon="restart"
            size={15}
            disabled={refreshing() || !!w.directoryScopeDrafts()[p.path]?.creating}
            bind={(v) => (refreshButton = v)}
            onPress={() => w.act(refresh)}
            style={{ width: 31, height: 33, paddingHorizontal: 0 }}
          />
          <If when={selected().length}>
            {() => (
              <>
                <Button
                  id="directory-clear-selection"
                  title={caption("取消选择")}
                  style={{ paddingHorizontal: 6, height: 33 }}
                  onPress={dismissSelection}
                >
                  <Label color={colors().muted}>
                    {caption("已选")} {selected().length}
                  </Label>
                </Button>
                <Each of={batchOptions} key={(option) => option[0]}>
                  {(option) => {
                    let opener: any;
                    return (
                      <Button
                        id={"directory-batch-" + option()[0]}
                        title={caption(option()[1].title)}
                        icon={option()[1].icon}
                        size={15}
                        disabled={w.saving() || w.lifecycle()}
                        bind={(v) => (opener = v)}
                        style={{ width: 31, height: 33, paddingHorizontal: 0 }}
                        onPress={() => openBatch(option()[0], opener)}
                      />
                    );
                  }}
                </Each>
              </>
            )}
          </If>
          <DirectoryColumnsMenu
            hidden={state.hidden()}
            change={state.showColumn}
          />
        </View>
      </View>
      <If when={batch()}>
        {() => {
          const intent = batch()!,
            { action } = intent;
          const dialog = {
            w,
            current: () =>
              batch() === intent &&
              w.project() === intent.owner &&
              w.pane() === "directory" &&
              w.activeFolder() === p.path &&
              intent.items.every((record) =>
                state.selected().has(record.rowKey),
              ),
            applied: () =>
              state.chooseRows(
                intent.items.map((record) => record.rowKey),
                false,
              ),
            close: () => closeBatch(intent),
          };
          if (action === "export") {
            const only = intent.items.length === 1 ? intent.items[0] : undefined;
            const clipboardKind =
              only?.kind === "http" && only.graphqlEditorVersion === 1
                ? "graphql"
                : only?.kind === "grpc" || only?.kind === "socketio"
                  ? only.kind
                  : undefined;
            return (
              <ScopedExport
                w={w}
                owner={intent.owner}
                ready={() =>
                  dialog.current() &&
                  selected().length === intent.items.length &&
                  !w.dirty() &&
                  !w.running() &&
                  !w.lifecycle() &&
                  !w.saving()
                }
                close={dialog.close}
                directory={{
                  clipboard: only && clipboardKind
                    ? { id: only.id, name: only.name, kind: clipboardKind }
                    : undefined,
                  selected: intent.items.map(({ id, kind, name }) => ({
                    id,
                    kind:
                      kind === "http"
                        ? "api"
                        : kind === "grpc" || kind === "socketio"
                          ? kind
                          : "protocol",
                    name,
                  })),
                }}
              />
            );
          }
          return action === "move" || action === "trash" ? (
            <DirectoryStructureDialog
              {...dialog}
              intent={{ ...intent, action }}
              controls={p.controls}
            />
          ) : (
            <DirectoryBatchMetadata
              {...dialog}
              intent={{ ...intent, action }}
            />
          );
        }}
      </If>
      <View
        testID="directory-grid"
        onLayout={(event) => viewport.set(event.bounds.size.width - 2)}
        style={{
          borderWidth: 1,
          borderColor: colors().line,
          borderRadius: 8,
          overflow: "hidden",
          minWidth: 0,
        }}
      >
        <Scroll
          horizontal
          testID="directory-grid-scroll"
          focusable
          role="group"
          accessibilityLabel={caption("接口表格")}
          style={{
            minWidth: 0,
            height: 37 + Math.max(1, page().rows.length) * 42,
          }}
          focusVisibleStyle={{
            outlineColor: colors().blue,
            outlineWidth: 2,
            outlineOffset: -2,
          }}
        >
          <View style={{ width: gridWidth(), minWidth: 0 }}>
            <View
              style={{
                ...row,
                height: 37,
                backgroundColor: colors().subtle,
                borderBottomWidth: 1,
                borderColor: colors().line,
              }}
            >
              <View style={{ width: 38, alignItems: "center" }}>
                <DirectoryCheckbox
                  id="directory-select-page"
                  name={caption("选择当前页")}
                  selected={all()}
                  mixed={selectedOnPage() > 0 && !all()}
                  disabled={!keys().length}
                  change={(on) => state.chooseRows(keys(), on)}
                />
              </View>
              <Each of={shown()} key={(col) => col[0]}>
                {(col) => (
                  <Button
                    id={"directory-sort-" + col()[0]}
                    title={caption(col()[1])}
                    onPress={() => sortBy(col()[0])}
                    selected={state.sort()?.key === col()[0]}
                    style={{
                      width: cellWidth(col()[0]),
                      height: 36,
                      justifyContent: "space-between",
                      paddingHorizontal: 10,
                      borderRadius: 0,
                      backgroundColor: "transparent",
                    }}
                  >
                    <Label size={12} color={colors().secondary} bold>
                      {caption(col()[1])}
                    </Label>
                    <Glyph
                      size={12}
                      color={colors().secondary}
                      name={
                        state.sort()?.key === col()[0]
                          ? state.sort()?.direction === 1
                            ? "arrow-up"
                            : "arrow-down"
                          : "sort-column"
                      }
                    />
                  </Button>
                )}
              </Each>
            </View>
            <If when={!page().rows.length}>
              {() => (
                <Label
                  size={13}
                  color={colors().muted}
                  style={{ height: 42, padding: 11 }}
                >
                  {caption("暂无符合条件的接口")}
                </Label>
              )}
            </If>
            <Each of={page().rows} key={(record) => record.rowKey}>
              {(record, index) => (
                <View
                  testID={"directory-row-" + record().rowKey}
                  style={{
                    ...row,
                    height: 42,
                    borderBottomWidth:
                      index() + 1 === page().rows.length ? 0 : 1,
                    borderColor: colors().line,
                    backgroundColor: state.selected().has(record().rowKey)
                      ? colors().soft
                      : colors().bg,
                  }}
                  hoverStyle={{ backgroundColor: colors().hover }}
                >
                  <View style={{ width: 38, alignItems: "center" }}>
                    <DirectoryCheckbox
                      id={"directory-select-" + record().rowKey}
                      name={caption("选择") + " " + record().name}
                      selected={state.selected().has(record().rowKey)}
                      change={(on) => state.chooseRows([record().rowKey], on)}
                    />
                  </View>
                  <Each of={shown()} key={(col) => col[0]}>
                    {(col) => {
                      const key = col()[0];
                      return (
                        <If
                          when={key === "name"}
                          else={
                            <View
                              style={{
                                ...row,
                                width: cellWidth(key),
                                gap: 6,
                                height: 42,
                                paddingHorizontal: 10,
                                minWidth: 0,
                              }}
                              tooltip={
                                <Tooltip
                                  style={{
                                    maxWidth: 330,
                                    padding: 7,
                                    borderRadius: 4,
                                    backgroundColor: colors().text,
                                  }}
                                >
                                  <Label wrap size={12} color={colors().bg}>
                                    {cellText(record(), key)}
                                  </Label>
                                </Tooltip>
                              }
                            >
                              <If
                                when={
                                  key === "status" &&
                                  !!record().statusId &&
                                  /^#[0-9a-f]{6}$/i.test(
                                    record().statusColor || "",
                                  )
                                }
                              >
                                {() => (
                                  <View
                                    style={{
                                      width: 8,
                                      height: 8,
                                      borderRadius: 4,
                                      backgroundColor: record().statusColor,
                                    }}
                                  />
                                )}
                              </If>
                              <Label
                                size={key === "method" ? 11 : 13}
                                bold={key === "method"}
                                color={
                                  key === "method"
                                    ? methodColor(record().method)
                                    : colors().text
                                }
                                style={{ minWidth: 0, flex: 1 }}
                              >
                                {cellText(record(), key)}
                              </Label>
                            </View>
                          }
                        >
                          {() => (
                            <Button
                              id={
                                "directory-" +
                                (record().kind === "http"
                                  ? ""
                                  : record().kind + "-") +
                                "request-" +
                                record().id
                              }
                              title={record().name}
                              onPress={() => open(record())}
                              style={{
                                width: cellWidth(key),
                                height: 42,
                                paddingHorizontal: 16,
                                justifyContent: "flex-start",
                                borderRadius: 0,
                              }}
                            >
                              <Label size={13} style={{ flex: 1, minWidth: 0 }}>
                                {record().name}
                              </Label>
                            </Button>
                          )}
                        </If>
                      );
                    }}
                  </Each>
                </View>
              )}
            </Each>
          </View>
        </Scroll>
      </View>
      <View
        testID="directory-pagination"
        role="group"
        accessibilityLabel={caption("接口列表分页")}
        style={{
          ...row,
          justifyContent: "center",
          flexWrap: "wrap",
          minHeight: 39,
          gap: 8,
          marginTop: 2,
        }}
      >
        <Label color={colors().muted}>
          {caption("共")} {ordered().length} {caption("条数据")}
        </Label>
        <Button
          id="directory-page-prev"
          title={caption("上一页")}
          icon="chevron-left"
          disabled={page().page <= 1}
          onPress={() => state.page.set(page().page - 1)}
        />
        <Each of={pages()} key={(number) => number}>
          {(number, index) => (
            <View style={{ ...row, gap: 4 }}>
              <If when={index() > 0 && number() - pages()[index() - 1] > 1}>
                {() => <Label color={colors().muted}>…</Label>}
              </If>
              <Button
                id={"directory-page-" + number()}
                label={String(number())}
                selected={page().page === number()}
                outline={page().page === number()}
                style={{ borderColor: colors().blue }}
                onPress={() => state.page.set(number())}
              />
            </View>
          )}
        </Each>
        <Button
          id="directory-page-next"
          title={caption("下一页")}
          icon="chevron-right"
          disabled={page().page >= page().lastPage}
          onPress={() => state.page.set(page().page + 1)}
        />
        <MenuChoice
          id="directory-page-size"
          label={caption("每页条数")}
          value={String(state.size())}
          options={[10, 20, 50, 100].map((size) => ({
            value: String(size),
            label: size + " " + caption("条/页"),
          }))}
          change={(value) => {
            state.size.set(Number(value));
            state.page.set(1);
          }}
          style={{
            width: 94,
            height: 37,
            borderWidth: 1,
            borderColor: colors().line,
            borderRadius: 6,
          }}
        />
      </View>
    </View>
  );
}

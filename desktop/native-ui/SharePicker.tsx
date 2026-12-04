import { View, signal } from "nsh";
import { Checkbox } from "nsh/base";
import { folderDisplayPath, folderTree } from "../../public/folder-tree.js";
import {
  documentShareTypes,
  shareAssets,
} from "../../public/document-share-model.js";
import { Button, Choice, Field, Glyph, Label, colors, row } from "./controls";
import type { RecordData } from "./workspace";

export function ShareCheck(p: {
  label: string;
  on: boolean;
  mixed?: boolean;
  size?: number;
  change: () => void;
  disabled?: boolean;
}) {
  return (
    <Checkbox
      accessibilityLabel={p.label}
      checked={p.on}
      indeterminate={p.mixed}
      disabled={p.disabled}
      onChange={p.change}
      hitSlop={3}
      style={{ ...row, justifyContent: "center", width: 26, height: 27 }}
      indicatorStyle={{
        width: p.size ?? 14,
        height: p.size ?? 14,
        borderWidth: 1,
        borderColor: p.disabled
          ? colors().edge
          : p.on || p.mixed
            ? colors().blue
            : colors().muted,
        borderRadius: 3,
        backgroundColor: p.disabled
          ? colors().edge
          : p.on || p.mixed
            ? colors().blue
            : colors().bg,
        alignItems: "center",
        justifyContent: "center",
      }}
      indicator={
        p.mixed ? (
          <View style={{ width: 8, height: 2, backgroundColor: "#fff" }} />
        ) : p.on ? (
          <Glyph name="check" size={11} color="#ffffff" />
        ) : undefined
      }
      focusVisibleStyle={{
        outlineWidth: 2,
        outlineColor: colors().blue,
        borderRadius: 4,
      }}
    />
  );
}

export function SharePicker(p: {
  source: RecordData;
  refs: string[];
  change: (refs: string[]) => void;
}) {
  const query = signal(""),
    kind = signal("all"),
    closed = signal<string[]>([]);
  const assets: RecordData[] = shareAssets(p.source);
  const visible = () =>
    assets.filter(
      (a) =>
        (kind() === "all" || a.kind === kind()) &&
        (a.name + " " + folderDisplayPath(a.folder || "", p.source.settings))
          .toLowerCase()
          .includes(query().trim().toLowerCase()),
    );
  function toggle(refs: string[]) {
    const current = new Set(p.refs),
      all = refs.every((r) => current.has(r));
    for (const r of refs)
      if (all) current.delete(r);
      else current.add(r);
    p.change([...current]);
  }
  const within = (folder: string) =>
    visible().filter(
      (a) =>
        !folder || a.folder === folder || a.folder?.startsWith(folder + "/"),
    );
  function check(items: () => RecordData[], label: string) {
    const all = () =>
        items().length > 0 && items().every((a) => p.refs.includes(a.ref)),
      some = () => items().some((a) => p.refs.includes(a.ref));
    return (
      <ShareCheck
        label={label}
        on={all()}
        mixed={!all() && some()}
        disabled={!items().length}
        change={() => toggle(items().map((a) => a.ref))}
      />
    );
  }
  const roots = folderTree(
    [
      ...(p.source.folders || []),
      ...assets.flatMap((a) => (a.folder ? [a.folder] : [])),
    ],
    p.source.settings,
  );
  const showFolder = (path: string) =>
    within(path).length > 0 ||
    (kind() === "all" &&
      folderDisplayPath(path, p.source.settings)
        .toLowerCase()
        .includes(query().trim().toLowerCase()));
  function items(folder: string, depth: number, group = "all") {
    return (
      <Each
        of={visible().filter(
          (a) =>
            (a.folder || "") === folder &&
            (group === "all" ||
              (group === "documents") === (a.kind === "document")),
        )}
        key={(a) => a.ref}
      >
        {(a) => (
          <View
            style={{
              ...row,
              minHeight: 30,
              gap: 7,
              paddingLeft: 4 + depth * 18,
            }}
          >
            <ShareCheck
              label={"选择 " + a().name}
              on={p.refs.includes(a().ref)}
              change={() => toggle([a().ref])}
            />
            <Label size={10} bold color={colors().blue}>
              {a().label}
            </Label>
            <Button
              label={a().name}
              style={{ flex: 1, justifyContent: "flex-start" }}
              onPress={() => toggle([a().ref])}
            />
          </View>
        )}
      </Each>
    );
  }
  function folders(nodes: any[], depth: number): any {
    return (
      <Each of={nodes.filter((n) => showFolder(n.path))} key={(n) => n.path}>
        {(n) => (
          <View>
            <View
              style={{
                ...row,
                minHeight: 32,
                paddingLeft: 4 + depth * 18,
                backgroundColor: colors().subtle,
                borderRadius: 4,
              }}
            >
              {check(() => within(n().path), "选择目录 " + n().name)}
              <Button
                icon="folder"
                label={n().name + " (" + within(n().path).length + ")"}
                onPress={() =>
                  !query().trim() &&
                  closed.set(
                    closed().includes(n().path)
                      ? closed().filter((v) => v !== n().path)
                      : [...closed(), n().path],
                  )
                }
              />
            </View>
            <If when={!!query().trim() || !closed().includes(n().path)}>
              {() => (
                <View>
                  {items(n().path, depth + 1)}
                  {folders(n().children, depth + 1)}
                </View>
              )}
            </If>
          </View>
        )}
      </Each>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ ...row, gap: 7 }}>
        <View
          style={{
            ...row,
            flex: 1,
            borderColor: colors().line,
            borderWidth: 1,
            borderRadius: 6,
            height: 34,
            paddingLeft: 9,
            backgroundColor: colors().subtle,
          }}
        >
          <Glyph name="search" size={15} />
          <Field
            label="搜索目录或接口"
            value={query()}
            change={query.set}
            placeholder="目录/接口"
            style={{
              flex: 1,
              height: 32,
              borderWidth: 0,
              backgroundColor: "transparent",
            }}
          />
        </View>
        <Choice
          style={{
            width: 104,
            height: 34,
            borderRadius: 5,
            borderWidth: 1,
            borderColor: colors().line,
          }}
          label="筛选接口类型"
          value={kind()}
          options={documentShareTypes
            .filter(([id]) => !["custom", "folder"].includes(id))
            .map(([value, label]) => ({ value, label }))}
          change={kind.set}
        />
      </View>
      <View style={{ ...row }}>
        {check(visible, "全选筛选结果")}
        <Label>{"已选择 " + p.refs.length + " 项"}</Label>
      </View>
      {items("", 0, "documents")}
      {folders(roots, 0)}
      {items("", 0, "other")}
      <If when={!visible().length && !roots.some((n) => showFolder(n.path))}>
        {() => <Label color={colors().muted}>无匹配内容</Label>}
      </If>
    </View>
  );
}

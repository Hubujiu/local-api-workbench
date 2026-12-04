import { reduceMotion, Scroll, signal, View, windowSize, type JSX } from "nsh";
import { Checkbox, Popover } from "nsh/base";
import {
  directoryColumns,
  directoryFilterFields,
  directoryFilterOptions,
} from "../../public/directory-list-model.js";
import { folderDisplayPath } from "../../public/folder-tree.js";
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
import type { RecordData } from "./workspace";

export type DirectoryFilter = {
  id: number;
  field: string;
  options: Set<string>;
};

export function DirectoryCheckbox(p: {
  id?: string;
  name: string;
  selected: boolean;
  mixed?: boolean;
  disabled?: boolean;
  change: (on: boolean) => void;
  bind?: (ref: any) => void;
  children?: JSX.Element;
}) {
  return (
    <Checkbox
      ref={p.bind}
      testID={p.id}
      accessibilityLabel={p.name}
      checked={p.selected}
      indeterminate={p.mixed}
      disabled={p.disabled}
      onChange={(event) => p.change(event.checked)}
      style={{
        ...row,
        gap: 6,
        minHeight: 28,
        minWidth: 24,
        paddingHorizontal: 5,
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
        width: 14,
        height: 14,
        borderRadius: 3,
        borderWidth: 1,
        borderColor: p.selected || p.mixed ? colors().blue : colors().edge,
        backgroundColor: p.selected || p.mixed ? colors().blue : colors().bg,
      }}
      indicator={
        <If when={p.mixed || p.selected}>
          {() =>
            p.mixed ? (
              <View
                style={{ height: 1, width: 7, backgroundColor: "#ffffff" }}
              />
            ) : (
              <Glyph name="check" size={10} color="#ffffff" />
            )
          }
        </If>
      }
    >
      {p.children}
    </Checkbox>
  );
}
const surface = () => ({
  backgroundColor: colors().surface,
  borderWidth: 1,
  borderColor: colors().line,
  borderRadius: 6,
  boxShadow: colors().shadow,
  transitionProperty: "opacity" as const,
  transitionDuration: reduceMotion() ? 0 : 110,
});

export function DirectoryColumnsMenu(p: {
  hidden: Set<string>;
  change: (key: string, show: boolean) => void;
}) {
  const search = signal("");
  let trigger: any, field: any;
  return (
    <Popover
      align="end"
      margin={8}
      offset={4}
      onOpen={() => field?.focus()}
      onOpenChange={(event) => {
        if (event.open) search.set("");
        else if (event.reason === "cancel")
          requestAnimationFrame(() => trigger?.focus());
      }}
      trigger={
        <Button
          title={caption("表格设置")}
          icon="⚙"
          id="directory-columns"
          bind={(v) => (trigger = v)}
          size={15}
          style={{ width: 31, height: 33, paddingHorizontal: 0 }}
        />
      }
      popupStyle={{
        ...surface(),
        width: 222,
        maxHeight: 328,
        padding: 8,
        gap: 5,
      }}
      popupStartingStyle={{ opacity: 0 }}
      popupEndingStyle={{ opacity: 0 }}
    >
      <View style={{ gap: 5 }} testID="directory-column-options">
        <Field
          id="directory-column-search"
          label={caption("搜索显示字段")}
          placeholder={caption("搜索显示字段")}
          bind={(v) => (field = v)}
          value={search()}
          change={search.set}
        />
        <Scroll
          style={{
            height: Math.min(270, windowSize().height * 0.56),
            paddingRight: 2,
          }}
        >
          <Each
            of={directoryColumns.filter(([, label]) =>
              caption(label)
                .toLowerCase()
                .includes(search().trim().toLowerCase()),
            )}
            key={(column) => column[0]}
          >
            {(column) => (
              <DirectoryCheckbox
                id={"directory-column-" + column()[0]}
                name={caption(column()[1])}
                selected={!p.hidden.has(column()[0])}
                disabled={column()[0] === "name"}
                change={(show) => p.change(column()[0], show)}
              >
                <Label size={13}>{caption(column()[1])}</Label>
              </DirectoryCheckbox>
            )}
          </Each>
        </Scroll>
      </View>
    </Popover>
  );
}

function DirectoryFilterChoices(p: {
  filter: DirectoryFilter;
  rows: RecordData[];
  settings?: RecordData;
  change: (values: Set<string>) => void;
}) {
  const selections = () => p.filter.options;
  const values = () =>
    directoryFilterOptions(p.rows, p.filter.field) as string[];
  const label = (value: string) =>
    p.filter.field === "folder" ? folderDisplayPath(value, p.settings) : value;
  let trigger: any, first: any;
  function toggle(value: string, on: boolean) {
    const next = new Set(selections());
    if (on) next.add(value);
    else next.delete(value);
    p.change(next);
  }
  return (
    <View style={{ flex: 1, minWidth: 107, gap: 3 }}>
      <Popover
        align="start"
        margin={8}
        offset={4}
        onOpen={() => first?.focus()}
        onOpenChange={(event) => {
          if (!event.open && event.reason === "cancel")
            requestAnimationFrame(() => trigger?.focus());
        }}
        trigger={
          <Button
            id={"directory-filter-values-" + p.filter.id}
            title={caption("请选择选项")}
            label={
              selections().size
                ? caption("已选择") + " " + selections().size
                : caption("请选择选项")
            }
            icon="chevron-down"
            outline
            bind={(v) => (trigger = v)}
            style={{
              width: "100%",
              height: 32,
              justifyContent: "space-between",
              flexDirection: "row-reverse",
            }}
          />
        }
        popupStyle={{ ...surface(), width: 214, maxHeight: 238, padding: 5 }}
        popupStartingStyle={{ opacity: 0 }}
        popupEndingStyle={{ opacity: 0 }}
      >
        <Scroll
          style={{
            height: Math.max(33, Math.min(226, values().length * 28)),
            paddingRight: 3,
          }}
        >
          <If when={!values().length}>
            {() => (
              <Label color={colors().muted} wrap style={{ padding: 7 }}>
                {caption("暂无选项")}
              </Label>
            )}
          </If>
          <Each of={values()} key={(value) => value}>
            {(value, index) => (
              <DirectoryCheckbox
                id={"directory-filter-option-" + p.filter.id + "-" + value()}
                name={label(value())}
                bind={(v) => {
                  if (index() === 0) first = v;
                }}
                selected={selections().has(value())}
                change={(on) => toggle(value(), on)}
              >
                <Label style={{ flex: 1, minWidth: 0 }}>{label(value())}</Label>
              </DirectoryCheckbox>
            )}
          </Each>
        </Scroll>
      </Popover>
      <If when={selections().size}>
        {() => (
          <View style={{ ...row, flexWrap: "wrap", gap: 3 }}>
            <Each of={[...selections()]} key={(value) => value}>
              {(value) => (
                <Button
                  label={label(value())}
                  icon="close"
                  size={11}
                  title={caption("移除筛选值") + " " + label(value())}
                  onPress={() => {
                    toggle(value(), false);
                    requestAnimationFrame(() => trigger?.focus());
                  }}
                  style={{
                    height: 23,
                    backgroundColor: colors().soft,
                    paddingHorizontal: 4,
                  }}
                />
              )}
            </Each>
          </View>
        )}
      </If>
    </View>
  );
}

export function DirectoryFiltersMenu(p: {
  items: DirectoryFilter[];
  rows: RecordData[];
  settings?: RecordData;
  update: (id: number, patch: Partial<DirectoryFilter>) => void;
  add: () => void;
  remove: (id: number) => void;
  clear: () => void;
}) {
  let trigger: any, add: any;
  return (
    <Popover
      align="start"
      margin={8}
      offset={4}
      onOpen={() => add?.focus()}
      onOpenChange={(event) => {
        if (!event.open && event.reason === "cancel")
          requestAnimationFrame(() => trigger?.focus());
      }}
      trigger={
        <Button
          id="directory-filters"
          title={caption("筛选")}
          icon="☷"
          label={caption("筛选")}
          bind={(v) => (trigger = v)}
          selected={p.items.some((filter) => filter.options.size > 0)}
          style={{ height: 36 }}
        />
      }
      popupStyle={{
        ...surface(),
        width: Math.min(446, windowSize().width - 24),
        padding: 10,
      }}
      popupStartingStyle={{ opacity: 0 }}
      popupEndingStyle={{ opacity: 0 }}
    >
      <View testID="directory-filter-menu" style={{ gap: 9 }}>
        <Label wrap color={colors().muted}>
          {caption("同一条件内匹配任意选项，多个条件需同时满足。")}
        </Label>
        <If when={p.items.length}>
          {() => (
            <Scroll
              style={{ maxHeight: Math.min(272, windowSize().height * 0.45) }}
            >
              <View style={{ gap: 8 }}>
                <Each of={p.items} key={(item) => item.id}>
                  {(f) => (
                    <View style={{ ...row, alignItems: "flex-start", gap: 6 }}>
                      <MenuChoice
                        id={"directory-filter-field-" + f().id}
                        label={caption("筛选字段")}
                        value={f().field}
                        options={Array.from(
                          directoryFilterFields,
                          ([value, label]) => ({
                            value,
                            label: caption(label),
                          }),
                        )}
                        change={(field) =>
                          p.update(f().id, { field, options: new Set() })
                        }
                        menuWidth={132}
                        style={{
                          width: 104,
                          height: 32,
                          borderWidth: 1,
                          borderColor: colors().line,
                        }}
                      />
                      <DirectoryFilterChoices
                        filter={f()}
                        rows={p.rows}
                        settings={p.settings}
                        change={(options) => p.update(f().id, { options })}
                      />
                      <Button
                        title={caption("移除筛选条件")}
                        icon="close"
                        onPress={() => {
                          p.remove(f().id);
                          requestAnimationFrame(() => add?.focus());
                        }}
                        style={{ height: 32, width: 28, paddingHorizontal: 0 }}
                      />
                    </View>
                  )}
                </Each>
              </View>
            </Scroll>
          )}
        </If>
        <View style={{ ...row, gap: 6 }}>
          <Button
            id="directory-filter-add"
            label={caption("添加条件")}
            outline
            bind={(v) => (add = v)}
            disabled={p.items.length >= directoryFilterFields.size}
            onPress={p.add}
          />
          <Button
            id="directory-filter-clear"
            label={caption("清空条件")}
            disabled={!p.items.length}
            onPress={() => {
              p.clear();
              add?.focus();
            }}
          />
        </View>
      </View>
    </Popover>
  );
}

import { signal } from "nsh";
import type { DirectoryFilter } from "./DirectoryListMenus";

export function createDirectoryListState() {
  const search = signal(""),
    size = signal(10),
    page = signal(1);
  const sort = signal<{ key: string; direction: number } | null>(null);
  const hidden = signal(new Set<string>()),
    selected = signal(new Set<string>());
  const filters = signal<DirectoryFilter[]>([]);
  const activePanel = signal("description"),
    parameter = signal("headers"),
    descriptionMode = signal<"source" | "both" | "preview">("both"),
    descriptionExpanded = signal(false),
    descriptionLinked = signal(true);
  const descriptionPosition = {
    source: 0,
    preview: 0,
    selection: { start: 0, end: 0 },
  };
  let sequence = 0;
  function chooseRows(keys: string[], on: boolean) {
    const next = new Set(selected());
    for (const key of keys) {
      if (on) next.add(key);
      else next.delete(key);
    }
    selected.set(next);
  }
  function showColumn(key: string, show: boolean) {
    const next = new Set(hidden());
    if (show) next.delete(key);
    else next.add(key);
    hidden.set(next);
  }
  function updateFilter(id: number, patch: Partial<DirectoryFilter>) {
    filters.set(
      filters().map((filter) =>
        filter.id === id ? { ...filter, ...patch } : filter,
      ),
    );
    page.set(1);
  }
  function addFilter() {
    filters.set([
      ...filters(),
      { id: ++sequence, field: "method", options: new Set() },
    ]);
  }
  function removeFilter(id: number) {
    filters.set(filters().filter((filter) => filter.id !== id));
    page.set(1);
  }
  function clearFilters() {
    filters.set([]);
    page.set(1);
  }
  return {
    search,
    size,
    page,
    sort,
    hidden,
    selected,
    filters,
    activePanel,
    parameter,
    descriptionMode,
    descriptionExpanded,
    descriptionLinked,
    descriptionPosition,
    chooseRows,
    showColumn,
    updateFilter,
    addFilter,
    removeFilter,
    clearFilters,
  };
}
export type DirectoryListState = ReturnType<typeof createDirectoryListState>;

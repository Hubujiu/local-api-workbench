import { uiHTML, uiText } from "./workbench-language.js";
import {
  buildGraphQLFieldQuery,
  pathKey,
  selectedLeaves,
} from "./graphql-field-selection.js";
export const LOCAL_SCHEMA_LIMIT = 2 * 1024 * 1024;
const maxTypes = 2048;
const typeKinds = new Set([
  "SCALAR",
  "OBJECT",
  "INTERFACE",
  "UNION",
  "ENUM",
  "INPUT_OBJECT",
]);
const rootKinds = ["query", "mutation", "subscription"];
const namePattern = /^[_A-Za-z][_0-9A-Za-z]{0,127}$/;
const invalid = () =>
  Error("文件不是受支持的 GraphQL Introspection JSON 类型目录。");
const object = (value) =>
  value && typeof value === "object" && !Array.isArray(value);

const cachedKinds = {
  objects: "OBJECT",
  interfaces: "INTERFACE",
  unions: "UNION",
  enums: "ENUM",
  inputObjects: "INPUT_OBJECT",
  scalars: "SCALAR",
};
const cachedRoots = {
  query: "queries",
  mutation: "mutations",
  subscription: "subscriptions",
};

function cachedTypeReference(value, depth = 0) {
  if (!object(value) || depth > 16) throw invalid();
  if (["LIST", "NON_NULL"].includes(value.kind)) {
    const inner = cachedTypeReference(value.ofType, depth + 1);
    return {
      name: inner.name,
      label: value.kind === "LIST" ? `[${inner.label}]` : `${inner.label}!`,
    };
  }
  if (!typeKinds.has(value.kind) || !namePattern.test(value.name || ""))
    throw invalid();
  return { name: value.name, label: value.name };
}

export function readCachedGraphQLSchema(cache) {
  const keys = [
    ...Object.keys(cachedKinds),
    ...Object.values(cachedRoots),
    "directives",
  ];
  if (
    !object(cache) ||
    Object.keys(cache).length !== keys.length ||
    keys.some((key) => !Object.hasOwn(cache, key) || !object(cache[key])) ||
    new TextEncoder().encode(JSON.stringify(cache)).byteLength >
      LOCAL_SCHEMA_LIMIT
  )
    throw invalid();
  const entries = new Map();
  const fields = new Map();
  const add = (type, name, kind) => {
    if (
      !object(type) ||
      typeof name !== "string" ||
      !namePattern.test(name) ||
      name !== type.name ||
      type.kind !== kind ||
      entries.has(name) ||
      entries.size >= maxTypes
    )
      throw invalid();
    entries.set(name, { name, kind });
    const inputs = kind === "INPUT_OBJECT" ? type.inputFields : type.fields;
    if (inputs !== undefined) {
      if (!Array.isArray(inputs)) throw invalid();
      fields.set(
        name,
        inputs.map((field) => {
          if (
            !object(field) ||
            typeof field.name !== "string" ||
            !namePattern.test(field.name)
          )
            throw invalid();
          const args = field.args ?? [];
          if (!Array.isArray(args)) throw invalid();
          return {
            name: field.name,
            type: cachedTypeReference(field.type),
            args: args.map((arg) => {
              if (
                !object(arg) ||
                typeof arg.name !== "string" ||
                !namePattern.test(arg.name)
              )
                throw invalid();
              return {
                name: arg.name,
                label: cachedTypeReference(arg.type).label,
              };
            }),
          };
        }),
      );
    }
  };
  for (const [key, kind] of Object.entries(cachedKinds))
    for (const [name, type] of Object.entries(cache[key]))
      add(type, name, kind);
  const roots = [];
  for (const [role, key] of Object.entries(cachedRoots)) {
    const type = cache[key];
    if (role !== "query" && !Object.keys(type).length) continue;
    add(type, type.name, "OBJECT");
    if (!fields.has(type.name)) throw invalid();
    roots.push({ role, name: type.name });
  }
  return { roots, types: [...entries.values()], fields };
}

export function readLocalGraphQLSchema(bytes) {
  if (
    !(bytes instanceof Uint8Array) ||
    !bytes.length ||
    bytes.length > LOCAL_SCHEMA_LIMIT
  )
    throw Error("请选择不超过 2 MiB 的 UTF-8 Schema JSON 文件。");
  let payload;
  try {
    payload = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
  } catch {
    throw invalid();
  }
  if (
    !object(payload) ||
    (Object.hasOwn(payload, "errors") &&
      (!Array.isArray(payload.errors) || payload.errors.length !== 0)) ||
    !object(payload.data) ||
    !Object.hasOwn(payload.data, "__schema")
  )
    throw invalid();
  const schema = payload.data.__schema;
  if (
    !object(schema) ||
    !Array.isArray(schema.types) ||
    schema.types.length === 0 ||
    schema.types.length > maxTypes
  )
    throw invalid();
  const entries = new Map();
  for (const type of schema.types) {
    if (
      !object(type) ||
      typeof type.name !== "string" ||
      !namePattern.test(type.name) ||
      !typeKinds.has(type.kind) ||
      entries.has(type.name)
    )
      throw invalid();
    entries.set(type.name, Object.freeze({ name: type.name, kind: type.kind }));
  }
  const roots = [];
  for (const root of rootKinds) {
    const value = schema[root + "Type"];
    if (root !== "query" && value == null) continue;
    if (
      !object(value) ||
      typeof value.name !== "string" ||
      entries.get(value.name)?.kind !== "OBJECT"
    )
      throw invalid();
    roots.push(Object.freeze({ role: root, name: value.name }));
  }
  return Object.freeze({
    roots: Object.freeze(roots),
    types: Object.freeze(
      [...entries.values()].sort((left, right) =>
        left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
      ),
    ),
  });
}

export function createGraphQLSchemaDirectory() {
  const directory = new WeakMap();
  const byRequest = new WeakMap();
  const selection = (request) => {
    if (!byRequest.has(request)) byRequest.set(request, new Map());
    const named = byRequest.get(request);
    const id = request.graphqlNamedQueries?.activeId ?? "default";
    if (!named.has(id))
      named.set(id, { leaves: new Map(), arguments: new Map() });
    return named.get(id);
  };
  return {
    get: (request) => directory.get(request),
    install: (request, summary) => directory.set(request, summary),
    clear: (request) => directory.delete(request),
    selection,
    clearSelection: (request) => {
      const state = selection(request);
      state.leaves.clear();
      state.arguments.clear();
    },
  };
}

export function graphQLSchemaDirectoryHTML() {
  return uiHTML`<aside class="graphql-schema-directory" aria-label="GraphQL Schema 类型目录">
    <div class="graphql-schema-title"><h3>GraphQL Schema</h3><button type="button" id="graphql-schema-refresh" class="ghost" hidden>刷新</button><button type="button" id="graphql-schema-clear" class="ghost" hidden>清除</button></div>
    <div class="graphql-schema-content">
      <p id="graphql-schema-empty">暂无数据</p>
      <button type="button" id="graphql-schema-acquire" hidden>获取 Schema</button>
      <button type="button" id="graphql-schema-cancel" class="ghost" hidden>取消</button>
      <div id="graphql-schema-results" hidden>
        <ul id="graphql-schema-roots" aria-label="操作根类型"></ul>
        <label class="graphql-schema-filter"><span>筛选类型</span><input id="graphql-schema-filter" type="search" maxlength="128" autocomplete="off" placeholder="名称或类别"></label>
        <p id="graphql-schema-count" role="status"></p>
        <ul id="graphql-schema-types" aria-label="Schema 类型"></ul>
      </div>
      <button type="button" id="graphql-schema-open">打开本地 Schema JSON</button>
      <input id="graphql-schema-file" type="file" accept=".json,application/json" hidden>
      <p class="graphql-schema-note">仅在当前打开的请求中查看类型目录，不保存文件、不访问接口 URL。</p>
      <p class="graphql-schema-message" aria-live="polite"></p>
    </div>
  </aside>`;
}

export function bindGraphQLSchemaDirectory(
  root,
  {
    request,
    directory,
    owns,
    changed,
    fetchSchema,
    query,
    updateQuery,
    editArguments,
  },
) {
  const rootList = root.querySelector("#graphql-schema-roots");
  const typeList = root.querySelector("#graphql-schema-types");
  const count = root.querySelector("#graphql-schema-count");
  const filter = root.querySelector("#graphql-schema-filter");
  const file = root.querySelector("#graphql-schema-file");
  const open = root.querySelector("#graphql-schema-open");
  const clear = root.querySelector("#graphql-schema-clear");
  const acquire = root.querySelector("#graphql-schema-acquire");
  const refresh = root.querySelector("#graphql-schema-refresh");
  const cancel = root.querySelector("#graphql-schema-cancel");
  const empty = root.querySelector("#graphql-schema-empty");
  const results = root.querySelector("#graphql-schema-results");
  const message = root.querySelector(".graphql-schema-message");
  const note = root.querySelector(".graphql-schema-note");
  const filterName = root.querySelector(".graphql-schema-filter > span");
  let cached =
    request.graphqlSchemaCache &&
    readCachedGraphQLSchema(request.graphqlSchemaCache);
  const currentSummary = () => directory.get(request) || cached;
  const active = () => root.isConnected && owns();
  let sequence = 0,
    pending;
  const selection = directory.selection(request);
  const controls = new Map();
  const within = (path, prefix) =>
    prefix.every((part, index) => part === path[index]);

  const listItem = (name, kind) => {
    const item = root.ownerDocument.createElement("li");
    const label = root.ownerDocument.createElement("strong");
    const badge = root.ownerDocument.createElement("small");
    label.textContent = name;
    badge.textContent = kind;
    item.append(label, badge);
    return item;
  };
  const syncChecks = () => {
    for (const [checkbox, { field, fields, path }] of controls) {
      if (!checkbox.isConnected) {
        controls.delete(checkbox);
        continue;
      }
      const any = [...selection.leaves.values()].some((choice) =>
        within(choice, path),
      );
      let all = false;
      if (any) {
        try {
          all = selectedLeaves(fields, field, path).every((choice) =>
            selection.leaves.has(pathKey(choice)),
          );
        } catch {
          /* A large branch can still contain selected individual fields. */
        }
      }
      checkbox.checked = all;
      checkbox.indeterminate = any && !all;
    }
  };
  const applySelection = (next, schema, editQuery = true) => {
    if (editQuery) updateQuery(buildGraphQLFieldQuery(schema, next, query()));
    Object.assign(selection, next);
    message.textContent = "";
    syncChecks();
  };
  const fieldRows = (items, schema, path, include, filtering, depth = 0) =>
    items.filter(include).map((field) => {
      const { name, type } = field;
      const item = listItem(name, type.label);
      const fieldPath = [...path, name];
      const children = schema.fields.get(type.name);
      if (updateQuery) {
        const checkbox = root.ownerDocument.createElement("input");
        checkbox.type = "checkbox";
        checkbox.setAttribute(
          "aria-label",
          uiText("选择字段 {name}", { name }),
        );
        controls.set(checkbox, {
          field,
          fields: schema.fields,
          path: fieldPath,
        });
        checkbox.onchange = () => {
          if (!active()) return;
          try {
            const leaves = new Map(
              [...selection.leaves].filter(
                ([, choice]) => !within(choice, fieldPath),
              ),
            );
            if (checkbox.checked)
              for (const choice of selectedLeaves(
                schema.fields,
                field,
                fieldPath,
              ))
                leaves.set(pathKey(choice), choice);
            if (leaves.size > 500)
              throw Error("请选择不超过 500 个 GraphQL 字段");
            applySelection(
              { ...selection, leaves, root: fieldPath[0] },
              schema,
            );
          } catch (error) {
            message.textContent = uiText(error.message);
            syncChecks();
          }
        };
        item.prepend(checkbox);
        if (editArguments && field.args.length) {
          const key = pathKey(fieldPath),
            button = root.ownerDocument.createElement("button");
          button.type = "button";
          button.className = "ghost graphql-field-arguments";
          button.textContent = uiText("参数");
          button.setAttribute(
            "aria-label",
            uiText("字段参数 {name}", { name }),
          );
          button.onclick = (event) => {
            event.stopPropagation();
            if (!active()) return;
            editArguments(
              field,
              selection.arguments.get(key) || {},
              (values) => {
                if (!active())
                  throw Error("GraphQL 查询或窗口已变化，请重新操作。");
                const args = new Map(selection.arguments);
                args.set(key, values);
                applySelection(
                  { ...selection, arguments: args },
                  schema,
                  selection.leaves.size > 0,
                );
              },
              button,
            );
          };
          item.append(button);
        }
      }
      if (children?.length && depth < 16) {
        const detail = root.ownerDocument.createElement("details");
        const summary = root.ownerDocument.createElement("summary");
        summary.append(...item.childNodes);
        const nested = root.ownerDocument.createElement("ul");
        detail.append(summary, nested);
        const populate = () => {
          if (detail.open && !nested.childElementCount) {
            nested.append(
              ...fieldRows(
                children,
                schema,
                fieldPath,
                include,
                filtering,
                depth + 1,
              ),
            );
            queueMicrotask(syncChecks);
          }
        };
        detail.ontoggle = populate;
        if (filtering && depth === 0) {
          detail.open = true;
          populate();
        }
        item.append(detail);
      }
      return item;
    });
  const showFields = (schema, needle) => {
    const { fields, roots } = schema;
    const direct = ({ name, type }) =>
      [name, type.label].some((value) => value.toLowerCase().includes(needle));
    const parents = new Map(),
      matching = new Set();
    for (const [name, rows] of fields) {
      if (name.toLowerCase().includes(needle) || rows.some(direct))
        matching.add(name);
      for (const field of rows) {
        if (!parents.has(field.type.name))
          parents.set(field.type.name, new Set());
        parents.get(field.type.name).add(name);
      }
    }
    for (const name of matching)
      for (const parent of parents.get(name) || []) matching.add(parent);
    const include = (field) => direct(field) || matching.has(field.type.name);
    controls.clear();
    let total = 0;
    const groupsShown = roots.flatMap(({ name }) => {
      const matches = fields.get(name).filter(include);
      if (!matches.length) return [];
      total += matches.length;
      const group = root.ownerDocument.createElement("li");
      const heading = root.ownerDocument.createElement("strong");
      heading.textContent = name;
      const list = root.ownerDocument.createElement("ul");
      list.append(
        ...fieldRows(matches, schema, [name], include, Boolean(needle)),
      );
      group.append(heading, list);
      return [group];
    });
    typeList.replaceChildren(...groupsShown);
    syncChecks();
    count.textContent = total
      ? uiText("{count} 个字段", { count: total })
      : uiText("没有匹配的字段");
  };
  const showTypes = (summary) => {
    const needle = filter.value.trim().toLowerCase();
    if (summary.fields) {
      showFields(summary, needle);
      return;
    }
    const matches = summary.types.filter(({ name, kind }) =>
      [name, kind].some((text) => text.toLowerCase().includes(needle)),
    );
    typeList.replaceChildren(
      ...matches.map(({ name, kind }) => listItem(name, kind)),
    );
    count.textContent = matches.length
      ? `${matches.length} / ${summary.types.length} 个类型`
      : "没有匹配的类型";
  };
  const show = () => {
    const summary = currentSummary();
    typeList.classList.toggle(
      "graphql-schema-fields",
      Boolean(summary?.fields),
    );
    empty.hidden = Boolean(summary);
    clear.hidden = results.hidden = !summary;
    acquire.hidden = !fetchSchema || Boolean(summary);
    refresh.hidden = !fetchSchema || !summary;
    filterName.textContent = uiText(summary?.fields ? "搜索字段" : "筛选类型");
    filter.placeholder = uiText(summary?.fields ? "字段或类型" : "名称或类别");
    note.textContent = uiText(
      summary?.fields
        ? "显示已保存的 Schema 缓存。清除后可保存到当前接口。"
        : "仅在当前打开的请求中查看类型目录，不保存文件、不访问接口 URL。",
    );
    if (summary) {
      rootList.replaceChildren(
        ...(summary.fields
          ? []
          : summary.roots.map(({ role, name }) => listItem(name, role))),
      );
      showTypes(summary);
    } else {
      rootList.replaceChildren();
      typeList.replaceChildren();
      count.textContent = "";
    }
  };
  show();
  filter.addEventListener("input", () => {
    const summary = currentSummary();
    if (active() && summary) showTypes(summary);
  });
  const invalidate = () => {
    sequence++;
  };
  const setLoading = (loading) => {
    root.setAttribute("aria-busy", String(loading));
    for (const control of [acquire, refresh, open, clear])
      control.disabled = loading;
    cancel.hidden = !loading;
  };
  const load = async () => {
    if (!active() || !fetchSchema || pending) return;
    const selection = ++sequence;
    const controller = new AbortController();
    const stillOpen = () => selection === sequence && active();
    pending = controller;
    setLoading(true);
    message.textContent = uiText("正在获取 Schema…");
    cancel.focus({ preventScroll: true });
    try {
      const cache = await fetchSchema(controller.signal);
      if (!stillOpen() || controller.signal.aborted) return;
      cached = readCachedGraphQLSchema(cache);
      directory.clear(request);
      directory.clearSelection(request);
      request.graphqlSchemaCache = cache;
      filter.value = "";
      changed?.();
      show();
      message.textContent = uiText("已更新 GraphQL Schema。");
    } catch (error) {
      if (stillOpen())
        message.textContent = controller.signal.aborted
          ? uiText("已取消获取 Schema。")
          : uiText(error.message);
    } finally {
      pending = undefined;
      if (stillOpen()) {
        setLoading(false);
        (refresh.hidden ? acquire : refresh).focus({ preventScroll: true });
      }
    }
  };
  acquire.onclick = refresh.onclick = load;
  cancel.onclick = () => pending?.abort();
  open.addEventListener("click", () => {
    if (!active()) return;
    invalidate();
    file.value = "";
    file.click();
  });
  file.addEventListener("cancel", invalidate);
  file.addEventListener("change", async () => {
    const selected = file.files[0];
    file.value = "";
    const selection = ++sequence;
    const current = () => selection === sequence && active();
    if (!selected || !current()) return;
    message.textContent = "";
    try {
      if (!selected.size || selected.size > LOCAL_SCHEMA_LIMIT)
        throw Error("请选择不超过 2 MiB 的 UTF-8 Schema JSON 文件。");
      const bytes = new Uint8Array(await selected.arrayBuffer());
      if (!current()) return;
      const summary = readLocalGraphQLSchema(bytes);
      if (!current()) return;
      directory.install(request, summary);
      filter.value = "";
      show();
      message.textContent = "已载入本地类型目录。";
    } catch (error) {
      if (current())
        message.textContent =
          error?.message === "请选择不超过 2 MiB 的 UTF-8 Schema JSON 文件。"
            ? error.message
            : "无法读取此 Schema JSON。需提供 data.__schema 类型目录；已载入的目录不变。";
    }
  });
  clear.addEventListener("click", () => {
    if (!active()) return;
    invalidate();
    directory.clear(request);
    directory.clearSelection(request);
    if (cached) {
      delete request.graphqlSchemaCache;
      cached = null;
      changed?.();
    }
    filter.value = "";
    message.textContent = "";
    show();
    open.focus({ preventScroll: true });
  });
}

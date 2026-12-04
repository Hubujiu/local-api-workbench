import {
  addSchemaBranch,
  addSchemaProperty,
  editSchemaNode,
  removeSchemaBranch,
  removeSchemaProperty,
  schemaRows,
  schemaTypes,
} from "./schema-editor.js";
import { icon } from "./icons.js";
import {
  addSocketIOModelReferences,
  replaceSocketIOModelReference,
  resolveSocketIOModelReference,
  setSocketIOModelOverrides,
  socketIOCombinations,
  socketIOFieldOrder,
  socketIOModelReference,
  socketIOReferenceModelId,
  validateSocketIOExampleSchema,
} from "./socketio-example-schema.js";
import {
  openSocketIOModelFieldSettings,
  openSocketIOModelPicker,
} from "./socketio-model-picker.js";
import { uiHTML, uiText } from "./workbench-language.js";

const combinationType = (schema) =>
  socketIOCombinations.find((key) => schema[key] !== undefined);

function rowName({ name, path }) {
  const kind = path.at(-2);
  if (kind === "properties") return name;
  return socketIOCombinations.includes(kind)
    ? uiText("{kind} 分支 {index}", { kind, index: path.at(-1) + 1 })
    : uiText(name);
}

export function bindSocketIOSchemaTable(
  root,
  initial,
  { esc, feedback, models, tableLabel = "响应字段" },
) {
  let draft = structuredClone(initial),
    pending,
    problem;
  const fieldLabel = (caption, row) =>
    esc(uiText(caption, { name: rowName(row) }));
  const fieldSelector = (index, field) =>
    `[data-schema-row="${index}"] [data-schema-field="${field}"]`;
  const showModelFields = (details) => {
    if (!details.open) return;
    const row = details.closest("[data-schema-model-row]");
    const schema = schemaRows(draft)[Number(row.dataset.schemaModelRow)].schema;
    const reference = schema["x-schema-refs"][row.dataset.schemaModelSlot];
    const fields = details.querySelector("[data-schema-model-fields]");
    try {
      const resolved = resolveSocketIOModelReference(reference, models);
      const actions = (name, hidden) => {
        if (pending !== undefined) return "";
        const toggle = hidden ? "显示字段 {name}" : "隐藏字段 {name}";
        return `<span class="socketio-schema-actions">${hidden ? "" : `<button type="button" class="ghost" data-schema-model-override="${esc(name)}" aria-label="${esc(uiText("字段设置 {name}", { name }))}">${icon("env-settings")}</button>`}<button type="button" class="ghost" data-schema-model-visibility="${esc(name)}" aria-label="${esc(uiText(toggle, { name }))}">${esc(uiText(hidden ? "显示字段" : "隐藏字段"))}</button></span>`;
      };
      const visible = schemaRows(resolved)
        .slice(1)
        .map(
          (row) =>
            `<li><span>${esc(rowName(row))} · ${esc(row.schema.type ?? combinationType(row.schema) ?? uiText("未指定"))}${row.schema.description ? ` · ${esc(row.schema.description)}` : ""}</span>${row.path.length === 2 && row.path[0] === "properties" ? actions(row.name, false) : ""}</li>`,
        )
        .join("");
      const hidden = Object.entries(reference["x-schema-overrides"] ?? {})
        .filter(([, patch]) => patch === null)
        .map(
          ([name]) =>
            `<li><span class="muted">${esc(uiText("{name} · 已隐藏", { name }))}</span>${actions(name, true)}</li>`,
        )
        .join("");
      fields.innerHTML = `<ul>${visible}${hidden}</ul>`;
    } catch (error) {
      fields.textContent = uiText(error.message);
    }
  };
  const modelRow = (row, index, slot, reference) => {
    const id = socketIOReferenceModelId(reference);
    const model = models.get(id);
    const caption = model?.name ?? uiText("缺少模型 {id}", { id });
    return uiHTML`<tr data-schema-model-row="${index}" data-schema-model-slot="${esc(slot)}"><td colspan="6" style="padding-inline-start:${22 + row.depth * 14}px">
        <div class="socketio-linked-model">
          ${model ? uiHTML`<details><summary>${esc(caption)}</summary><div data-schema-model-fields></div></details>` : `<span>${esc(caption)}</span>`}
          <div class="socketio-schema-actions">
            ${model ? uiHTML`<button type="button" class="ghost" data-schema-unlink-model ${pending === undefined ? "" : "disabled"}>解除关联</button>` : ""}
            ${model ? "" : uiHTML`<button type="button" class="ghost" data-schema-relink-model ${pending === undefined ? "" : "disabled"}>更换模型</button>`}
            <button type="button" class="ghost" data-schema-delete-model ${pending === undefined ? "" : "disabled"}>移除引用</button>
          </div>
        </div>
      </td></tr>`;
  };
  const draw = (focus) => {
    const rows = schemaRows(draft);
    const positions = new Map(
      rows.map(({ path }, index) => [JSON.stringify(path), index]),
    );
    const renderRow = (index) => {
      const row = rows[index];
      const property = row.path.at(-2) === "properties";
      const branchKind = row.path.at(-2);
      const branch = socketIOCombinations.includes(branchKind);
      const kind = combinationType(row.schema);
      const type = row.schema.type ?? kind;
      const canAdd = !type || type === "object";
      const refs = row.schema["x-schema-refs"] ?? {};
      const child = (...path) =>
        renderRow(positions.get(JSON.stringify([...row.path, ...path])));
      const children = socketIOFieldOrder(row.schema)
        .map((key) =>
          Object.hasOwn(refs, key)
            ? modelRow(row, index, key, refs[key])
            : child("properties", key),
        )
        .join("");
      const branches = socketIOCombinations
        .flatMap((key) =>
          (row.schema[key] ?? []).map((_, index) => child(key, index)),
        )
        .join("");
      const control = (field, caption) =>
        `data-schema-field="${field}" data-schema-caption="${esc(caption)}" aria-label="${fieldLabel(caption, row)}" ${pending === undefined ? "" : "disabled"}`;
      return `<tr data-schema-row="${index}">
          <td style="padding-inline-start:${8 + row.depth * 14}px">${
            property
              ? `<input ${control("name", "字段名称 {name}")} value="${esc(row.name)}" maxlength="512" autocomplete="off" spellcheck="false">`
              : esc(rowName(row))
          }</td>
          <td><select ${control("type", "字段类型 {name}")}>${type ? "" : `<option value="" disabled selected>${esc(uiText("未指定"))}</option>`}${[...schemaTypes, ...socketIOCombinations].map((option) => `<option ${option === type ? "selected" : ""}>${option}</option>`).join("")}</select></td>
          <td>${property ? `<input type="checkbox" ${control("required", "必填 {name}")} ${row.required ? "checked" : ""}>` : ""}</td>
          <td><input ${control("mock", "Mock 规则 {name}")} value="${esc(row.schema["x-schema-mock"])}" maxlength="8192" spellcheck="false"></td>
          <td><input ${control("description", "字段描述 {name}")} value="${esc(row.schema.description)}" maxlength="8192"></td>
          <td><div class="socketio-schema-actions">${canAdd ? `<button type="button" class="ghost" data-schema-add-field data-schema-caption="添加 {name} 的字段" aria-label="${fieldLabel("添加 {name} 的字段", row)}" ${pending === undefined ? "" : "disabled"}>${icon("add")}</button>` : ""}${kind ? `<button type="button" class="ghost" data-schema-add-branch data-schema-caption="添加 {name} 的分支" aria-label="${fieldLabel("添加 {name} 的分支", row)}" ${pending === undefined ? "" : "disabled"}>${icon("add")}</button>` : ""}${property || branch ? `<button type="button" class="ghost" ${branch ? "data-schema-delete-branch" : "data-schema-delete-field"} data-schema-caption="删除字段 {name}" aria-label="${fieldLabel("删除字段 {name}", row)}" ${pending === undefined ? "" : "disabled"}>${icon("close")}</button>` : ""}</div></td>
        </tr>${children}${row.schema.items ? child("items") : ""}${branches}${pending === index ? uiHTML`<tr><td colspan="6" style="padding-inline-start:${22 + row.depth * 14}px"><div class="socketio-new-field"><input id="socketio-new-schema-name" aria-label="新字段名称" placeholder="请输入字段名称" maxlength="512" autocomplete="off" spellcheck="false"><button type="button" class="ghost" data-schema-pick-model>引用模型</button></div></td></tr>` : ""}`;
    };
    root.innerHTML = uiHTML`<div class="socketio-schema-table-scroll"><table class="socketio-schema-table" aria-label="${esc(uiText(tableLabel))}">
      <thead><tr><th scope="col">字段名称</th><th scope="col">类型</th><th scope="col">必填</th><th scope="col">Mock</th><th scope="col">描述</th><th scope="col">操作</th></tr></thead>
      <tbody>${renderRow(0)}</tbody></table></div><dialog class="socketio-model-picker" aria-labelledby="socketio-model-picker-title"></dialog>`;
    for (const details of root.querySelectorAll(
      ".socketio-linked-model details",
    ))
      details.ontoggle = () => details.isConnected && showModelFields(details);
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
  };
  const cloneRow = (index) => {
    const next = structuredClone(draft);
    return { next, node: schemaRows(next)[index].schema };
  };
  const changeType = (index, path, type) => {
    const source = schemaRows(draft)[index].schema;
    const current = combinationType(source);
    if (!socketIOCombinations.includes(type)) {
      if (!current || source.type) return editSchemaNode(draft, path, { type });
      const { next, node } = cloneRow(index);
      delete node[current];
      return editSchemaNode(next, path, { type });
    }
    const { next, node } = cloneRow(index);
    if (current && !node[type]) {
      node[type] = node[current];
      delete node[current];
    } else if (!current) {
      const branch = { ...node };
      delete branch.description;
      for (const key of Object.keys(branch)) delete node[key];
      node[type] = [Object.keys(branch).length ? branch : { type: "object" }];
    }
    delete node.type;
    validateSocketIOExampleSchema(next);
    return next;
  };
  const apply = (change, focus, redraw = true) => {
    try {
      draft = change();
      problem = undefined;
      feedback("");
      if (redraw) draw(focus);
      return true;
    } catch (error) {
      problem = error;
      feedback(error.message);
      return false;
    }
  };
  const pendingInput = () => root.querySelector("#socketio-new-schema-name");
  const addPending = (name) =>
    addSchemaProperty(draft, schemaRows(draft)[pending].path, name);
  const read = () => {
    const name = pendingInput()?.value.trim();
    if (name) return addPending(name);
    if (problem) throw problem;
    return draft;
  };
  root.onchange = (event) => {
    const control = event.target;
    const field = control.dataset.schemaField;
    if (!field) return;
    const row = control.closest("[data-schema-row]");
    const index = Number(row.dataset.schemaRow);
    const { path } = schemaRows(draft)[index];
    const value = control.type === "checkbox" ? control.checked : control.value;
    const focus =
      root.ownerDocument.activeElement === control
        ? fieldSelector(index, field)
        : undefined;
    const updated = apply(
      () =>
        field === "type"
          ? changeType(index, path, value)
          : editSchemaNode(draft, path, { [field]: value }),
      focus,
      field === "type",
    );
    if (updated && field === "name") {
      const { name } = schemaRows(draft)[index];
      control.value = name;
      for (const item of row.querySelectorAll("[data-schema-caption]"))
        item.setAttribute(
          "aria-label",
          uiText(item.dataset.schemaCaption, { name }),
        );
    }
  };
  root.onclick = (event) => {
    const control = event.target.closest(
      "[data-schema-add-field], [data-schema-delete-field], [data-schema-add-branch], [data-schema-delete-branch], [data-schema-pick-model], [data-schema-delete-model], [data-schema-unlink-model], [data-schema-relink-model], [data-schema-model-override], [data-schema-model-visibility]",
    );
    if (!control) return;
    if (control.hasAttribute("data-schema-pick-model")) {
      const picker = root.querySelector(".socketio-model-picker");
      openSocketIOModelPicker(picker, models, {
        esc,
        opener: control,
        apply(ids) {
          const index = pending;
          const { next, node } = cloneRow(index);
          const existing = Object.values(node["x-schema-refs"] ?? {}).map(
            socketIOReferenceModelId,
          );
          if (ids.some((id) => existing.includes(id)))
            throw Error("此模型已在当前字段组引用");
          addSocketIOModelReferences(node, ids);
          validateSocketIOExampleSchema(next);
          picker.close();
          pending = undefined;
          apply(
            () => next,
            `[data-schema-row="${index}"] [data-schema-add-field]`,
          );
        },
      });
      return;
    }
    const modelRow = control.closest("[data-schema-model-row]");
    if (modelRow) {
      const index = Number(modelRow.dataset.schemaModelRow);
      const slot = modelRow.dataset.schemaModelSlot;
      const editing = control.dataset.schemaModelOverride;
      const toggling = control.dataset.schemaModelVisibility;
      if (control.hasAttribute("data-schema-relink-model")) {
        const picker = root.querySelector(".socketio-model-picker");
        openSocketIOModelPicker(picker, models, {
          esc,
          opener: control,
          single: true,
          apply([id]) {
            const { next, node } = cloneRow(index);
            const refs = node["x-schema-refs"];
            if (
              Object.entries(refs).some(
                ([key, reference]) =>
                  key !== slot && socketIOReferenceModelId(reference) === id,
              )
            )
              throw Error("此模型已在当前字段组引用");
            const reference = { ...refs[slot], ...socketIOModelReference(id) };
            resolveSocketIOModelReference(reference, models);
            refs[slot] = reference;
            validateSocketIOExampleSchema(next);
            picker.close();
            apply(
              () => next,
              `[data-schema-model-row="${index}"][data-schema-model-slot="${CSS.escape(slot)}"] summary`,
            );
          },
        });
        return;
      }
      if (editing !== undefined || toggling !== undefined) {
        const name = editing ?? toggling;
        try {
          const reference =
            schemaRows(draft)[index].schema["x-schema-refs"][slot];
          const saveOverride = (patch, dialog) => {
            const { next, node } = cloneRow(index);
            setSocketIOModelOverrides(node["x-schema-refs"][slot], name, patch);
            validateSocketIOExampleSchema(next);
            dialog?.close();
            apply(() => next);
            const details = root.querySelector(
              `[data-schema-model-row="${index}"][data-schema-model-slot="${CSS.escape(slot)}"] details`,
            );
            details.open = true;
            details.querySelector("summary").focus({ preventScroll: true });
          };
          const overrides = reference["x-schema-overrides"]?.[name];
          if (toggling !== undefined) {
            saveOverride(overrides === null ? {} : null);
            return;
          }
          const field = resolveSocketIOModelReference(reference, models)
            .properties[name];
          const inherited = overrides
            ? resolveSocketIOModelReference({ $ref: reference.$ref }, models)
                .properties[name]
            : field;
          const picker = root.querySelector(".socketio-model-picker");
          openSocketIOModelFieldSettings(picker, {
            name,
            field,
            inherited,
            overrides,
            esc,
            opener: control,
            apply: (patch) => saveOverride(patch, picker),
          });
        } catch (error) {
          feedback(error.message);
        }
        return;
      }
      apply(() => {
        const { next, node } = cloneRow(index);
        const inline = control.hasAttribute("data-schema-unlink-model")
          ? resolveSocketIOModelReference(node["x-schema-refs"][slot], models)
          : undefined;
        replaceSocketIOModelReference(node, slot, inline);
        validateSocketIOExampleSchema(next);
        return next;
      }, `[data-schema-row="${index}"] [data-schema-add-field]`);
      return;
    }
    const index = Number(
      control.closest("[data-schema-row]").dataset.schemaRow,
    );
    if (control.hasAttribute("data-schema-add-field")) {
      pending = index;
      draw("#socketio-new-schema-name");
    } else {
      const rows = schemaRows(draft);
      const { path, schema } = rows[index];
      if (control.hasAttribute("data-schema-add-branch")) {
        const kind = combinationType(schema);
        apply(() => {
          const next = addSchemaBranch(draft, path, kind, "object");
          validateSocketIOExampleSchema(next);
          return next;
        }, `[data-schema-row="${index}"] [data-schema-add-branch]`);
      } else if (control.hasAttribute("data-schema-delete-branch")) {
        const parent = rows.findIndex(
          (row) =>
            JSON.stringify(row.path) === JSON.stringify(path.slice(0, -2)),
        );
        apply(
          () => removeSchemaBranch(draft, path),
          `[data-schema-row="${parent}"] [data-schema-add-branch]`,
        );
      } else {
        apply(
          () => removeSchemaProperty(draft, path),
          fieldSelector(index, "name"),
        );
      }
    }
  };
  root.onkeydown = (event) => {
    if (event.target.closest(".socketio-model-picker")) return;
    const input = pendingInput();
    if (event.key === "Escape" && event.target === input) {
      event.preventDefault();
      event.stopPropagation();
      const index = pending;
      pending = undefined;
      problem = undefined;
      feedback("");
      draw(`[data-schema-row="${index}"] [data-schema-add-field]`);
    } else if (
      event.key === "Enter" &&
      event.target.matches('input:not([type="checkbox"])')
    ) {
      event.preventDefault();
      if (event.target === input) {
        apply(() => {
          const next = addPending(input.value);
          pending = undefined;
          return next;
        }, `[data-schema-row="${pending}"] [data-schema-add-field]`);
      } else {
        event.target.blur();
        event.target.focus({ preventScroll: true });
      }
    }
  };
  draw();
  return read;
}

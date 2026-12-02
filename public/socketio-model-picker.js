import {
  socketIODefaultMatchesType,
  socketIOEnumMatchesType,
  socketIOExampleFormat,
  socketIOObjectModel,
} from "./socketio-example-schema.js";
import { uiHTML, uiText } from "./workbench-language.js";

function bindDialogCancel(dialog, opener) {
  const close = () => {
    dialog.close();
    opener.focus({ preventScroll: true });
  };
  dialog.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  dialog.querySelector("[data-cancel-models]").onclick = close;
}

export function openSocketIOModelPicker(
  dialog,
  models,
  { esc, opener, apply, single = false },
) {
  const entries = [...models.values()];
  const available = entries.map(socketIOObjectModel);
  const selected = new Set();
  dialog.innerHTML = uiHTML`<h3 id="socketio-model-picker-title">选择模型</h3>
    <input type="search" aria-label="搜索模型名称" placeholder="搜索模型名称" autocomplete="off">
    <div class="socketio-model-options" role="group" aria-label="当前项目的模型"></div>
    <p class="field-error" role="alert" hidden></p>
    <footer><button type="button" data-cancel-models>取消</button><button type="button" class="primary" data-confirm-models disabled>确认</button></footer>`;
  const search = dialog.querySelector('input[type="search"]');
  const options = dialog.querySelector(".socketio-model-options");
  const confirm = dialog.querySelector("[data-confirm-models]");
  const error = dialog.querySelector("[role=alert]");
  const render = () => {
    const token = search.value.trim().toLocaleLowerCase();
    const matches = entries.flatMap((model, index) => {
      if (!model.name.toLocaleLowerCase().includes(token)) return [];
      return uiHTML`<label><input ${single ? 'type="radio" name="socketio-model-choice"' : 'type="checkbox"'} value="${index}" ${selected.has(index) ? "checked" : ""} ${available[index] ? "" : "disabled"}> <span>${esc(model.name)}</span>${available[index] ? "" : uiHTML`<small>此结构暂不能作为字段组引用</small>`}</label>`;
    });
    options.innerHTML =
      matches.join("") || uiHTML`<p class="muted">没有匹配的模型</p>`;
  };
  search.oninput = render;
  search.onkeydown = (event) => {
    if (event.key === "Enter") event.preventDefault();
  };
  options.onchange = ({ target }) => {
    const index = Number(target.value);
    if (target.checked) {
      if (single) selected.clear();
      selected.add(index);
    } else selected.delete(index);
    confirm.disabled = !selected.size;
    error.hidden = true;
  };
  bindDialogCancel(dialog, opener);
  confirm.onclick = () => {
    try {
      apply(
        entries.flatMap(({ id }, index) => (selected.has(index) ? [id] : [])),
      );
    } catch (failure) {
      error.textContent = uiText(failure.message);
      error.hidden = false;
    }
  };
  render();
  dialog.showModal();
  search.focus({ preventScroll: true });
}

export function openSocketIOModelFieldSettings(
  dialog,
  { name, field, inherited, overrides, esc, opener, apply },
) {
  const patch = { ...overrides };
  const defaultText = (value) => JSON.stringify(value) ?? "";
  const advancedKeys = ["enum", "format", "x-schema-mock"];
  const advancedOverrides = advancedKeys.some((key) =>
    Object.hasOwn(patch, key),
  );
  dialog.innerHTML = uiHTML`<h3 id="socketio-model-picker-title">${esc(uiText("字段设置 · {name}", { name }))}</h3>
    <label class="wire-code">字段描述<textarea data-model-description maxlength="8192" spellcheck="false">\n${esc(field.description)}</textarea></label>
    <label class="wire-code">默认值（JSON）<input data-model-default aria-describedby="socketio-model-default-help" type="text" maxlength="49154" value="${esc(defaultText(field.default))}" autocomplete="off" spellcheck="false"></label>
    <p id="socketio-model-default-help" class="muted">默认值须为与字段类型一致的标量 JSON。留空沿用模型。</p>
    <details class="socketio-model-advanced" ${advancedOverrides ? "open" : ""}>
      <summary>枚举、格式和 Mock</summary>
      <label class="wire-code">枚举（JSON数组）<textarea data-model-enum maxlength="262144" spellcheck="false">\n${esc(defaultText(field.enum))}</textarea></label>
      <label class="wire-code">Format<input data-model-format maxlength="128" placeholder="date" value="${esc(field.format)}" autocomplete="off" spellcheck="false"></label>
      <label class="wire-code">Mock 规则<input data-model-mock maxlength="8192" value="${esc(field["x-schema-mock"])}" autocomplete="off" spellcheck="false"></label>
      <p class="muted">留空沿用模型。</p>
      <button type="button" data-reset-model-advanced ${advancedOverrides ? "" : "disabled"}>恢复模型高级设置</button>
    </details>
    <p class="muted">修改只覆盖当前消息的字段。</p>
    <p class="field-error" role="alert" hidden></p>
    <footer><button type="button" data-reset-model-description ${Object.hasOwn(patch, "description") ? "" : "disabled"}>恢复模型说明</button><button type="button" data-reset-model-default ${Object.hasOwn(patch, "default") ? "" : "disabled"}>恢复模型默认值</button><button type="button" data-cancel-models>取消</button><button type="button" class="primary" data-confirm-models>确认</button></footer>`;
  const description = dialog.querySelector("[data-model-description]");
  const defaultValue = dialog.querySelector("[data-model-default]");
  const error = dialog.querySelector("[role=alert]");
  const advancedInputs = [
    dialog.querySelector("[data-model-enum]"),
    dialog.querySelector("[data-model-format]"),
    dialog.querySelector("[data-model-mock]"),
  ];
  const parse = (source) => {
    try {
      return JSON.parse(source);
    } catch {
      return undefined;
    }
  };
  const reset = (button, key, control, value) => {
    delete patch[key];
    control.defaultValue = value;
    control.value = value;
    button.disabled = true;
    error.hidden = true;
    control.focus({ preventScroll: true });
  };
  bindDialogCancel(dialog, opener);
  dialog.querySelector("[data-confirm-models]").onclick = () => {
    try {
      const next = { ...patch };
      if (description.value !== description.defaultValue)
        next.description = description.value;
      if (defaultValue.value !== defaultValue.defaultValue) {
        const source = defaultValue.value.trim();
        if (source) {
          const value = parse(source);
          if (!socketIODefaultMatchesType(value, field.type)) {
            defaultValue.focus({ preventScroll: true });
            throw Error("默认值须为与字段类型一致的标量 JSON。");
          }
          next.default = value;
        } else delete next.default;
      }
      for (const [index, input] of advancedInputs.entries()) {
        if (input.value === input.defaultValue) continue;
        const key = advancedKeys[index];
        const source = input.value.trim();
        if (!source) {
          delete next[key];
          continue;
        }
        if (key === "enum") {
          const values = parse(source);
          if (!socketIOEnumMatchesType(values, field.type)) {
            input.focus({ preventScroll: true });
            throw Error("枚举须为与字段类型一致的不重复标量数组。");
          }
          next.enum = values;
        } else if (key === "format") {
          if (!socketIOExampleFormat(source)) {
            input.focus({ preventScroll: true });
            throw Error("请输入有效的 Format 名称。");
          }
          next.format = source;
        } else next[key] = input.value;
      }
      apply(next);
    } catch (failure) {
      error.textContent = uiText(failure.message);
      error.hidden = false;
    }
  };
  dialog.querySelector("[data-reset-model-description]").onclick = (event) =>
    reset(
      event.currentTarget,
      "description",
      description,
      inherited.description ?? "",
    );
  dialog.querySelector("[data-reset-model-default]").onclick = (event) =>
    reset(
      event.currentTarget,
      "default",
      defaultValue,
      defaultText(inherited.default),
    );
  dialog.querySelector("[data-reset-model-advanced]").onclick = (event) => {
    for (const [index, input] of advancedInputs.entries()) {
      const key = advancedKeys[index];
      delete patch[key];
      const value =
        key === "enum" ? defaultText(inherited[key]) : (inherited[key] ?? "");
      input.defaultValue = value;
      input.value = value;
    }
    event.currentTarget.disabled = true;
    error.hidden = true;
    advancedInputs[0].focus({ preventScroll: true });
  };
  dialog.showModal();
  description.focus({ preventScroll: true });
}

import { uiHTML } from "./workbench-language.js";
import {
  schemaTypes as types,
  object,
  combinations,
  constraintFields,
  schemaRows,
  editSchemaNode,
  addSchemaProperty,
  removeSchemaProperty,
  addSchemaBranch,
  removeSchemaBranch,
  editSchemaReference,
} from "./schema-edit-model.js";
export {
  schemaTypes,
  schemaRows,
  editSchemaNode,
  addSchemaProperty,
  removeSchemaProperty,
  addSchemaBranch,
  removeSchemaBranch,
  editSchemaReference,
} from "./schema-edit-model.js";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function schemaEditor(schema) {
  const rows = schemaRows(schema);
  return (
    uiHTML(
      '<p class="notice">编辑对象、数组、组合分支及常见字段；原有约束保留。支持当前结构内的JSON Pointer引用；其他高级结构仍可用JSON编辑。取消不会修改接口。</p><div class="schema-error failed" role="status"></div><div class="schema-layout"><div class="schema-tree"><table><thead><tr><th>字段</th><th>类型</th><th>必填</th><th>说明</th><th>操作</th></tr></thead><tbody>',
    ) +
    rows
      .map((row, index) => {
        const node = row.schema,
          type = object(node)
            ? node.$ref
              ? "$ref"
              : Array.isArray(node.type)
                ? node.type.join(" | ")
                : node.type || "未指定"
            : String(node);
        const canEdit = object(node) && !node.$ref,
          canAdd = canEdit && (!node.type || node.type === "object");
        return (
          '<tr><td style="padding-left:' +
          Math.min(160, row.depth * 14) +
          'px">' +
          esc(row.name) +
          "</td><td>" +
          esc(type) +
          "</td><td>" +
          (row.required ? "是" : "否") +
          "</td><td>" +
          esc(node?.description || "") +
          "</td><td>" +
          (canEdit
            ? '<button type="button" data-schema-edit="' +
              index +
              '">编辑</button>'
            : "") +
          (object(node)
            ? '<button type="button" data-schema-reference-edit="' +
              index +
              '">引用</button>'
            : "") +
          (canAdd
            ? '<button type="button" data-schema-add="' +
              index +
              '">加字段</button>'
            : "") +
          (canEdit
            ? '<button type="button" data-schema-branch-add="' +
              index +
              '">组合</button>'
            : "") +
          (combinations.includes(row.path.at(-2))
            ? '<button type="button" data-schema-branch-remove="' +
              index +
              '">删分支</button>'
            : "") +
          (row.path.at(-2) === "properties"
            ? '<button type="button" data-schema-remove="' +
              index +
              '">删除</button>'
            : "") +
          "</td></tr>"
        );
      })
      .join("") +
    '</tbody></table></div><div class="schema-fields"></div></div>'
  );
}
export function bindSchemaEditor(container, schema) {
  let draft = structuredClone(schema),
    editing = null;
  const report = (fn) => {
    try {
      fn();
      container.querySelector(".schema-error").textContent = "";
    } catch (error) {
      container.querySelector(".schema-error").textContent = error.message;
    }
  };
  const readPending = () => {
    if (!editing) return draft;
    if (editing.reference)
      return editSchemaReference(
        draft,
        editing.path,
        container.querySelector("[data-schema-reference]").value,
      );
    if (editing.branch)
      return addSchemaBranch(
        draft,
        editing.path,
        container.querySelector("[data-schema-combination]").value,
        container.querySelector("[data-schema-branch-type]").value,
      );
    if (editing.add)
      return addSchemaProperty(
        draft,
        editing.path,
        container.querySelector("[data-schema-name]").value,
      );
    else
      return editSchemaNode(draft, editing.path, {
        name: container.querySelector("[data-schema-name]").value,
        type: container.querySelector("[data-schema-type]").value,
        description: container.querySelector("[data-schema-description]").value,
        example: container.querySelector("[data-schema-example]").value,
        required: container.querySelector("[data-schema-required]").checked,
        constraints: Object.fromEntries(
          [...container.querySelectorAll("[data-schema-constraint]")]
            .filter((input) => input.value !== input.defaultValue)
            .map((input) => [input.dataset.schemaConstraint, input.value]),
        ),
      });
  };
  const commit = () => {
    draft = readPending();
    editing = null;
  };
  const show = (row, add) => {
    if (editing) throw Error("请先应用或放弃当前字段编辑");
    editing = { path: row.path, add };
    const node = row.schema;
    container.querySelector(".schema-fields").innerHTML =
      '<div class="schema-field-content"><h4>' +
      (add ? "添加字段" : "编辑字段") +
      uiHTML('</h4><label>字段名称</label><input data-schema-name value="') +
      esc(add ? "" : row.name) +
      '" ' +
      (!add && row.path.at(-2) !== "properties" ? "disabled" : "") +
      ">" +
      (add
        ? ""
        : uiHTML(
            '<label>类型</label><select data-schema-type><option value="">保持现有类型</option>',
          ) +
          types
            .map(
              (type) =>
                "<option " +
                (node.type === type ? "selected" : "") +
                ">" +
                type +
                "</option>",
            )
            .join("") +
          '</select><label><input type="checkbox" data-schema-required ' +
          (row.required ? "checked" : "") +
          " " +
          (row.path.at(-2) !== "properties" ? "disabled" : "") +
          uiHTML(
            '>必填</label><label>说明</label><input data-schema-description value="',
          ) +
          esc(node.description || "") +
          uiHTML(
            '"><label>示例（JSON；留空清除）</label><textarea data-schema-example>',
          ) +
          esc(
            Object.hasOwn(node, "example") ? JSON.stringify(node.example) : "",
          ) +
          uiHTML(
            '</textarea><details class="schema-constraints"><summary>范围、格式与枚举</summary><p class="muted">留空清除；未显示的高级约束保持不变。正则仅保存，不在编辑器中执行。</p><div class="schema-constraint-grid">',
          ) +
          Object.entries(constraintFields)
            .map(
              ([key, label]) =>
                "<div><label>" +
                label +
                '</label><input data-schema-constraint="' +
                key +
                '" value="' +
                esc(
                  Object.hasOwn(node, key)
                    ? key === "enum"
                      ? JSON.stringify(node[key])
                      : String(node[key])
                    : "",
                ) +
                '"></div>',
            )
            .join("") +
          "</div></details>") +
      uiHTML(
        '</div><div class="schema-field-actions"><button type="button" data-schema-apply>应用字段</button><button type="button" data-schema-cancel>放弃字段编辑</button></div>',
      );
    container.querySelector("[data-schema-apply]").onclick = () =>
      report(() => {
        commit();
        render();
      });
    container.querySelector("[data-schema-cancel]").onclick = () => {
      editing = null;
      render();
    };
    container.querySelector("[data-schema-name]").focus();
  };
  const showBranch = (row) => {
    if (editing) throw Error("请先应用或放弃当前字段编辑");
    editing = { path: row.path, branch: true };
    container.querySelector(".schema-fields").innerHTML =
      uiHTML(
        '<div class="schema-field-content"><h4>添加组合分支</h4><p class="notice">保留当前节点的其他约束。allOf须全部满足；anyOf至少满足一个；oneOf恰好满足一个。新分支追加在末尾。</p><label for="schema-combination">组合规则</label><select id="schema-combination" data-schema-combination><option value="allOf">allOf · 全部满足</option><option value="anyOf">anyOf · 至少一个</option><option value="oneOf">oneOf · 恰好一个</option></select><label for="schema-branch-type">分支类型</label><select id="schema-branch-type" data-schema-branch-type>',
      ) +
      types.map((type) => "<option>" + type + "</option>").join("") +
      uiHTML(
        '</select></div><div class="schema-field-actions"><button type="button" data-schema-apply>添加分支</button><button type="button" data-schema-cancel>放弃分支编辑</button></div>',
      );
    container.querySelector("[data-schema-apply]").onclick = () =>
      report(() => {
        commit();
        render();
      });
    container.querySelector("[data-schema-cancel]").onclick = () => {
      editing = null;
      render();
    };
    container.querySelector("[data-schema-combination]").focus();
  };
  const showReference = (row) => {
    if (editing) throw Error("请先应用或放弃当前字段编辑");
    editing = { path: row.path, reference: true };
    container.querySelector(".schema-fields").innerHTML =
      uiHTML(
        '<div class="schema-field-content"><h4>编辑本地引用</h4><p class="notice">仅引用当前结构中的Schema，例如 #/$defs/User。不会联网加载；其他字段和约束保持，留空解除引用。递归结构生成示例时仍需有限example。</p><label>JSON Pointer</label><input data-schema-reference value="',
      ) +
      esc(row.schema.$ref || "") +
      uiHTML(
        '"></div><div class="schema-field-actions"><button type="button" data-schema-apply>应用引用</button><button type="button" data-schema-cancel>放弃引用编辑</button></div>',
      );
    container.querySelector("[data-schema-apply]").onclick = () =>
      report(() => {
        commit();
        render();
      });
    container.querySelector("[data-schema-cancel]").onclick = () => {
      editing = null;
      render();
    };
    container.querySelector("[data-schema-reference]").focus();
  };
  const render = () => {
    container.innerHTML = schemaEditor(draft);
    const rows = schemaRows(draft);
    for (const button of container.querySelectorAll("[data-schema-branch-add]"))
      button.onclick = () =>
        report(() => showBranch(rows[Number(button.dataset.schemaBranchAdd)]));
    for (const button of container.querySelectorAll(
      "[data-schema-branch-remove]",
    ))
      button.onclick = () =>
        report(() => {
          if (editing) throw Error("请先应用或放弃当前字段编辑");
          draft = removeSchemaBranch(
            draft,
            rows[Number(button.dataset.schemaBranchRemove)].path,
          );
          render();
        });
    for (const button of container.querySelectorAll(
      "[data-schema-reference-edit]",
    ))
      button.onclick = () =>
        report(() =>
          showReference(rows[Number(button.dataset.schemaReferenceEdit)]),
        );
    for (const button of container.querySelectorAll("[data-schema-edit]"))
      button.onclick = () =>
        report(() => show(rows[Number(button.dataset.schemaEdit)], false));
    for (const button of container.querySelectorAll("[data-schema-add]"))
      button.onclick = () =>
        report(() => show(rows[Number(button.dataset.schemaAdd)], true));
    for (const button of container.querySelectorAll("[data-schema-remove]"))
      button.onclick = () =>
        report(() => {
          if (editing) throw Error("请先应用或放弃当前字段编辑");
          draft = removeSchemaProperty(
            draft,
            rows[Number(button.dataset.schemaRemove)].path,
          );
          render();
        });
  };
  render();
  return () => {
    const next = readPending();
    schemaRows(next);
    return structuredClone(next);
  };
}

function responseMetadata(responses, index, fields) {
  if (
    !Array.isArray(responses) ||
    !Number.isInteger(index) ||
    index < -1 ||
    index >= responses.length ||
    (index >= 0 && !object(responses[index]))
  )
    throw Error("响应索引无效");
  const status = String(fields.status).trim();
  if (!/^(default|[1-5](?:[0-9]{2}|XX))$/.test(status))
    throw Error("响应状态须为100至599、1XX至5XX或default");
  if (
    responses.some((item, i) => i !== index && String(item?.status) === status)
  )
    throw Error("此响应状态已存在，请编辑已有响应");
  if (index === -1 && responses.length >= 100)
    throw Error("可视响应定义最多100项");
  const description = String(fields.description || "");
  if (description.length > 8192) throw Error("响应说明最多8192字符");
  return { status, description };
}

export function editResponseDefinition(responses, index, fields) {
  const { status, description } = responseMetadata(responses, index, fields);
  const mediaType = String(fields.mediaType).trim();
  if (!/^[a-zA-Z0-9!#$&^_.+*-]+\/[a-zA-Z0-9!#$&^_.+*-]+$/.test(mediaType))
    throw Error("Content-Type须为不含参数的类型/子类型");
  schemaRows(fields.schema);
  const next = structuredClone(responses),
    item = index < 0 ? {} : next[index];
  if (item.content !== undefined && !object(item.content))
    throw Error("响应content格式无效，请先用JSON修正");
  if (
    fields.sourceMediaType !== undefined &&
    fields.sourceMediaType !== mediaType &&
    Object.keys(item.content || {}).some(
      (type) => type.toLowerCase() === mediaType.toLowerCase(),
    )
  )
    throw Error("Content-Type 已存在，请切换到该类型后直接编辑");
  if (
    item.content?.[mediaType] !== undefined &&
    !object(item.content[mediaType])
  )
    throw Error("响应媒体定义格式无效，请先用JSON修正");
  item.status = status;
  item.description = description;
  item.content = {
    ...item.content,
    [mediaType]: {
      ...item.content?.[mediaType],
      schema: structuredClone(fields.schema),
    },
  };
  if (index < 0) next.push(item);
  return next;
}

export function editRequestResponseDefinition(request, index, fields) {
  return responseUpdate(
    request,
    index,
    editResponseDefinition(request.responses || [], index, fields),
  );
}

export function editRequestResponseSettings(request, index, fields) {
  const original = request.responses || [];
  if (index < 0) throw Error("请先选择响应");
  const metadata = responseMetadata(original, index, fields);
  const responses = original.map((item, i) =>
    i === index ? { ...item, ...metadata } : item,
  );
  return responseUpdate(request, index, responses);
}

function responseUpdate(request, index, responses) {
  const oldStatus = request.responses?.[index]?.status;
  const status = responses[index < 0 ? responses.length - 1 : index].status;
  const update = { responses };
  if (
    request.openapiExampleBindingsVersion !== 1 ||
    index < 0 ||
    String(oldStatus) === status
  )
    return update;
  const sources = request.openapiExampleSources || [];
  if (
    sources.some((source) => String(source.status) === String(oldStatus)) &&
    !/^[1-5]\d\d$/.test(status)
  )
    throw Error("含绑定示例的响应只能改为具体状态码，请先处理这些示例");
  const move = (source) =>
    source && String(source.status) === String(oldStatus)
      ? { ...source, status }
      : source;
  update.openapiExampleSources = sources.map(move);
  update.examples = (request.examples || []).map((example) => {
    if (String(example.openapiExampleSource?.status) !== String(oldStatus))
      return example;
    return {
      ...example,
      openapiExampleSource: move(example.openapiExampleSource),
      ...(String(example.status) === String(oldStatus)
        ? { status: Number(status) }
        : {}),
    };
  });
  return update;
}

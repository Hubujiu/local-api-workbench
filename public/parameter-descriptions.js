import { uiHTML } from "./workbench-language.js";
import { validateParameterDescriptions } from "./parameter-description-model.js";
export {
  descriptionRecord,
  descriptionList,
  validateParameterDescriptions,
} from "./parameter-description-model.js";
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function parameterDescriptionsPanel(project) {
  const rows = validateParameterDescriptions(
    project.settings?.parameterDescriptions || [],
  );
  return (
    uiHTML(
      '<section class="card parameter-descriptions"><p>只复用参数说明，不覆盖参数名、类型、值或必填状态。在参数“定义”窗口中明确选择后才应用；修改库不会回写已采用的说明。</p><div class="toolbar"><button id="new-parameter-description" class="primary">新增说明</button><button data-edit-resource="parameterDescriptions">JSON 高级编辑</button></div><table><thead><tr><th>参数名</th><th>说明</th><th>操作</th></tr></thead><tbody>',
    ) +
    rows
      .map(
        (entry, index) =>
          "<tr><td>" +
          esc(entry.key) +
          "</td><td>" +
          esc(entry.description) +
          '</td><td><button data-edit-parameter-description="' +
          index +
          '">编辑</button><button data-delete-parameter-description="' +
          index +
          '">删除</button></td></tr>',
      )
      .join("") +
    "</tbody></table></section>"
  );
}
export function parameterDescriptionChoices(rows, key) {
  return (
    uiHTML(
      '<label>从参数说明库采用（只填入说明）</label><div class="row"><select id="description-choice" aria-label="参数说明库条目"><option value="">请选择</option>',
    ) +
    validateParameterDescriptions(rows)
      .map((entry, index) => ({ entry, index }))
      .sort((a, b) => Number(b.entry.key === key) - Number(a.entry.key === key))
      .map(
        ({ entry, index }) =>
          '<option value="' +
          index +
          '">' +
          esc(entry.key) +
          " · " +
          esc(entry.description.slice(0, 120)) +
          "</option>",
      )
      .join("") +
    uiHTML(
      '</select><button id="apply-parameter-description" type="button">采用所选说明</button></div>',
    )
  );
}

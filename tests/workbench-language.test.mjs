import assert from "node:assert/strict";
import test from "node:test";
import {
  applyWorkbenchLanguage,
  uiHTML,
  uiText,
} from "../public/workbench-language.js";
import { normalizeWorkbenchPreference } from "../public/workbench-storage.js";

test("interface language translates only UI literals and never rewrites an option's model value or template data", () => {
  const document = { documentElement: {} };
  const value = "保存";
  const render = () =>
    uiHTML`<button aria-label="编辑" data-action="编辑">编辑 ${value}</button><textarea>保存</textarea><pre><code>保存</code>保存</pre><select><option>保存</option><option value="保存">保存</option></select>`;
  applyWorkbenchLanguage("en", document);
  try {
    assert.equal(document.documentElement.lang, "en");
    assert.equal(uiText("保存"), "Save");
    assert.equal(
      render(),
      '<button aria-label="Edit" data-action="编辑">Edit 保存</button><textarea>保存</textarea><pre><code>保存</code>保存</pre><select><option>保存</option><option value="保存">Save</option></select>',
    );
    assert.equal(
      normalizeWorkbenchPreference("workbench-language", "en"),
      "en",
    );
    assert.equal(
      normalizeWorkbenchPreference("workbench-language", "unsupported"),
      undefined,
    );
  } finally {
    applyWorkbenchLanguage("unsupported", document);
  }
  assert.equal(document.documentElement.lang, "zh-CN");
  assert.match(render(), /aria-label="编辑" data-action="编辑">编辑 保存/);
});

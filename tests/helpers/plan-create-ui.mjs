import assert from "node:assert/strict";

export async function preparePlanDraft(
  page,
  name,
  { sourceName, addStep = true } = {},
) {
  await page.locator("#new-plan").click();
  const input = page.locator("#plan-name");
  assert.equal(await input.inputValue(), "");
  assert.equal(await page.locator("#run-plan").count(), 0);
  await input.fill(name);
  if (!addStep) return;
  const picker = page.locator("#plan-step-picker");
  await picker.locator("summary").click();
  const entries = picker.locator(".plan-picker-option");
  const row = sourceName
    ? entries.filter({ hasText: sourceName }).first()
    : entries.first();
  await row.locator("input").check();
  await page.locator("#add-step").click();
  await page.locator('[data-step-edit="0"]').waitFor();
  assert.equal(await page.locator("#run-plan").count(), 0);
}

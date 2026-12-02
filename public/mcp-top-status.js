import { uiHTML, uiText } from "./workbench-language.js";
import { mcpTopStatus } from "./mcp-activity-model.js";
export { isMCPActivityReceipt, mcpTopStatus } from "./mcp-activity-model.js";
export function mcpTopStatusButton(config, unavailable) {
  const { kind, text } = mcpTopStatus(config, unavailable);
  return uiHTML`<button type="button" id="mcp-status" data-page="settings" data-settings-target="settings-mcp" data-mcp-state="${kind}" title="打开 MCP 连接设置"><span id="mcp-top-status-text">${uiText(text)}</span></button><span id="mcp-top-announcer" role="status" aria-live="polite" aria-atomic="true"></span>`;
}

export function updateMCPTopStatus(button, config, unavailable) {
  if (!button) return;
  const { kind, text } = mcpTopStatus(config, unavailable);
  if (button.dataset.mcpState !== kind) button.dataset.mcpState = kind;
  const label = button.querySelector("#mcp-top-status-text");
  if (label && label.textContent !== uiText(text)) {
    label.textContent = uiText(text);
    const announcer = button.parentElement?.querySelector("#mcp-top-announcer");
    if (announcer) announcer.textContent = uiText(text);
  }
}

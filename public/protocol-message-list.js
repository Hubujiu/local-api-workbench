import { uiHTML, uiText } from "./workbench-language.js";
import { icon } from "./icons.js";

export function protocolMessageListHTML(tab, esc, disabled) {
  const locked = disabled ? "disabled" : "";
  const add = uiText(tab.type === "grpc" ? "＋ 参数" : "＋ 新增");
  return uiHTML`<aside class="protocol-message-list" aria-label="消息列表">
    <div class="protocol-message-rows">${tab.messages
      .map((message, index) => {
        const active = index === tab.messageIndex;
        const name = esc(message.name);
        const remove = esc(uiText("删除消息 {name}", { name: message.name }));
        return `<div class="protocol-message-row">
        <button type="button" class="ghost ${active ? "active" : ""}" data-protocol-message="${index}" aria-pressed="${active}" title="${name}" ${locked}>${name}</button>
        ${tab.messages.length > 1 ? `<button type="button" class="ghost protocol-message-remove" data-protocol-message-remove="${index}" aria-label="${remove}" title="${remove}" ${locked}>${icon("close")}</button>` : ""}
      </div>`;
      })
      .join("")}</div>
    <button type="button" id="${tab.type}-add-message" data-protocol-message-add ${disabled || tab.messages.length >= 100 ? "disabled" : ""}>${add}</button>
  </aside>`;
}

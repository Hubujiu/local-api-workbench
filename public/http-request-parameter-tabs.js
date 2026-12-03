import { uiHTML, uiText } from "./workbench-language.js";
import { requestParameterItems } from "./http-request-tab-model.js";
export { namedFormRows } from "./http-request-tab-model.js";

export function requestParameterTabs(request, active, pathLinked = false) {
  return uiHTML`<div class="param-tabs" role="group" aria-label="请求参数">${requestParameterItems(
    request,
    pathLinked,
    uiText,
  )
    .map(({ key, label }) => {
      const selected = active === key;
      return `<button type="button" data-param="${key}" class="${selected ? "active" : ""}" aria-pressed="${selected}">${label}</button>`;
    })
    .join("")}</div>`;
}

export function revealParameterTab(strip, button) {
  const edges = strip.getBoundingClientRect();
  const target = button.getBoundingClientRect();
  if (target.left < edges.left) strip.scrollLeft += target.left - edges.left;
  else if (target.right > edges.right)
    strip.scrollLeft += target.right - edges.right;
}

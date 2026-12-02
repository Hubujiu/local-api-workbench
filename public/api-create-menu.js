import { uiHTML, uiText } from "./workbench-language.js";
import { icon } from "./icons.js";

const item = (label, mark, attributes) =>
  `<button type="button" class="api-create-tile" ${attributes}><span aria-hidden="true">${icon(mark)}</span>${uiText(label)}</button>`;

export function apiCreateMenu() {
  return uiHTML`<details class="tree-create">
    <summary class="new-item" aria-controls="api-create-menu" aria-expanded="false">＋ 新建</summary>
    <section id="api-create-menu" popover aria-label="新建或导入项目内容">
      <div class="api-create-scroll">
      <h2>新建</h2>
      <div class="api-create-grid">
        ${item("HTTP", "protocol-http", 'id="new-request"')}
        ${item("Event Stream Request", "protocol-sse", 'data-tree-protocol="sse"')}
        ${item("WebSocket", "protocol-ws", 'data-tree-protocol="websocket"')}
        ${item("Socket.IO", "protocol-socketio", 'data-tree-protocol="socketio"')}
        ${item("gRPC", "protocol-grpc", 'id="new-grpc-request" aria-haspopup="dialog"')}
        ${item("GraphQL", "protocol-graphql", 'id="new-graphql-request"')}
        ${item("TCP客户端", "protocol-tcp", 'data-tree-protocol="tcp"')}
        ${item("Markdown", "protocol-markdown", 'id="new-tree-document"')}
        ${item("目录", "folder-add", 'id="new-folder"')}
      </div>
      <h2>导入</h2>
      <div class="api-create-grid">
        ${item("cURL导入", "import-curl", 'data-tree-import="curl" aria-haspopup="dialog"')}
        ${item("粘贴接口/文本", "import-paste", 'data-tree-import="paste"')}
        ${item("其他文件导入", "import-file", 'data-tree-import="file"')}
      </div>
      </div>
    </section>
  </details>`;
}

export function bindApiCreateMenu(root, plus, tabPlus) {
  const summary = root?.querySelector("summary");
  const panel = root?.querySelector("#api-create-menu");
  if (!summary || !panel || !plus) return;
  let opener;
  const shown = () => panel.matches(":popover-open");
  const position = () => {
    const anchor = opener.getBoundingClientRect();
    const sidebar = root.closest(".sidebar").getBoundingClientRect();
    const width = panel.offsetWidth;
    const center = anchor.left + anchor.width / 2;
    const toolbar =
      opener !== summary && !opener.hasAttribute("data-folder-create");
    const preferredX = toolbar ? center - width / 2 : sidebar.right - 3;
    const x = Math.max(
      12,
      Math.min(preferredX, window.innerWidth - width - 12),
    );
    const y = toolbar
      ? anchor.bottom + 12
      : Math.max(
          12,
          Math.min(
            anchor.top + (anchor.height - panel.offsetHeight) / 2,
            window.innerHeight - panel.offsetHeight - 12,
          ),
        );
    panel.style.setProperty("--api-create-x", x + "px");
    panel.style.setProperty("--api-create-y", y + "px");
    panel.style.setProperty("--api-create-pointer", center - x + "px");
  };
  const dismiss = (focus) => {
    if (shown()) panel.hidePopover();
    if (focus && opener?.isConnected) opener.focus({ preventScroll: true });
  };
  const toggle = (trigger, event) => {
    event.preventDefault();
    if (shown()) {
      if (opener === trigger) return dismiss(true);
      dismiss(false);
    }
    opener = trigger;
    panel.dataset.folder = trigger.dataset.folderCreate || "";
    panel.dataset.anchor =
      trigger === summary || trigger.hasAttribute("data-folder-create")
        ? "summary"
        : "plus";
    panel.style.removeProperty("--api-create-y");
    root.open = true;
    panel.showPopover({ source: trigger });
    position();
    panel.querySelector("button")?.focus({ preventScroll: true });
  };
  for (const trigger of [plus, summary, tabPlus].filter(Boolean))
    trigger.addEventListener("click", (event) => toggle(trigger, event));
  root.closest(".sidebar").addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-folder-create]");
    if (trigger) toggle(trigger, event);
  });
  panel.addEventListener("beforetoggle", (event) => {
    const opening = event.newState === "open";
    opener?.setAttribute("aria-expanded", String(opening));
    if (!opening) root.open = false;
  });
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      dismiss(true);
    } else if (
      (event.ctrlKey || event.metaKey) &&
      ["s", "Enter"].includes(event.key)
    ) {
      event.preventDefault();
      event.stopPropagation();
    }
  });
  panel.addEventListener(
    "click",
    (event) => {
      if (event.target.closest(".api-create-tile")) dismiss(true);
    },
    true,
  );
}

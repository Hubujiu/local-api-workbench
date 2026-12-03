import { snapshotInterfaceForPlan } from "./plan-snapshots.js";
const control = (node) => ["repeat", "if"].includes(node?.type);
const forbidden = new Set(["__proto__", "constructor", "prototype"]);
function inspect(steps) {
  const ids = new Set();
  const walk = (nodes, depth) => {
    if (!Array.isArray(nodes) || nodes.length > 200)
      throw Error("每层计划步骤最多200项");
    for (const node of nodes) {
      if (!node || typeof node !== "object" || Array.isArray(node))
        throw Error("计划步骤须为对象");
      if (node.id !== undefined) {
        if (
          typeof node.id !== "string" ||
          !node.id ||
          node.id.length > 200 ||
          !node.id.isWellFormed() ||
          forbidden.has(node.id) ||
          ids.has(node.id)
        )
          throw Error("计划步骤ID无效或重复");
        ids.add(node.id);
      }
      if (control(node)) {
        if (depth >= 4) throw Error("条件/循环组嵌套最多4层");
        if (!Array.isArray(node.steps) || !node.steps.length)
          throw Error("条件/循环组至少保留一个子步骤");
        walk(node.steps, depth + 1);
      }
    }
  };
  walk(steps, 0);
  return ids;
}
function children(plan, path) {
  if (!Array.isArray(path)) throw Error("步骤路径无效");
  let nodes = plan.steps;
  for (const index of path) {
    if (
      !Number.isSafeInteger(index) ||
      index < 0 ||
      index >= nodes.length ||
      !control(nodes[index])
    )
      throw Error("步骤路径已变化，请重新打开编辑器");
    nodes = nodes[index].steps;
  }
  return nodes;
}
/** Produce an isolated draft only. Server preview and final save remain authoritative. */
export function changePlanStructure(
  plan,
  change,
  generateId = () => crypto.randomUUID(),
  clone = structuredClone,
) {
  const candidate = clone(plan),
    ids = inspect(candidate.steps);
  const target = children(candidate, change.parentPath ?? []);
  if (change.action === "add") {
    const kind = change.kind ?? "http";
    if (!["http", "repeat", "if"].includes(kind)) throw Error("未知步骤类型");
    if (
      !change.request ||
      change.request.deletedAt ||
      typeof change.request.url !== "string" ||
      !change.request.url.trim()
    )
      throw Error("请选择已有且URL非空的接口作为快照");
    const allocate = () => {
      const id = generateId();
      if (
        typeof id !== "string" ||
        !id ||
        id.length > 200 ||
        !id.isWellFormed() ||
        forbidden.has(id) ||
        ids.has(id)
      )
        throw Error("新步骤ID无效或重复");
      ids.add(id);
      return id;
    };
    const leaf = {
      id: allocate(),
      request: snapshotInterfaceForPlan(change.request, clone),
    };
    target.push(
      kind === "http"
        ? leaf
        : {
            id: allocate(),
            type: kind,
            name: kind === "repeat" ? "循环组" : "条件组",
            ...(kind === "repeat"
              ? { count: 1 }
              : {
                  condition: {
                    op: "eq",
                    left: { literal: true },
                    right: { literal: true },
                  },
                }),
            steps: [leaf],
          },
    );
  } else {
    const index = change.index;
    if (!Number.isSafeInteger(index) || index < 0 || index >= target.length)
      throw Error("步骤位置已变化，请重新打开编辑器");
    if (change.action === "remove") {
      if ((change.parentPath ?? []).length && target.length === 1)
        throw Error("条件/循环组至少保留一个子步骤；可在父层移除整个组");
      target.splice(index, 1);
    } else if (["up", "down"].includes(change.action)) {
      const next = index + (change.action === "up" ? -1 : 1);
      if (next >= 0 && next < target.length)
        [target[index], target[next]] = [target[next], target[index]];
    } else throw Error("未知结构操作");
  }
  inspect(candidate.steps);
  return candidate;
}

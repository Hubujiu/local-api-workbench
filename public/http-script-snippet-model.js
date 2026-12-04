const shared = [
  [
    "local-set",
    "设置当前请求变量",
    'pm.variables.set("exampleKey", "exampleValue");',
  ],
  [
    "local-get",
    "读取可用变量（优先当前请求）",
    '{ const exampleValue = pm.variables.get("exampleKey"); /* 在此使用值 */ }',
  ],
  [
    "environment-get",
    "读取环境变量",
    '{ const exampleValue = pm.environment.get("exampleKey"); /* 在此使用值 */ }',
  ],
];
const afterOnly = [
  [
    "status-ok",
    "断言响应状态码为 200",
    'pm.test("状态码为 200", () => pm.expect(pm.response.code).to.equal(200));',
  ],
];

export function httpScriptSnippets(stage) {
  if (stage !== "before" && stage !== "after") return [];
  return (stage === "after" ? shared.concat(afterOnly) : shared).map(
    ([id, label, code]) => ({ id, label, code }),
  );
}

export function scriptSnippetInsertion(source, selectionEnd, code) {
  const nextBreak = /\r?\n/u.exec(source.slice(selectionEnd));
  const lineEnd = nextBreak ? selectionEnd + nextBreak.index : source.length;
  const newline = nextBreak?.[0] ?? /\r?\n/u.exec(source)?.[0] ?? "\n";
  return {
    start: lineEnd,
    end: lineEnd,
    replacement: source.length ? newline + code : code,
  };
}

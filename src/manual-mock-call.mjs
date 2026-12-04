const names = new Set(
  "boolean bool natural integer int float character char string str date time datetime now image img color hex rgb rgba hsl paragraph cparagraph sentence csentence word cword title ctitle first last name cfirst clast cname url protocol domain tld email ip region province city county zip capitalize upper lower pick d4 d6 d8 d12 d20 d100 guid uuid id".split(
    " ",
  ),
);
export function parseManualMockCall(token) {
  const match = /^@([a-z][a-z0-9]*)(?:\(([^()\r\n]{0,512})\))?$/i.exec(token);
  const name = match?.[1].toLowerCase();
  if (!names.has(name)) return null;
  const source = match[2]?.trim();
  let args = [];
  if (source) {
    try {
      args = JSON.parse("[" + source + "]");
    } catch {
      const words = source.split(",").map((x) => x.trim());
      if (!words.every((x) => /^[-\w .:#/]{1,128}$/.test(x))) return null;
      args = words.map((x) => (/^[+-]?\d+(?:\.\d+)?$/.test(x) ? Number(x) : x));
    }
  }
  if (
    args.length > 8 ||
    args.some(
      (x) =>
        !(
          (typeof x === "string" && x.length <= 256) ||
          typeof x === "boolean" ||
          (typeof x === "number" && Number.isSafeInteger(x))
        ),
    )
  )
    return null;
  return { name, args };
}

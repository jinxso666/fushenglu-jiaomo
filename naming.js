// Preset names are opaque except for a recognizable version or copy number.
// Preserve the spelling, spaces, separator, prefix and suffix of the original.
const lower = (s) => String(s).toLowerCase();
const dateLike = (parts) => {
  if (parts.length !== 3) return false;
  const [y, m, d] = parts.map(Number);
  return ((y >= 1900 && y <= 2199) || (y >= 20 && y <= 99)) && m >= 1 && m <= 12 && d >= 1 && d <= 31;
};
export function splitVersion(name) {
  const candidates = [...name.matchAll(/\d+(?:\.\d+){1,5}/g)];
  for (const match of candidates.reverse()) {
    const start = match.index,
      end = start + match[0].length;
    const before = name.slice(0, start),
      after = name.slice(end);
    if (/[\d.]$/.test(before) || /^[\d.]/.test(after)) continue;
    const parts = match[0].split('.');
    if (parts.some((n) => n.length > 6)) continue;
    // Standalone model versions are part of the name, e.g. Gemini 2.5 Pro.
    const marked = /(?:^|[^a-z0-9])(?:v(?:er(?:sion)?)?|版本)\s*$/i.test(before);
    if (!marked && dateLike(parts)) continue;
    if (
      !marked &&
      parts.length === 2 &&
      /(?:gemini|gpt|claude|qwen|llama|deepseek|mistral|grok|sonnet|opus|haiku)[\s_-]*$/i.test(before)
    )
      continue;
    // Do not modify dotted numbers embedded in an unmarked ASCII word.
    if (!marked && /[a-z]$/i.test(before)) continue;
    return { before, after, parts };
  }
  return null;
}
function format(parts, widths) {
  return parts.map((n, i) => String(n).padStart(widths[i] || 1, '0')).join('.');
}
export function nameSuggestions(base, occupied = []) {
  base = String(base || '新预设').trim() || '新预设';
  const used = new Set([base, ...occupied].map(lower));
  const version = splitVersion(base);
  if (version) {
    const { before, after, parts } = version,
      nums = parts.map(Number),
      widths = parts.map((n) => (n.startsWith('0') ? n.length : 1));
    const family = occupied
      .map((n) => splitVersion(String(n)))
      .filter((v) => v && lower(v.before) === lower(before) && lower(v.after) === lower(after))
      .map((v) => v.parts.map(Number));
    const choices = [];
    for (let level = nums.length - 1; level >= 0; level--) {
      // Within this branch, follow the latest occupied version.  Moving up
      // one level is an explicit alternative and retains the established scale.
      const len = level === nums.length - 1 ? nums.length : Math.max(Math.min(3, nums.length), level + 1);
      const ext = Array.from({ length: len }, (_, i) => nums[i] || 0);
      const max = Math.max(
        nums[level],
        ...family
          .filter((v) => v.length > level && nums.slice(0, level).every((n, i) => v[i] === n))
          .map((v) => v[level]),
      );
      ext[level] = max + 1;
      for (let i = level + 1; i < ext.length; i++) ext[i] = 0;
      let label = format(ext, widths),
        name = before + label + after;
      while (used.has(lower(name))) {
        ext[level]++;
        label = format(ext, widths);
        name = before + label + after;
      }
      if (!choices.some((c) => c.name === name)) choices.push({ name, label });
    }
    return choices;
  }
  // Avoid stacking suffixes like "预设 (2) (2)".
  const copy = base.match(/^(.*?)([ _-]?)[(（](\d+)[)）]$/);
  const stem = copy ? copy[1] : base,
    sep = copy ? copy[2] : ' ';
  const left = copy && base.includes('（') ? '（' : '(',
    right = left === '（' ? '）' : ')';
  let n = copy ? Number(copy[3]) + 1 : 2,
    name;
  if (!Number.isSafeInteger(n) || n > 1e9) n = 2;
  for (const item of occupied) {
    const c = String(item).match(/^(.*?)([ _-]?)[(（](\d+)[)）]$/);
    if (c && lower(c[1]) === lower(stem) && c[2] === sep && Number(c[3]) < 1e9)
      n = Math.max(n, Number(c[3]) + 1);
  }
  do {
    name = stem + sep + left + n++ + right;
  } while (used.has(lower(name)));
  return [{ name, label: name }];
}
export function validName(name) {
  return (
    !!name &&
    !/[\\/:*?"<>|\x00-\x1f]|[. ]$/.test(name) &&
    !(name in Object.prototype) &&
    !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(name) &&
    new TextEncoder().encode(name).length <= 220
  );
}

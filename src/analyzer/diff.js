// Line diff (LCS) and unified patch output, used by "Apply all fixes" and the Compare page.

export function lineDiff(before, after) {
  const a = before.split('\n');
  const b = after.split('\n');
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', text: a[i], a: i + 1, b: j + 1 });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'del', text: a[i], a: i + 1 });
      i += 1;
    } else {
      out.push({ type: 'add', text: b[j], b: j + 1 });
      j += 1;
    }
  }
  while (i < n) out.push({ type: 'del', text: a[i], a: (i += 1) });
  while (j < m) out.push({ type: 'add', text: b[j], b: (j += 1) });
  return out;
}

/** A unified diff (git apply compatible) with 3 lines of context. */
export function unifiedPatch(before, after, filename = 'snippet.js') {
  const rows = lineDiff(before, after);
  const changes = rows.map((r, k) => (r.type !== 'same' ? k : -1)).filter((k) => k >= 0);
  if (!changes.length) return '';
  const hunks = [];
  let start = Math.max(0, changes[0] - 3);
  let end = Math.min(rows.length - 1, changes[0] + 3);
  for (const k of changes.slice(1)) {
    if (k - 3 <= end + 1) end = Math.min(rows.length - 1, k + 3);
    else {
      hunks.push([start, end]);
      start = Math.max(0, k - 3);
      end = Math.min(rows.length - 1, k + 3);
    }
  }
  hunks.push([start, end]);

  const lines = [`--- a/${filename}`, `+++ b/${filename}`];
  for (const [s, e] of hunks) {
    const slice = rows.slice(s, e + 1);
    const aStart = slice.find((r) => r.a)?.a ?? 1;
    const bStart = slice.find((r) => r.b)?.b ?? 1;
    const aLen = slice.filter((r) => r.type !== 'add').length;
    const bLen = slice.filter((r) => r.type !== 'del').length;
    lines.push(`@@ -${aStart},${aLen} +${bStart},${bLen} @@`);
    for (const r of slice) lines.push(`${r.type === 'same' ? ' ' : r.type === 'add' ? '+' : '-'}${r.text}`);
  }
  return `${lines.join('\n')}\n`;
}

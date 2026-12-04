// Python analysis: lightweight line-based checks for the classic beginner bugs.
// It does not execute or fully parse the code; each rule is a focused pattern with
// a clear explanation, and fixes are only offered where the change is safe and local.

import { lineStarts, makeFinding } from './common.js';

const BUILTINS = 'list|dict|str|int|float|set|tuple|id|type|input|len|max|min|sum|map|filter|open|object|range|sorted|any|all|format|hash|iter|next|vars|zip|bytes|print';

/**
 * Remove comments and blank out lines inside triple-quoted strings. Returns the lines with
 * strings kept (`withStrings`) and a copy where string contents are spaces (`bare`, same
 * columns), so most checks never fire on text inside a string.
 */
function prepare(lines) {
  let inTriple = null;
  const withStrings = [];
  const bare = [];
  for (const raw of lines) {
    if (inTriple) {
      if (raw.includes(inTriple)) inTriple = null;
      withStrings.push('');
      bare.push('');
      continue;
    }
    let out = '';
    let blank = '';
    let quote = null;
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      const three = raw.slice(i, i + 3);
      if (!quote && (three === '"""' || three === "'''")) {
        const close = raw.indexOf(three, i + 3);
        if (close === -1) {
          inTriple = three;
          break;
        }
        out += raw.slice(i, close + 3);
        blank += three + ' '.repeat(close - i - 3) + three;
        i = close + 2;
        continue;
      }
      if (quote) {
        if (ch === '\\') {
          const pair = raw.slice(i, i + 2);
          out += pair;
          blank += ' '.repeat(pair.length);
          i += 1;
          continue;
        }
        out += ch;
        if (ch === quote) {
          quote = null;
          blank += ch;
        } else {
          blank += ' ';
        }
        continue;
      }
      if (ch === '#') break;
      if (ch === '"' || ch === "'") quote = ch;
      out += ch;
      blank += ch;
    }
    withStrings.push(out);
    bare.push(blank);
  }
  return { withStrings, bare };
}

const indentOf = (line) => line.match(/^\s*/)[0];

export function analyzePython(code, rules) {
  const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
  const lines = code.split('\n');
  const { withStrings, bare: clean } = prepare(lines);
  const starts = lineStarts(code);
  const findings = [];
  const add = (id, i, col, len, message, fix, fixLabel) => {
    if (!byId[id]) return;
    findings.push(
      makeFinding(byId[id], { message, line: i + 1, column: col + 1, endLine: i + 1, endColumn: col + 1 + Math.max(len, 1), fix, fixLabel }, code),
    );
  };
  const at = (i, col) => starts[i] + col;
  const lineRange = (i) => [starts[i], i + 1 < starts.length ? starts[i + 1] : code.length];

  // Mixed indentation: tabs in some lines, spaces in others (or both in one).
  const usesTabs = clean.some((l) => /^\t/.test(l));
  const usesSpaces = clean.some((l) => /^ +\S/.test(l));
  clean.forEach((l, i) => {
    const ind = indentOf(l);
    if (/\t/.test(ind) && (/ /.test(ind) || usesSpaces) && usesTabs) {
      add('py/mixed-indent', i, 0, ind.length, 'This line is indented with tabs while other lines use spaces.');
    }
  });

  clean.forEach((l, i) => {
    let m;

    // Mutable default argument
    const def = l.match(/^(\s*)def\s+\w+\s*\((.*)\)\s*(->[^:]*)?:/);
    if (def) {
      for (const arg of def[2].matchAll(/(\w+)\s*(?::\s*[\w\[\], .]+)?=\s*(\[\s*\]|\{\s*\}|list\(\)|dict\(\)|set\(\))/g)) {
        const name = arg[1];
        const literal = arg[2];
        const valueCol = l.indexOf(literal, l.indexOf(arg[0]));
        const next = clean.slice(i + 1).find((x) => x.trim());
        const body = next ? indentOf(next) : `${def[1]}    `;
        const lineEnd = starts[i] + lines[i].length;
        const s = at(i, valueCol);
        const e = s + literal.length;
        const fix = {
          range: [s, lineEnd],
          text: `None${code.slice(e, lineEnd)}\n${body}if ${name} is None:\n${body}    ${name} = ${literal}`,
        };
        add('py/mutable-default', i, valueCol, literal.length, `\`${name}=${literal}\` is created once and shared by every call to this function.`, fix);
      }
    }

    // Bare except
    if ((m = l.match(/^(\s*)except\s*:/))) {
      const col = m[1].length;
      add('py/bare-except', i, col, 7, '`except:` catches every error, including ones you did not expect.', {
        range: [at(i, col), at(i, col + m[0].length - m[1].length)],
        text: 'except Exception:',
      });
    }

    // except ...: followed only by pass
    if (/^\s*except\b.*:\s*$/.test(l)) {
      const nextIdx = clean.findIndex((x, k) => k > i && x.trim());
      if (nextIdx !== -1 && clean[nextIdx].trim() === 'pass') {
        const col = indentOf(clean[nextIdx]).length;
        add('py/swallowed-exception', nextIdx, col, 4, 'The error is caught and thrown away with `pass`.');
      }
    }

    // == None / != None
    for (const n of l.matchAll(/(==|!=)\s*None\b/g)) {
      const replacement = n[1] === '==' ? 'is None' : 'is not None';
      add('py/none-comparison', i, n.index, n[0].length, `Use \`${replacement}\` instead of \`${n[0]}\`.`, {
        range: [at(i, n.index), at(i, n.index + n[0].length)],
        text: replacement,
      });
    }

    // is with a literal
    for (const n of l.matchAll(/\bis(\s+not)?\s+(?=["'\d[{(]|-\d)/g)) {
      const op = n[1] ? 'is not' : 'is';
      const replacement = n[1] ? '!=' : '==';
      const opLen = n[0].trimEnd().length;
      add('py/is-literal', i, n.index, opLen, `\`${op}\` compares identity, not value. Use \`${replacement}\` here.`, {
        range: [at(i, n.index), at(i, n.index + opLen)],
        text: replacement,
      });
    }

    // == True / == False
    for (const n of l.matchAll(/(==|!=)\s*(True|False)\b/g)) {
      add('py/bool-comparison', i, n.index, n[0].length, `\`${n[0]}\` is redundant. Use the value directly.`);
    }

    // Shadowing built-ins
    if ((m = l.match(new RegExp(`^(\\s*)(${BUILTINS})\\s*=(?!=)`)))) {
      add('py/shadow-builtin', i, m[1].length, m[2].length, `\`${m[2]}\` now refers to your variable, not the built-in \`${m[2]}()\`.`);
    }

    // Missing f prefix
    if (!/\.format\(|%\s*[(\w]/.test(l)) {
      for (const n of withStrings[i].matchAll(/(^|[^\w])([rRbBuU]?)(["'])((?:(?!\3).)*?\{[A-Za-z_][\w.]*\}(?:(?!\3).)*?)\3/g)) {
        if (/[bB]/.test(n[2])) continue;
        const quoteCol = n.index + n[1].length + n[2].length;
        add('py/missing-fstring', i, quoteCol, n[4].length + 2, `This string contains \`{…}\` placeholders but has no \`f\` prefix, so they print literally.`, {
          range: [at(i, n.index + n[1].length), at(i, n.index + n[1].length)],
          text: 'f',
        });
      }
    }

    // print() left in
    if ((m = l.match(/^(\s*)print\(/))) {
      add('py/print-debug', i, m[1].length, 5, 'A `print()` call is left in the code.');
    }

    // Hardcoded secrets
    const sec = withStrings[i].match(/\b([A-Za-z_]*(?:password|passwd|api_?key|secret|token|auth_?key)[A-Za-z_]*)\s*=\s*(["'])([^"']{6,})\2/i);
    if (sec && !/^(?:your_|changeme|example|placeholder|xxx|\*+)/i.test(sec[3])) {
      const col = withStrings[i].indexOf(sec[0]);
      add('py/hardcoded-secret', i, col, sec[0].length, `Hardcoded credential \`${sec[1]}\` should be loaded from \`os.environ\` instead of source code.`);
    }

    // Unsafe exec / eval / os.system / pickle.loads / SQL string interpolation
    const unsafe = l.match(/\b(eval|exec|os\.system|pickle\.loads)\s*\(/);
    if (unsafe) {
      add('py/unsafe-exec', i, unsafe.index, unsafe[1].length, `\`${unsafe[1]}()\` can execute untrusted code or OS commands.`);
    }
    if (/f["']\s*(?:SELECT|INSERT|UPDATE|DELETE)\b[^"']*\{/i.test(withStrings[i]) || /["']\s*(?:SELECT|INSERT|UPDATE|DELETE)\b[^"']*["']\s*\+/i.test(withStrings[i])) {
      add('py/unsafe-exec', i, indentOf(l).length, Math.max(1, l.trim().length), 'Building SQL with string concatenation or f-strings risks SQL injection. Use parameterized queries.');
    }

    // Division by literal 0 or unguarded divisor parameter
    const divZeroLit = l.match(/\/\/?\s*0(?![.\d])/);
    if (divZeroLit) {
      add('py/division-by-zero', i, divZeroLit.index, divZeroLit[0].length, 'Dividing by `0` raises `ZeroDivisionError`.');
    }

    // Performance: string += inside a loop
    if (/^\s{4,}[A-Za-z_]\w*\s*\+=\s*["'f]/.test(withStrings[i])) {
      const prevLoop = clean.slice(Math.max(0, i - 6), i).some((pl) => /^\s*(?:for|while)\b/.test(pl));
      if (prevLoop) {
        add('py/nested-loop-perf', i, indentOf(l).length, l.trim().length, 'Concatenating strings with `+=` inside a loop is O(n²); collect parts in a list and `"".join(...)`.');
      }
    }

    // Infinite recursion check inside def
    const defFn = l.match(/^(\s*)def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(->[^:]*)?:/);
    if (defFn) {
      const fnIndent = defFn[1].length;
      const fnName = defFn[2];
      let hasGuard = false;
      for (let k = i + 1; k < clean.length; k += 1) {
        const nl = clean[k];
        if (!nl.trim()) continue;
        if (indentOf(nl).length <= fnIndent) break;
        if (/^\s*if\b/.test(nl)) hasGuard = true;
        const rec = nl.match(new RegExp(`\\b${fnName}\\s*\\(`));
        if (rec && !hasGuard) {
          add('py/infinite-recursion', k, rec.index, fnName.length + 1, `\`${fnName}()\` calls itself before any base-case \`if\` guard, risking \`RecursionError\`.`);
          break;
        }
      }
      // Also check unguarded division on a parameter in short helper functions
      const params = defFn[3].split(',').map((p) => p.trim().split(/[:=]/)[0].trim()).filter(Boolean);
      let checkedZero = false;
      for (let k = i + 1; k < clean.length; k += 1) {
        const nl = clean[k];
        if (!nl.trim()) continue;
        if (indentOf(nl).length <= fnIndent) break;
        if (/\bif\b.*(?:==\s*0|!=\s*0|\bnot\b)/.test(nl)) checkedZero = true;
        const div = nl.match(/\/\/?\s*([A-Za-z_]\w*)/);
        if (div && params.includes(div[1]) && !checkedZero) {
          add('py/division-by-zero', k, div.index, div[0].length, `Divisor \`${div[1]}\` is not checked for \`0\` before dividing, which raises \`ZeroDivisionError\` on \`0\`.`);
          break;
        }
      }
    }

    // Possible None from re.match / re.search / dict.get
    const assign = l.match(/^(\s*)(\w+)\s*=\s*(re\.(?:match|search|fullmatch)\(|[\w.]+\.get\()/);
    if (assign) {
      const [, indent, name] = assign;
      for (let k = i + 1; k < clean.length; k += 1) {
        const line = clean[k];
        if (!line.trim()) continue;
        if (indentOf(line).length < indent.length) break;
        if (new RegExp(`\\bif\\s+(not\\s+)?${name}\\b|\\b${name}\\s+is\\s+(not\\s+)?None|\\b${name}\\s+(and|or)\\b|\\bwhile\\s+${name}\\b`).test(line)) break;
        if (new RegExp(`^\\s*${name}\\s*=`).test(line)) break;
        const use = line.match(new RegExp(`\\b${name}(\\.\\w+|\\[)`));
        if (use) {
          const ind = indentOf(lines[k]);
          add(
            'py/possible-none',
            k,
            use.index,
            use[0].length,
            `\`${name}\` can be None here (it comes from \`${assign[3].replace(/\($/, '()')}\`), but it is used without a check.`,
            { range: [starts[k], starts[k]], text: `${ind}if ${name} is None:\n${ind}    return None\n` },
          );
          break;
        }
      }
    }
  });

  // Unused imports (single-line import statements)
  clean.forEach((l, i) => {
    let names = [];
    let m;
    if ((m = l.match(/^\s*import\s+(.+)$/))) {
      names = m[1].split(',').map((p) => {
        const [mod, alias] = p.trim().split(/\s+as\s+/);
        return alias || mod.split('.')[0];
      });
    } else if ((m = l.match(/^\s*from\s+[\w.]+\s+import\s+([^()]+)$/))) {
      names = m[1].split(',').map((p) => {
        const [n, alias] = p.trim().split(/\s+as\s+/);
        return alias || n;
      });
    } else {
      return;
    }
    const rest = clean.filter((_, k) => k !== i).join('\n');
    for (const name of names.map((n) => n.trim()).filter(Boolean)) {
      if (name === '*' || new RegExp(`\\b${name}\\b`).test(rest)) continue;
      const col = l.indexOf(name, l.indexOf('import') + 6);
      const fix = names.length === 1 ? { range: lineRange(i), text: '' } : null;
      add('py/unused-import', i, col, name.length, `\`${name}\` is imported but never used.`, fix);
    }
  });

  return findings;
}

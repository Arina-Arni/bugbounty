// C++ static analysis: lightweight line- and token-pattern checks for common C++ bugs,
// memory/null safety, security vulnerabilities, performance issues, and code quality.
// Nothing is compiled or executed.

import { lineStarts, makeFinding } from './common.js';

/** Mask C++ comments and string contents while keeping column positions intact. */
function prepareCpp(lines) {
  let inBlock = false;
  const withStrings = [];
  const bare = [];

  for (const raw of lines) {
    let out = '';
    let blank = '';
    let quote = null;
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      const next = raw[i + 1];
      if (inBlock) {
        if (ch === '*' && next === '/') {
          inBlock = false;
          i += 1;
        }
        continue;
      }
      if (!quote && ch === '/' && next === '*') {
        inBlock = true;
        i += 1;
        continue;
      }
      if (!quote && ch === '/' && next === '/') {
        break;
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
      if (ch === '"' || ch === "'") quote = ch;
      out += ch;
      blank += ch;
    }
    withStrings.push(out);
    bare.push(blank);
  }
  return { withStrings, bare };
}

export function analyzeCpp(code, rules) {
  const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
  const lines = code.split('\n');
  const { withStrings, bare: clean } = prepareCpp(lines);
  const starts = lineStarts(code);
  const findings = [];

  const add = (id, lineIdx, col, len, message, fix = null, fixLabel = null) => {
    if (!byId[id]) return;
    findings.push(
      makeFinding(
        byId[id],
        {
          message,
          line: lineIdx + 1,
          column: col + 1,
          endLine: lineIdx + 1,
          endColumn: col + 1 + Math.max(len, 1),
          fix,
          fixLabel,
        },
        code,
      ),
    );
  };
  const at = (i, col) => starts[i] + col;

  // 1. Unmatched braces / parentheses check
  let braceDepth = 0;
  let parenDepth = 0;
  let lastOpenBrace = 0;
  let braceError = false;
  clean.forEach((l, i) => {
    for (let c = 0; c < l.length; c += 1) {
      if (l[c] === '{') {
        if (braceDepth === 0) lastOpenBrace = i;
        braceDepth += 1;
      } else if (l[c] === '}') {
        braceDepth -= 1;
        if (braceDepth < 0 && !braceError) {
          braceError = true;
          add('cpp/syntax-brace', i, c, 1, 'Unexpected closing `}` with no matching `{`.');
        }
      } else if (l[c] === '(') parenDepth += 1;
      else if (l[c] === ')') parenDepth -= 1;
    }
  });
  if (braceDepth > 0 && !braceError) {
    add('cpp/syntax-brace', lastOpenBrace, Math.max(0, clean[lastOpenBrace].indexOf('{')), 1, 'Unclosed `{` block is missing a matching `}`.');
  } else if (parenDepth !== 0 && !braceError) {
    add('cpp/syntax-brace', Math.max(0, clean.length - 1), 0, 1, 'Parentheses `(` and `)` are unbalanced in this snippet.');
  }

  let loopDepth = 0;
  const loopStack = [];

  clean.forEach((l, i) => {
    const trimmed = l.trim();
    if (!trimmed) return;

    // Track basic loop depth for nested/endl checks
    const isLoop = /^\s*(?:for|while)\s*\(/.test(l);
    if (isLoop) {
      loopDepth += 1;
      loopStack.push(braceDepth);
    }

    // 2. Assignment in condition: if (x = 5) or while (x = y)
    const cond = l.match(/\b(if|while)\s*\(([^;{}]+)\)/);
    if (cond) {
      const expr = cond[2];
      const eq = expr.match(/(^|[^=!<>+\-*/%&|^])=(?!=)/);
      if (eq) {
        const eqCol = l.indexOf('(', cond.index) + 1 + eq.index + eq[1].length;
        add(
          'cpp/assign-in-cond',
          i,
          eqCol,
          1,
          `This \`${cond[1]}\` condition uses \`=\` (assignment) instead of \`==\` (comparison).`,
          { range: [at(i, eqCol), at(i, eqCol + 1)], text: '==' },
        );
      }
    }

    // 3. Off-by-one loop condition: i <= arr.size() / <= sizeof / <= n with array access
    const offByOne = l.match(/\bfor\s*\([^;]*;\s*([A-Za-z_]\w*)\s*(<=)\s*([A-Za-z_][\w.:()>-]*(?:\.size\(\)|\.length\(\)|sizeof\s*\([^)]+\)))\s*;/);
    if (offByOne) {
      const opIdx = l.indexOf('<=', offByOne.index);
      add(
        'cpp/off-by-one',
        i,
        opIdx,
        2,
        `Using \`<=\` with \`${offByOne[3]}\` reads one element past the valid \`0..size-1\` range (undefined behavior).`,
        { range: [at(i, opIdx), at(i, opIdx + 2)], text: '<' },
        'Change <= to <',
      );
    }

    // 4. Null pointer dereference
    const ptrDecl = l.match(/^\s*(?:const\s+)?[\w:]+\s*\*\s*([A-Za-z_]\w*)\s*=\s*(?:nullptr|NULL|0)\s*;/);
    if (ptrDecl) {
      const ptr = ptrDecl[1];
      for (let k = i + 1; k < clean.length; k += 1) {
        const nextL = clean[k];
        if (new RegExp(`\\bif\\s*\\(\\s*(?:!\\s*)?${ptr}\\b|\\b${ptr}\\s*(?:!=|==)\\s*(?:nullptr|NULL)|\\b${ptr}\\s*=\\s*(?!nullptr|NULL)`).test(nextL)) break;
        const use = nextL.match(new RegExp(`(?:\\*\\s*${ptr}\\b|\\b${ptr}\\s*->|\\b${ptr}\\s*\\[)`));
        if (use) {
          add(
            'cpp/null-deref',
            k,
            use.index,
            use[0].length,
            `Pointer \`${ptr}\` may be \`nullptr\` here and is dereferenced without a null check.`,
            { range: [starts[k], starts[k]], text: `${' '.repeat(nextL.match(/^\s*/)[0].length)}if (${ptr} != nullptr) {\n` },
          );
          break;
        }
      }
    }

    // 5. Uninitialized primitive variable read
    const uninit = l.match(/^\s*(int|double|float|long|short|char|bool|size_t)\s+([A-Za-z_]\w*)\s*;/);
    if (uninit && !/\bextern\b/.test(l)) {
      const vname = uninit[2];
      for (let k = i + 1; k < Math.min(clean.length, i + 15); k += 1) {
        const nl = clean[k];
        if (new RegExp(`\\b${vname}\\s*(?:=|>>)`).test(nl)) break;
        if (new RegExp(`\\b(?:cin|scanf)\\b.*\\b${vname}\\b`).test(nl)) break;
        const read = nl.match(new RegExp(`\\b${vname}\\b`));
        if (read && !/^\s*(?:return\s*;|\})/.test(nl)) {
          add(
            'cpp/uninit-var',
            k,
            read.index,
            vname.length,
            `\`${vname}\` was declared without an initial value and is read here, which yields indeterminate garbage in C++.`,
            { range: [at(i, l.indexOf(';')), at(i, l.indexOf(';') + 1)], text: ' = 0;' },
            'Initialize to 0',
          );
          break;
        }
      }
    }

    // 6. Unsafe C-string functions (Security)
    const unsafe = l.match(/\b(gets|strcpy|strcat|sprintf)\s*\(/);
    if (unsafe) {
      const fn = unsafe[1];
      const safeAlt = { gets: 'fgets', strcpy: 'strncpy', strcat: 'strncat', sprintf: 'snprintf' }[fn];
      add(
        'cpp/unsafe-cstr',
        i,
        unsafe.index,
        fn.length,
        `\`${fn}()\` performs no bounds checking and can cause buffer overflow vulnerabilities. Use \`${safeAlt}()\` or \`std::string\` instead.`,
      );
    }

    // 7. system() command execution (Security)
    const sys = l.match(/\bsystem\s*\(/);
    if (sys) {
      add('cpp/system-cmd', i, sys.index, 6, 'Calling `system()` passes input to the OS shell and risks command injection.');
    }

    // 8. Hardcoded secrets
    const secret = withStrings[i].match(/\b([A-Za-z_]*(?:password|passwd|api_?key|secret|token|auth_?key)[A-Za-z_]*)\s*=\s*"([^"]{4,})"/i);
    if (secret && !/^(?:your_|changeme|example|placeholder|xxx|\*+)/i.test(secret[2])) {
      const col = withStrings[i].indexOf(secret[0]);
      add(
        'cpp/hardcoded-secret',
        i,
        col,
        secret[0].length,
        `Hardcoded credential \`${secret[1]}\` inside source code can leak via repository history or binaries.`,
      );
    }

    // 9. Division by zero literal or unguarded divisor
    const divZero = l.match(/\/\s*0(?![.\dxXa-fA-F])/);
    if (divZero) {
      add('cpp/div-zero', i, divZero.index, divZero[0].length, 'Division by literal `0` causes undefined behavior / runtime crash in C++.');
    }

    // 10. Integer division assigned to float/double
    const intDiv = l.match(/\b(?:double|float)\s+([A-Za-z_]\w*)\s*=\s*(\d+)\s*\/\s*(\d+)\s*;/);
    if (intDiv && Number(intDiv[3]) !== 0) {
      const slashCol = l.indexOf('/', intDiv.index);
      add(
        'cpp/int-division',
        i,
        slashCol - 1,
        3,
        `\`${intDiv[2]} / ${intDiv[3]}\` performs integer division before converting to \`double\`, truncating the decimal part.`,
        { range: [at(i, l.indexOf(intDiv[2], intDiv.index)), at(i, l.indexOf(intDiv[2], intDiv.index) + intDiv[2].length)], text: `${intDiv[2]}.0` },
        `Use ${intDiv[2]}.0`,
      );
    }

    // 11. std::endl inside loop (Performance)
    if (loopDepth > 0 || /^\s*(?:for|while)\b/.test(clean[Math.max(0, i - 1)] || '')) {
      const endl = l.match(/\b(?:std::)?endl\b/);
      if (endl) {
        add(
          'cpp/endl-in-loop',
          i,
          endl.index,
          endl[0].length,
          '`std::endl` flushes the output buffer on every iteration; use `\'\\n\'` inside loops for better performance.',
          { range: [at(i, endl.index), at(i, endl.index + endl[0].length)], text: "'\\n'" },
          "Use '\\n'",
        );
      }
    }

    // 12. Pass large std::string / std::vector by value
    const fnSig = l.match(/^\s*(?:[\w:<>&*]+\s+)+[A-Za-z_]\w*\s*\(([^)]+)\)\s*\{?\s*$/);
    if (fnSig && !/^\s*(?:if|for|while|switch)\b/.test(l)) {
      const byVal = fnSig[1].match(/\b((?:std::)?(?:string|vector<[^>]+>))\s+([A-Za-z_]\w*)/);
      if (byVal && !new RegExp(`const\\s+${byVal[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*&`).test(fnSig[1]) && !/&/.test(byVal[0])) {
        const col = l.indexOf(byVal[0]);
        add(
          'cpp/pass-by-value',
          i,
          col,
          byVal[0].length,
          `\`${byVal[1]} ${byVal[2]}\` is copied by value. Pass as \`const ${byVal[1]}& ${byVal[2]}\` to avoid unnecessary copies.`,
          { range: [at(i, col), at(i, col + byVal[1].length)], text: `const ${byVal[1]}&` },
          'Pass by const&',
        );
      }
    }

    // 13. using namespace std;
    if (/^\s*using\s+namespace\s+std\s*;/.test(l)) {
      add(
        'cpp/using-namespace-std',
        i,
        l.indexOf('using'),
        trimmed.length,
        '`using namespace std;` pulls the entire standard library into scope and can cause name collisions.',
      );
    }

    if (trimmed.includes('}') && loopStack.length && braceDepth <= loopStack[loopStack.length - 1]) {
      loopStack.pop();
      loopDepth = Math.max(0, loopDepth - 1);
    }
  });

  // 14. Direct unconditional recursion check
  clean.forEach((l, i) => {
    const fn = l.match(/^\s*(?:void|int|double|float|bool|long|auto|std::string)\s+([A-Za-z_]\w*)\s*\([^)]*\)\s*\{/);
    if (!fn || fn[1] === 'main') return;
    const name = fn[1];
    let hasGuard = false;
    let depth = (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length;
    for (let k = i + 1; k < clean.length && depth > 0; k += 1) {
      const nl = clean[k];
      if (/\b(?:if|switch)\b/.test(nl) && /\breturn\b/.test(clean.slice(k, k + 3).join(' '))) hasGuard = true;
      const call = nl.match(new RegExp(`\\b${name}\\s*\\(`));
      if (call && !hasGuard) {
        add(
          'cpp/infinite-recursion',
          k,
          call.index,
          name.length + 1,
          `\`${name}()\` calls itself without a visible base-case \`return\` guard, risking stack overflow.`,
        );
        break;
      }
      depth += (nl.match(/\{/g) || []).length - (nl.match(/\}/g) || []).length;
    }
  });

  return findings;
}

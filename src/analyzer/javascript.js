// JavaScript analysis: ESLint's own parser and rules running in the browser (no server, no AI),
// plus three BugBounty rules for common beginner bugs: possible null access, missing await,
// and async callbacks inside forEach.

import { Linter } from 'eslint-linter-browserify';
import { closest, lineStarts, makeFinding, toOffset } from './common.js';

const linter = new Linter({ configType: 'flat' });

const GLOBALS = [
  // browser
  'window', 'document', 'console', 'fetch', 'localStorage', 'sessionStorage', 'navigator', 'location', 'history',
  'alert', 'confirm', 'prompt', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
  'cancelAnimationFrame', 'URL', 'URLSearchParams', 'FormData', 'Blob', 'File', 'FileReader', 'Event', 'CustomEvent',
  'HTMLElement', 'Element', 'Node', 'XMLHttpRequest', 'WebSocket', 'Image', 'performance', 'crypto', 'structuredClone',
  'queueMicrotask', 'AbortController', 'TextEncoder', 'TextDecoder', 'getComputedStyle', 'matchMedia', 'MutationObserver',
  'IntersectionObserver', 'ResizeObserver', 'Worker', 'atob', 'btoa', 'Response', 'Request', 'Headers',
  // node
  'require', 'module', 'exports', 'process', '__dirname', '__filename', 'Buffer', 'global',
];

// ---------- custom rules ----------
const NULLABLE = new Set(['querySelector', 'getElementById', 'find', 'findLast', 'match', 'exec', 'getItem', 'closest', 'getAttribute']);

function nullableCall(node) {
  if (
    node &&
    node.type === 'CallExpression' &&
    !node.optional &&
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.property.type === 'Identifier' &&
    NULLABLE.has(node.callee.property.name)
  ) {
    return node.callee.property.name;
  }
  return null;
}

/** True when the identifier is used as (part of) a condition, i.e. the value is being checked. */
function isChecked(identifier) {
  let child = identifier;
  let node = identifier.parent;
  while (node) {
    if (['IfStatement', 'WhileStatement', 'ConditionalExpression', 'DoWhileStatement'].includes(node.type) && node.test === child) return true;
    if (node.type === 'LogicalExpression' && node.left === child) return true;
    if (node.type.endsWith('Statement') || node.type === 'Program' || node.type.includes('Function')) return false;
    child = node;
    node = node.parent;
  }
  return false;
}

const memberName = (m) => (m.computed ? '[…]' : m.property.name);

function nullFix(member, varName) {
  const parent = member.parent;
  const isWrite = (parent.type === 'AssignmentExpression' && parent.left === member) || parent.type === 'UpdateExpression';
  if (isWrite) {
    const stmt = parent.parent;
    if (varName && stmt?.type === 'ExpressionStatement') return (fixer) => fixer.insertTextBefore(stmt, `if (${varName}) `);
    return null;
  }
  if (member.computed) return null;
  return (fixer) => fixer.replaceTextRange([member.object.range[1], member.property.range[0]], '?.');
}

const possibleNull = {
  meta: {
    type: 'problem',
    fixable: 'code',
    schema: [],
    messages: {
      variable: '`{{name}}` comes from `.{{call}}()`, which returns null/undefined when nothing matches, and `{{name}}.{{prop}}` is used without checking it.',
      direct: '`.{{call}}()` returns null/undefined when nothing matches, but `.{{prop}}` is read from it straight away.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode;
    return {
      VariableDeclarator(node) {
        const call = nullableCall(node.init);
        if (!call || node.id.type !== 'Identifier') return;
        const [variable] = sourceCode.getDeclaredVariables(node);
        if (!variable) return;
        const refs = variable.references.filter((r) => !r.init).sort((a, b) => a.identifier.range[0] - b.identifier.range[0]);
        for (const ref of refs) {
          const id = ref.identifier;
          if (isChecked(id)) return;
          const parent = id.parent;
          if (parent.type === 'MemberExpression' && parent.object === id && !parent.optional) {
            const fix = nullFix(parent, id.name);
            context.report({ node: parent, messageId: 'variable', data: { name: id.name, call, prop: memberName(parent) }, ...(fix ? { fix } : {}) });
            return;
          }
        }
      },
      MemberExpression(node) {
        if (node.optional) return;
        const call = nullableCall(node.object);
        if (!call) return;
        const fix = nullFix(node, null);
        context.report({ node, messageId: 'direct', data: { call, prop: memberName(node) }, ...(fix ? { fix } : {}) });
      },
    };
  },
};

const PROMISE_BODY = new Set(['json', 'text', 'blob', 'arrayBuffer', 'formData']);

function enclosingFunction(node) {
  let n = node.parent;
  while (n && !n.type.includes('Function')) n = n.parent;
  return n;
}

const missingAwait = {
  meta: {
    type: 'problem',
    fixable: 'code',
    schema: [],
    messages: { missing: '`{{call}}` returns a Promise, but its result is used without `await`.' },
  },
  create(context) {
    return {
      CallExpression(node) {
        const isFetch = node.callee.type === 'Identifier' && node.callee.name === 'fetch';
        const isBody =
          node.callee.type === 'MemberExpression' &&
          !node.callee.computed &&
          PROMISE_BODY.has(node.callee.property.name) &&
          node.arguments.length === 0;
        if (!isFetch && !isBody) return;
        const p = node.parent;
        const usesValue =
          (p.type === 'VariableDeclarator' && p.init === node) ||
          (p.type === 'AssignmentExpression' && p.right === node) ||
          (p.type === 'MemberExpression' && p.object === node && !['then', 'catch', 'finally'].includes(p.property?.name));
        if (!usesValue) return;
        const fn = enclosingFunction(node);
        const call = isFetch ? 'fetch()' : `.${node.callee.property.name}()`;
        context.report({
          node,
          messageId: 'missing',
          data: { call },
          ...(fn?.async && p.type !== 'MemberExpression' ? { fix: (fixer) => fixer.insertTextBefore(node, 'await ') } : {}),
        });
      },
    };
  },
};

const asyncForEach = {
  meta: {
    type: 'problem',
    schema: [],
    messages: { forEach: '`forEach` does not wait for the `async` callback, so this loop finishes before the work inside it does.' },
  },
  create(context) {
    return {
      CallExpression(node) {
        const c = node.callee;
        if (c.type !== 'MemberExpression' || c.computed || c.property.name !== 'forEach') return;
        const cb = node.arguments[0];
        if (cb && (cb.type === 'ArrowFunctionExpression' || cb.type === 'FunctionExpression') && cb.async) {
          context.report({ node: c.property, messageId: 'forEach' });
        }
      },
    };
  },
};

const PLUGIN = { rules: { 'possible-null': possibleNull, 'missing-await': missingAwait, 'async-foreach': asyncForEach } };

// ---------- analysis ----------
const TYPEOF_VALUES = ['undefined', 'object', 'boolean', 'number', 'string', 'function', 'symbol', 'bigint'];

function declaredNames(code) {
  const names = [];
  for (const m of code.matchAll(/\b(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g)) names.push(m[1]);
  for (const m of code.matchAll(/\(([^()]*)\)\s*(?:=>|\{)/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().replace(/=.*$/, '').trim();
      if (/^[A-Za-z_$][\w$]*$/.test(name)) names.push(name);
    }
  }
  return names;
}

const friendly = (message) => message.replace(/'([^']+)'/g, '`$1`');

/** A deletion that would leave a blank line behind removes the whole line instead. */
function wholeLine(code, starts, fix) {
  if (!fix || fix.text !== '') return fix;
  let i = 0;
  while (i + 1 < starts.length && starts[i + 1] <= fix.range[0]) i += 1;
  const lineStart = starts[i];
  const lineEnd = i + 1 < starts.length ? starts[i + 1] - 1 : code.length;
  if (fix.range[1] > lineEnd) return fix;
  const rest = code.slice(lineStart, fix.range[0]) + code.slice(fix.range[1], lineEnd);
  if (rest.trim()) return fix;
  return { ...fix, range: [lineStart, i + 1 < starts.length ? lineEnd + 1 : lineEnd] };
}

export function analyzeJavaScript(code, rules) {
  const byId = Object.fromEntries(rules.map((r) => [r.id, r]));
  const eslintRules = {};
  for (const r of rules) if (r.id !== 'syntax-error') eslintRules[r.id] = ['warn', ...(r.options || [])];

  const globals = Object.fromEntries(GLOBALS.map((g) => [g, 'readonly']));
  const messages = linter.verify(
    code,
    [
      {
        languageOptions: {
          ecmaVersion: 'latest',
          sourceType: 'module',
          globals,
          parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: { bugbounty: PLUGIN },
        rules: eslintRules,
      },
    ],
    { filename: 'snippet.js' },
  );

  const starts = lineStarts(code);
  const rangeOf = (m) => [toOffset(starts, code, m.line, m.column), toOffset(starts, code, m.endLine ?? m.line, m.endColumn ?? m.column + 1)];
  const findings = [];

  for (const m of messages) {
    if (m.fatal || !m.ruleId) {
      findings.push(
        makeFinding(
          byId['syntax-error'],
          { message: friendly(m.message.replace(/^Parsing error:\s*/, '')), line: m.line, column: m.column, endLine: m.line, endColumn: m.column + 1 },
          code,
        ),
      );
      continue;
    }
    const rule = byId[m.ruleId];
    if (!rule) continue;

    let message = friendly(m.message);
    let fix = m.fix || m.suggestions?.[0]?.fix || null;
    let fixLabel;

    switch (m.ruleId) {
      case 'no-undef': {
        const name = m.message.match(/'(.+?)'/)?.[1];
        const best = name && closest(name, declaredNames(code));
        if (best) {
          message += ` Did you mean \`${best}\`?`;
          fix = { range: rangeOf(m), text: best };
          fixLabel = `Rename to ${best}`;
        } else {
          fix = null;
        }
        break;
      }
      case 'valid-typeof': {
        const [s, e] = rangeOf(m);
        const literal = code.slice(s, e);
        const quote = literal[0];
        const word = literal.slice(1, -1);
        const best = closest(word, TYPEOF_VALUES, 3);
        message = `\`typeof\` never returns \`"${word}"\`.${best ? ` Did you mean \`"${best}"\`?` : ''}`;
        fix = best && (quote === '"' || quote === "'") ? { range: [s, e], text: `${quote}${best}${quote}` } : null;
        break;
      }
      case 'no-cond-assign': {
        const [s, e] = rangeOf(m);
        const text = code.slice(s, e);
        const replaced = text.replace(/(^|[^=!<>+\-*/%&|^])=(?!=)/, '$1===');
        fix = replaced !== text ? { range: [s, e], text: replaced } : null;
        message = 'This condition assigns a value with `=` instead of comparing.';
        break;
      }
      case 'eqeqeq':
        message = message.replace('Expected `===` and instead saw `==`.', 'Uses `==`, which converts types before comparing.').replace('Expected `!==` and instead saw `!=`.', 'Uses `!=`, which converts types before comparing.');
        break;
      case 'use-isnan':
        message = 'Compares with `NaN`, which is never equal to anything.';
        break;
      case 'no-empty':
        fix = null;
        break;
      case 'no-console': {
        message = 'A `console` call is left in the code.';
        // Removing the only statement of a block would leave an empty block behind.
        const lines = code.split('\n');
        const prev = lines.slice(0, m.line - 1).reverse().find((l) => l.trim());
        const next = lines.slice(m.line).find((l) => l.trim());
        if (prev?.trim().endsWith('{') && next?.trim().startsWith('}')) fix = null;
        break;
      }
      case 'no-unused-vars': {
        // A snippet's top-level functions and constants are usually used by code we cannot see.
        const sourceLine = code.split('\n')[m.line - 1] ?? '';
        if (/^(export\s+)?(async\s+)?(function|class|const|let|var)\b/.test(sourceLine)) continue;
        if (fix && code.slice(fix.range[0], fix.range[1]).includes('\n')) fix = null;
        break;
      }
      case 'bugbounty/possible-null':
        if (fix && fix.text.startsWith('if (')) fixLabel = 'Add an if check';
        else if (fix) fixLabel = 'Use optional chaining ?.';
        break;
      default:
        break;
    }

    findings.push(
      makeFinding(rule, { message, line: m.line, column: m.column, endLine: m.endLine, endColumn: m.endColumn, fix: wholeLine(code, starts, fix), fixLabel }, code),
    );
  }
  // `if (a = 1)` also trips no-constant-condition; one finding per mistake is enough.
  const condAssign = new Set(findings.filter((f) => f.ruleId === 'no-cond-assign').map((f) => f.line));
  return findings.filter((f) => !(f.ruleId === 'no-constant-condition' && condAssign.has(f.line)));
}

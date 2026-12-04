// CodeMirror 6 editor: syntax highlighting (JS, Python, C++), error/warning line highlights,
// drag-and-drop file loading, and a highlighted flash for the selected finding.
import { useEffect, useRef } from 'react';
import { EditorView, Decoration, keymap, placeholder as placeholderExt } from '@codemirror/view';
import { EditorState, Compartment, StateEffect, StateField } from '@codemirror/state';
import { basicSetup } from 'codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { setDiagnostics, lintGutter } from '@codemirror/lint';
import { tags as t } from '@lezer/highlight';

// Lightweight C++ syntax tokenizer via CodeMirror StreamLanguage
const CPP_KEYWORDS = new Set([
  'alignas', 'alignof', 'and', 'asm', 'auto', 'bool', 'break', 'case', 'catch', 'char', 'class', 'const',
  'constexpr', 'continue', 'default', 'delete', 'do', 'double', 'else', 'enum', 'explicit', 'extern',
  'false', 'float', 'for', 'friend', 'goto', 'if', 'inline', 'int', 'long', 'namespace', 'new', 'noexcept',
  'nullptr', 'operator', 'private', 'protected', 'public', 'register', 'return', 'short', 'signed', 'sizeof',
  'static', 'struct', 'switch', 'template', 'this', 'throw', 'true', 'try', 'typedef', 'typename', 'union',
  'unsigned', 'using', 'virtual', 'void', 'volatile', 'while', 'size_t', 'std', 'string', 'vector', 'cout', 'cin', 'endl',
]);

const cppLanguage = StreamLanguage.define({
  startState: () => ({ inComment: false }),
  token(stream, state) {
    if (state.inComment) {
      if (stream.match(/.*?\*\//)) state.inComment = false;
      else stream.skipToEnd();
      return 'comment';
    }
    if (stream.eatSpace()) return null;
    if (stream.match('//')) {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match('/*')) {
      if (!stream.match(/.*?\*\//)) state.inComment = true;
      return 'comment';
    }
    if (stream.sol() && stream.match(/#\s*\w+/)) return 'meta';
    if (stream.match(/"(?:\\.|[^"\\])*"/) || stream.match(/'(?:\\.|[^'\\])*'/)) return 'string';
    if (stream.match(/0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[fFlLuU]+)?/)) return 'number';
    if (stream.match(/[A-Za-z_]\w*/)) {
      const w = stream.current();
      if (CPP_KEYWORDS.has(w)) return 'keyword';
      if (stream.peek() === '(') return 'variableName.function';
      return 'variableName';
    }
    if (stream.match(/[+\-*/%=!<>&|^~?:]+/)) return 'operator';
    stream.next();
    return null;
  },
});

const flashLine = StateEffect.define();
const flashField = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(flashLine)) {
        deco = e.value == null ? Decoration.none : Decoration.set([Decoration.line({ class: `cm-flash cm-flash-${e.value.severity}` }).range(e.value.pos)]);
      }
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const issueLinesEffect = StateEffect.define();
const issueLinesField = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(issueLinesEffect)) deco = e.value;
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

// Colors are CSS variables from styles.css, so the editor follows the light/dark theme without a rebuild.
const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '13.5px', backgroundColor: 'transparent', color: 'var(--syn-text)' },
  '.cm-scroller': { fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", lineHeight: '1.7' },
  '.cm-content': { padding: '14px 0', caretColor: 'var(--accent-line)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent-line)', borderLeftWidth: '2px' },
  '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: 'var(--faint)' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px', minWidth: '40px' },
  '.cm-activeLine': { backgroundColor: 'rgba(var(--ink), 0.03)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--text-2)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(139,92,246,0.24) !important' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(139,92,246,0.2)', outline: 'none' },
  '.cm-foldGutter .cm-gutterElement': { color: 'var(--faint)' },
  '.cm-tooltip': { backgroundColor: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border-2)', borderRadius: '10px', overflow: 'hidden' },
  '.cm-tooltip-lint': { padding: '0' },
  '.cm-diagnostic': { padding: '8px 12px', fontFamily: "'Inter Variable', system-ui, sans-serif", fontSize: '12.5px', borderLeftWidth: '3px' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--error)' },
  '.cm-diagnostic-warning': { borderLeftColor: 'var(--warning)' },
  '.cm-diagnostic-info': { borderLeftColor: 'var(--info)' },
  '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy var(--error)', textUnderlineOffset: '3px' },
  '.cm-lintRange-warning': { backgroundImage: 'none', textDecoration: 'underline wavy var(--warning)', textUnderlineOffset: '3px' },
  '.cm-lintRange-info': { backgroundImage: 'none', textDecoration: 'underline dotted var(--info)', textUnderlineOffset: '3px' },
  '.cm-placeholder': { color: 'var(--faint)', fontStyle: 'normal' },
  '.cm-panels': { backgroundColor: 'var(--surface-2)', color: 'var(--text)' },
  '.cm-searchMatch': { backgroundColor: 'rgba(251,191,36,0.25)' },
});

// Same structure as One Dark's highlight style, with theme variables for the colors.
const highlight = HighlightStyle.define([
  { tag: t.keyword, color: 'var(--syn-keyword)' },
  { tag: [t.name, t.deleted, t.character, t.propertyName, t.macroName], color: 'var(--syn-name)' },
  { tag: [t.function(t.variableName), t.labelName], color: 'var(--syn-fn)' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: 'var(--syn-const)' },
  { tag: [t.definition(t.name), t.separator], color: 'var(--syn-text)' },
  { tag: [t.typeName, t.className, t.number, t.changed, t.annotation, t.modifier, t.self, t.namespace], color: 'var(--syn-num)' },
  { tag: [t.operator, t.operatorKeyword, t.url, t.escape, t.regexp, t.link, t.special(t.string)], color: 'var(--syn-op)' },
  { tag: [t.meta, t.comment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.link, color: 'var(--syn-comment)', textDecoration: 'underline' },
  { tag: t.heading, fontWeight: 'bold', color: 'var(--syn-name)' },
  { tag: [t.atom, t.bool, t.special(t.variableName)], color: 'var(--syn-const)' },
  { tag: [t.processingInstruction, t.string, t.inserted], color: 'var(--syn-str)' },
  { tag: t.invalid, color: 'var(--error)' },
]);

const isDark = () => document.documentElement.dataset.theme !== 'light';

const langExt = (language) => (language === 'python' ? python() : language === 'cpp' ? cppLanguage : javascript({ jsx: true }));

function toDiagnostics(doc, findings) {
  const out = [];
  for (const f of findings) {
    if (f.line > doc.lines) continue;
    const line = doc.line(f.line);
    const from = Math.min(line.from + Math.max(f.column - 1, 0), line.to);
    let to;
    if (f.endLine && f.endLine <= doc.lines) {
      const end = doc.line(f.endLine);
      to = Math.min(end.from + Math.max((f.endColumn ?? f.column + 1) - 1, 0), end.to);
    } else {
      to = line.to;
    }
    if (to <= from) to = Math.min(from + 1, doc.length);
    out.push({ from, to, severity: f.severity === 'info' ? 'info' : f.severity, message: `${f.title}: ${f.message.replace(/`/g, '')}`, source: f.ruleId });
  }
  return out;
}

function buildLineHighlightDecos(doc, findings) {
  const rank = { error: 0, warning: 1, info: 2 };
  const byLine = new Map();
  for (const f of findings) {
    if (f.line < 1 || f.line > doc.lines) continue;
    const prev = byLine.get(f.line);
    if (!prev || rank[f.severity] < rank[prev]) byLine.set(f.line, f.severity);
  }
  const ranges = [];
  for (const [lineNum, sev] of [...byLine.entries()].sort((a, b) => a[0] - b[0])) {
    const pos = doc.line(lineNum).from;
    ranges.push(Decoration.line({ class: `cm-issue-line cm-issue-${sev}` }).range(pos));
  }
  return Decoration.set(ranges);
}

export default function CodeEditor({ value, onChange, language = 'javascript', findings = [], selected = null, onCursorLine, placeholder = '', readOnly = false, onRun, onFileDrop }) {
  const host = useRef(null);
  const view = useRef(null);
  const lang = useRef(new Compartment());
  const ro = useRef(new Compartment());
  const dark = useRef(new Compartment());
  const external = useRef(false);
  const cb = useRef({});
  cb.current = { onChange, onCursorLine, onRun, onFileDrop };

  useEffect(() => {
    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        keymap.of([{ key: 'Mod-Enter', run: () => (cb.current.onRun ? (cb.current.onRun(), true) : false) }]),
        lang.current.of(langExt(language)),
        ro.current.of(EditorState.readOnly.of(readOnly)),
        syntaxHighlighting(highlight),
        dark.current.of(EditorView.darkTheme.of(isDark())),
        lintGutter(),
        issueLinesField,
        flashField,
        theme,
        placeholderExt(placeholder),
        EditorView.updateListener.of((u) => {
          if (u.docChanged && !external.current) cb.current.onChange?.(u.state.doc.toString());
          if (u.selectionSet && cb.current.onCursorLine) cb.current.onCursorLine(u.state.doc.lineAt(u.state.selection.main.head).number);
        }),
      ],
    });
    view.current = new EditorView({ state, parent: host.current });
    const mo = new MutationObserver(() => view.current.dispatch({ effects: dark.current.reconfigure(EditorView.darkTheme.of(isDark())) }));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      mo.disconnect();
      view.current.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const v = view.current;
    const current = v.state.doc.toString();
    if (value === current) return;
    external.current = true;
    try {
      v.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    } finally {
      external.current = false;
    }
  }, [value]);

  useEffect(() => {
    view.current.dispatch({ effects: lang.current.reconfigure(langExt(language)) });
  }, [language]);

  useEffect(() => {
    view.current.dispatch({ effects: ro.current.reconfigure(EditorState.readOnly.of(readOnly)) });
  }, [readOnly]);

  useEffect(() => {
    const v = view.current;
    const diags = toDiagnostics(v.state.doc, findings);
    const lineDecos = buildLineHighlightDecos(v.state.doc, findings);
    v.dispatch(setDiagnostics(v.state, diags));
    v.dispatch({ effects: issueLinesEffect.of(lineDecos) });
  }, [findings, value]);

  useEffect(() => {
    const v = view.current;
    if (!selected || selected.line > v.state.doc.lines) {
      v.dispatch({ effects: flashLine.of(null) });
      return;
    }
    const line = v.state.doc.line(selected.line);
    v.dispatch({
      effects: [flashLine.of({ pos: line.from, severity: selected.severity }), EditorView.scrollIntoView(line.from, { y: 'center' })],
    });
  }, [selected?.id, selected?.line]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDrop = (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (!file || !cb.current.onFileDrop) return;
    e.preventDefault();
    e.stopPropagation();
    cb.current.onFileDrop(file);
  };

  return (
    <div
      className="code-editor"
      ref={host}
      onDragOver={(e) => {
        if (cb.current.onFileDrop) e.preventDefault();
      }}
      onDrop={handleDrop}
    />
  );
}

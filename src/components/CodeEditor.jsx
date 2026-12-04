// CodeMirror 6 editor: syntax highlighting, findings shown as underlines + gutter markers,
// and a highlighted line for the finding that is selected in the side panel.
import { useEffect, useRef } from 'react';
import { EditorView, Decoration, keymap, placeholder as placeholderExt } from '@codemirror/view';
import { EditorState, Compartment, StateEffect, StateField } from '@codemirror/state';
import { basicSetup } from 'codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { setDiagnostics, lintGutter } from '@codemirror/lint';
import { syntaxHighlighting } from '@codemirror/language';
import { oneDarkHighlightStyle } from '@codemirror/theme-one-dark';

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

const theme = EditorView.theme(
  {
    '&': { height: '100%', fontSize: '13.5px', backgroundColor: 'transparent', color: '#d7dae6' },
    '.cm-scroller': { fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", lineHeight: '1.7' },
    '.cm-content': { padding: '14px 0', caretColor: '#c4b5fd' },
    '.cm-cursor': { borderLeftColor: '#c4b5fd', borderLeftWidth: '2px' },
    '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: '#4b5068' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 14px', minWidth: '40px' },
    '.cm-activeLine': { backgroundColor: 'rgba(255,255,255,0.025)' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#a6abc4' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(139,92,246,0.28) !important' },
    '.cm-matchingBracket': { backgroundColor: 'rgba(139,92,246,0.25)', outline: 'none' },
    '.cm-foldGutter .cm-gutterElement': { color: '#3d4157' },
    '.cm-tooltip': { backgroundColor: '#1a1d28', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px', overflow: 'hidden' },
    '.cm-tooltip-lint': { padding: '0' },
    '.cm-diagnostic': { padding: '8px 12px', fontFamily: "'Inter Variable', system-ui, sans-serif", fontSize: '12.5px', borderLeftWidth: '3px' },
    '.cm-diagnostic-error': { borderLeftColor: '#f87171' },
    '.cm-diagnostic-warning': { borderLeftColor: '#fbbf24' },
    '.cm-diagnostic-info': { borderLeftColor: '#60a5fa' },
    '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy #f87171', textUnderlineOffset: '3px' },
    '.cm-lintRange-warning': { backgroundImage: 'none', textDecoration: 'underline wavy #fbbf24', textUnderlineOffset: '3px' },
    '.cm-lintRange-info': { backgroundImage: 'none', textDecoration: 'underline dotted #60a5fa', textUnderlineOffset: '3px' },
    '.cm-placeholder': { color: '#4b5068', fontStyle: 'normal' },
    '.cm-panels': { backgroundColor: '#14161f', color: '#d7dae6' },
    '.cm-searchMatch': { backgroundColor: 'rgba(251,191,36,0.25)' },
  },
  { dark: true },
);

const langExt = (language) => (language === 'python' ? python() : javascript({ jsx: true }));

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

export default function CodeEditor({ value, onChange, language = 'javascript', findings = [], selected = null, onCursorLine, placeholder = '', readOnly = false, onRun }) {
  const host = useRef(null);
  const view = useRef(null);
  const lang = useRef(new Compartment());
  const ro = useRef(new Compartment());
  const external = useRef(false);
  const cb = useRef({});
  cb.current = { onChange, onCursorLine, onRun };

  useEffect(() => {
    const state = EditorState.create({
      doc: value,
      extensions: [
        basicSetup,
        keymap.of([{ key: 'Mod-Enter', run: () => (cb.current.onRun ? (cb.current.onRun(), true) : false) }]),
        lang.current.of(langExt(language)),
        ro.current.of(EditorState.readOnly.of(readOnly)),
        syntaxHighlighting(oneDarkHighlightStyle),
        lintGutter(),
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
    return () => view.current.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // External value changes (load sample, apply fix) replace the document.
  useEffect(() => {
    const v = view.current;
    const current = v.state.doc.toString();
    if (value === current) return;
    // Not a user edit: do not echo it back through onChange.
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
    v.dispatch(setDiagnostics(v.state, toDiagnostics(v.state.doc, findings)));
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

  return <div className="code-editor" ref={host} />;
}

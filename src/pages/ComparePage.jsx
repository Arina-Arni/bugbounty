// Diff-based review: compare two versions of the same code and see which findings
// were fixed, which are new, and which are still there.
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight, CircleCheck, CirclePlus, Clock, Sparkles } from 'lucide-react';
import CodeEditor from '../components/CodeEditor.jsx';
import { CopyButton, DiffView, Rich, ScoreRing, Segmented, SeverityIcon } from '../components/ui.jsx';
import { LANGUAGES, compareVersions } from '../analyzer/index.js';
import { unifiedPatch } from '../analyzer/diff.js';
import { COMPARE_EXAMPLES } from '../analyzer/samples.js';
import { useStored } from '../store.js';

function useDebounced(value, delay) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

function Bucket({ kind, title, icon: Icon, items, hint }) {
  return (
    <div className={`bucket bucket-${kind}`}>
      <div className="bucket-head">
        <Icon size={16} />
        <h3>{title}</h3>
        <span className="bucket-count">{items.length}</span>
      </div>
      <p className="bucket-hint">{hint}</p>
      <ul>
        {items.map((f) => (
          <li key={f.id}>
            <SeverityIcon severity={f.severity} size={14} />
            <div>
              <strong>{f.title}</strong>
              <span>
                Line {f.line} · <Rich text={f.message} />
              </span>
            </div>
          </li>
        ))}
        {!items.length && <li className="bucket-empty">None</li>}
      </ul>
    </div>
  );
}

export default function ComparePage({ settings }) {
  const [state, setState] = useStored('compare', { language: 'javascript', ...COMPARE_EXAMPLES.javascript });
  const { language, before, after } = state;
  const set = (patch) => setState((s) => ({ ...s, ...patch }));
  // Switching language while the example is loaded swaps in that language's example.
  const changeLanguage = (l) => {
    const ex = COMPARE_EXAMPLES[language];
    if (before === ex.before && after === ex.after) setState({ language: l, ...COMPARE_EXAMPLES[l] });
    else set({ language: l });
  };
  const b = useDebounced(before, 300);
  const a = useDebounced(after, 300);
  const result = useMemo(() => compareVersions({ language, before: b, after: a, settings }), [language, b, a, settings]);
  const filename = LANGUAGES.find((l) => l.id === language)?.file;
  const delta = result.after.score - result.before.score;

  return (
    <div className="page compare-page">
      <div className="page-head">
        <div>
          <h1>Compare versions</h1>
          <p>Paste the code before and after a change. BugBounty reviews both and tells you what your change fixed, what it broke, and what is still there.</p>
        </div>
        <div className="page-actions">
          <Segmented size="sm" value={language} onChange={changeLanguage} options={LANGUAGES.map((l) => [l.id, l.label])} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ before: after, after: before })}>
            <ArrowLeftRight size={14} />
            Swap
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setState({ language, ...COMPARE_EXAMPLES[language] })}>
            <Sparkles size={14} />
            Load example
          </button>
        </div>
      </div>

      <div className="compare-editors">
        <section className="card compare-editor">
          <div className="editor-toolbar">
            <div className="file-tab">
              <span className="ver-dot ver-before" />
              Before
            </div>
            <span className="muted-sm">{result.before.counts.error + result.before.counts.warning + result.before.counts.info} findings</span>
          </div>
          <div className="editor-wrap">
            <CodeEditor value={before} onChange={(v) => set({ before: v })} language={language} placeholder="Original code…" />
          </div>
        </section>
        <section className="card compare-editor">
          <div className="editor-toolbar">
            <div className="file-tab">
              <span className="ver-dot ver-after" />
              After
            </div>
            <span className="muted-sm">{result.after.counts.error + result.after.counts.warning + result.after.counts.info} findings</span>
          </div>
          <div className="editor-wrap">
            <CodeEditor value={after} onChange={(v) => set({ after: v })} language={language} placeholder="Changed code…" />
          </div>
        </section>
      </div>

      <section className="card score-compare">
        <div className="sc-side">
          <ScoreRing score={result.before.score} grade={result.before.grade} size={64} stroke={6} />
          <span>Before</span>
        </div>
        <ArrowRight size={22} className="sc-arrow" />
        <div className="sc-side">
          <ScoreRing score={result.after.score} grade={result.after.grade} size={64} stroke={6} />
          <span>After</span>
        </div>
        <div className="sc-text">
          <div className={`sc-delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`}>
            {delta > 0 ? `+${delta}` : delta} points
          </div>
          <p>
            {result.fixed.length} fixed, {result.introduced.length} new, {result.remaining.length} still there.
            {result.introduced.length > 0 && ' Check the new ones before you ship this change.'}
          </p>
        </div>
      </section>

      <div className="buckets">
        <Bucket kind="fixed" title="Fixed by this change" icon={CircleCheck} items={result.fixed} hint="Found in Before, gone in After." />
        <Bucket kind="new" title="Introduced" icon={CirclePlus} items={result.introduced} hint="Not in Before: this change added them." />
        <Bucket kind="remaining" title="Still there" icon={Clock} items={result.remaining} hint="Present in both versions." />
      </div>

      <section className="card diff-card">
        <div className="diff-card-head">
          <h2>Line diff</h2>
          <CopyButton text={unifiedPatch(before, after, filename)} label="Copy as patch" />
        </div>
        <DiffView before={before} after={after} />
      </section>
    </div>
  );
}

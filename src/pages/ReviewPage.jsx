import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, CircleCheck, FileCode, Info, Plus, ShieldCheck, Sparkles, Wand2 } from 'lucide-react';
import CodeEditor from '../components/CodeEditor.jsx';
import BrainAnimation from '../components/BrainAnimation.jsx';
import ReviewBackdrop from '../components/ReviewBackdrop.jsx';
import FindingCard from '../components/FindingCard.jsx';
import { CopyButton, DiffView, Modal, ScoreRing, Segmented, SeverityIcon } from '../components/ui.jsx';
import { LANGUAGES, applyFix, applyFixes, createReview, summarize } from '../analyzer/index.js';
import { unifiedPatch } from '../analyzer/diff.js';
import { reviewMarkdown } from '../analyzer/report.js';
import { SAMPLES } from '../analyzer/samples.js';
import { replace } from '../router.js';

const VERDICT = { A: 'Looks clean', B: 'Minor issues', C: 'Needs attention', D: 'Risky', F: 'Likely broken' };
const fileFor = (language) => LANGUAGES.find((l) => l.id === language)?.file || 'snippet.txt';

function SampleMenu({ onPick }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="menu-wrap">
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Sparkles size={14} />
        Load sample
        <ChevronDown size={14} />
      </button>
      {open && (
        <>
          <div className="menu-backdrop" onClick={() => setOpen(false)} />
          <div className="menu" role="menu">
            {SAMPLES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() => {
                  setOpen(false);
                  onPick(s);
                }}
              >
                <span className={`lang-dot lang-${s.language}`} />
                <span>
                  <strong>{s.name}</strong>
                  <small>{s.blurb}</small>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default function ReviewPage({ routeId, reviews, saveReview, settings, toast, onOpenReview }) {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [review, setReview] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState('open');
  const [filter, setFilter] = useState('all');
  const [applyAll, setApplyAll] = useState(null);
  const [ms, setMs] = useState(null);
  const [cursorLine, setCursorLine] = useState(null);

  const reviewRef = useRef(null);
  reviewRef.current = review;
  const langRef = useRef(language);
  langRef.current = language;
  const timer = useRef(null);
  const cardRefs = useRef({});

  // Load the review named in the URL (or start empty).
  useEffect(() => {
    if (routeId && reviewRef.current?.id === routeId) return;
    const found = routeId && reviews.find((r) => r.id === routeId);
    if (found) {
      setCode(found.sourceCode);
      setLanguage(found.language);
      reviewRef.current = found;
      // Re-check with the current rules; resolved/dismissed statuses carry over.
      run(found.sourceCode, found.language);
    } else {
      setCode('');
      setReview(null);
      if (routeId) replace('/review');
    }
    setSelectedId(null);
    setTab('open');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId]);

  const run = useCallback(
    (nextCode, nextLang, { fresh = false, fixed = 0 } = {}) => {
      clearTimeout(timer.current);
      if (!nextCode.trim()) {
        setReview(null);
        return;
      }
      const t0 = performance.now();
      const prev = fresh ? null : reviewRef.current;
      const next = createReview({ language: nextLang, code: nextCode, settings, previous: prev });
      next.fixedCount = Math.max(0, (prev?.fixedCount || 0) + fixed);
      setMs(Math.max(1, Math.round(performance.now() - t0)));
      reviewRef.current = next;
      setReview(next);
      saveReview(next);
      onOpenReview(next.id);
      // tell the background animation (ReviewBackdrop) what was found / fixed
      window.dispatchEvent(new CustomEvent('bb:analyzed', { detail: { ...next.summary?.counts, fixed } }));
      if (window.location.hash !== `#/review/${next.id}`) replace(`/review/${next.id}`);
    },
    [settings, saveReview, onOpenReview],
  );

  // Rules changed on the Rules page: re-run with the new settings.
  const firstSettings = useRef(settings);
  useEffect(() => {
    if (firstSettings.current === settings) return;
    firstSettings.current = settings;
    if (code.trim()) run(code, language);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const onEdit = (value) => {
    setCode(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => run(value, langRef.current), 350);
  };

  const loadSample = (s) => {
    setCode(s.code);
    setLanguage(s.language);
    setSelectedId(null);
    setTab('open');
    setFilter('all');
    run(s.code, s.language, { fresh: true });
  };

  const startNew = () => {
    clearTimeout(timer.current);
    setCode('');
    setReview(null);
    reviewRef.current = null;
    setSelectedId(null);
    onOpenReview(null);
    replace('/review');
  };

  const changeLanguage = (l) => {
    setLanguage(l);
    if (code.trim()) run(code, l);
  };

  const findings = review?.findings || [];
  const summary = review?.summary || summarize([]);
  const selected = findings.find((f) => f.id === selectedId) || null;
  const openFindings = useMemo(() => findings.filter((f) => f.status === 'open'), [findings]);

  const tabs = [
    ['open', 'Open', findings.filter((f) => f.status === 'open').length],
    ['resolved', 'Resolved', findings.filter((f) => f.status === 'resolved').length],
    ['dismissed', 'Dismissed', findings.filter((f) => f.status === 'dismissed').length],
  ];
  const inTab = findings.filter((f) => f.status === tab);
  const visible = filter === 'all' ? inTab : inTab.filter((f) => f.severity === filter);
  const countIn = (sev) => inTab.filter((f) => f.severity === sev).length;

  useEffect(() => {
    if (selectedId) cardRefs.current[selectedId]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedId]);

  const setStatus = (f, status) => {
    const current = reviewRef.current;
    const next = { ...current, updatedAt: new Date().toISOString(), findings: current.findings.map((x) => (x.id === f.id ? { ...x, status } : x)) };
    next.summary = summarize(next.findings);
    reviewRef.current = next;
    setReview(next);
    saveReview(next);
    if (status !== 'open') {
      setSelectedId(null);
      toast({
        level: status === 'resolved' ? 'success' : 'info',
        title: status === 'resolved' ? 'Marked as resolved' : 'Finding dismissed',
        message: `${f.title} · line ${f.line}`,
        action: { label: 'Undo', run: () => setStatus(f, 'open') },
      });
    }
  };

  const applyOne = (f) => {
    const before = code;
    const after = applyFix(code, f.fix);
    setCode(after);
    setSelectedId(null);
    run(after, language, { fixed: 1 });
    toast({
      level: 'success',
      title: 'Fix applied',
      message: `${f.title} · line ${f.line}`,
      action: {
        label: 'Undo',
        run: () => {
          setCode(before);
          run(before, langRef.current, { fixed: -1 });
        },
      },
    });
  };

  const fixable = openFindings.filter((f) => f.fix);
  const openApplyAll = () => {
    const result = applyFixes(code, fixable.map((f) => f.fix));
    setApplyAll({ before: code, after: result.code, count: result.applied });
  };
  const confirmApplyAll = () => {
    const { before, after, count } = applyAll;
    setApplyAll(null);
    setCode(after);
    setSelectedId(null);
    run(after, language, { fixed: count });
    toast({
      level: 'success',
      title: `${count} fix${count === 1 ? '' : 'es'} applied`,
      message: 'Review what is left: findings without a safe fix need your judgement.',
      action: {
        label: 'Undo',
        run: () => {
          setCode(before);
          run(before, langRef.current, { fixed: -count });
        },
      },
    });
  };

  const filename = fileFor(language);
  const empty = !code.trim();

  return (
    <div className="review-page">
      <ReviewBackdrop />
      <section className="editor-pane card">
        <div className="editor-toolbar">
          <div className="file-tab">
            <FileCode size={14} />
            <span>{filename}</span>
            {review && <span className="file-title">— {review.title}</span>}
          </div>
          <div className="toolbar-actions">
            <Segmented
              size="sm"
              value={language}
              onChange={changeLanguage}
              options={LANGUAGES.map((l) => [l.id, l.label])}
            />
            <SampleMenu onPick={loadSample} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={startNew} title="Start a new review">
              <Plus size={14} />
              New
            </button>
          </div>
        </div>
        <div className="editor-wrap">
          <CodeEditor
            value={code}
            onChange={onEdit}
            language={language}
            findings={openFindings}
            selected={selected}
            onCursorLine={setCursorLine}
            onRun={() => run(code, language)}
            placeholder={'Paste or type code here, or load a sample from the menu above.\nFindings appear as you type.'}
          />
        </div>
        <div className="editor-status">
          <span className="status-ok">
            <ShieldCheck size={13} />
            Analyzed locally{ms != null && review ? ` in ${ms} ms` : ''} · code is never run or uploaded
          </span>
          <span>{code ? `${code.split('\n').length} lines` : ''}</span>
        </div>
      </section>

      <aside className="findings-pane card">
        {empty ? (
          <div className="start">
            <BrainAnimation className="start-brain" />
            <h2>Start a review</h2>
            <p>Paste code into the editor, or pick a prepared snippet. Each one hides real, common bugs.</p>
            <div className="sample-list">
              {SAMPLES.map((s) => (
                <button key={s.id} type="button" className="sample-card" onClick={() => loadSample(s)}>
                  <span className={`lang-chip lang-${s.language}`}>{s.language === 'python' ? 'Python' : 'JavaScript'}</span>
                  <strong>{s.name}</strong>
                  <small>{s.blurb}</small>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="summary">
              <ScoreRing score={summary.score} grade={summary.grade} />
              <div className="summary-text">
                <div className="verdict">{VERDICT[summary.grade]}</div>
                <div className="sev-counts">
                  <span className="cnt cnt-error">
                    <SeverityIcon severity="error" size={13} /> {summary.counts.error} error{summary.counts.error === 1 ? '' : 's'}
                  </span>
                  <span className="cnt cnt-warning">
                    <SeverityIcon severity="warning" size={13} /> {summary.counts.warning} warning{summary.counts.warning === 1 ? '' : 's'}
                  </span>
                  <span className="cnt cnt-info">
                    <SeverityIcon severity="info" size={13} /> {summary.counts.info} tip{summary.counts.info === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="progress-line">
                  {review?.fixedCount || 0} fixed · {summary.resolved} resolved · {summary.dismissed} dismissed
                </div>
              </div>
              {review && (
                <div className="summary-actions" title="Copy this review as Markdown, ready for a pull request comment">
                  <CopyButton text={reviewMarkdown(review, filename)} label="Report" />
                </div>
              )}
            </div>
            {fixable.length > 0 && (
              <button type="button" className="btn btn-primary btn-block" onClick={openApplyAll}>
                <Wand2 size={15} />
                Review & apply {fixable.length} safe fix{fixable.length === 1 ? '' : 'es'}
              </button>
            )}

            <div className="tabs" role="tablist">
              {tabs.map(([id, label, n]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>
                  {label}
                  <span className="tab-count">{n}</span>
                </button>
              ))}
            </div>
            <div className="filters">
              {[
                ['all', 'All', inTab.length],
                ['error', 'Errors', countIn('error')],
                ['warning', 'Warnings', countIn('warning')],
                ['info', 'Tips', countIn('info')],
              ].map(([id, label, n]) => (
                <button key={id} type="button" className={`chip chip-${id} ${filter === id ? 'active' : ''}`} onClick={() => setFilter(id)}>
                  {label} <span>{n}</span>
                </button>
              ))}
            </div>

            <div className="finding-list">
              {visible.map((f) => (
                <FindingCard
                  key={f.id}
                  ref={(el) => {
                    cardRefs.current[f.id] = el;
                  }}
                  finding={f}
                  code={code}
                  filename={filename}
                  selected={f.id === selectedId}
                  atCursor={f.line === cursorLine}
                  onSelect={setSelectedId}
                  onApply={applyOne}
                  onStatus={setStatus}
                />
              ))}
              {visible.length === 0 && (
                <div className="list-empty">
                  <CircleCheck size={26} />
                  <strong>{tab !== 'open' ? `No ${tab} findings` : inTab.length ? 'Nothing matches this filter' : findings.length ? 'All clear' : 'No issues found'}</strong>
                  <span>
                    {tab !== 'open' || inTab.length
                      ? 'Try another tab or filter.'
                      : findings.length
                        ? 'Every finding is fixed, resolved or dismissed. Nice work.'
                        : 'The checks found nothing to flag. That is a good sign, not a guarantee.'}
                  </span>
                </div>
              )}
            </div>
            <div className="disclaimer">
              <Info size={13} />
              Findings are suggestions, not proof of a bug. Click one to see why it matters and how to fix it.
            </div>
          </>
        )}
      </aside>

      {applyAll && (
        <Modal
          wide
          title={`Apply ${applyAll.count} safe fix${applyAll.count === 1 ? '' : 'es'}`}
          subtitle="Here is every change at once. Nothing is applied until you confirm, and you can undo it afterwards."
          onClose={() => setApplyAll(null)}
          footer={
            <>
              <CopyButton text={unifiedPatch(applyAll.before, applyAll.after, filename)} label="Copy as patch" className="btn btn-ghost" />
              <div className="spacer" />
              <button type="button" className="btn btn-ghost" onClick={() => setApplyAll(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={confirmApplyAll}>
                <Wand2 size={15} />
                Apply changes
              </button>
            </>
          }
        >
          <DiffView before={applyAll.before} after={applyAll.after} />
        </Modal>
      )}
    </div>
  );
}

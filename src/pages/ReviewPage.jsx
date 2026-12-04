import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ChevronDown,
  CircleCheck,
  FileCode,
  FlaskConical,
  Info,
  Languages,
  Plus,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  TestTube2,
  Upload,
  Wand2,
} from 'lucide-react';
import CodeEditor from '../components/CodeEditor.jsx';
import BrainAnimation from '../components/BrainAnimation.jsx';
import FindingCard from '../components/FindingCard.jsx';
import { CopyButton, DiffView, Modal, ScoreRing, Segmented, SeverityIcon } from '../components/ui.jsx';
import { LANGUAGES, applyFix, applyFixes, createReview, summarize } from '../analyzer/index.js';
import { detectLanguage } from '../analyzer/detect.js';
import { BUG_CATEGORIES } from '../analyzer/rules.js';
import { computeHealthDashboard, generateTestCases, simulateBugImpacts } from '../analyzer/features.js';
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

export default function ReviewPage({ routeId, reviews, saveReview, settings, toast, onOpenReview, mentor, setMentor, onAwardXp }) {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('javascript');
  const [review, setReview] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState('open');
  const [filter, setFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const [detectiveMode, setDetectiveMode] = useState(false);
  const [applyAll, setApplyAll] = useState(null);
  const [activeModal, setActiveModal] = useState(null); // 'health' | 'impact' | 'tests' | null
  const [ms, setMs] = useState(null);
  const [cursorLine, setCursorLine] = useState(null);
  const [uploadedName, setUploadedName] = useState('');

  const reviewRef = useRef(null);
  reviewRef.current = review;
  const langRef = useRef(language);
  langRef.current = language;
  const timer = useRef(null);
  const cardRefs = useRef({});
  const fileInputRef = useRef(null);

  const isBn = mentor?.lang === 'bn';

  // Load the review named in the URL (or start empty).
  useEffect(() => {
    if (routeId && reviewRef.current?.id === routeId) return;
    const found = routeId && reviews.find((r) => r.id === routeId);
    if (found) {
      setCode(found.sourceCode);
      setLanguage(found.language);
      reviewRef.current = found;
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
    const wasEmpty = !code.trim();
    setCode(value);
    clearTimeout(timer.current);

    let targetLang = langRef.current;
    if (wasEmpty && value.trim().length > 18) {
      const detected = detectLanguage(value);
      if (detected.confidence !== 'low' && detected.language !== targetLang) {
        targetLang = detected.language;
        setLanguage(targetLang);
        toast({
          level: 'info',
          title: `Auto-detected ${LANGUAGES.find((l) => l.id === targetLang)?.label}`,
          message: `Detected via ${detected.reason}`,
        });
      }
    }
    timer.current = setTimeout(() => run(value, targetLang), 350);
  };

  const handleFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    const detected = detectLanguage(text, file.name);
    setUploadedName(file.name);
    setCode(text);
    setLanguage(detected.language);
    setSelectedId(null);
    setTab('open');
    setFilter('all');
    setCatFilter('all');
    run(text, detected.language, { fresh: true });
    toast({
      level: 'success',
      title: `Loaded ${file.name}`,
      message: `Language auto-detected: ${LANGUAGES.find((l) => l.id === detected.language)?.label}`,
    });
  };

  const autoDetectNow = () => {
    if (!code.trim()) return;
    const detected = detectLanguage(code, uploadedName);
    setLanguage(detected.language);
    run(code, detected.language);
    toast({
      level: 'info',
      title: `Detected ${LANGUAGES.find((l) => l.id === detected.language)?.label}`,
      message: `Confidence: ${detected.confidence} (${detected.reason})`,
    });
  };

  const loadSample = (s) => {
    setUploadedName('');
    setCode(s.code);
    setLanguage(s.language);
    setSelectedId(null);
    setTab('open');
    setFilter('all');
    setCatFilter('all');
    run(s.code, s.language, { fresh: true });
  };

  const startNew = () => {
    clearTimeout(timer.current);
    setUploadedName('');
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

  const health = useMemo(() => computeHealthDashboard(findings, code), [findings, code]);
  const testCases = useMemo(() => generateTestCases(code, language, openFindings), [code, language, openFindings]);
  const impacts = useMemo(() => simulateBugImpacts(code, openFindings), [code, openFindings]);

  const tabs = [
    ['open', 'Open', findings.filter((f) => f.status === 'open').length],
    ['resolved', 'Resolved', findings.filter((f) => f.status === 'resolved').length],
    ['dismissed', 'Dismissed', findings.filter((f) => f.status === 'dismissed').length],
  ];
  const inTab = findings.filter((f) => f.status === tab);
  const bySev = filter === 'all' ? inTab : inTab.filter((f) => f.severity === filter);
  const visible = catFilter === 'all' ? bySev : bySev.filter((f) => f.category === catFilter);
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
      if (status === 'resolved') {
        onAwardXp?.({ xp: 15, bugsSolved: 1, criticalFixes: f.severity === 'error' ? 1 : 0, language });
      }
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
    onAwardXp?.({
      xp: f.severity === 'error' ? 40 : 25,
      bugsSolved: 1,
      criticalFixes: f.severity === 'error' ? 1 : 0,
      language,
    });
    toast({
      level: 'success',
      title: 'Fix applied (+XP)',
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
    const critCount = fixable.filter((f) => f.severity === 'error').length;
    setApplyAll(null);
    setCode(after);
    setSelectedId(null);
    run(after, language, { fixed: count });
    onAwardXp?.({ xp: count * 25 + critCount * 15, bugsSolved: count, criticalFixes: critCount, language });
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

  const filename = uploadedName || fileFor(language);
  const empty = !code.trim();

  return (
    <div className="review-page">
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
            <button type="button" className="btn btn-ghost btn-sm" onClick={autoDetectNow} title="Auto-detect language">
              <Sparkles size={13} />
              Auto
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".js,.jsx,.mjs,.cjs,.py,.cpp,.cc,.cxx,.h,.hpp,.c,.txt"
              hidden
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileInputRef.current?.click()} title="Upload code file">
              <Upload size={14} />
              Upload
            </button>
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
            onFileDrop={handleFile}
            placeholder={'Paste or drop a JS / Python / C++ file here, or load a sample above.\nLanguage is auto-detected and findings appear live.'}
          />
        </div>
        <div className="editor-status">
          <span className="status-ok">
            <ShieldCheck size={13} />
            Analyzed locally{ms != null && review ? ` in ${ms} ms` : ''} · code is never run or uploaded
          </span>
          <span>{code ? `${code.split('\n').length} lines` : 'Drag & drop supported'}</span>
        </div>
      </section>

      <aside className="findings-pane card">
        {/* AI Mentor Controls: Language (EN/বাংলা), Level (Beginner/Pro), & Detective Mode */}
        <div className="mentor-bar">
          <Segmented
            size="sm"
            value={mentor?.level || 'beginner'}
            onChange={(level) => setMentor({ ...mentor, level })}
            options={[['beginner', 'Beginner'], ['professional', 'Pro']]}
          />
          <button
            type="button"
            className={`btn btn-sm ${isBn ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMentor({ ...mentor, lang: isBn ? 'en' : 'bn' })}
            title="Switch explanation language"
          >
            <Languages size={13} />
            {isBn ? 'বাংলা অন' : 'EN / বাংলা'}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${detectiveMode ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setDetectiveMode((d) => !d)}
            title="Detective Mode: hide direct answers and solve with clues"
          >
            <SearchCheck size={13} />
            Detective
          </button>
        </div>

        {empty ? (
          <div className="start">
            <BrainAnimation className="start-brain" />
            <h2>Start a review</h2>
            <p>Paste or upload JS, Python, or C++ code — or try a prepared snippet with real bugs.</p>
            <div className="sample-list">
              {SAMPLES.map((s) => (
                <button key={s.id} type="button" className="sample-card" onClick={() => loadSample(s)}>
                  <span className={`lang-chip lang-${s.language}`}>
                    {s.language === 'cpp' ? 'C++' : s.language === 'python' ? 'Python' : 'JavaScript'}
                  </span>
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
                    <SeverityIcon severity="error" size={13} /> {summary.counts.error} critical
                  </span>
                  <span className="cnt cnt-warning">
                    <SeverityIcon severity="warning" size={13} /> {summary.counts.warning} warn
                  </span>
                  <span className="cnt cnt-info">
                    <SeverityIcon severity="info" size={13} /> {summary.counts.info} tip
                  </span>
                </div>
                <div className="progress-line">
                  {review?.fixedCount || 0} fixed · {summary.resolved} resolved · {summary.dismissed} dismissed
                </div>
              </div>
              {review && (
                <div className="summary-actions" title="Copy this review as Markdown">
                  <CopyButton text={reviewMarkdown(review, filename)} label="Report" />
                </div>
              )}
            </div>

            {/* Interactive Feature Buttons: Health Dashboard, Impact Simulator, Test Cases */}
            <div className="feature-btn-row">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveModal('health')}>
                <Activity size={13} />
                Health Score
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveModal('impact')}>
                <FlaskConical size={13} />
                Impact
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveModal('tests')}>
                <TestTube2 size={13} />
                Test Cases
              </button>
            </div>

            {fixable.length > 0 && !detectiveMode && (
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

            <div className="cat-filters">
              <button type="button" className={`chip ${catFilter === 'all' ? 'active' : ''}`} onClick={() => setCatFilter('all')}>
                All categories
              </button>
              {BUG_CATEGORIES.map((cat) => {
                const n = bySev.filter((f) => f.category === cat).length;
                if (n === 0 && catFilter !== cat) return null;
                return (
                  <button key={cat} type="button" className={`chip ${catFilter === cat ? 'active' : ''}`} onClick={() => setCatFilter(cat)}>
                    {cat} <span>{n}</span>
                  </button>
                );
              })}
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
                  mentor={mentor}
                  detectiveMode={detectiveMode}
                  onSimulate={() => setActiveModal('impact')}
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
              Findings are suggestions, not proof of a bug. Click one to see why it happens, how to fix it & how to avoid it.
            </div>
          </>
        )}
      </aside>

      {/* Apply All Safe Fixes Modal */}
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

      {/* Step 7: Code Health Score Dashboard Modal */}
      {activeModal === 'health' && (
        <Modal
          wide
          title={isBn ? 'কোড হেলথ ড্যাশবোর্ড' : 'Code Health Score Dashboard'}
          subtitle={isBn ? health.disclaimerBn : health.disclaimer}
          onClose={() => setActiveModal(null)}
        >
          <div className="health-modal">
            <div className="health-top">
              <ScoreRing score={health.overall} grade={health.overall >= 90 ? 'A' : health.overall >= 75 ? 'B' : health.overall >= 55 ? 'C' : health.overall >= 35 ? 'D' : 'F'} size={86} />
              <div>
                <span className={`health-badge tone-${health.statusTone}`}>{health.statusLabel}</span>
                <div className="health-counts">
                  <div><strong>{health.counts.criticalBugs}</strong><span>Critical bugs</span></div>
                  <div><strong>{health.counts.warnings}</strong><span>Warnings</span></div>
                  <div><strong>{health.counts.suggestions}</strong><span>Suggestions</span></div>
                </div>
              </div>
            </div>
            <div className="health-pillars">
              {health.pillars.map((p) => (
                <div key={p.id} className="pillar-card">
                  <div className="pillar-head">
                    <span>{isBn ? p.labelBn : p.label}</span>
                    <strong>{p.score}%</strong>
                  </div>
                  <div className="pillar-bar">
                    <div
                      className={`pillar-fill ${p.score >= 80 ? 'ok' : p.score >= 60 ? 'warn' : 'bad'}`}
                      style={{ width: `${p.score}%` }}
                    />
                  </div>
                  <small className="pillar-formula">{p.formula}</small>
                </div>
              ))}
            </div>
            <div className="health-formula-box">
              <strong>Transparent Calculation:</strong> {health.formulaSummary}
            </div>
          </div>
        </Modal>
      )}

      {/* Step 4: Bug Impact Simulator Modal */}
      {activeModal === 'impact' && (
        <Modal
          wide
          title={isBn ? 'বাগ ইমপ্যাক্ট সিমুলেটর' : 'Bug Impact Simulator'}
          subtitle={isBn ? 'এই কোডের বাগগুলো বাস্তব অ্যাপে কী ক্ষতি করতে পারে তা দেখুন।' : 'Simulated real-world consequences of the issues found in your editor (static simulation, no code executed).'}
          onClose={() => setActiveModal(null)}
          footer={
            <a href="#/simulator" className="btn btn-primary" onClick={() => setActiveModal(null)}>
              <FlaskConical size={14} /> Open Full Interactive Simulator
            </a>
          }
        >
          <div className="impact-modal-list">
            {impacts.length === 0 ? (
              <div className="list-empty">
                <CircleCheck size={24} />
                <strong>No high-risk runtime impacts detected</strong>
                <span>Try the interactive E-commerce checkout bug in the full Simulator!</span>
              </div>
            ) : (
              impacts.map((imp) => (
                <div key={imp.id} className="impact-item">
                  <div className="impact-head">
                    <SeverityIcon severity={imp.severity} size={16} />
                    <strong>{isBn ? imp.titleBn || imp.title : imp.title}</strong>
                    {imp.line && <span className="line-chip">Line {imp.line}</span>}
                  </div>
                  <p>{isBn ? imp.impactBn : imp.impactEn}</p>
                  {imp.suggestedFix && (
                    <pre className="sim-code-block is-fixed">{imp.suggestedFix}</pre>
                  )}
                </div>
              ))
            )}
          </div>
        </Modal>
      )}

      {/* Step 6: AI Test Case Generator Modal */}
      {activeModal === 'tests' && (
        <Modal
          wide
          title={isBn ? 'AI টেস্ট কেস জেনারেটর' : 'Generated Static Test Cases'}
          subtitle={isBn ? 'নিরাপদ স্ট্যাটিক বিশ্লেষণ থেকে তৈরি টেস্ট কেস (কোনো কোড রান করা হয়নি)।' : 'Analytical test cases designed to expose bugs in this snippet. Not executed in an unsafe runtime.'}
          onClose={() => setActiveModal(null)}
        >
          <div className="tc-table-wrap">
            <table className="tc-table">
              <thead>
                <tr>
                  <th>Input</th>
                  <th>Expected output</th>
                  <th>{isBn ? 'সম্ভাব্য ফলাফল' : 'Simulated outcome'}</th>
                </tr>
              </thead>
              <tbody>
                {testCases.map((tc) => (
                  <tr key={tc.id}>
                    <td>
                      <code>{tc.input}</code>
                      <small>{tc.reason}</small>
                    </td>
                    <td>{tc.expected}</td>
                    <td>
                      <span className={`tc-badge tc-${tc.outcome.toLowerCase()}`}>{tc.outcome}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      )}
    </div>
  );
}

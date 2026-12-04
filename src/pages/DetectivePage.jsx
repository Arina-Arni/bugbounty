// Step 3 (Detective Mode) & Step 8 (Gamification & Bug Hunting Challenges)
import { useState } from 'react';
import { Award, CheckCircle2, Eye, Flame, Lightbulb, RotateCcw, SearchCheck, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import CodeEditor from '../components/CodeEditor.jsx';
import { BADGES, DETECTIVE_CASES, getRankInfo } from '../analyzer/features.js';
import { analyze } from '../analyzer/index.js';
import { Rich } from '../components/ui.jsx';

export default function DetectivePage({ profile, onSolveCase, mentor, setMentor, toast }) {
  const [selectedId, setSelectedId] = useState(DETECTIVE_CASES[0].id);
  const current = DETECTIVE_CASES.find((c) => c.id === selectedId) || DETECTIVE_CASES[0];
  const [code, setCode] = useState(current.buggyCode);
  const [hintsShown, setHintsShown] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [verifiedState, setVerifiedState] = useState(null); // null | 'pass' | 'fail'

  const lang = mentor?.lang || 'en';
  const isBn = lang === 'bn';
  const rank = getRankInfo(profile?.xp || 0);
  const solvedCases = profile?.solvedCases || [];
  const isSolved = solvedCases.includes(current.id);
  const findings = analyze({ language: current.language, code });

  const pickCase = (c) => {
    setSelectedId(c.id);
    setCode(c.buggyCode);
    setHintsShown(0);
    setRevealed(false);
    setVerifiedState(null);
  };

  const resetCase = () => {
    setCode(current.buggyCode);
    setHintsShown(0);
    setRevealed(false);
    setVerifiedState(null);
  };

  const verifyFix = () => {
    const passed = current.verify(code);
    if (passed) {
      setVerifiedState('pass');
      if (!isSolved) {
        const bonus = revealed ? Math.round(current.xp * 0.4) : hintsShown === 0 ? current.xp + 30 : current.xp;
        onSolveCase({ caseId: current.id, xp: bonus, language: current.language });
      } else {
        toast({ level: 'success', title: isBn ? 'সঠিক সমাধান!' : 'Mystery solved!', message: `${current.number} verified cleanly.` });
      }
    } else {
      setVerifiedState('fail');
      toast({
        level: 'warning',
        title: isBn ? 'এখনো বাগটি রয়ে গেছে' : 'Bug still present',
        message: isBn ? 'সূত্র (Hint) দেখে কোডটি আরেকবার পরীক্ষা করুন।' : 'Check the clues and inspect the exact line in the editor.',
      });
    }
  };

  const revealSolution = () => {
    setRevealed(true);
    setCode(current.solutionCode);
    setVerifiedState(null);
  };

  const hints = current.hints[isBn ? 'bn' : 'en'];

  return (
    <div className="page detective-page">
      <div className="page-head">
        <div>
          <span className="eyebrow">
            <SearchCheck size={13} /> Step 3 & 8 · Detective Mode & Gamification
          </span>
          <h1>{isBn ? 'বাগ হান্টিং ডিটেকটিভ কেস' : 'Detective Mode & Bug Challenges'}</h1>
          <p>
            {isBn
              ? 'সরাসরি উত্তর না দেখে গোয়েন্দাদের মতো ক্লু ব্যবহার করে নিজেই বাগ ধরুন এবং XP জিতে র‍্যাংক বাড়ান।'
              : 'Follow detective clues to hunt down bugs yourself, build real debugging intuition, and earn XP, ranks & badges.'}
          </p>
        </div>
        <div className="page-actions">
          <div className="segmented segmented-sm" role="radiogroup">
            <button type="button" className={!isBn ? 'active' : ''} onClick={() => setMentor({ ...mentor, lang: 'en' })}>
              English
            </button>
            <button type="button" className={isBn ? 'active' : ''} onClick={() => setMentor({ ...mentor, lang: 'bn' })}>
              বাংলা
            </button>
          </div>
        </div>
      </div>

      {/* Gamification Rank & Badges Card */}
      <section className="card gamify-banner">
        <div className="gamify-rank">
          <div className="rank-emblem">
            <Trophy size={24} />
          </div>
          <div>
            <div className="rank-eyebrow">Developer Rank</div>
            <h2>{isBn ? rank.titleBn : rank.title}</h2>
            <div className="rank-sub">
              Level {rank.level} · <strong>{profile?.xp || 0} XP</strong>
              {rank.next && <span> · {rank.next.minXp - (profile?.xp || 0)} XP to {rank.next.title}</span>}
            </div>
            <div className="xp-bar">
              <div className="xp-bar-fill" style={{ width: `${rank.progress}%` }} />
            </div>
          </div>
        </div>

        <div className="gamify-stats">
          <div className="stat-box">
            <strong>{profile?.bugsSolved || 0}</strong>
            <span>{isBn ? 'বাগ সমাধান' : 'Bugs solved'}</span>
          </div>
          <div className="stat-box">
            <strong>{profile?.criticalFixes || 0}</strong>
            <span>{isBn ? 'ক্রিটিক্যাল ফিক্স' : 'Critical fixes'}</span>
          </div>
          <div className="stat-box">
            <strong>{solvedCases.length}/{DETECTIVE_CASES.length}</strong>
            <span>{isBn ? 'কেস সমাধান' : 'Cases solved'}</span>
          </div>
          <div className="stat-box">
            <strong>{BADGES.filter((b) => b.check(profile || {})).length}</strong>
            <span>{isBn ? 'ব্যাজ অর্জিত' : 'Badges earned'}</span>
          </div>
        </div>

        <div className="badges-row">
          {BADGES.map((b) => {
            const unlocked = b.check(profile || {});
            return (
              <div key={b.id} className={`badge-pill ${unlocked ? 'unlocked' : 'locked'}`} title={b.desc}>
                <Award size={14} />
                <span>{isBn ? b.nameBn : b.name}</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="detective-grid">
        {/* Case List */}
        <aside className="card case-sidebar">
          <div className="case-sidebar-head">
            <h3>{isBn ? 'ডিটেকটিভ কেসসমূহ' : 'Mystery Cases'}</h3>
            <span className="muted-sm">{solvedCases.length} cleared</span>
          </div>
          <div className="case-list">
            {DETECTIVE_CASES.map((c) => {
              const done = solvedCases.includes(c.id);
              const active = c.id === current.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={`challenge-card ${active ? 'active' : ''} ${done ? 'done' : ''}`}
                  onClick={() => pickCase(c)}
                >
                  <div className="ch-top">
                    <span className="ch-num">{c.number}</span>
                    <span className={`lang-chip lang-${c.language}`}>{c.language === 'cpp' ? 'C++' : c.language === 'python' ? 'Python' : 'JS'}</span>
                    <span className="ch-xp">+{c.xp} XP</span>
                  </div>
                  <strong>{isBn ? c.titleBn : c.title}</strong>
                  <div className="ch-foot">
                    <span className="muted-sm">{c.difficulty}</span>
                    {done && (
                      <span className="ch-solved">
                        <CheckCircle2 size={13} /> Solved
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Case Playground */}
        <section className="card case-workspace">
          <div className="case-head">
            <div>
              <div className="case-meta-row">
                <span className="ch-num">{current.number}</span>
                <span className={`lang-chip lang-${current.language}`}>{current.language === 'cpp' ? 'C++' : current.language === 'python' ? 'Python' : 'JavaScript'}</span>
                <span className="ch-xp">
                  <Flame size={12} /> {current.xp} XP
                </span>
              </div>
              <h2>{isBn ? current.titleBn : current.title}</h2>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetCase}>
              <RotateCcw size={14} />
              Reset
            </button>
          </div>

          <div className="mystery-banner">
            <strong>{isBn ? 'রহস্য (Mystery):' : 'Mystery:'}</strong>{' '}
            <span><Rich text={isBn ? current.mysteryBn : current.mysteryEn} /></span>
          </div>

          <div className="case-editor-wrap">
            <CodeEditor value={code} onChange={setCode} language={current.language} findings={findings} />
          </div>

          {hintsShown > 0 && (
            <div className="hints-stack">
              {hints.slice(0, hintsShown).map((h, idx) => (
                <div key={idx} className="hint-card">
                  <Lightbulb size={15} />
                  <div>
                    <strong>Clue #{idx + 1}:</strong> <Rich text={h} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {verifiedState === 'pass' && (
            <div className="verify-banner pass">
              <ShieldCheck size={18} />
              <div>
                <strong>{isBn ? 'অভিনন্দন! বাগটি সফলভাবে সমাধান হয়েছে!' : 'Case Closed! You solved the bug!'}</strong>
                <span>
                  {revealed
                    ? isBn ? 'সমাধান দেখে ভেরিফাই করা হয়েছে।' : 'Verified after viewing solution.'
                    : isBn ? 'নিজে সমাধান করার জন্য বোনাস XP যুক্ত হয়েছে!' : 'Full Detective XP awarded to your profile.'}
                </span>
              </div>
            </div>
          )}

          {verifiedState === 'fail' && (
            <div className="verify-banner fail">
              <Sparkles size={18} />
              <div>
                <strong>{isBn ? 'বাগটি এখনো কোডে আছে' : 'Not quite yet — the bug is still active'}</strong>
                <span>{isBn ? 'আরেকটি হিন্ট নিন অথবা এডিটরের লাল/হলুদ চিহ্নিত লাইন দেখুন।' : 'Try revealing a hint or inspecting the highlighted line above.'}</span>
              </div>
            </div>
          )}

          <div className="case-actions">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={hintsShown >= hints.length}
              onClick={() => setHintsShown((n) => Math.min(hints.length, n + 1))}
            >
              <Lightbulb size={15} />
              {hintsShown === 0 ? (isBn ? 'হিন্ট দেখুন (Reveal Hint)' : 'Reveal Hint') : `Next Hint (${hintsShown}/${hints.length})`}
            </button>
            <button type="button" className="btn btn-ghost" onClick={revealSolution}>
              <Eye size={15} />
              {isBn ? 'সমাধান দেখুন (Reveal Solution)' : 'Reveal Solution'}
            </button>
            <div className="spacer" />
            <button type="button" className="btn btn-primary" onClick={verifyFix}>
              <CheckCircle2 size={15} />
              {isBn ? 'আমার সমাধান যাচাই করো' : 'Verify My Fix'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

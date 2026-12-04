import { forwardRef, useState } from 'react';
import { BookOpen, CircleCheck, Eye, EyeOff, FlaskConical, Lightbulb, MessageCircleQuestion, ShieldAlert, Undo2, Wand2, Wrench } from 'lucide-react';
import { CopyButton, Rich, SeverityBadge, SeverityIcon } from './ui.jsx';
import { applyFix } from '../analyzer/index.js';
import { unifiedPatch } from '../analyzer/diff.js';
import { MENTOR_UI, explainFinding } from '../analyzer/mentor.js';

function FixPreview({ preview }) {
  const before = preview.before.split('\n');
  const after = preview.after.split('\n');
  return (
    <div className="fix-preview">
      {before.map((l, i) => (
        <div key={`b${i}`} className="fp-row fp-del">
          <span className="fp-ln">{preview.line + i}</span>
          <span className="fp-sign">−</span>
          <span className="fp-text">{l || ' '}</span>
        </div>
      ))}
      {after.join('\n') !== '' &&
        after.map((l, i) => (
          <div key={`a${i}`} className="fp-row fp-add">
            <span className="fp-ln">{preview.line + i}</span>
            <span className="fp-sign">+</span>
            <span className="fp-text">{l || ' '}</span>
          </div>
        ))}
      {after.join('\n') === '' && (
        <div className="fp-row fp-add">
          <span className="fp-ln" />
          <span className="fp-sign">+</span>
          <span className="fp-text fp-muted">(line removed)</span>
        </div>
      )}
    </div>
  );
}

const FindingCard = forwardRef(function FindingCard(
  { finding: f, code, filename, selected, atCursor, onSelect, onApply, onStatus, mentor = { lang: 'en', level: 'beginner' }, detectiveMode = false, onSimulate },
  ref,
) {
  const [hintOpen, setHintOpen] = useState(false);
  const [solutionOpen, setSolutionOpen] = useState(false);
  const open = f.status === 'open';
  const ui = MENTOR_UI[mentor.lang] || MENTOR_UI.en;
  const info = explainFinding(f, mentor);
  const showFull = !detectiveMode || !open || solutionOpen;

  return (
    <article
      ref={ref}
      className={`finding sev-border-${f.severity} ${selected ? 'selected' : ''} ${atCursor && !selected ? 'at-cursor' : ''} ${open ? '' : 'closed'}`}
      onClick={() => onSelect(selected ? null : f.id)}
    >
      <div className="finding-head">
        <SeverityIcon severity={f.severity} size={17} />
        <div className="finding-title">
          <h3>{f.title}</h3>
          <div className="finding-meta">
            <span className="line-chip">Line {f.line}</span>
            <SeverityBadge severity={f.severity} />
            {f.category && <span className="cat-chip">{info.categoryLabel}</span>}
            {f.fix && open && !detectiveMode && (
              <span className="fix-chip">
                <Wrench size={11} />
                Fix ready
              </span>
            )}
            {f.status !== 'open' && <span className={`status-chip status-${f.status}`}>{f.status}</span>}
          </div>
        </div>
      </div>
      <p className="finding-msg">
        <Rich text={f.message} />
      </p>

      {selected && (
        <div className="finding-detail" onClick={(e) => e.stopPropagation()}>
          {!showFull ? (
            <div className="detective-box">
              <div className="detective-head">
                <Lightbulb size={15} />
                <strong>{ui.detectiveClue}</strong>
              </div>
              <p className="detective-clue-text">
                <strong>Clue 1:</strong> <Rich text={info.clue1} />
              </p>
              {hintOpen && (
                <p className="detective-clue-text hint-revealed">
                  <strong>Clue 2:</strong> <Rich text={info.clue2} />
                </p>
              )}
              <p className="detective-prompt">
                {mentor.lang === 'bn'
                  ? 'এডিটরে নিজে কোডটি ঠিক করার চেষ্টা করুন — সমাধান হলেই XP পাবেন!'
                  : 'Try fixing this in the editor yourself — you earn bonus Detective XP!'}
              </p>
              <div className="detective-actions">
                {!hintOpen && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHintOpen(true)}>
                    <Lightbulb size={14} />
                    {ui.revealHint}
                  </button>
                )}
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setSolutionOpen(true)}>
                  <Eye size={14} />
                  {ui.revealSolution}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="explain">
                <div className="explain-row">
                  <BookOpen size={14} />
                  <div>
                    <h4>{ui.whyTitle}</h4>
                    <p><Rich text={info.why} /></p>
                  </div>
                </div>
                <div className="explain-row">
                  <Wrench size={14} />
                  <div>
                    <h4>{ui.howTitle}</h4>
                    <p><Rich text={info.how} /></p>
                  </div>
                </div>
                <div className="explain-row prevent">
                  <ShieldAlert size={14} />
                  <div>
                    <h4>{ui.preventTitle}</h4>
                    <p><Rich text={info.prevent} /></p>
                  </div>
                </div>
                <div className="explain-row question">
                  <MessageCircleQuestion size={14} />
                  <div>
                    <h4>{ui.questionTitle}</h4>
                    <p>{f.question}</p>
                  </div>
                </div>
              </div>

              {f.fix && open ? (
                <div className="fix-box">
                  <div className="fix-box-head">
                    <span>Suggested patch</span>
                    <code className="rule-id">{f.ruleId}</code>
                  </div>
                  <FixPreview preview={f.preview} />
                  <div className="fix-actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => onApply(f)}>
                      <Wand2 size={14} />
                      {f.fix.label}
                    </button>
                    <CopyButton text={unifiedPatch(code, applyFix(code, f.fix), filename)} label="Copy patch" />
                  </div>
                </div>
              ) : (
                open && (
                  <div className="no-fix">
                    No automatic fix for this one: the right change depends on what the code should do. Use the mentor guide above to decide.
                    <code className="rule-id">{f.ruleId}</code>
                  </div>
                )
              )}
            </>
          )}

          <div className="finding-actions">
            {onSimulate && open && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSimulate(f)}>
                <FlaskConical size={14} />
                Simulate impact
              </button>
            )}
            {open ? (
              <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onStatus(f, 'resolved')}>
                  <CircleCheck size={14} />
                  Resolve
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onStatus(f, 'dismissed')}>
                  <EyeOff size={14} />
                  Dismiss
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onStatus(f, 'open')}>
                <Undo2 size={14} />
                Reopen
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
});

export default FindingCard;

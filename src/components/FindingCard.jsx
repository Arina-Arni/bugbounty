import { forwardRef } from 'react';
import { BookOpen, CircleCheck, EyeOff, MessageCircleQuestion, Undo2, Wand2, Wrench } from 'lucide-react';
import { CopyButton, Rich, SeverityBadge, SeverityIcon } from './ui.jsx';
import { applyFix } from '../analyzer/index.js';
import { unifiedPatch } from '../analyzer/diff.js';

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

const FindingCard = forwardRef(function FindingCard({ finding: f, code, filename, selected, atCursor, onSelect, onApply, onStatus }, ref) {
  const open = f.status === 'open';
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
            {f.fix && open && (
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
          <div className="explain">
            <div className="explain-row">
              <BookOpen size={14} />
              <div>
                <h4>Why it matters</h4>
                <p>{f.why}</p>
              </div>
            </div>
            <div className="explain-row">
              <Wrench size={14} />
              <div>
                <h4>How to fix it</h4>
                <p>{f.how}</p>
              </div>
            </div>
            <div className="explain-row question">
              <MessageCircleQuestion size={14} />
              <div>
                <h4>Ask yourself</h4>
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
                No automatic fix for this one: the right change depends on what the code should do. Use the question above to decide.
                <code className="rule-id">{f.ruleId}</code>
              </div>
            )
          )}

          <div className="finding-actions">
            {open ? (
              <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onStatus(f, 'resolved')}>
                  <CircleCheck size={14} />
                  Mark resolved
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

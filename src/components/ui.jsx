// Small shared UI pieces.
import { useEffect, useState } from 'react';
import { Check, CircleAlert, Copy, Lightbulb, TriangleAlert, X } from 'lucide-react';
import { lineDiff } from '../analyzer/diff.js';

export const SEVERITY = {
  error: { label: 'Error', icon: CircleAlert },
  warning: { label: 'Warning', icon: TriangleAlert },
  info: { label: 'Tip', icon: Lightbulb },
};

export function SeverityIcon({ severity, size = 16 }) {
  const Icon = SEVERITY[severity]?.icon || Lightbulb;
  return <Icon size={size} className={`sev-icon sev-${severity}`} aria-label={SEVERITY[severity]?.label} />;
}

export function SeverityBadge({ severity }) {
  return (
    <span className={`sev-badge sev-${severity}`}>
      <SeverityIcon severity={severity} size={12} />
      {SEVERITY[severity]?.label}
    </span>
  );
}

/** Text with `backtick` spans rendered as inline code. */
export function Rich({ text }) {
  const parts = String(text || '').split(/(`[^`]+`)/g);
  return parts.map((p, i) => (p.startsWith('`') && p.endsWith('`') && p.length > 1 ? <code key={i}>{p.slice(1, -1)}</code> : p));
}

// grade colors come from the theme (styles.css: --grade-a … --grade-f)
const GRADE_COLOR = { A: 'var(--grade-a)', B: 'var(--grade-b)', C: 'var(--grade-c)', D: 'var(--grade-d)', F: 'var(--grade-f)' };

export function ScoreRing({ score, grade, size = 76, stroke = 7, label = true }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = GRADE_COLOR[grade] || 'var(--accent)';
  return (
    <div className="score-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'rgba(var(--ink), 0.07)' }} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ stroke: color, transition: 'stroke-dashoffset .6s ease, stroke .3s' }}
        />
      </svg>
      <div className="score-ring-inner">
        <span className="score-grade" style={{ color, fontSize: size * 0.34 }}>
          {grade}
        </span>
        {label && <span className="score-num">{score}</span>}
      </div>
    </div>
  );
}

export function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function CopyButton({ text, label = 'Copy', className = 'btn btn-ghost btn-sm', onCopied }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return undefined;
    const t = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setDone(true);
    onCopied?.();
  };
  return (
    <button type="button" className={className} onClick={copy}>
      {done ? <Check size={14} /> : <Copy size={14} />}
      {done ? 'Copied' : label}
    </button>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Side-by-side line numbers + colored rows. `context` hides long unchanged runs. */
export function DiffView({ before, after, context = 3 }) {
  const rows = lineDiff(before, after);
  const keep = rows.map((r, i) => r.type !== 'same' || rows.slice(Math.max(0, i - context), i + context + 1).some((x) => x.type !== 'same'));
  const out = [];
  let skipped = 0;
  rows.forEach((r, i) => {
    if (!keep[i]) {
      skipped += 1;
      return;
    }
    if (skipped) {
      out.push(
        <div key={`s${i}`} className="diff-skip">
          ⋯ {skipped} unchanged line{skipped > 1 ? 's' : ''}
        </div>,
      );
      skipped = 0;
    }
    out.push(
      <div key={i} className={`diff-row diff-${r.type}`}>
        <span className="diff-ln">{r.a ?? ''}</span>
        <span className="diff-ln">{r.b ?? ''}</span>
        <span className="diff-sign">{r.type === 'add' ? '+' : r.type === 'del' ? '−' : ' '}</span>
        <span className="diff-text">{r.text || ' '}</span>
      </div>,
    );
  });
  if (skipped) out.push(<div key="end" className="diff-skip">⋯ {skipped} unchanged line{skipped > 1 ? 's' : ''}</div>);
  if (!rows.some((r) => r.type !== 'same')) return <div className="diff-empty">No differences.</div>;
  return <div className="diff">{out}</div>;
}

export function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`toggle ${checked ? 'on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

export function Segmented({ value, options, onChange, disabled, size }) {
  return (
    <div className={`segmented ${size === 'sm' ? 'segmented-sm' : ''}`} role="radiogroup">
      {options.map(([v, label, cls]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          disabled={disabled}
          className={`${value === v ? 'active' : ''} ${cls || ''}`}
          onClick={() => onChange(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

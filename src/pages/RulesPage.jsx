// Configurable rules: turn checks on or off and change their severity, per language.
import { useState } from 'react';
import { Lock, RotateCcw, Wrench } from 'lucide-react';
import { Segmented, Toggle } from '../components/ui.jsx';
import { RULES } from '../analyzer/rules.js';
import { LANGUAGES } from '../analyzer/index.js';

const SEV_OPTIONS = [
  ['error', 'Error', 'seg-error'],
  ['warning', 'Warning', 'seg-warning'],
  ['info', 'Tip', 'seg-info'],
];

export default function RulesPage({ settings, setSettings, toast }) {
  const [language, setLanguage] = useState('javascript');
  const rules = RULES.filter((r) => r.language === language);
  const enabled = (r) => r.locked || settings[r.id]?.enabled !== false;
  const severity = (r) => settings[r.id]?.severity || r.severity;
  const update = (id, patch) => setSettings((s) => ({ ...s, [id]: { ...s[id], ...patch } }));
  const changed = Object.keys(settings).length;
  const onCount = rules.filter(enabled).length;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Rules</h1>
          <p>
            Choose which checks run and how serious each one is. Changes apply to your next review immediately. {onCount} of {rules.length}{' '}
            {LANGUAGES.find((l) => l.id === language).label} checks are on.
          </p>
        </div>
        <div className="page-actions">
          <Segmented size="sm" value={language} onChange={setLanguage} options={LANGUAGES.map((l) => [l.id, l.label])} />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={!changed}
            onClick={() => {
              setSettings({});
              toast({ level: 'success', title: 'Rules reset', message: 'All checks are back to their defaults.' });
            }}
          >
            <RotateCcw size={14} />
            Reset defaults
          </button>
        </div>
      </div>

      <div className="card rules-list">
        {rules.map((r) => (
          <div key={r.id} className={`rule-row ${enabled(r) ? '' : 'off'}`}>
            <Toggle checked={enabled(r)} disabled={r.locked} label={`Enable ${r.title}`} onChange={(v) => update(r.id, { enabled: v })} />
            <div className="rule-main">
              <div className="rule-title">
                <h3>{r.title}</h3>
                <code className="rule-id">{r.id}</code>
                {r.category && <span className="cat-chip">{r.category}</span>}
                {r.fixLabel && (
                  <span className="fix-chip">
                    <Wrench size={11} />
                    Auto-fix
                  </span>
                )}
                {r.locked && (
                  <span className="lock-chip">
                    <Lock size={11} /> Always on
                  </span>
                )}
              </div>
              <p>{r.why}</p>
            </div>
            <Segmented
              size="sm"
              value={severity(r)}
              disabled={!enabled(r) || r.locked}
              onChange={(v) => update(r.id, { severity: v })}
              options={SEV_OPTIONS}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

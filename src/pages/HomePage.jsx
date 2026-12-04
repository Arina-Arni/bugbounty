import { ArrowRight, BookOpen, CircleAlert, GitCompareArrows, Lock, MessageCircleQuestion, ShieldCheck, SlidersHorizontal, Sparkles, TriangleAlert, Wand2 } from 'lucide-react';
import { useState } from 'react';
import { SAMPLES } from '../analyzer/samples.js';
import NeuralBrain from '../components/NeuralBrain.jsx';

const FEATURES = [
  { icon: BookOpen, title: 'Explains every finding', text: 'Each issue comes with why it matters, how to fix it, and a debugging question, not just a rule name.' },
  { icon: Wand2, title: 'Safe one-click fixes', text: 'See the exact patch before you apply it. Copy it as a diff, or apply all safe fixes at once, with undo.' },
  { icon: GitCompareArrows, title: 'Compare two versions', text: 'Paste before and after. See which bugs your change fixed, which it introduced, and which remain.' },
  { icon: SlidersHorizontal, title: 'Your rules', text: 'JavaScript and Python. Turn checks on or off and set how serious each one is.' },
];

const STEPS = [
  ['Paste code', 'Or load one of the prepared snippets. JavaScript or Python.'],
  ['Read the findings', 'Errors, warnings and tips, each pinned to its line in the editor.'],
  ['Fix or decide', 'Apply a suggested patch, mark it resolved, or dismiss it as a false alarm.'],
];

const kw = (t) => <span className="kw">{t}</span>;
const fn = (t) => <span className="fn">{t}</span>;
const str = (t) => <span className="str">{t}</span>;

// [line number, code, is the buggy line]
const MOCK_LINES = [
  ['11', <>{kw('function')} {fn('showTotal')}(items) {'{'}</>],
  ['12', <>{'  '}{kw('const')} total = {fn('getCartTotal')}(items);</>],
  ['13', <>{'  '}{kw('const')} label = document.{fn('querySelector')}({str('"#total"')});</>],
  [
    '14',
    <>
      {'  '}
      <span className="squiggle-warn">label.textContent</span> = {str('"Total: $"')} + <span className="squiggle-err">totl</span>;
    </>,
    true,
  ],
  ['15', <>{'  '}{kw('return')} total;</>],
  ['16', <>{'}'}</>],
];

export default function HomePage({ onSample }) {
  const [replay, setReplay] = useState(0);
  return (
    <div className="home">
      <section className="hero">
        {/* Background: a glowing neural-network brain that assembles itself, then thinks. */}
        <NeuralBrain replay={replay} />
        <div className="hero-copy">
          <span className="eyebrow reveal" style={{ '--d': '0.05s' }}>
            <Sparkles size={13} /> The code review detective
          </span>
          <h1 className="reveal" style={{ '--d': '0.15s' }}>
            Catch the bug <span className="grad">before your reviewer does.</span>
          </h1>
          <p className="lead reveal" style={{ '--d': '0.3s' }}>
            BugBounty reviews a snippet in milliseconds and explains each problem like a patient senior developer: what is wrong, why it breaks, and how to fix it.
          </p>
          <div className="hero-cta reveal" style={{ '--d': '0.42s' }}>
            <a href="#/review" className="btn btn-primary btn-lg">
              Start a review <ArrowRight size={17} />
            </a>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => onSample(SAMPLES[0])}>
              Try the demo snippet
            </button>
          </div>
          <div className="hero-trust reveal" style={{ '--d': '0.55s' }}>
            <span>
              <Lock size={13} /> Code never leaves your browser
            </span>
            <span>
              <ShieldCheck size={13} /> Nothing is executed
            </span>
            <span>
              <Sparkles size={13} /> No AI service, no account
            </span>
          </div>
        </div>

        {/* Intro animation: the code types in, a scan line sweeps over it, the buggy line lights up
            and the findings pop in. Click it to replay. Pure CSS; off when reduced motion is on. */}
        <div className="hero-visual dark-island" aria-hidden="true" key={replay} onClick={() => setReplay((n) => n + 1)} title="Click to replay">
          <div className="mock-editor">
            <div className="mock-bar">
              <i className="dot" />
              <i className="dot" />
              <i className="dot" />
              <span className="mock-file">cart.js</span>
              <span className="mock-status">
                <b className="st-scan">
                  <i />
                  Scanning…
                </b>
                <b className="st-done">2 issues found</b>
              </span>
            </div>
            <div className="mock-code">
              <div className="scan" />
              {MOCK_LINES.map(([n, content, bug], i) => (
                <div key={n} className={`mock-line ${bug ? 'bug' : ''}`} style={{ '--i': i }}>
                  <span className="ln">{n}</span>
                  <span className="code">{content}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mock-card mock-card-err">
            <CircleAlert size={16} />
            <div>
              <strong>Undefined variable · line 14</strong>
              <span>
                <code>totl</code> is not defined. Did you mean <code>total</code>?
              </span>
            </div>
          </div>
          <div className="mock-card mock-card-warn">
            <TriangleAlert size={16} />
            <div>
              <strong>Possible null access · line 14</strong>
              <span>
                <code>querySelector()</code> returns null when nothing matches.
              </span>
            </div>
          </div>
          <div className="mock-card mock-card-q">
            <MessageCircleQuestion size={16} />
            <div>
              <strong>Ask yourself</strong>
              <span>What should happen when the element is not found?</span>
            </div>
          </div>
        </div>
      </section>

      <section className="features">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="feature card">
            <div className="feature-icon">
              <Icon size={19} />
            </div>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </section>

      <section className="how">
        <h2>How it works</h2>
        <div className="steps">
          {STEPS.map(([title, text], i) => (
            <div key={title} className="step">
              <span className="step-n">{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="safety card">
        <ShieldCheck size={22} />
        <div>
          <h3>Suggestions, not verdicts</h3>
          <p>
            Static checks can be wrong, so every finding is a suggestion for you to judge, never proof of a bug. Your code is parsed in this tab with ESLint and BugBounty's own checks; it is never run,
            never uploaded and never sent to an AI service.
          </p>
        </div>
      </section>
    </div>
  );
}

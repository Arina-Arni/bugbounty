import { ArrowRight, BookOpen, CircleAlert, GitCompareArrows, Lock, MessageCircleQuestion, ShieldCheck, SlidersHorizontal, Sparkles, TriangleAlert, Wand2 } from 'lucide-react';
import { SAMPLES } from '../analyzer/samples.js';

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

export default function HomePage({ onSample }) {
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">
            <Sparkles size={13} /> The code review detective
          </span>
          <h1>
            Catch the bug <span className="grad">before your reviewer does.</span>
          </h1>
          <p className="lead">
            BugBounty reviews a snippet in milliseconds and explains each problem like a patient senior developer: what is wrong, why it breaks, and how to fix it.
          </p>
          <div className="hero-cta">
            <a href="#/review" className="btn btn-primary btn-lg">
              Start a review <ArrowRight size={17} />
            </a>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => onSample(SAMPLES[0])}>
              Try the demo snippet
            </button>
          </div>
          <div className="hero-trust">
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

        <div className="hero-visual" aria-hidden="true">
          <div className="mock-editor">
            <div className="mock-bar">
              <i />
              <i />
              <i />
              <span>cart.js</span>
            </div>
            <pre>
              <span className="ln">14</span>
              <span className="kw">function</span> <span className="fn">showTotal</span>(items) {'{'}
              {'\n'}
              <span className="ln">15</span>
              {'  '}
              <span className="kw">const</span> label = document.<span className="fn">querySelector</span>(<span className="str">"#total"</span>);
              {'\n'}
              <span className="ln">16</span>
              <span className="mock-hl">
                {'  '}
                <span className="squiggle-warn">label.textContent</span> = <span className="str">"Total: "</span> + <span className="squiggle-err">totl</span>;
              </span>
              {'\n'}
              <span className="ln">17</span>
              {'}'}
            </pre>
          </div>
          <div className="mock-card mock-card-err">
            <CircleAlert size={16} />
            <div>
              <strong>Undefined variable · line 16</strong>
              <span>
                <code>totl</code> is not defined. Did you mean <code>total</code>?
              </span>
            </div>
          </div>
          <div className="mock-card mock-card-warn">
            <TriangleAlert size={16} />
            <div>
              <strong>Possible null access · line 16</strong>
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

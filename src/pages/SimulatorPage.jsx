// Step 4 (Bug Impact Simulator) & Step 6 (AI Test Case Generator)
import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FlaskConical, Play, ShieldAlert, Sparkles, TestTube2, XCircle } from 'lucide-react';
import CodeEditor from '../components/CodeEditor.jsx';
import { SIMULATOR_PRESETS, generateTestCases, simulateBugImpacts } from '../analyzer/features.js';
import { LANGUAGES, analyze } from '../analyzer/index.js';
import { detectLanguage } from '../analyzer/detect.js';
import { Segmented } from '../components/ui.jsx';

const DEFAULT_TEST_SNIPPET = `function divide(a, b) {
  return a / b;
}`;

export default function SimulatorPage({ mentor, setMentor }) {
  const isBn = mentor?.lang === 'bn';

  // Step 4: Interactive E-Commerce Checkout Simulator
  const [balance, setBalance] = useState(500);
  const [price, setPrice] = useState(500);
  const [useFixedCheckout, setUseFixedCheckout] = useState(false);
  const [activePreset, setActivePreset] = useState(SIMULATOR_PRESETS[0]);

  const buggyResult = balance > price;
  const fixedResult = balance >= price;
  const currentResult = useFixedCheckout ? fixedResult : buggyResult;
  const mismatch = !useFixedCheckout && balance === price;

  // Step 6: Live AI Test Case Generator
  const [testCode, setTestCode] = useState(DEFAULT_TEST_SNIPPET);
  const [testLang, setTestLang] = useState('javascript');
  const testFindings = useMemo(() => analyze({ language: testLang, code: testCode }), [testLang, testCode]);
  const testCases = useMemo(() => generateTestCases(testCode, testLang, testFindings), [testCode, testLang, testFindings]);
  const dynamicImpacts = useMemo(() => simulateBugImpacts(testCode, testFindings), [testCode, testFindings]);

  const handleTestCodeChange = (val) => {
    setTestCode(val);
    if (!testCode.trim() && val.trim().length > 15) {
      const detected = detectLanguage(val);
      if (detected.confidence !== 'low') setTestLang(detected.language);
    }
  };

  return (
    <div className="page simulator-page">
      <div className="page-head">
        <div>
          <span className="eyebrow">
            <FlaskConical size={13} /> Step 4 & 6 · Bug Impact Simulator & Test Case Generator
          </span>
          <h1>{isBn ? 'বাগ ইমপ্যাক্ট সিমুলেটর ও টেস্ট কেস' : 'Bug Impact Simulator & Test Generator'}</h1>
          <p>
            {isBn
              ? 'একটি ছোট বাগ বাস্তব অ্যাপ ও ব্যবসায় কী ক্ষতি করতে পারে তা দেখুন এবং স্বয়ংক্রিয়ভাবে টেস্ট কেস তৈরি করুন (নিরাপদ স্ট্যাটিক সিমুলেশন)।'
              : 'Explore real-world customer & business consequences of bugs and generate targeted test cases safely without executing untrusted code.'}
          </p>
        </div>
        <div className="page-actions">
          <Segmented
            size="sm"
            value={mentor?.lang || 'en'}
            onChange={(l) => setMentor({ ...mentor, lang: l })}
            options={[['en', 'English'], ['bn', 'বাংলা']]}
          />
        </div>
      </div>

      {/* Step 4: Interactive E-Commerce Checkout Simulation */}
      <section className="card sim-hero-card">
        <div className="sim-card-head">
          <div>
            <h2>{isBn ? 'উদাহরণ: ই-কমার্স চেকআউট বাগ সিমুলেটর' : 'Interactive Scenario: E-Commerce Checkout Bug'}</h2>
            <p className="muted-sm">
              {isBn
                ? 'বাগ থাকলে বাস্তব কাস্টমারের সাথে কী ঘটে তা মান পরিবর্তন করে নিজেই পরীক্ষা করুন।'
                : 'Adjust customer balance and product price to see how `>` vs `>=` affects real customers.'}
            </p>
          </div>
          <Segmented
            size="sm"
            value={useFixedCheckout ? 'fixed' : 'buggy'}
            onChange={(v) => setUseFixedCheckout(v === 'fixed')}
            options={[
              ['buggy', 'Buggy: balance > price'],
              ['fixed', 'Fixed: balance >= price'],
            ]}
          />
        </div>

        <div className="sim-checkout-grid">
          <div className="sim-code-col">
            <div className="sim-code-label">
              <span>{useFixedCheckout ? 'Suggested Fix' : 'Buggy Code'}</span>
              <code className="rule-id">{useFixedCheckout ? 'balance >= price' : 'balance > price'}</code>
            </div>
            <pre className={`sim-code-block ${useFixedCheckout ? 'is-fixed' : 'is-buggy'}`}>
              {useFixedCheckout
                ? `if (balance >= price) {\n  purchase();\n}`
                : `if (balance > price) {\n  purchase();\n}`}
            </pre>

            <div className="sim-sliders">
              <label>
                <span>Customer balance: <strong>${balance}</strong></span>
                <input type="range" min="100" max="1000" step="50" value={balance} onChange={(e) => setBalance(Number(e.target.value))} />
              </label>
              <label>
                <span>Product price: <strong>${price}</strong></span>
                <input type="range" min="100" max="1000" step="50" value={price} onChange={(e) => setPrice(Number(e.target.value))} />
              </label>
            </div>
          </div>

          <div className="sim-outcome-col">
            <div className="sim-values">
              <div className="sim-val-box">
                <span>Customer balance</span>
                <strong>${balance}</strong>
              </div>
              <div className="sim-val-box">
                <span>Product price</span>
                <strong>${price}</strong>
              </div>
            </div>

            <div className={`sim-status-banner ${mismatch ? 'rejected' : currentResult ? 'approved' : 'declined'}`}>
              {mismatch ? <XCircle size={20} /> : currentResult ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
              <div>
                <strong>
                  {mismatch
                    ? isBn ? 'পেমেন্ট ভুলভাবে রিজেক্ট হয়েছে!' : 'Payment rejected incorrectly!'
                    : currentResult
                      ? isBn ? 'পেমেন্ট সফলভাবে সম্পন্ন হয়েছে' : 'Purchase approved'
                      : isBn ? 'অপর্যাপ্ত ব্যালেন্স — পেমেন্ট বাতিল' : 'Insufficient balance — correctly declined'}
                </strong>
                <span>
                  {mismatch
                    ? isBn
                      ? 'Business impact: পর্যাপ্ত balance ($500) থাকা সত্ত্বেও customer product কিনতে পারবে না।'
                      : 'Business impact: Customer has enough balance, yet checkout fails and loses revenue.'
                    : currentResult
                      ? 'Customer receives order confirmation smoothly.'
                      : 'Balance is genuinely below product price.'}
                </span>
              </div>
            </div>

            <div className="sim-quick-btns">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setBalance(500);
                  setPrice(500);
                  setUseFixedCheckout(false);
                }}
              >
                <Play size={13} /> Test $500 vs $500 Bug
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setUseFixedCheckout(true)}>
                <Sparkles size={13} /> Apply &gt;= Fix
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Preset Real-World Scenarios */}
      <section className="sim-presets-section">
        <h2>{isBn ? 'আরও রিয়েল-ওয়ার্ল্ড বাগ ইমপ্যাক্ট' : 'More Real-World Bug Impact Scenarios'}</h2>
        <div className="preset-tabs">
          {SIMULATOR_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip ${activePreset.id === p.id ? 'active' : ''}`}
              onClick={() => setActivePreset(p)}
            >
              {isBn ? p.titleBn : p.title}
            </button>
          ))}
        </div>
        <div className="card preset-detail">
          <div className="preset-impact">
            <ShieldAlert size={18} />
            <div>
              <strong>{isBn ? activePreset.titleBn : activePreset.title}</strong>
              <p>{isBn ? activePreset.impactBn : activePreset.impactEn}</p>
            </div>
          </div>
          <div className="preset-diff">
            <div>
              <span className="diff-label del">Before fix</span>
              <pre className="sim-code-block is-buggy">{activePreset.buggyCode}</pre>
            </div>
            <div>
              <span className="diff-label add">Suggested fix</span>
              <pre className="sim-code-block is-fixed">{activePreset.fixedCode}</pre>
            </div>
          </div>
        </div>
      </section>

      {/* Step 6: AI Test Case Generator */}
      <section className="card tc-section">
        <div className="sim-card-head">
          <div>
            <h2>
              <TestTube2 size={18} /> {isBn ? 'AI টেস্ট কেস জেনারেটর' : 'AI Test Case Generator'}
            </h2>
            <p className="muted-sm">
              {isBn
                ? 'কোড বিশ্লেষণ করে সম্ভাব্য Pass/Fail টেস্ট কেস তৈরি করা হয়েছে (নিরাপদ স্ট্যাটিক বিশ্লেষণ — কোড রান করা হয়নি)।'
                : 'Generated analytical test cases to verify edge cases. Static simulation only — no arbitrary code is executed.'}
            </p>
          </div>
          <div className="page-actions">
            <Segmented
              size="sm"
              value={testLang}
              onChange={setTestLang}
              options={LANGUAGES.map((l) => [l.id, l.label])}
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setTestLang('javascript');
                setTestCode(`function divide(a, b) {\n  return a / b;\n}`);
              }}
            >
              Division Example
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setTestLang('javascript');
                setTestCode(`function checkout(balance, price) {\n  if (balance > price) {\n    return purchase();\n  }\n}`);
              }}
            >
              Checkout Example
            </button>
          </div>
        </div>

        <div className="tc-grid">
          <div className="tc-editor">
            <CodeEditor value={testCode} onChange={handleTestCodeChange} language={testLang} findings={testFindings} />
          </div>
          <div className="tc-table-wrap">
            <table className="tc-table">
              <thead>
                <tr>
                  <th>Input</th>
                  <th>Expected output</th>
                  <th>{isBn ? 'সম্ভাব্য বর্তমান ফলাফল' : 'Simulated outcome'}</th>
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
            {dynamicImpacts.length > 0 && (
              <div className="tc-impacts-mini">
                <strong>{isBn ? 'শনাক্তকৃত ইমপ্যাক্ট:' : 'Detected code impacts:'}</strong>
                {dynamicImpacts.slice(0, 2).map((imp) => (
                  <div key={imp.id} className="tc-impact-item">
                    <span>• {isBn ? imp.impactBn : imp.impactEn}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

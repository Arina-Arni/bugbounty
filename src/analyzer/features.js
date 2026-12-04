// Core implementations for:
//   Step 3: Detective Mode mystery cases
//   Step 4: Bug Impact Simulator (predefined real-world scenarios + dynamic finding simulation)
//   Step 6: AI Test Case Generator (static analytical test cases, no arbitrary code execution)
//   Step 7: Code Health Score Dashboard (Security, Reliability, Performance, Readability + formula)
//   Step 8: Gamification (Developer Ranks, Levels, XP, Badges)

// ==================== Step 7: Code Health Score Dashboard ====================
export function computeHealthDashboard(findings = [], code = '') {
  const open = findings.filter((f) => f.status === 'open');
  const criticalBugs = open.filter((f) => f.severity === 'error' || f.category === 'Critical Error').length;
  const securityCount = open.filter((f) => f.category === 'Security Vulnerability').length;
  const perfCount = open.filter((f) => f.category === 'Performance Issue').length;
  const qualityCount = open.filter((f) => f.category === 'Code Quality').length;
  const logicCount = open.filter((f) => f.category === 'Logical Bug').length;

  const warnings = open.filter((f) => f.severity === 'warning').length;
  const suggestions = open.filter((f) => f.severity === 'info').length;

  const hasCode = Boolean(code && code.trim());
  const clamp = (n) => Math.max(5, Math.min(100, Math.round(n)));

  // Transparent deterministic formulas
  const security = hasCode ? clamp(100 - securityCount * 28 - open.filter((f) => /unsafe|secret|eval|cstr|system/.test(f.ruleId)).length * 10) : 100;
  const reliability = hasCode ? clamp(100 - criticalBugs * 20 - logicCount * 11 - warnings * 4) : 100;
  const performance = hasCode ? clamp(100 - perfCount * 18 - open.filter((f) => /loop|endl|pass-by-value/.test(f.ruleId)).length * 8) : 100;
  const readability = hasCode ? clamp(100 - qualityCount * 9 - suggestions * 4 - (open.some((f) => f.ruleId === 'py/mixed-indent') ? 15 : 0)) : 100;

  const overall = Math.round(security * 0.3 + reliability * 0.35 + performance * 0.15 + readability * 0.2);

  let statusLabel = 'Healthy';
  let statusTone = 'ok';
  if (overall < 55 || criticalBugs >= 3 || security < 60) {
    statusLabel = 'Critical risk';
    statusTone = 'error';
  } else if (overall < 85 || criticalBugs > 0 || warnings > 1) {
    statusLabel = 'Needs improvement';
    statusTone = 'warning';
  }

  return {
    overall,
    statusLabel,
    statusTone,
    counts: {
      criticalBugs,
      warnings,
      suggestions,
    },
    pillars: [
      {
        id: 'security',
        label: 'Security',
        labelBn: 'নিরাপত্তা',
        score: security,
        formula: `100 − (${securityCount} security findings × 28)`,
      },
      {
        id: 'reliability',
        label: 'Reliability',
        labelBn: 'নির্ভরযোগ্যতা',
        score: reliability,
        formula: `100 − (${criticalBugs} critical × 20) − (${logicCount} logic × 11) − (${warnings} warnings × 4)`,
      },
      {
        id: 'performance',
        label: 'Performance',
        labelBn: 'পারফরম্যান্স',
        score: performance,
        formula: `100 − (${perfCount} performance issues × 18)`,
      },
      {
        id: 'readability',
        label: 'Readability',
        labelBn: 'পঠনযোগ্যতা',
        score: readability,
        formula: `100 − (${qualityCount} quality × 9) − (${suggestions} suggestions × 4)`,
      },
    ],
    formulaSummary: 'Overall = 30% Security + 35% Reliability + 15% Performance + 20% Readability.',
    disclaimer: 'Indicative code quality score based on static pattern checks — not a verified security certification.',
    disclaimerBn: 'এটি স্ট্যাটিক কোড চেকের ওপর ভিত্তি করে একটি নির্দেশনামূলক (indicative) স্কোর — কোনো ভেরিফায়েড সিকিউরিটি সার্টিফিকেশন নয়।',
  };
}

// ==================== Step 6: AI Test Case Generator ====================
export function generateTestCases(code = '', language = 'javascript', findings = []) {
  const cases = [];
  const src = String(code || '');

  // 1. Division / arithmetic function detection (exact match for divide/calc examples + general division)
  const divFn = src.match(/(?:function|def|double|float|int)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
  const hasDiv = /\/(?![/*])/.test(src);
  if (hasDiv) {
    const fnName = divFn ? divFn[1] : 'divide';
    const hasZeroGuard = findings.every((f) => !f.ruleId.includes('div') && !f.ruleId.includes('division-by-zero')) &&
      /(?:===\s*0|==\s*0|!=\s*0|!==\s*0|ZeroDivisionError|if\s*\(\s*!\s*\w+\s*\))/.test(src);
    cases.push(
      { id: 'tc-div-1', input: `${fnName}(10, 2)`, expected: '5', outcome: 'Pass', reason: 'Standard positive integers divide cleanly.' },
      { id: 'tc-div-2', input: `${fnName}(20, 5)`, expected: '4', outcome: 'Pass', reason: 'Exact multiple division.' },
      {
        id: 'tc-div-3',
        input: `${fnName}(10, 0)`,
        expected: 'Error handled safely',
        outcome: hasZeroGuard ? 'Pass' : 'Fail',
        reason: hasZeroGuard
          ? 'Zero denominator guard detected in code.'
          : language === 'javascript'
            ? 'Returns Infinity without throwing or handling error.'
            : 'Raises ZeroDivisionError / undefined behavior on 0.',
      },
    );
  }

  // 2. Balance / Checkout boundary condition (> vs >=)
  if (/balance\s*>\s*price/i.test(src)) {
    cases.push(
      { id: 'tc-chk-1', input: 'balance = $600, price = $500', expected: 'Purchase succeeds', outcome: 'Pass', reason: 'Strictly greater balance passes.' },
      { id: 'tc-chk-2', input: 'balance = $500, price = $500', expected: 'Purchase succeeds', outcome: 'Fail', reason: 'Uses `>` instead of `>=`, so exact balance is rejected!' },
      { id: 'tc-chk-3', input: 'balance = $400, price = $500', expected: 'Payment declined', outcome: 'Pass', reason: 'Insufficient balance properly blocked.' },
    );
  } else if (/balance\s*>=\s*price/i.test(src)) {
    cases.push(
      { id: 'tc-chk-ok', input: 'balance = $500, price = $500', expected: 'Purchase succeeds', outcome: 'Pass', reason: 'Boundary equality handled properly with `>=`.' },
    );
  }

  // 3. Off-by-one loop boundary
  if (findings.some((f) => f.ruleId.includes('off-by-one'))) {
    cases.push(
      { id: 'tc-oob-1', input: 'items = [10, 20, 30] (normal elements)', expected: 'Reads indices 0..2', outcome: 'Pass', reason: 'First 3 iterations access valid elements.' },
      { id: 'tc-oob-2', input: 'Final iteration i = length (3)', expected: 'Loop stops before length', outcome: 'Fail', reason: 'Condition `<= length` reads out-of-bounds (`undefined` / garbage).' },
    );
  }

  // 4. Null / None access findings
  if (findings.some((f) => f.ruleId.includes('null') || f.ruleId.includes('none'))) {
    cases.push(
      { id: 'tc-null-1', input: 'Valid non-null object / match found', expected: 'Property returned', outcome: 'Pass', reason: 'Happy path works when lookup succeeds.' },
      { id: 'tc-null-2', input: 'Missing user / null lookup result', expected: 'Graceful fallback', outcome: 'Fail', reason: 'Direct member access crashes with TypeError / AttributeError on null.' },
    );
  }

  // 5. Mutable default (Python)
  if (findings.some((f) => f.ruleId === 'py/mutable-default')) {
    cases.push(
      { id: 'tc-mut-1', input: 'add_item("apple") (1st call)', expected: '["apple"]', outcome: 'Pass', reason: 'First call starts with empty list.' },
      { id: 'tc-mut-2', input: 'add_item("banana") (2nd call)', expected: '["banana"]', outcome: 'Fail', reason: 'Returns `["apple", "banana"]` because default list is shared across calls!' },
    );
  }

  // 6. Missing await (JS)
  if (findings.some((f) => f.ruleId === 'bugbounty/missing-await')) {
    cases.push(
      { id: 'tc-aw-1', input: 'Async API response `{ name: "Arina" }`', expected: 'Reads `data.name === "Arina"`', outcome: 'Fail', reason: 'Without `await`, `data` is `Promise { <pending> }`, so `data.name` is `undefined`.' },
    );
  }

  // 7. Security / unsafe input
  if (findings.some((f) => f.category === 'Security Vulnerability')) {
    cases.push(
      { id: 'tc-sec-1', input: 'Untrusted payload `"<script>alert(1)</script>"` or oversized string', expected: 'Sanitized / rejected safely', outcome: 'Fail', reason: 'Unsafe sink or unbounded buffer allows injection or overflow.' },
    );
  }

  // Fallback general edge-case suite if snippet is clean or generic
  if (cases.length === 0 && src.trim()) {
    const fnMatch = src.match(/(?:function|def)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
    const fn = fnMatch ? fnMatch[1] : 'processInput';
    cases.push(
      { id: 'tc-gen-1', input: `${fn}(validInput)`, expected: 'Expected output returned', outcome: 'Pass', reason: 'No static errors detected on standard flow.' },
      { id: 'tc-gen-2', input: `${fn}([]) / empty collection`, expected: 'Handled without crash', outcome: findings.length ? 'Warning' : 'Pass', reason: 'Always verify empty-input boundaries.' },
      { id: 'tc-gen-3', input: `${fn}(null / None)`, expected: 'Guarded or error handled', outcome: 'Warning', reason: 'Static analysis recommends adding explicit null-input unit tests.' },
    );
  }

  return cases;
}

// ==================== Step 4: Bug Impact Simulator ====================
export const SIMULATOR_PRESETS = [
  {
    id: 'checkout',
    title: 'E-Commerce Checkout Bug',
    titleBn: 'ই-কমার্স চেকআউট বাগ',
    buggyCode: `if (balance > price) {\n  purchase();\n}`,
    fixedCode: `if (balance >= price) {\n  purchase();\n}`,
    impactEn: 'A customer with the exact amount ($500 for a $500 product) has their payment wrongly rejected, losing completed orders and trust.',
    impactBn: 'পর্যাপ্ত balance ($500) থাকা সত্ত্বেও কাস্টমার $500-এর প্রোডাক্ট কিনতে পারবে না — পেমেন্ট ভুলভাবে reject হবে এবং কোম্পানি বিক্রি হারাবে।',
  },
  {
    id: 'null-user',
    title: 'Missing User Crash',
    titleBn: 'নাল (Null) ইউজার প্রোফাইল ক্র্যাশ',
    buggyCode: `const user = users.find(u => u.id === id);\nconsole.log(user.email);`,
    fixedCode: `const user = users.find(u => u.id === id);\nconsole.log(user?.email ?? "Guest");`,
    impactEn: 'If a deleted or guest user opens the page, `user` is `undefined` and reading `.email` crashes the entire checkout/dashboard screen.',
    impactBn: 'যদি কোনো ডিলিট হওয়া বা নতুন ইউজার না পাওয়া যায়, তবে পুরো পেজটি সাদা (White Screen) হয়ে ক্র্যাশ করবে।',
  },
  {
    id: 'secret-leak',
    title: 'Hardcoded Payment API Key',
    titleBn: 'কোডে হার্ডকোডেড API Key ফাঁস',
    buggyCode: `const stripeKey = "sk_live_51H9xSecretKey";\nchargeCard(stripeKey);`,
    fixedCode: `const stripeKey = process.env.STRIPE_SECRET_KEY;\nchargeCard(stripeKey);`,
    impactEn: 'Anyone inspecting the frontend JS bundle or public GitHub repo can steal the live key, issue unauthorized charges, or drain funds.',
    impactBn: 'ব্রাউজার বা GitHub থেকে হ্যাকার আপনার লাইভ পেমেন্ট কী চুরি করে আর্থিক ক্ষতি করতে পারবে।',
  },
  {
    id: 'off-by-one',
    title: 'Off-by-One Cart Receipt',
    titleBn: 'রিসিট লুপে অফ-বাই-ওয়ান এরর',
    buggyCode: `let numbers = [10, 20, 30];\nfor (let i = 0; i <= numbers.length; i++) {\n  console.log(numbers[i]);\n}`,
    fixedCode: `let numbers = [10, 20, 30];\nfor (let i = 0; i < numbers.length; i++) {\n  console.log(numbers[i]);\n}`,
    impactEn: 'Prints an extra `undefined` row on invoices or crashes when calling `.toFixed()` / `.price` on the out-of-bounds item.',
    impactBn: 'ইনভয়েস বা তালিকার শেষে একটি অতিরিক্ত `undefined` দেখায় অথবা পরের লাইনে প্রোগ্রাম ক্র্যাশ করে।',
  },
];

const IMPACT_TEMPLATES = {
  'Critical Error': {
    scenario: 'Production Runtime Crash',
    scenarioBn: 'প্রোডাকশন অ্যাপ ক্র্যাশ',
    impactEn: 'Under edge-case user input, this code throws an unhandled runtime error, interrupting checkout or API requests.',
    impactBn: 'বাস্তব ইউজার ব্যবহারের সময় নির্দিষ্ট ইনপুটে প্রোগ্রামটি হঠাৎ বন্ধ হয়ে যাবে এবং ইউজার এরর দেখবে।',
  },
  'Security Vulnerability': {
    scenario: 'Data Leak / Unauthorized Access',
    scenarioBn: 'ডাটা ফাঁস বা সিকিউরিটি হ্যাক',
    impactEn: 'Attackers can exploit this pattern to extract credentials, inject malicious scripts (XSS), or corrupt memory.',
    impactBn: 'আক্রমণকারীরা কোডের এই দুর্বলতা ব্যবহার করে গোপন তথ্য চুরি বা সিস্টেমে অননুমোদিত অ্যাক্সেস নিতে পারে।',
  },
  'Logical Bug': {
    scenario: 'Silent Wrong Calculation / Decision',
    scenarioBn: 'নীরবে ভুল হিসাব বা সিদ্ধান্ত',
    impactEn: 'The app keeps running without crashing, but displays wrong totals, skips valid actions, or corrupts user state.',
    impactBn: 'কোড ক্র্যাশ না করলেও ভুল হিসাব বা ভুল সিদ্ধান্ত নেবে — যা ব্যবহারকারী ও ব্যবসার বড় ক্ষতি করতে পারে।',
  },
  'Performance Issue': {
    scenario: 'Slow UI & High Server Cost',
    scenarioBn: 'স্লো লোডিং ও সার্ভার চাপ',
    impactEn: 'With 1,000+ real users or items, this bottleneck causes noticeable lag, frozen browser tabs, or high cloud bills.',
    impactBn: 'বেশি ডাটা বা ইউজার হলে অ্যাপটি ধীরগতির হয়ে যাবে এবং সার্ভারের ওপর অতিরিক্ত চাপ পড়বে।',
  },
  'Code Quality': {
    scenario: 'Maintenance & Future Bug Risk',
    scenarioBn: 'মেইনটেন্যান্স জটিলতা',
    impactEn: 'Clutters the codebase and hides real mistakes from teammates during code reviews.',
    impactBn: 'কোড বুঝতে অসুবিধা তৈরি করে এবং ভবিষ্যতে নতুন ডেভেলপারদের ভুল করার সম্ভাবনা বাড়িয়ে দেয়।',
  },
};

export function simulateBugImpacts(code = '', findings = []) {
  const impacts = [];
  if (/balance\s*>\s*price/i.test(code)) {
    impacts.push({
      ...SIMULATOR_PRESETS[0],
      id: 'sim-checkout',
      title: 'Checkout rejects exact balance ($500 == $500)',
      titleBn: 'সমান ব্যালেন্সে পেমেন্ট রিজেক্ট',
      severity: 'error',
    });
  }
  for (const f of findings.filter((x) => x.status === 'open').slice(0, 5)) {
    const tpl = IMPACT_TEMPLATES[f.category] || IMPACT_TEMPLATES['Logical Bug'];
    impacts.push({
      id: `sim-${f.id}`,
      line: f.line,
      title: f.title,
      severity: f.severity,
      category: f.category,
      scenario: tpl.scenario,
      scenarioBn: tpl.scenarioBn,
      impactEn: `${tpl.impactEn} (Line ${f.line}: ${f.message.replace(/`/g, '')})`,
      impactBn: `${tpl.impactBn} (লাইন ${f.line})`,
      suggestedFix: f.preview ? f.preview.after : f.how,
    });
  }
  return impacts;
}

// ==================== Step 3: Detective Mode Cases ====================
export const DETECTIVE_CASES = [
  {
    id: 'case-001',
    number: 'Case #001',
    title: 'The Missing Number',
    titleBn: 'হারিয়ে যাওয়া সংখ্যার রহস্য',
    language: 'javascript',
    difficulty: 'Easy',
    xp: 120,
    mysteryEn: 'Why is an extra `undefined` appearing in the console?',
    mysteryBn: 'Console-এ অতিরিক্ত `undefined` আসছে কেন?',
    buggyCode: `let numbers = [10, 20, 30];\n\nfor (let i = 0; i <= numbers.length; i++) {\n    console.log(numbers[i]);\n}`,
    solutionCode: `let numbers = [10, 20, 30];\n\nfor (let i = 0; i < numbers.length; i++) {\n    console.log(numbers[i]);\n}`,
    hints: {
      en: [
        'Look at how many items are in `numbers` (length = 3) and what their indices are (0, 1, 2).',
        'Check the loop condition `i <= numbers.length`. When `i` becomes `3`, `numbers[3]` does not exist!',
      ],
      bn: [
        '`numbers` অ্যারেতে ৩টি সংখ্যা আছে (length = 3), যাদের ইন্ডেক্স হলো 0, 1 এবং 2।',
        'লুপের শর্ত `i <= numbers.length` দেখুন। `i` যখন `3` হয়, তখন `numbers[3]`-তে কোনো মান নেই, তাই `undefined` প্রিন্ট হয়! `<` ব্যবহার করুন।',
      ],
    },
    verify: (code) => !/\bi\s*<=\s*numbers\.length/.test(code) && /\bi\s*<\s*numbers\.length/.test(code),
  },
  {
    id: 'case-002',
    number: 'Case #002',
    title: 'The Rejected $500 Checkout',
    titleBn: '৫০০ ডলারের পেমেন্ট কেন আটকে গেল?',
    language: 'javascript',
    difficulty: 'Easy',
    xp: 140,
    mysteryEn: 'A customer has $500 balance and tries to buy a $500 item, but purchase() never runs. Why?',
    mysteryBn: 'কাস্টমারের অ্যাকাউন্টে $500 আছে এবং প্রোডাক্টের দামও $500, তবুও পেমেন্ট রিজেক্ট হচ্ছে কেন?',
    buggyCode: `function checkout(balance, price) {\n  if (balance > price) {\n    return "Purchase approved";\n  }\n  return "Payment rejected";\n}`,
    solutionCode: `function checkout(balance, price) {\n  if (balance >= price) {\n    return "Purchase approved";\n  }\n  return "Payment rejected";\n}`,
    hints: {
      en: [
        'Test the boundary value in your head: what is `500 > 500`?',
        'Using `>` requires strictly more money than the price. Equal balance needs `>=`.',
      ],
      bn: [
        'মনে মনে মান বসিয়ে দেখুন: `500 > 500` এর মান সত্য না মিথ্যা?',
        '`>` মানে দামের চেয়ে বেশি থাকতে হবে। সমান ব্যালেন্সে কিনতে চাইলে `>=` দিতে হবে।',
      ],
    },
    verify: (code) => /balance\s*>=\s*price/.test(code),
  },
  {
    id: 'case-003',
    number: 'Case #003',
    title: 'The Ghost User Crash',
    titleBn: 'অদৃশ্য ইউজার এরর রহস্য',
    language: 'javascript',
    difficulty: 'Medium',
    xp: 160,
    mysteryEn: 'The profile banner works for logged-in users, but crashes the whole app for guests. Spot the trap!',
    mysteryBn: 'লগইন করা ইউজারের জন্য কাজ করলেও গেস্ট ইউজার এলেই পুরো অ্যাপ ক্র্যাশ করছে কেন?',
    buggyCode: `function showUserEmail(users, id) {\n  const user = users.find((u) => u.id === id);\n  console.log(user.email);\n}`,
    solutionCode: `function showUserEmail(users, id) {\n  const user = users.find((u) => u.id === id);\n  console.log(user?.email ?? "No user");\n}`,
    hints: {
      en: [
        'What does `users.find(...)` return when no user has that `id`?',
        'Protect `user.email` with optional chaining (`user?.email`) or an `if (!user) return;` guard.',
      ],
      bn: [
        'যখন `id` মিলবে না, তখন `users.find(...)` কী রিটার্ন করে? (`undefined`)',
        '`user.email` পড়ার আগে `if (user)` চেক বা `user?.email` ব্যবহার করুন।',
      ],
    },
    verify: (code) => /user\?\.email/.test(code) || /if\s*\(\s*!?\s*user/.test(code),
  },
  {
    id: 'case-004',
    number: 'Case #004',
    title: 'The Haunted Shopping Cart',
    titleBn: 'ভুতুড়ে শেয়ার্ড শপিং কার্ট (Python)',
    language: 'python',
    difficulty: 'Medium',
    xp: 180,
    mysteryEn: 'Alice adds "Book" to a new cart, then Bob creates a new cart and finds "Book" already inside! Why?',
    mysteryBn: 'Alice নতুন কার্টে "Book" রাখল, এরপর Bob নতুন কার্ট খুলে দেখল সেখানেও "Book" আছে! কেন?',
    buggyCode: `def add_item(item, cart=[]):\n    cart.append(item)\n    return cart`,
    solutionCode: `def add_item(item, cart=None):\n    if cart is None:\n        cart = []\n    cart.append(item)\n    return cart`,
    hints: {
      en: [
        'Look at the default argument `cart=[]` in the `def` line — when does Python create that list?',
        'Default to `cart=None` and create `cart = []` inside the function when `cart is None`.',
      ],
      bn: [
        '`def add_item(item, cart=[]):` লাইনে `[]` লিস্টটি একবারই তৈরি হয় এবং সব কলে শেয়ার হয়!',
        '`cart=None` দিয়ে ভেতরে `if cart is None: cart = []` লিখুন।',
      ],
    },
    verify: (code) => /cart\s*=\s*None/.test(code) && /cart\s*=\s*\[\]/.test(code),
  },
  {
    id: 'case-005',
    number: 'Case #005',
    title: 'The Overflowing C++ Buffer',
    titleBn: 'C++ বাফার ওভারফ্লো ফাঁদ',
    language: 'cpp',
    difficulty: 'Hard',
    xp: 220,
    mysteryEn: 'Why is this C++ login helper vulnerable to memory corruption and crashes on long usernames?',
    mysteryBn: 'বড় ইউজারনেম দিলেই এই C++ ফাংশনটি মেমোরি নষ্ট করে ক্র্যাশ করে কেন?',
    buggyCode: `#include <cstring>\nvoid saveName(const char* input) {\n  char name[8];\n  strcpy(name, input);\n}`,
    solutionCode: `#include <string>\nvoid saveName(const std::string& input) {\n  std::string name = input;\n}`,
    hints: {
      en: [
        'Notice `char name[8]` only holds 7 characters + null terminator. Does `strcpy` check the length of `input`?',
        'Replace `strcpy` with `std::string` or bounded `strncpy(name, input, sizeof(name) - 1)`.',
      ],
      bn: [
        '`char name[8]` মাত্র ৭টি অক্ষর রাখতে পারে, কিন্তু `strcpy` কোনো দৈর্ঘ্য চেক করে না!',
        '`strcpy` সরিয়ে `std::string` অথবা নিরাপদ `strncpy` ব্যবহার করুন।',
      ],
    },
    verify: (code) => !/\bstrcpy\s*\(/.test(code) && (/std::string/.test(code) || /\bstrncpy\s*\(/.test(code)),
  },
];

// ==================== Step 8: Gamification ====================
export const RANKS = [
  { minXp: 0, level: 1, title: 'Code Rookie', titleBn: 'কোড শিক্ষানবিশ' },
  { minXp: 200, level: 2, title: 'Bug Scout', titleBn: 'বাগ স্কাউট' },
  { minXp: 500, level: 3, title: 'Bug Detective', titleBn: 'বাগ গোয়েন্দা' },
  { minXp: 1000, level: 4, title: 'Senior Sleuth', titleBn: 'সিনিয়র ডিটেকটিভ' },
  { minXp: 1800, level: 5, title: 'Security Sentinel', titleBn: 'সিকিউরিটি প্রহরী' },
];

export const BADGES = [
  { id: 'first-fix', name: 'First Blood', nameBn: 'প্রথম সমাধান', desc: 'Fix your first bug', check: (s) => s.bugsSolved >= 1 },
  { id: 'critical-hunter', name: 'Critical Hunter', nameBn: 'ক্রিটিক্যাল হান্টার', desc: 'Fix 3 critical errors', check: (s) => s.criticalFixes >= 3 },
  { id: 'detective-ace', name: 'Detective Ace', nameBn: 'গোয়েন্দা সেরা', desc: 'Solve 2 Detective Cases', check: (s) => (s.solvedCases?.length || 0) >= 2 },
  { id: 'streak-5', name: 'Bug Sweeper', nameBn: 'বাগ ক্লিনার', desc: 'Solve 10 total bugs', check: (s) => s.bugsSolved >= 10 },
  { id: 'polyglot', name: 'Polyglot Sleuth', nameBn: 'বহুভাষী ডিটেকটিভ', desc: 'Solve cases in 2+ languages', check: (s) => (s.languagesUsed?.length || 0) >= 2 },
];

export const INITIAL_PROFILE = {
  xp: 0,
  bugsSolved: 0,
  criticalFixes: 0,
  solvedCases: [],
  languagesUsed: [],
};

export function getRankInfo(xp = 0) {
  let current = RANKS[0];
  let next = RANKS[1];
  for (let i = 0; i < RANKS.length; i += 1) {
    if (xp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  const progress = next ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100)) : 100;
  return { ...current, next, progress };
}

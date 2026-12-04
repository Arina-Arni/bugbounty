// Bilingual (English & বাংলা) + Dual-Level (Beginner & Professional) AI Mentor explanations,
// plus Detective clues and future-prevention advice for every finding.

const CATEGORY_BN = {
  'Critical Error': 'গুরুতর ত্রুটি (Critical Error)',
  'Logical Bug': 'লজিক্যাল বাগ (Logical Bug)',
  'Security Vulnerability': 'নিরাপত্তা ঝুঁকি (Security)',
  'Performance Issue': 'পারফরম্যান্স সমস্যা (Performance)',
  'Code Quality': 'কোডের মান (Code Quality)',
};

const SEV_LABELS = {
  en: { error: 'Critical / High', warning: 'Warning', info: 'Suggestion' },
  bn: { error: 'গুরুতর / High', warning: 'সতর্কতা', info: 'পরামর্শ' },
};

// Detailed rule-specific mentoring in Bangla (Beginner & Professional) and Beginner-friendly English.
const RULE_MENTOR = {
  'no-undef': {
    bn: {
      beginner: {
        why: 'আপনি এমন একটি ভ্যারিয়েবল ব্যবহার করছেন যেটি আগে ঘোষণা (declare) করা হয়নি, অথবা বানান ভুল হয়েছে। JavaScript এটি খুঁজে না পেয়ে সাথে সাথে ReferenceError দিয়ে থেমে যাবে।',
        how: 'ভ্যারিয়েবলের বানান ঠিক করুন (যেমন `totl` নয় `total`), অথবা ব্যবহার করার আগে `let` / `const` দিয়ে তৈরি করুন।',
        prevent: 'ভ্যারিয়েবলের নাম অর্থবহ ও ছোট রাখুন এবং কোড এডিটরে অটোকমপ্লিট ব্যবহার করুন যেন বানান ভুল না হয়।',
        clue1: 'এই লাইনে ব্যবহৃত ভ্যারিয়েবলের নামটি ওপরের ডিক্লারেশনগুলোর সাথে অক্ষরে অক্ষরে মিলিয়ে দেখুন।',
        clue2: 'নামের ভেতর একটি অক্ষর বাদ পড়েছে বা ভুল আছে — `Apply Fix` দেখার আগে নিজেই বানানটি ঠিক করুন।',
      },
      professional: {
        why: 'Unresolved identifier reference — রানটাইমে `ReferenceError` থ্রো করে এক্সিকিউশন বন্ধ করে দেবে।',
        how: 'সঠিক স্কোপে ডিক্লেয়ার্ড আইডেন্টিফায়ার দিয়ে প্রতিস্থাপন করুন অথবা প্রয়োজনীয় ইম্পোর্ট যুক্ত করুন।',
        prevent: 'ESLint `no-undef` এবং TypeScript টাইপ চেকিং CI/CD ও এডিটরে বাধ্যতামূলক রাখুন।',
        clue1: 'স্কোপের ডিক্লারেশনের সাথে আইডেন্টিফায়ারের নামটি মিলছে না।',
        clue2: 'নিকটতম ডিক্লেয়ার্ড নামের সাথে এডিট ডিস্ট্যান্স তুলনা করুন।',
      },
    },
    enBeginner: {
      why: 'You are reading a variable name that was never created—usually because of a small spelling mistake.',
      how: 'Check the exact spelling against where you created the variable, or declare it with `const` / `let` first.',
      prevent: 'Use editor autocomplete instead of retyping variable names by hand.',
      clue1: 'Compare the variable name on this line letter-by-letter with the variables declared above it.',
      clue2: 'Look closely for a missing or swapped letter in the identifier.',
    },
  },
  'bugbounty/possible-null': {
    bn: {
      beginner: {
        why: '`querySelector`, `.find()`, বা `.getItem()` কিছু খুঁজে না পেলে `null` বা `undefined` রিটার্ন করে। খালি কিছুর ভেতর থেকে `.email` বা `.textContent` পড়তে গেলে প্রোগ্রাম ক্র্যাশ করবে!',
        how: 'ব্যবহারের আগে `if (user)` দিয়ে চেক করুন, অথবা `user?.email` (optional chaining) ব্যবহার করুন। তবে user না থাকলে অ্যাপের কী করা উচিত সেটিও ভাবুন।',
        prevent: 'DOM এলিমেন্ট বা ডাটাবেজ/API থেকে পাওয়া যেকোনো রেজাল্টকে সবসময় "খালি হতে পারে" ধরে নিয়ে কোড লিখুন।',
        clue1: 'এই ভ্যারিয়েবলটি এমন একটি ফাংশন থেকে এসেছে যেটি কখনো কখনো `null` বা `undefined` ফিরিয়ে দিতে পারে।',
        clue2: 'কোনো কিছু না পাওয়া গেলে ডট (`.`) অপারেটর ব্যবহার করার আগে কী দিয়ে রক্ষা করা যায়? (`if` বা `?.`)',
      },
      professional: {
        why: 'Nullable lookup রেজাল্টে গার্ড ছাড়া property access করলে রানটাইমে `TypeError: Cannot read properties of null/undefined` ঘটে।',
        how: 'Optional chaining (`?.`) ব্যবহার করুন অথবা early-return / explicit null guard দিয়ে missing-state হ্যান্ডেল করুন।',
        prevent: 'Nullable return types স্ট্রিক্টভাবে চেক করুন (TypeScript `strictNullChecks`) এবং edge-case টেস্ট লিখুন।',
        clue1: 'এই লাইনের পূর্ববর্তী lookup কলটি match না পেলে `null`/`undefined` রিটার্ন করে।',
        clue2: 'ডিরেক্ট property access এর পরিবর্তে null guard বা `?.` প্রয়োগ করুন।',
      },
    },
    enBeginner: {
      why: 'Lookups like `querySelector()` or `.find()` return `null` or `undefined` when nothing matches. Reading a property on `null` crashes your app.',
      how: 'Add an `if (!item) return;` check first, or use `item?.property` safely and decide what the UI should do when missing.',
      prevent: 'Always ask: "What if this search finds nothing?" before reading properties on the result.',
      clue1: 'Trace where this object comes from—what does that lookup return if nothing matches?',
      clue2: 'Protect the property access with an `if` guard or optional chaining (`?.`).',
    },
  },
  'bugbounty/off-by-one': {
    bn: {
      beginner: {
        why: 'Array-এর ইন্ডেক্স `0` থেকে শুরু হয়ে `length - 1` এ শেষ হয়। লুপে `<= numbers.length` দিলে শেষ ধাপে অ্যারের বাইরে চলে যায় এবং `undefined` আসে!',
        how: 'লুপের শর্ত `i <= numbers.length` এর বদলে `i < numbers.length` লিখুন।',
        prevent: 'ইন্ডেক্স দরকার না হলে `for (const item of items)` ব্যবহার করুন, তাহলে আর সীমানা ভুল হবে না।',
        clue1: 'লুপ ভ্যারিয়েবল `i`-এর শুরুর মান `0` এবং শেষের শর্তটি লক্ষ্য করুন। ৩টি আইটেম থাকলে শেষ ইন্ডেক্স কত?',
        clue2: 'যখন `i === array.length`, তখন `array[i]` কী রিটার্ন করে? `<=` আর `<` এর পার্থক্য দেখুন।',
      },
      professional: {
        why: 'Off-by-one boundary condition (`<= length`) অ্যারের `0..length-1` রেঞ্জ অতিক্রম করে অপ্রত্যাশিত `undefined` রিড করে।',
        how: 'স্ট্রিইক্ট `<` বাউন্ডারি ব্যবহার করুন অথবা `for...of` ইটারেটরে রূপান্তর করুন।',
        prevent: 'ইনডেক্স ম্যানিপুলেশনের পরিবর্তে declarative iteration (`for...of`, `.map`, `.forEach`) অগ্রাধিকার দিন।',
        clue1: 'Loop termination condition-টি অ্যারের শেষ ইনডেক্সের চেয়ে ১ ঘর বেশি যাচ্ছে।',
        clue2: '`<=` অপারেটরটিকে `<` দিয়ে পরিবর্তন করে বাউন্ডারি পরীক্ষা করুন।',
      },
    },
    enBeginner: {
      why: 'Arrays start counting at index `0`, so an array of 3 items only has indices `0, 1, 2`. Using `<= length` tries to read index `3`, which is `undefined`.',
      how: 'Change `<=` to `<` (`i < arr.length`), or use `for (const item of arr)`.',
      prevent: 'Remember: 0-indexed arrays always stop at `length - 1`, or use `for...of` loops.',
      clue1: 'Count the valid indices when `length` is 3 (`0, 1, 2`). What value does `i` reach on the last iteration?',
      clue2: 'Look at the `<=` operator in the `for` loop condition.',
    },
  },
  'bugbounty/hardcoded-secret': {
    bn: {
      beginner: {
        why: 'কোডের ভেতরে সরাসরি পাসওয়ার্ড বা API Key লিখে রাখলে যে কেউ কোড বা GitHub দেখলেই আপনার অ্যাকাউন্ট হ্যাক করতে পারবে!',
        how: 'সরাসরি টেক্সট না লিখে এনভায়রনমেন্ট ভ্যারিয়েবল (`process.env.API_KEY`) ব্যবহার করুন।',
        prevent: 'সব গোপন কী `.env` ফাইলে রাখুন এবং `.env` কে `.gitignore` এ যোগ করুন যেন Git-এ আপলোড না হয়।',
        clue1: 'এই স্ট্রিং ভ্যালুটি যদি কোনো পাবলিক GitHub রিপোজিটরিতে যায়, তাহলে কী ঝুঁকি তৈরি হবে?',
        clue2: 'কোড থেকে সরাসরি credential সরিয়ে environment variable ব্যবহার করুন।',
      },
      professional: {
        why: 'Hardcoded secret সোর্স কোডে বা ক্লায়েন্ট বান্ডেলে এক্সপোজ হয় এবং Git হিস্ট্রিতে স্থায়ীভাবে থেকে যায়।',
        how: 'Runtime environment variables বা secret manager থেকে ক্রেডেনশিয়াল লোড করুন।',
        prevent: 'Pre-commit secret scanning (gitleaks/trufflehog) এবং `.env` গিট-ইগনোর পলিসি চালু রাখুন।',
        clue1: 'একটি sensitive credential প্লেইনটেক্সট লিটারেল হিসেবে কোডে সংরক্ষিত আছে।',
        clue2: 'লিটারেল স্ট্রিংটির পরিবর্তে `process.env.*` রেফারেন্স ব্যবহার করুন।',
      },
    },
    enBeginner: {
      why: 'Putting real passwords or API keys directly in code means anyone who views your code or GitHub repo can steal them.',
      how: 'Store secrets in environment variables (`process.env.API_KEY`) instead of hardcoding strings.',
      prevent: 'Always put secrets in `.env` files listed in `.gitignore`.',
      clue1: 'Look at the string assigned to this security-sensitive variable name.',
      clue2: 'Replace the literal string with an environment variable lookup.',
    },
  },
  'no-cond-assign': {
    bn: {
      beginner: {
        why: 'তুলনা করার জন্য `===` দরকার, কিন্তু এখানে একটি `=` দেওয়া হয়েছে। এতে তুলনা না হয়ে ভ্যারিয়েবলের মানই বদলে যায় এবং `if` শর্ত প্রায় সবসময় সত্য হয়ে যায়!',
        how: '`=` বদলে `===` ব্যবহার করুন।',
        prevent: 'প্রতিবার `if (...)` লেখার পর এক সেকেন্ড থেমে দেখে নিন ভেতরে `===` আছে কি না।',
        clue1: '`if` বা `while`-এর ভেতরের অপারেটরটি মনোযোগ দিয়ে দেখুন — এটি কি মান যাচাই করছে নাকি মান সেট করছে?',
        clue2: 'একটি `=` অ্যাসাইনমেন্ট করে; তুলনা করতে `===` প্রয়োজন।',
      },
      professional: {
        why: 'Conditional assignment (`=`) ডানদিকের ভ্যালু অ্যাসাইন করে এবং তার truthiness রিটার্ন করে, যা লজিক ভেঙে দেয়।',
        how: 'Strict equality (`===`) দিয়ে পরিবর্তন করুন।',
        prevent: 'লিন্টার রুল `no-cond-assign` সক্রিয় রাখুন।',
        clue1: 'কন্ডিশনের ভেতর accidental assignment ঘটছে।',
        clue2: '`=` কে `===` দিয়ে প্রতিস্থাপন করুন।',
      },
    },
  },
  'eqeqeq': {
    bn: {
      beginner: {
        why: '`==` ব্যবহার করলে JavaScript জোর করে টাইপ বদলে তুলনা করে (যেমন `0 == ""` সত্য হয়ে যায়!)। এতে অদ্ভুত সব লজিক বাগ তৈরি হয়।',
        how: '`==` এর জায়গায় `===` এবং `!=` এর জায়গায় `!==` লিখুন।',
        prevent: 'JavaScript-এ সবসময় `===` ব্যবহার করার অভ্যাস করুন।',
        clue1: 'এই তুলনায় যদি একদিকে সংখ্যা `0` আর অন্যদিকে খালি স্ট্রিং `""` থাকে, ফলাফল কী হবে?',
        clue2: 'Strict equality অপারেটর (`===`) ব্যবহার করুন।',
      },
      professional: {
        why: 'Abstract equality (`==`) implicit type coercion ঘটায়, ফলে edge-case ইনপুটে ভুল ব্রাঞ্চ এক্সিকিউট হতে পারে।',
        how: '`===` / `!==` ব্যবহার করে explicit type comparison করুন।',
        prevent: 'ESLint `eqeqeq` এনফোর্স করুন।',
        clue1: 'Type coercion এড়াতে strict equality প্রয়োজন।',
        clue2: '`==` কে `===` দিয়ে প্রতিস্থাপন করুন।',
      },
    },
  },
  'bugbounty/division-by-zero': {
    bn: {
      beginner: {
        why: 'সংখ্যাকে `0` দিয়ে ভাগ করলে JavaScript-এ `Infinity` বা `NaN` আসে (আর Python/C++-এ প্রোগ্রাম ক্র্যাশ করে!)।',
        how: 'ভাগ করার আগে `if (b === 0)` দিয়ে চেক করে error হ্যান্ডেল করুন বা নিরাপদ মান রিটার্ন করুন।',
        prevent: 'যেকোনো ভাগ (`/`) বা ভাগশেষ (`%`) অপারেশনের আগে হর (denominator) শূন্য কি না যাচাই করুন।',
        clue1: 'এই ভাগ অপারেশনে নিচের সংখ্যাটি যদি `0` হয় তাহলে ফাংশনটি কী আউটপুট দেবে?',
        clue2: 'ভাগ করার ঠিক আগে একটি `0` চেক (`if (divisor === 0)`) যোগ করুন।',
      },
      professional: {
        why: 'Unguarded division-by-zero JavaScript-এ `Infinity`/`NaN` এবং অন্যান্য ল্যাঙ্গুয়েজে runtime exception/UB তৈরি করে।',
        how: 'ভাগ করার পূর্বে zero-divisor guard যুক্ত করে explicit error বা fallback রিটার্ন করুন।',
        prevent: 'Input validation লেয়ারেই division preconditions ভেরিফাই করুন।',
        clue1: 'Denominator `0` হলে arithmetic operation ব্যর্থ বা বিকৃত হবে।',
        clue2: 'Division-এর আগে zero-check guard যোগ করুন।',
      },
    },
  },
  'py/mutable-default': {
    bn: {
      beginner: {
        why: 'Python-এ `def add_item(item, cart=[]):` লিখলে `[]` লিস্টটি একবারই তৈরি হয়। প্রতিবার ফাংশন কল করলে আগের ডাটা নতুন কলেও থেকে যায়!',
        how: 'ডিফল্ট হিসেবে `cart=None` দিন এবং ফাংশনের ভেতরে `if cart is None: cart = []` লিখুন।',
        prevent: 'Python ফাংশনের প্যারামিটারে কখনোই `=[]` বা `={}` দেবেন না—সবসময় `=None` ব্যবহার করুন।',
        clue1: 'এই ফাংশনটি পরপর দুইবার কল করলে ডিফল্ট লিস্ট/ডিকশনারির ভেতরে কী জমতে থাকবে?',
        clue2: 'ডিফল্ট ভ্যালু `None` করে ফাংশনের ভেতরে নতুন লিস্ট তৈরি করুন।',
      },
      professional: {
        why: 'Python default arguments function-definition সময়ে একবারই evaluate হয়; mutable default state সব কলের মধ্যে শেয়ার হয়।',
        how: '`None` sentinel ব্যবহার করে ফাংশনের ভেতরে নতুন container instantiate করুন।',
        prevent: 'Ruff/Flake8 `B006` rule অনুসরণ করুন।',
        clue1: 'Function signature-এ mutable object default হিসেবে আছে।',
        clue2: '`None` ডিফল্ট এবং lazy initialization ব্যবহার করুন।',
      },
    },
  },
  'cpp/unsafe-cstr': {
    bn: {
      beginner: {
        why: '`strcpy` বা `gets` বাফারের সাইজ চেক করে না। ইনপুট বড় হলে পাশের মেমোরি নষ্ট হয়ে প্রোগ্রাম ক্র্যাশ বা হ্যাক হতে পারে (Buffer Overflow)!',
        how: '`std::string` ব্যবহার করুন, অথবা নিরাপদ `strncpy` / `snprintf` / `fgets` ব্যবহার করুন।',
        prevent: 'আধুনিক C++-এ কাঁচা `char[]` অ্যারের বদলে `std::string` ব্যবহার করুন।',
        clue1: 'যদি ইনপুট স্ট্রিংটি বাফারের সাইজের চেয়ে বড় হয়, এই C ফাংশনটি কি থামবে?',
        clue2: 'Bounds-checked ফাংশন (`strncpy`/`snprintf`) বা `std::string` এ পরিবর্তন করুন।',
      },
      professional: {
        why: 'Unbounded C-string APIs stack/heap buffer overflow এবং arbitrary memory corruption-এর ঝুঁকি তৈরি করে।',
        how: '`std::string` অথবা explicit size-bounded `strncpy`/`snprintf` ব্যবহার করুন।',
        prevent: 'Compiler warnings এবং static analyzers দিয়ে legacy C string APIs নিষিদ্ধ করুন।',
        clue1: 'এই C-string ফাংশনে কোনো destination buffer length limit নেই।',
        clue2: '`std::string` বা bounded variant দিয়ে প্রতিস্থাপন করুন।',
      },
    },
  },
};

export function explainFinding(finding, { lang = 'en', level = 'beginner' } = {}) {
  const isBn = lang === 'bn';
  const isBeg = level === 'beginner';
  const custom = RULE_MENTOR[finding.ruleId];

  let why = finding.why;
  let how = finding.how;
  let prevent = finding.prevent || 'Write small, testable functions and validate edge cases (null, 0, empty lists) early.';
  let clue1 = finding.question || 'Inspect this line carefully and trace what values each variable holds.';
  let clue2 = `Check the logic around line ${finding.line} (${finding.category || 'Bug'}) before revealing the solution.`;

  if (isBn) {
    if (custom?.bn) {
      const pack = isBeg ? custom.bn.beginner : custom.bn.professional;
      why = pack.why;
      how = pack.how;
      prevent = pack.prevent;
      clue1 = pack.clue1;
      clue2 = pack.clue2;
    } else {
      const catBn = CATEGORY_BN[finding.category] || finding.category || 'সমস্যা';
      why = isBeg
        ? `লাইন ${finding.line}-এ একটি ${catBn} পাওয়া গেছে (${finding.title})। ${finding.why}`
        : `[${catBn}] ${finding.why}`;
      how = isBeg
        ? `সমাধানের উপায়: ${finding.how}`
        : finding.how;
      prevent = isBeg
        ? `ভবিষ্যতে এড়াতে: ${prevent}`
        : prevent;
      clue1 = `লাইন ${finding.line}-এ থাকা \`${finding.title}\` অংশটি লক্ষ্য করুন—এখানে কোন ইনপুট বা কন্ডিশন সমস্যা করছে?`;
      clue2 = isBeg
        ? `ইঙ্গিত: ${finding.question || finding.how}`
        : `ইঙ্গিত: ${finding.question}`;
    }
  } else if (isBeg && custom?.enBeginner) {
    why = custom.enBeginner.why;
    how = custom.enBeginner.how;
    prevent = custom.enBeginner.prevent;
    clue1 = custom.enBeginner.clue1;
    clue2 = custom.enBeginner.clue2;
  } else if (!isBeg) {
    // Professional English keeps crisp technical phrasing
    why = finding.why;
    how = finding.how;
  }

  return {
    why,
    how,
    prevent,
    clue1,
    clue2,
    categoryLabel: isBn ? CATEGORY_BN[finding.category] || finding.category : finding.category,
    severityLabel: SEV_LABELS[isBn ? 'bn' : 'en'][finding.severity] || finding.severity,
  };
}

export const MENTOR_UI = {
  en: {
    whyTitle: 'Why this happens',
    howTitle: 'How to fix it',
    preventTitle: 'How to avoid next time',
    questionTitle: 'Ask yourself',
    detectiveClue: 'Detective Clues',
    revealHint: 'Reveal Hint',
    revealSolution: 'Reveal Solution',
    verifyFix: 'Verify My Fix',
    mentorMode: 'AI Mentor',
    beginner: 'Beginner',
    professional: 'Professional',
  },
  bn: {
    whyTitle: 'কেন এই bug হচ্ছে',
    howTitle: 'কীভাবে fix করবেন',
    preventTitle: 'ভবিষ্যতে কীভাবে এড়াবেন',
    questionTitle: 'নিজেকে প্রশ্ন করুন',
    detectiveClue: 'গোয়েন্দা সূত্র (Clues)',
    revealHint: 'হিন্ট দেখুন (Reveal Hint)',
    revealSolution: 'সমাধান দেখুন (Reveal Solution)',
    verifyFix: 'সমাধান যাচাই করুন',
    mentorMode: 'AI Mentor',
    beginner: 'Beginner (সহজ)',
    professional: 'Professional',
  },
};

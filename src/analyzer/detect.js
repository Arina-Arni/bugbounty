// Automatic programming language detection for JavaScript, Python, and C++
// based on file extension (if uploaded) and source code syntax heuristics.

const EXT_MAP = {
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'javascript',
  tsx: 'javascript',
  py: 'python',
  pyw: 'python',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  'c++': 'cpp',
  hpp: 'cpp',
  hh: 'cpp',
  hxx: 'cpp',
  h: 'cpp',
  c: 'cpp',
};

export function detectLanguage(code = '', filename = '') {
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';
  if (ext && EXT_MAP[ext]) {
    return { language: EXT_MAP[ext], confidence: 'high', reason: `file extension .${ext}` };
  }

  const text = String(code || '');
  if (!text.trim()) return { language: 'javascript', confidence: 'low', reason: 'empty input' };

  const scores = { javascript: 0, python: 0, cpp: 0 };

  // C++ signals
  if (/^\s*#\s*include\s*[<"]/m.test(text)) scores.cpp += 6;
  if (/\bstd::(?:cout|cin|cerr|string|vector|map|endl|unique_ptr|shared_ptr)\b/.test(text)) scores.cpp += 5;
  if (/\busing\s+namespace\s+std\s*;/.test(text)) scores.cpp += 5;
  if (/\bint\s+main\s*\(/.test(text)) scores.cpp += 5;
  if (/\b(?:cout|cin)\s*(?:<<|>>)/.test(text)) scores.cpp += 4;
  if (/\b(?:nullptr|sizeof|printf|scanf|strcpy|sprintf|malloc|free)\b/.test(text)) scores.cpp += 3;
  if (/\b(?:int|double|float|char|bool|void|size_t|auto)\s+[A-Za-z_]\w*\s*(?:=|;|\[|\()/.test(text)) scores.cpp += 2;
  if (/->/.test(text) && /;\s*$/m.test(text)) scores.cpp += 2;

  // Python signals
  if (/^\s*def\s+[A-Za-z_]\w*\s*\([^)]*\)\s*(?:->[^:]+)?:\s*(?:#.*)?$/m.test(text)) scores.python += 6;
  if (/^\s*(?:elif\b|except\b.*:|finally:|with\s+.+:\s*$)/m.test(text)) scores.python += 5;
  if (/^\s*from\s+[\w.]+\s+import\s+/m.test(text)) scores.python += 5;
  if (/^\s*import\s+[\w.]+(?:\s+as\s+\w+)?\s*$/m.test(text)) scores.python += 4;
  if (/\b(?:None|True|False)\b/.test(text)) scores.python += 2;
  if (/\bself\.\w+/.test(text)) scores.python += 3;
  if (/^\s*#\s*[^!]/m.test(text) && !/;\s*$/m.test(text)) scores.python += 2;
  if (/\bprint\s*\(/.test(text) && !/\bconsole\.log\b/.test(text)) scores.python += 2;
  if (/:\s*(?:#.*)?$/m.test(text) && !/[{};]/.test(text)) scores.python += 3;

  // JavaScript signals
  if (/\b(?:function\s+[A-Za-z_$]|const\s+[A-Za-z_$]|let\s+[A-Za-z_$]|var\s+[A-Za-z_$])\b/.test(text)) scores.javascript += 4;
  if (/=>/.test(text)) scores.javascript += 4;
  if (/\b(?:console\.(?:log|warn|error)|document\.|window\.|localStorage\.|fetch\()\b/.test(text)) scores.javascript += 5;
  if (/===|!==/.test(text)) scores.javascript += 4;
  if (/\basync\s+function\b|\bawait\s+/.test(text)) scores.javascript += 3;
  if (/\b(?:export\s+(?:default\s+)?|import\s+.*\s+from\s+['"])/.test(text)) scores.javascript += 4;

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [bestLang, bestScore] = ranked[0];
  const secondScore = ranked[1][1];

  if (bestScore === 0) return { language: 'javascript', confidence: 'low', reason: 'default' };
  const confidence = bestScore - secondScore >= 3 ? 'high' : 'medium';
  return { language: bestLang, confidence, reason: `syntax match (${bestScore})` };
}

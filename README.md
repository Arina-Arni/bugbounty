# BugBounty: The Code Review Detective

Paste a code snippet and BugBounty reviews it in milliseconds. Every finding comes with its **line**, its **severity**, **why it matters**, **how to fix it** and a **debugging question**. Where a change is safe, you also get a **ready-made patch** you can preview, apply or copy.

Everything runs in your browser. Your code is never executed, never uploaded and never sent to an AI service.

> Built for **Glitch the Forkship**, Problem 12: *The Code Review Detective*.

## Demo in 60 seconds

1. `npm install`, then `npm run dev`, then open http://localhost:5173
2. Click **Try the demo snippet** on the home page. The *Shopping cart* sample loads, and 8 findings appear at once: 2 errors, 4 warnings and 2 tips. Each one is underlined on its line in the editor.
3. Click **Undefined variable · line 11**. It reads: `totl` is not defined. Did you mean `total`? Below that are why it matters, how to fix it, a question to ask yourself, and a before/after patch. Click **Rename to total**: the code changes, the finding disappears and the score goes up. **Undo** is in the toast.
4. Click **Possible null access · line 16**. `querySelector()` can return null, and the suggested fix is `if (label) …`.
5. Click **Review & apply 5 safe fixes**. You see the whole change as one diff and can copy it as a `git apply`-compatible patch.
6. Mark the `forEach(async …)` finding **resolved**, or **dismiss** a tip. Both move to their own tab, with undo.
7. Open **Compare**. *Before* is the buggy cart and *After* is a partly fixed version. BugBounty shows what the change fixed (7), what it **introduced** (a missing `await` and a new `console.log`), and the line diff.

## Features

| Brief requirement | Where it is |
| --- | --- |
| Code editor + language selector | CodeMirror 6 editor with JavaScript and Python, syntax highlighting, and squiggles plus gutter markers per finding |
| Deterministic checks | **JavaScript**: ESLint's real parser and 25 core rules running in the browser, plus 3 BugBounty rules (possible null access, missing `await`, `async` inside `forEach`). **Python**: 12 focused checks (mutable default, possible `None`, bare `except`, `is "literal"`, missing f-string, unused import, …) |
| Findings with severity, line and explanation | Each finding has a title, message, line chip, and an **Error**, **Warning** or **Tip** badge. It expands into *why it matters*, *how to fix it* and *ask yourself* |
| Suggest a fix or a debugging question | 18 rules have safe auto-fixes with a before/after preview. Every rule has a debugging question |
| Dismiss / mark resolved | Open, Resolved and Dismissed tabs with undo. Status survives edits and re-runs |
| Errors vs warnings are distinguishable | Red ⊘ error, amber ⚠ warning, blue 💡 tip, used the same way everywhere: cards, editor, filters and score |
| **Stretch:** diff-based review | **Compare** page: fixed, introduced and still-there findings, score before → after, and a line diff. Edited lines are matched, so a changed line is not counted as fixed + new. Examples for JavaScript and Python |
| **Stretch:** copyable patch | *Copy patch* on every fixable finding, plus *Copy as patch* for all fixes and for the Compare diff (unified diff format) |
| **Stretch:** another language / configurable rules | Python support, plus a **Rules** page to turn each check on or off and change its severity |
| Extras | **Report** button copies the review as Markdown for a pull request comment; 0–100 health score and grade, history of saved reviews, live re-analysis as you type, prepared samples. Home has an animated hero: a glowing neural-network brain (Canvas 2D) assembles itself, signals run through it, and a bug neuron flashes red, then green. It pauses off screen and stays still with reduced motion. The Review page has a live network behind frosted-glass panels: every analysis sends a wave out from the editor, a red node lights up for each bug, and applied fixes turn them green. **Light and dark mode** (toggle in the header, remembered; the editor and both animations follow it) |

## Data model

```text
Review  { id, title, language, sourceCode, createdAt, updatedAt, findings[], summary, fixedCount }
Finding { id, reviewId, ruleId, line, column, endLine, endColumn, severity, category,
          title, message, why, how, question, fix: { range, text, label } | null, preview, status }
status: "open" | "resolved" | "dismissed"
```

Reviews and rule settings are stored in `localStorage`.

## How it works

```text
src/analyzer/
  rules.js       rule catalog: severity, explanation, fix label, debugging question
  javascript.js  ESLint Linter (eslint-linter-browserify) + 3 custom rules; adds "did you mean" fixes
  python.js      line-based checks; comments and string contents are masked first
  common.js      positions, fix preview/apply, score
  diff.js        LCS line diff + unified patch
  report.js      review as Markdown
  index.js       analyze(), createReview() (keeps statuses across re-runs), compareVersions(), matchFindings()
src/pages/       Home, Review, Compare, History, Rules
```

## Safety

- **Suggestions, not proof.** The UI says it on every review: static checks can be wrong, so you can dismiss any finding.
- **No code execution.** Code is only parsed. Nothing is `eval`'d and there is no server.
- **No external AI service.** Nothing leaves the browser tab, so private code stays private and needs no consent prompt.
- **Fixes are opt-in.** You see every patch before applying it, and every apply can be undone.

## Scripts

```bash
npm run dev      # start the app
npm test         # analyzer tests (node --test)
npm run build    # production build in dist/
```

Deploy: import the repo into Vercel or Netlify. It is a static Vite app with no settings needed: build `npm run build`, output `dist`.

## Credits

Built during the hackathon with help from an AI coding assistant (Claude Code). Uses ESLint, CodeMirror, React, Vite and Lucide icons.

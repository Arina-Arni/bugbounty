// A review as Markdown, ready to paste into a pull request comment or an issue.

const SEV = { error: '🔴 Error', warning: '🟠 Warning', info: '🔵 Tip' };
const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

export function reviewMarkdown(review, filename = 'snippet') {
  const s = review.summary;
  const open = review.findings.filter((f) => f.status === 'open');
  const lines = [
    `## BugBounty review: ${review.title}`,
    '',
    `\`${filename}\` · score **${s.score}/100 (${s.grade})** · ${s.counts.error} error${s.counts.error === 1 ? '' : 's'}, ${s.counts.warning} warning${s.counts.warning === 1 ? '' : 's'}, ${s.counts.info} tip${s.counts.info === 1 ? '' : 's'} open`,
    '',
  ];
  if (open.length) {
    lines.push('| Severity | Line | Finding | Suggested next step |', '| --- | --- | --- | --- |');
    for (const f of open) {
      const next = f.fix ? `${f.fix.label} (auto-fix available)` : f.question;
      lines.push(`| ${SEV[f.severity]} | ${f.line} | **${cell(f.title)}**: ${cell(f.message)} | ${cell(next)} |`);
    }
  } else {
    lines.push('No open findings. ✅');
  }
  const done = (review.fixedCount || 0) + s.resolved;
  if (done || s.dismissed) lines.push('', `${review.fixedCount || 0} fixed · ${s.resolved} resolved · ${s.dismissed} dismissed`);
  lines.push('', '> Findings are suggestions from static checks, not proof of a bug. Generated locally by BugBounty; no code was executed or uploaded.');
  return `${lines.join('\n')}\n`;
}

import { GitCompareArrows, History, ScanSearch, ShieldCheck, SlidersHorizontal } from 'lucide-react';

const LINKS = [
  { page: 'review', href: '#/review', label: 'Review', icon: ScanSearch },
  { page: 'compare', href: '#/compare', label: 'Compare', icon: GitCompareArrows },
  { page: 'history', href: '#/history', label: 'History', icon: History },
  { page: 'rules', href: '#/rules', label: 'Rules', icon: SlidersHorizontal },
];

export function Logo({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#logo-g)" />
      <g fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="14" cy="14" r="6" />
        <path d="M18.5 18.5 24 24" />
        <path d="M12 12.5h4M12 15.5h3" />
      </g>
    </svg>
  );
}

export default function Header({ page, historyCount, reviewHref }) {
  return (
    <header className="header">
      <a href="#/" className="brand" aria-label="BugBounty home">
        <Logo />
        <span className="brand-name">
          Bug<span>Bounty</span>
        </span>
      </a>
      <nav className="nav">
        {LINKS.map(({ page: p, href, label, icon: Icon }) => (
          <a key={p} href={p === 'review' ? reviewHref : href} className={`nav-link ${page === p ? 'active' : ''}`}>
            <Icon size={16} />
            <span>{label}</span>
            {p === 'history' && historyCount > 0 && <span className="nav-count">{historyCount}</span>}
          </a>
        ))}
      </nav>
      <div className="header-right">
        <span className="local-pill" title="Analysis runs in this browser tab. No code is uploaded, no AI service is called, nothing is executed.">
          <ShieldCheck size={14} />
          100% local
        </span>
      </div>
    </header>
  );
}

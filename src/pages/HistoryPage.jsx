import { ArrowRight, FileCode, History, Plus, Trash2 } from 'lucide-react';
import { ScoreRing, SeverityIcon, timeAgo } from '../components/ui.jsx';
import { go } from '../router.js';

export default function HistoryPage({ reviews, removeReview, restoreReview, clearAll, toast }) {
  const sorted = [...reviews].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const remove = (r) => {
    removeReview(r.id);
    toast({ level: 'info', title: 'Review deleted', message: r.title, action: { label: 'Undo', run: () => restoreReview(r) } });
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>History</h1>
          <p>Every review is saved in this browser only. Open one to continue where you left off.</p>
        </div>
        <div className="page-actions">
          {reviews.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (window.confirm(`Delete all ${reviews.length} saved reviews from this browser?`)) clearAll();
              }}
            >
              <Trash2 size={14} />
              Clear all
            </button>
          )}
          <a href="#/review" className="btn btn-primary btn-sm">
            <Plus size={14} />
            New review
          </a>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="card empty-page">
          <History size={30} />
          <h2>No reviews yet</h2>
          <p>Reviews you run appear here with their score and open findings.</p>
          <a href="#/review" className="btn btn-primary">
            Start a review <ArrowRight size={15} />
          </a>
        </div>
      ) : (
        <div className="history-grid">
          {sorted.map((r) => {
            const s = r.summary;
            return (
              <article key={r.id} className="card history-card" onClick={() => go(`/review/${r.id}`)}>
                <div className="hc-top">
                  <ScoreRing score={s.score} grade={s.grade} size={52} stroke={5} label={false} />
                  <div className="hc-title">
                    <h3>{r.title}</h3>
                    <div className="hc-meta">
                      <span className={`lang-chip lang-${r.language}`}>
                        {r.language === 'cpp' ? 'C++' : r.language === 'python' ? 'Python' : 'JavaScript'}
                      </span>
                      <span>{timeAgo(r.updatedAt)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Delete review"
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(r);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <pre className="hc-code">{r.sourceCode.split('\n').slice(0, 5).join('\n')}</pre>
                <div className="hc-foot">
                  <span className="cnt cnt-error">
                    <SeverityIcon severity="error" size={12} /> {s.counts.error}
                  </span>
                  <span className="cnt cnt-warning">
                    <SeverityIcon severity="warning" size={12} /> {s.counts.warning}
                  </span>
                  <span className="cnt cnt-info">
                    <SeverityIcon severity="info" size={12} /> {s.counts.info}
                  </span>
                  <span className="hc-done">
                    {(r.fixedCount || 0) + s.resolved} done · {s.dismissed} dismissed
                  </span>
                  <span className="hc-open">
                    <FileCode size={13} /> Open
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import Toasts from './components/Toasts.jsx';
import HomePage from './pages/HomePage.jsx';
import ReviewPage from './pages/ReviewPage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import RulesPage from './pages/RulesPage.jsx';
import { createReview } from './analyzer/index.js';
import { go, useHashRoute } from './router.js';
import { useStored } from './store.js';

const MAX_REVIEWS = 50;

export default function App() {
  const route = useHashRoute();
  const [reviews, setReviews] = useStored('reviews', []);
  const [settings, setSettings] = useStored('settings', {});
  const [lastReviewId, setLastReviewId] = useStored('last', null);
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback(
    (t) => {
      toastId.current += 1;
      const id = toastId.current;
      setToasts((list) => [...list.slice(-2), { ...t, id }]);
      setTimeout(() => dismiss(id), t.action ? 6000 : 3500);
    },
    [dismiss],
  );

  const saveReview = useCallback(
    (review) => setReviews((list) => [review, ...list.filter((r) => r.id !== review.id)].slice(0, MAX_REVIEWS)),
    [setReviews],
  );
  const removeReview = (id) => {
    setReviews((list) => list.filter((r) => r.id !== id));
    if (lastReviewId === id) setLastReviewId(null);
  };
  const restoreReview = (review) => setReviews((list) => [review, ...list.filter((r) => r.id !== review.id)]);

  const startSample = (sample) => {
    const review = createReview({ language: sample.language, code: sample.code, settings });
    saveReview(review);
    go(`/review/${review.id}`);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.page]);

  const lastExists = lastReviewId && reviews.some((r) => r.id === lastReviewId);

  return (
    <div className={`app page-${route.page}`}>
      <div className="bg-glow" aria-hidden="true" />
      <Header page={route.page} historyCount={reviews.length} reviewHref={lastExists ? `#/review/${lastReviewId}` : '#/review'} />
      <main className="main">
        {route.page === 'home' && <HomePage onSample={startSample} />}
        {route.page === 'review' && (
          <ReviewPage routeId={route.id} reviews={reviews} saveReview={saveReview} settings={settings} toast={toast} onOpenReview={setLastReviewId} />
        )}
        {route.page === 'compare' && <ComparePage settings={settings} />}
        {route.page === 'history' && (
          <HistoryPage reviews={reviews} removeReview={removeReview} restoreReview={restoreReview} clearAll={() => setReviews([])} toast={toast} />
        )}
        {route.page === 'rules' && <RulesPage settings={settings} setSettings={setSettings} toast={toast} />}
      </main>
      <Toasts toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

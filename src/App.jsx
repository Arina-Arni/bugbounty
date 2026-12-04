import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Header from './components/Header.jsx';
import ReviewBackdrop from './components/ReviewBackdrop.jsx';
import ButtonSparkles from './components/ButtonSparkles.jsx';
import CursorSparkles from './components/CursorSparkles.jsx';
import Toasts from './components/Toasts.jsx';
import HomePage from './pages/HomePage.jsx';
import ReviewPage from './pages/ReviewPage.jsx';
import DetectivePage from './pages/DetectivePage.jsx';
import SimulatorPage from './pages/SimulatorPage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import RulesPage from './pages/RulesPage.jsx';
import { createReview } from './analyzer/index.js';
import { BADGES, INITIAL_PROFILE, getRankInfo } from './analyzer/features.js';
import { go, useHashRoute } from './router.js';
import { useStored } from './store.js';

const MAX_REVIEWS = 50;

export default function App() {
  const route = useHashRoute();
  const [reviews, setReviews] = useStored('reviews', []);
  const [settings, setSettings] = useStored('settings', {});
  const [lastReviewId, setLastReviewId] = useStored('last', null);
  const [mentor, setMentor] = useStored('mentor', { lang: 'en', level: 'beginner' });
  const [profile, setProfile] = useStored('profile', INITIAL_PROFILE);
  const [theme, setTheme] = useStored('theme', document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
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

  const awardXp = useCallback(
    ({ xp = 0, bugsSolved = 0, criticalFixes = 0, caseId = null, language = null }) => {
      setProfile((prev) => {
        const cur = { ...INITIAL_PROFILE, ...prev };
        const solvedCases = caseId && !cur.solvedCases.includes(caseId) ? [...cur.solvedCases, caseId] : cur.solvedCases;
        const languagesUsed = language && !cur.languagesUsed.includes(language) ? [...cur.languagesUsed, language] : cur.languagesUsed;
        const next = {
          xp: cur.xp + xp,
          bugsSolved: cur.bugsSolved + bugsSolved,
          criticalFixes: cur.criticalFixes + criticalFixes,
          solvedCases,
          languagesUsed,
        };
        const oldRank = getRankInfo(cur.xp);
        const newRank = getRankInfo(next.xp);
        if (newRank.level > oldRank.level) {
          toast({ level: 'success', title: `Rank Up! ${newRank.title}`, message: `Reached Level ${newRank.level} (${next.xp} XP)` });
        }
        const newlyUnlocked = BADGES.find((b) => !b.check(cur) && b.check(next));
        if (newlyUnlocked) {
          toast({ level: 'success', title: `Badge Unlocked: ${newlyUnlocked.name}`, message: newlyUnlocked.desc });
        }
        return next;
      });
    },
    [setProfile, toast],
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
    window.dispatchEvent(new CustomEvent('bb:wave'));
  }, [route.page]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f4f5fa' : '#0a0b10');
  }, [theme]);

  // Switch theme with a circle that grows from the button (View Transitions, where the browser has it).
  const toggleTheme = (e) => {
    const next = theme === 'light' ? 'dark' : 'light';
    const apply = () => {
      flushSync(() => setTheme(next));
      document.documentElement.dataset.theme = next;
    };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduced) return apply();
    const x = e?.clientX ?? window.innerWidth - 40;
    const y = e?.clientY ?? 30;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 620, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    });
  };

  const lastExists = lastReviewId && reviews.some((r) => r.id === lastReviewId);

  return (
    <div className={`app page-${route.page}`}>
      <div className="bg-glow" aria-hidden="true" />
      <ReviewBackdrop />
      <CursorSparkles />
      <ButtonSparkles />
      <Header
        page={route.page}
        historyCount={reviews.length}
        reviewHref={lastExists ? `#/review/${lastReviewId}` : '#/review'}
        theme={theme}
        onToggleTheme={toggleTheme}
        mentor={mentor}
        onToggleLang={() => setMentor((m) => ({ ...m, lang: m.lang === 'bn' ? 'en' : 'bn' }))}
        profile={profile}
      />
      <main className="main">
        {route.page === 'home' && <HomePage onSample={startSample} />}
        {route.page === 'review' && (
          <ReviewPage
            routeId={route.id}
            reviews={reviews}
            saveReview={saveReview}
            settings={settings}
            toast={toast}
            onOpenReview={setLastReviewId}
            mentor={mentor}
            setMentor={setMentor}
            onAwardXp={awardXp}
          />
        )}
        {route.page === 'detective' && (
          <DetectivePage
            profile={profile}
            mentor={mentor}
            setMentor={setMentor}
            toast={toast}
            onSolveCase={({ caseId, xp, language }) => {
              awardXp({ xp, bugsSolved: 1, caseId, language });
              toast({ level: 'success', title: `Case solved! +${xp} XP`, message: 'Added to your Detective rank.' });
            }}
          />
        )}
        {route.page === 'simulator' && <SimulatorPage mentor={mentor} setMentor={setMentor} />}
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

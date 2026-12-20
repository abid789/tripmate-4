import React, { useEffect, useRef } from 'react';
import { MotionConfig } from 'framer-motion';
import { TripProvider, useTrip } from './store/TripContext';
import { AppShell } from './components/AppShell';
import { ExpenseModal } from './components/ExpenseModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { SplashPage } from './pages/SplashPage';
import { JoinTripPage } from './pages/JoinTripPage';
import { JourneyHomePage } from './pages/JourneyHomePage';
import { ExpenseDetailPage } from './pages/ExpenseDetailPage';
import { GroupProgressPage } from './pages/GroupProgressPage';
import { MapPage } from './pages/MapPage';
import { ItineraryPage } from './pages/ItineraryPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { MembersPage } from './pages/MembersPage';
import { SettlementPage } from './pages/SettlementPage';
import { BudgetPage } from './pages/BudgetPage';
import { ActivityFeedPage } from './pages/ActivityFeedPage';
import { NotesPage } from './pages/NotesPage';
import { ChecklistPage } from './pages/ChecklistPage';
import { GalleryPage } from './pages/GalleryPage';
import { PollsPage } from './pages/PollsPage';
import { WeatherPage } from './pages/WeatherPage';
import { SettingsPage } from './pages/SettingsPage';
import { LudoPage } from './ludo/LudoPage';

function AppRouter() {
  const { activePage, setActivePage, enterApp, isExpenseModalOpen, closeExpenseModal } = useTrip();
  const fromPopStateRef = useRef(false);
  const ignoreNextPopRef = useRef(false);
  const historyReadyRef = useRef(false);
  const modalOpenRef = useRef(isExpenseModalOpen);

  useEffect(() => {
    modalOpenRef.current = isExpenseModalOpen;
  }, [isExpenseModalOpen]);

  // Support deep link /?join=CODE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('join')) {
      enterApp('join');
    }
  }, [enterApp]);

  // Push a lightweight entry when Add/Edit Expense Modal opens so Back closes the modal first
  useEffect(() => {
    const curr = window.history.state as { tm4Modal?: boolean } | null;
    if (isExpenseModalOpen) {
      if (!curr?.tm4Modal) {
        window.history.pushState({ tm4Modal: true, tm4Page: activePage }, '', window.location.href);
      }
    } else if (curr?.tm4Modal) {
      ignoreNextPopRef.current = true;
      window.history.back();
    }
  }, [isExpenseModalOpen, activePage]);

  // Hardware/Browser Back Button handling:
  // Keeps a clean 2-level history stack [home (root), activeSubpage] so:
  //   - 1st Back closes any open modal, or returns from any subpage to Home (front page)
  //   - 2nd Back from Home exits the app naturally (zero infinite back trap)
  useEffect(() => {
    const onPopState = () => {
      if (ignoreNextPopRef.current) {
        ignoreNextPopRef.current = false;
        return;
      }

      if (modalOpenRef.current) {
        closeExpenseModal();
        return;
      }

      const nextState = window.history.state as { tm4Root?: boolean; tm4Sub?: boolean; tm4Page?: string } | null;
      if (nextState?.tm4Root || activePage !== 'home') {
        fromPopStateRef.current = true;
        setActivePage('home');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [activePage, closeExpenseModal, setActivePage]);

  useEffect(() => {
    if (activePage === 'splash') return;

    if (!historyReadyRef.current) {
      historyReadyRef.current = true;
      window.history.replaceState({ tm4Root: true, tm4Page: 'home' }, '', window.location.href);
      if (activePage !== 'home') {
        window.history.pushState({ tm4Sub: true, tm4Page: activePage }, '', window.location.href);
      }
      return;
    }

    if (fromPopStateRef.current) {
      fromPopStateRef.current = false;
      return;
    }

    const curr = window.history.state as { tm4Root?: boolean; tm4Sub?: boolean; tm4Modal?: boolean; tm4Page?: string } | null;
    if (curr?.tm4Modal) {
      return;
    }
    if (activePage === 'home') {
      // User navigated directly to Home via nav bar while a subpage history entry sits on top:
      // Pop that entry cleanly so the VERY NEXT Back press exits immediately on 2nd press.
      if (curr?.tm4Sub) {
        ignoreNextPopRef.current = true;
        window.history.back();
      }
    } else if (curr?.tm4Sub) {
      // Switching subpage -> subpage keeps stack depth = 2 ([home, currentSubpage])
      window.history.replaceState({ tm4Sub: true, tm4Page: activePage }, '', window.location.href);
    } else {
      window.history.pushState({ tm4Sub: true, tm4Page: activePage }, '', window.location.href);
    }
  }, [activePage]);

  if (activePage === 'splash') {
    return (
      <>
        <SplashPage />
        <ToastContainer />
      </>
    );
  }

  let view: React.ReactNode;
  switch (activePage) {
    case 'join':
      view = <JoinTripPage />;
      break;
    case 'home':
      view = <JourneyHomePage />;
      break;
    case 'expense-detail':
      view = <ExpenseDetailPage />;
      break;
    case 'progress':
      view = <GroupProgressPage />;
      break;
    case 'map':
      view = <MapPage />;
      break;
    case 'itinerary':
      view = <ItineraryPage />;
      break;
    case 'expenses':
      view = <ExpensesPage />;
      break;
    case 'members':
      view = <MembersPage />;
      break;
    case 'settlement':
      view = <SettlementPage />;
      break;
    case 'budget':
      view = <BudgetPage />;
      break;
    case 'activity':
      view = <ActivityFeedPage />;
      break;
    case 'notes':
      view = <NotesPage />;
      break;
    case 'checklist':
      view = <ChecklistPage />;
      break;
    case 'gallery':
      view = <GalleryPage />;
      break;
    case 'polls':
      view = <PollsPage />;
      break;
    case 'weather':
      view = <WeatherPage />;
      break;
    case 'ludo':
      view = <LudoPage />;
      break;
    case 'settings':
      view = <SettingsPage />;
      break;
    default:
      view = <JourneyHomePage />;
      setActivePage('home');
  }

  return (
    <>
      <AppShell>{view}</AppShell>
      <ExpenseModal />
      <ToastContainer />
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <TripProvider>
        <AppRouter />
      </TripProvider>
    </MotionConfig>
  );
}

export default App;

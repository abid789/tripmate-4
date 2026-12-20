import React, { useEffect } from 'react';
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
  const { activePage, setActivePage, enterApp } = useTrip();

  // Support deep link /?join=CODE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('join')) {
      enterApp('join');
    }
  }, [enterApp]);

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

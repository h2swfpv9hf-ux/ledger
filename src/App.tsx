import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AppLayout } from './layout/AppLayout';
import { AuthProvider } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { QuickAddProvider } from './context/QuickAddContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoadingScreen } from './components/LoadingScreen';

// Lazy-load every route — Recharts, framer-motion-heavy pages and AI
// only land in the bundle when actually visited.
const Dashboard    = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Transactions = lazy(() => import('./pages/Transactions').then((m) => ({ default: m.Transactions })));
const Statistics   = lazy(() => import('./pages/Statistics').then((m) => ({ default: m.Statistics })));
const Investments  = lazy(() => import('./pages/Investments').then((m) => ({ default: m.Investments })));
const Accounts     = lazy(() => import('./pages/Accounts').then((m) => ({ default: m.Accounts })));
const Categories   = lazy(() => import('./pages/Categories').then((m) => ({ default: m.Categories })));
const Recurring    = lazy(() => import('./pages/Recurring').then((m) => ({ default: m.Recurring })));
const More         = lazy(() => import('./pages/More').then((m) => ({ default: m.More })));
const Settings     = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const Login        = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })));

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <Suspense fallback={<LoadingScreen />}>
        <Routes location={location} key={location.pathname}>
          <Route path="/"             element={<Dashboard />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/statistics"   element={<Statistics />} />
          <Route path="/investments"  element={<Investments />} />
          <Route path="/accounts"     element={<Accounts />} />
          <Route path="/categories"   element={<Categories />} />
          <Route path="/recurring"    element={<Recurring />} />
          <Route path="/more"         element={<More />} />
          <Route path="/settings"     element={<Settings />} />
          <Route path="*"             element={<Dashboard />} />
        </Routes>
      </Suspense>
    </AnimatePresence>
  );
}

function ProtectedShell() {
  return (
    <ProtectedRoute>
      <DataProvider>
        <QuickAddProvider>
          <AppLayout>
            <AnimatedRoutes />
          </AppLayout>
        </QuickAddProvider>
      </DataProvider>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<LoadingScreen />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/*"     element={<ProtectedShell />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

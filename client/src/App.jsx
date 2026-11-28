import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout.jsx';
import { ProtectedRoute, PublicOnlyRoute } from './components/layout/RouteGuards.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import NotFound from './pages/NotFound.jsx';
import { SkeletonRows } from './components/ui/skeleton.jsx';

// Authenticated pages are split per route; Recharts only loads with Analytics.
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Goals = lazy(() => import('./pages/Goals.jsx'));
const NewGoal = lazy(() => import('./pages/NewGoal.jsx'));
const GoalDetail = lazy(() => import('./pages/GoalDetail.jsx'));
const Today = lazy(() => import('./pages/Today.jsx'));
const Analytics = lazy(() => import('./pages/Analytics.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));

const page = (Page) => (
  <Suspense fallback={<SkeletonRows rows={6} />}>
    <Page />
  </Suspense>
);

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={page(Dashboard)} />
          <Route path="/today" element={page(Today)} />
          <Route path="/goals" element={page(Goals)} />
          <Route path="/goals/new" element={page(NewGoal)} />
          <Route path="/goals/:id" element={page(GoalDetail)} />
          <Route path="/analytics" element={page(Analytics)} />
          <Route path="/settings" element={page(Settings)} />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

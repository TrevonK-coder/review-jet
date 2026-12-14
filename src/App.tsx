import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { useStore } from './store';
import { isConfigured } from './lib/supabase';
import Layout from './components/Layout';
import Splash from './components/Splash';

// Pages
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Customers from './pages/Customers';
import Settings from './pages/Settings';
import Billing from './pages/Billing';
import NoBusiness from './pages/NoBusiness';
import Join from './pages/Join';
import { Privacy, SmsTerms } from './pages/Legal';

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const session = useStore((state) => state.session);
  const business = useStore((state) => state.business);
  if (!session) return <Navigate to="/login" replace />;
  if (!business) return <NoBusiness />;
  return <>{children}</>;
};

function App() {
  const ready = useStore((s) => s.ready);
  const init = useStore((s) => s.init);

  useEffect(() => {
    init();
  }, [init]);

  if (!isConfigured) {
    return (
      <Splash title="ReviewJet is not connected yet">
        This deployment is missing <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
        <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>. Add them in the Vercel project settings and redeploy.
      </Splash>
    );
  }
  if (!ready) return <Splash title="Loading ReviewJet…" />;

  return (
    <BrowserRouter>
      <Toaster position="top-right" richColors />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/join/:businessId" element={<Join />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/sms-terms" element={<SmsTerms />} />

        <Route path="/" element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }>
          <Route index element={<Dashboard />} />
          <Route path="customers" element={<Customers />} />
          <Route path="settings" element={<Settings />} />
          <Route path="billing" element={<Billing />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

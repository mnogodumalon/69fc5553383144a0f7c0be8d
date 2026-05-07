import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import StandortePage from '@/pages/StandortePage';
import NetzwerkePage from '@/pages/NetzwerkePage';
import GeraetePage from '@/pages/GeraetePage';
import VerbindungenPage from '@/pages/VerbindungenPage';
import PublicFormStandorte from '@/pages/public/PublicForm_Standorte';
import PublicFormNetzwerke from '@/pages/public/PublicForm_Netzwerke';
import PublicFormGeraete from '@/pages/public/PublicForm_Geraete';
import PublicFormVerbindungen from '@/pages/public/PublicForm_Verbindungen';
// <public:imports>
// </public:imports>
// <custom:imports>
const GeraetEinrichtenPage = lazy(() => import('@/pages/intents/GeraetEinrichtenPage'));
const NetzwerkCommissioningPage = lazy(() => import('@/pages/intents/NetzwerkCommissioningPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/69fc551f7760e5e8a5460856" element={<PublicFormStandorte />} />
              <Route path="public/69fc552a1e8f8cc050352819" element={<PublicFormNetzwerke />} />
              <Route path="public/69fc552c5fc2de4d51b038df" element={<PublicFormGeraete />} />
              <Route path="public/69fc552da337ff645a04970b" element={<PublicFormVerbindungen />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="standorte" element={<StandortePage />} />
                <Route path="netzwerke" element={<NetzwerkePage />} />
                <Route path="geraete" element={<GeraetePage />} />
                <Route path="verbindungen" element={<VerbindungenPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/geraet-einrichten" element={<Suspense fallback={null}><GeraetEinrichtenPage /></Suspense>} />
                <Route path="intents/netzwerk-commissioning" element={<Suspense fallback={null}><NetzwerkCommissioningPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}

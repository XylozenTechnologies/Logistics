import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Link, NavLink, Route, Routes } from 'react-router-dom';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow-condensed/700.css';
import './styles.css';
import { StoreProvider, useStore } from './store';
import Lookup from './pages/Lookup';
import RateCard from './pages/RateCard';
import { Routes_, Vehicles } from './pages/Lists';
import CustomersPage from './pages/Customers';
import TripsPage from './pages/Trips';
import InvoicesPage from './pages/Invoices';
import ChallanPrint from './pages/ChallanPrint';
import InvoicePrint from './pages/InvoicePrint';
import DataPage from './pages/Data';

const NAV = [
  ['/', 'Find rate'],
  ['/rates', 'Rate card'],
  ['/trips', 'Trips'],
  ['/invoices', 'Invoices'],
  ['/customers', 'Customers'],
  ['/routes', 'Destinations'],
  ['/vehicles', 'Vehicles'],
  ['/data', 'Settings'],
];

function App() {
  const { data, saveError } = useStore();
  return (
    <>
      <nav aria-label="Main" className="no-print">
        <span className="brand">{data.company.name}</span>
        {NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
      </nav>
      <main>
        {saveError && <p className="warn no-print" role="alert">Changes could not be saved: browser storage is full or blocked. <Link to="/data">Export a backup</Link> before closing.</p>}
        {data.sample && <p className="sample no-print">These are made-up sample rates, trips, and bills. <Link to="/data">Start with your own</Link></p>}
        <Routes>
          <Route path="/" element={<Lookup />} />
          <Route path="/rates" element={<RateCard />} />
          <Route path="/trips" element={<TripsPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/challan/:id" element={<ChallanPrint />} />
          <Route path="/invoice/:id" element={<InvoicePrint />} />
          <Route path="/routes" element={<Routes_ />} />
          <Route path="/vehicles" element={<Vehicles />} />
          <Route path="/data" element={<DataPage />} />
          <Route path="*" element={<p className="empty">Page not found. <Link to="/">Find a rate</Link></p>} />
        </Routes>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <StoreProvider>
        <App />
      </StoreProvider>
    </HashRouter>
  </StrictMode>,
);

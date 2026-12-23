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
import DataPage from './pages/Data';

const NAV = [['/', 'Find rate'], ['/rates', 'Rate card'], ['/routes', 'Destinations'], ['/vehicles', 'Vehicles'], ['/data', 'Backup']];

function App() {
  const { data, saveError } = useStore();
  return (
    <>
      <nav aria-label="Main">
        <span className="brand">Route Rates</span>
        {NAV.map(([to, label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
      </nav>
      <main>
        {saveError && <p className="warn" role="alert">Changes could not be saved: browser storage is full or blocked. <Link to="/data">Export a backup</Link> before closing.</p>}
        {data.sample && <p className="sample">These are made-up sample rates. Do not quote them. <Link to="/data">Start with your own</Link></p>}
        <Routes>
          <Route path="/" element={<Lookup />} />
          <Route path="/rates" element={<RateCard />} />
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

// ============================================================================
// SOLARIS AI - Root Application Router
// ============================================================================

import { BrowserRouter, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import FeaturesPage from './pages/FeaturesPage';
import FaqPage from './pages/FaqPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PropertiesPage from './pages/PropertiesPage';
import DashboardPage from './pages/DashboardPage';
import AppliancesPage from './pages/AppliancesPage';
import SimulatorPage from './pages/SimulatorPage';
import AdvisorPage from './pages/AdvisorPage';
import AdminPage from './pages/AdminPage';

function App() {
  // --- Routes ---
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/properties" element={<PropertiesPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/appliances" element={<AppliancesPage />} />
        <Route path="/simulator" element={<SimulatorPage />} />
        <Route path="/advisor" element={<AdvisorPage />} />
        <Route path="/admin" element={<AdminPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
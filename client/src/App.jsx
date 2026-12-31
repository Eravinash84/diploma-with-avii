import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import HomePage from './pages/HomePage';
import MaterialDetailPage from './pages/MaterialDetailPage';
import MyLibraryPage from './pages/MyLibraryPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import { AboutPage, PrivacyPolicyPage, TermsRefundPage } from './pages/PolicyPages';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-slate-50">
          <Navbar />
          <div className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/material/:slug" element={<MaterialDetailPage />} />
              <Route path="/library" element={<MyLibraryPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
              <Route path="/terms" element={<TermsRefundPage />} />
            </Routes>
          </div>
          <Footer />
          <MobileBottomNav />
          <AuthModal />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

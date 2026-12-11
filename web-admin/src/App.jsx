import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './components/AdminLayout';

// Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import InventoryPage from './pages/InventoryPage';
import QrGeneratorPage from './pages/QrGeneratorPage';
import VerificationPage from './pages/VerificationPage';
import HistoryPage from './pages/HistoryPage';
import UsersPage from './pages/UsersPage';
import JadwalPage from './pages/JadwalPage';
import AdminSettingsPage from './pages/AdminSettingsPage';

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Routes for Admin */}
          <Route
            element={
              <ProtectedRoute>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/inventory" element={<InventoryPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/jadwal" element={<JadwalPage />} />
            <Route path="/qr-generator" element={<QrGeneratorPage />} />
            <Route path="/verification" element={<VerificationPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/settings" element={<AdminSettingsPage />} />
          </Route>

          {/* Fallback Catch-all Route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;

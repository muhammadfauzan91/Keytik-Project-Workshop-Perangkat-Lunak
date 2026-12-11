import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('keytik_user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem('keytik_token') || null);
  const [loading, setLoading] = useState(true);

  // Verifikasi keaslian token ke backend saat awal mount
  useEffect(() => {
    const verifyAuth = async () => {
      const savedToken = localStorage.getItem('keytik_token');
      if (savedToken) {
        try {
          const response = await api.get('/auth/profile');
          if (response.data.success && response.data.data.role === 'admin') {
            setUser(response.data.data);
            localStorage.setItem('keytik_user', JSON.stringify(response.data.data));
          } else {
            logout();
          }
        } catch (err) {
          console.warn('Sesi login tidak valid:', err.message);
          logout();
        }
      }
      setLoading(false);
    };

    verifyAuth();
  }, []);

  const login = async (identifier, password) => {
    try {
      const response = await api.post('/auth/login', { identifier, password });
      const { token: jwtToken, user: userData } = response.data.data;

      // Pastikan hanya role Admin yang dapat masuk ke Web Dashboard Admin
      if (userData.role !== 'admin') {
        throw new Error('Akses ditolak! Halaman Dashboard ini hanya dapat diakses oleh akun Administrator.');
      }

      localStorage.setItem('keytik_token', jwtToken);
      localStorage.setItem('keytik_user', JSON.stringify(userData));

      setToken(jwtToken);
      setUser(userData);

      return { success: true };
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Gagal login ke server.';
      throw new Error(message);
    }
  };

  const logout = () => {
    localStorage.removeItem('keytik_token');
    localStorage.removeItem('keytik_user');
    setToken(null);
    setUser(null);
  };

  const updateProfileState = (updatedData) => {
    const newUserData = { ...user, ...updatedData };
    setUser(newUserData);
    localStorage.setItem('keytik_user', JSON.stringify(newUserData));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && user?.role === 'admin',
        loading,
        login,
        logout,
        updateProfileState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

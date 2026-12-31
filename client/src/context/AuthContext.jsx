import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [meta, setMeta] = useState({
    branches: [],
    semesters: [1, 2, 3, 4, 5, 6],
    categories: [],
    settings: {
      site_name: 'Diploma with Avii',
      tagline: 'UP Polytechnic (BTEUP) PYQs, Handwritten Notes & Solved Papers',
      active_payment_provider: 'direct_upi',
      ads_enabled: false,
      adsense_client_id: '',
      ad_slot_banner: '',
      notice_banner: '',
      whatsapp_number: '',
      support_email: '',
    },
  });
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const refreshMeta = useCallback(async () => {
    try {
      const data = await api.getMeta();
      setMeta(data);
    } catch (err) {
      console.error('Meta load error:', err);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      return null;
    }
    try {
      const data = await api.getMe();
      setUser(data.user);
      return data.user;
    } catch {
      setToken('');
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    Promise.all([refreshMeta(), refreshUser()]).finally(() => setLoading(false));
  }, [refreshMeta, refreshUser]);

  const login = async (email, password) => {
    const data = await api.login({ email, password });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await api.register(payload);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    setToken('');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        meta,
        loading,
        authModalOpen,
        setAuthModalOpen,
        login,
        register,
        logout,
        refreshUser,
        refreshMeta,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

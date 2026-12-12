import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('pulsecheck_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('pulsecheck_token')));

  useEffect(() => {
    const token = localStorage.getItem('pulsecheck_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('pulsecheck_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem('pulsecheck_token');
        localStorage.removeItem('pulsecheck_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  function saveSession(token, userData) {
    localStorage.setItem('pulsecheck_token', token);
    localStorage.setItem('pulsecheck_user', JSON.stringify(userData));
    setUser(userData);
  }

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    saveSession(res.data.token, res.data.user);
    return res.data.user;
  }

  async function register(payload) {
    const res = await api.post('/auth/register', payload);
    saveSession(res.data.token, res.data.user);
    return res.data.user;
  }

  function logout() {
    localStorage.removeItem('pulsecheck_token');
    localStorage.removeItem('pulsecheck_user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

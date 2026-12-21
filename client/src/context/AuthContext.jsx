import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api from '../services/api';

const AuthContext = createContext(null);
const CSRF_COOKIE = 'csrf_token';

// The session token is httpOnly, but `csrf_token` is issued and cleared alongside
// it, so its presence is a safe signal that a session may exist. Without it we can
// skip the /auth/me probe entirely and avoid a guaranteed 401 on the login screen.
function hasSessionHint() {
  return document.cookie.split('; ').some((part) => part.startsWith(`${CSRF_COOKIE}=`));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [activeOrg, setActiveOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const refreshMe = useCallback(async () => {
    if (!hasSessionHint()) {
      setUser(null);
      setActiveOrg(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setActiveOrg(data.activeOrganization);
    } catch (err) {
      if (err?.response?.status === 401) {
        document.cookie = `${CSRF_COOKIE}=; Max-Age=0; path=/`;
      }
      localStorage.removeItem('eam_token');
      localStorage.removeItem('eam_org_id');
      setUser(null);
      setActiveOrg(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setActiveOrg(null);
      setLoading(false);
      queryClient.clear();
    };
    window.addEventListener('eam:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('eam:unauthorized', handleUnauthorized);
  }, [queryClient]);

  const applySession = useCallback((data) => {
    localStorage.removeItem('eam_token');
    localStorage.setItem('eam_org_id', data.user.organizationId);
    setUser(data.user);
    setActiveOrg(data.user.organization);
    queryClient.clear();
    return data.user;
  }, [queryClient]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    if (data.mfaRequired) {
      return { mfaRequired: true };
    }
    return { mfaRequired: false, user: applySession(data) };
  };

  const verifyMfa = async (code) => {
    const { data } = await api.post('/auth/mfa/verify', { code });
    return applySession(data);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    localStorage.removeItem('eam_token');
    localStorage.removeItem('eam_org_id');
    setUser(null);
    setActiveOrg(null);
    queryClient.clear();
  };

  const switchOrganization = async (orgId) => {
    localStorage.setItem('eam_org_id', orgId);
    await refreshMe();
    queryClient.invalidateQueries();
  };

  return (
    <AuthContext.Provider value={{ user, activeOrg, loading, login, verifyMfa, logout, switchOrganization, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

import { useState, useEffect, useCallback } from "react";

interface User {
  id: number;
  displayName: string | null;
  email: string | null;
  tenantId: string | null;
  tenantName: string | null;
  accountType: string | null;
  lastLoginAt: string | null;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  authenticated: boolean;
}

const BASE = import.meta.env.BASE_URL || "/";
const apiBase = `${BASE}api`;

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
    authenticated: false,
  });

  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch(`${apiBase}/auth/me`, { credentials: "include" });
      const data = await res.json();
      setState({
        user: data.authenticated ? data.user : null,
        loading: false,
        authenticated: !!data.authenticated,
      });
    } catch {
      setState({ user: null, loading: false, authenticated: false });
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = useCallback(async () => {
    try {
      const res = await fetch(`${apiBase}/auth/login`, { credentials: "include" });
      const data = await res.json();
      if (data.authUrl) {
        window.location.href = data.authUrl;
      }
    } catch (err) {
      console.error("Login failed", err);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch(`${apiBase}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      setState({ user: null, loading: false, authenticated: false });
    } catch (err) {
      console.error("Logout failed", err);
    }
  }, []);

  return { ...state, login, logout, refresh: checkAuth };
}

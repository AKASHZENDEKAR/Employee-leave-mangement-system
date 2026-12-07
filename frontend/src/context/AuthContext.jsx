import { useCallback, useEffect, useState } from "react";

import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from "../services/api";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
} from "../services/authService";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearAuth = useCallback(() => {
    clearTokens();
    setUser(null);
  }, []);

  const login = async (username, password) => {
    clearTokens();

    const tokens = await loginUser(username, password);
    if (!tokens?.access || !tokens?.refresh) {
      throw new Error(
        "Login succeeded but the server did not return JWT tokens."
      );
    }

    setTokens(tokens.access, tokens.refresh);
    const currentUser = await getCurrentUser();
    setUser(currentUser);
    return currentUser;
  };

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    clearAuth();

    try {
      await logoutUser(refreshToken);
    } catch {
      // Tokens are already cleared locally; ignore network/blacklist errors on logout.
    }
  }, [clearAuth]);

  useEffect(() => {
    const handleExpired = () => {
      clearAuth();
    };

    window.addEventListener("auth:expired", handleExpired);
    return () => window.removeEventListener("auth:expired", handleExpired);
  }, [clearAuth]);

  useEffect(() => {
    const loadCurrentUser = async () => {
      if (!getAccessToken() && !getRefreshToken()) {
        setLoading(false);
        return;
      }

      try {
        const currentUser = await getCurrentUser();
        setUser(currentUser);
      } catch {
        clearAuth();
      } finally {
        setLoading(false);
      }
    };

    loadCurrentUser();
  }, [clearAuth]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}


import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useQueryClient } from "@tanstack/react-query";

import api from "../api";
import {
  getAccessToken,
  login as authenticate,
  logout,
} from "../auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();

  const [isAuthenticated, setIsAuthenticated] = useState(
    Boolean(getAccessToken())
  );

  const [user, setUser] = useState(null);
  const [isRestoringSession, setIsRestoringSession] = useState(true);

  // Remove cached data whenever the authenticated account changes.
  const clearCachedData = useCallback(() => {
    queryClient.cancelQueries();
    queryClient.clear();
  }, [queryClient]);

  // Restore the logged-in user's session.
  useEffect(() => {
    let active = true;

    const restoreUser = async () => {
      const token = getAccessToken();

      if (!token) {
        if (active) {
          setIsAuthenticated(false);
          setUser(null);
          setIsRestoringSession(false);
        }
        return;
      }

      try {
        const response = await api.get("/users/me/");

        if (active) {
          setUser(response.data);
          setIsAuthenticated(true);
        }
      } catch {
        if (active) {
          clearCachedData();
          logout();
          setUser(null);
          setIsAuthenticated(false);
        }
      } finally {
        if (active) {
          setIsRestoringSession(false);
        }
      }
    };

    restoreUser();

    return () => {
      active = false;
    };
  }, [clearCachedData]);

  // Support both login({ username, password }) and login(username, password).
  const handleLogin = useCallback(
    async (credentialsOrUsername, passwordArgument) => {
      let username;
      let password;

      if (
        credentialsOrUsername !== null &&
        typeof credentialsOrUsername === "object" &&
        !Array.isArray(credentialsOrUsername)
      ) {
        username = credentialsOrUsername.username;
        password = credentialsOrUsername.password;
      } else {
        username = credentialsOrUsername;
        password = passwordArgument;
      }

      if (typeof username !== "string" || !username.trim()) {
        throw new Error("Please enter your username.");
      }

      if (typeof password !== "string" || !password) {
        throw new Error("Please enter your password.");
      }

      await authenticate(username.trim(), password);

      // Never reuse another account's cached portal data.
      clearCachedData();

      try {
        const response = await api.get("/users/me/");

        setUser(response.data);
        setIsAuthenticated(true);

        return response.data;
      } catch (error) {
        clearCachedData();
        logout();
        setUser(null);
        setIsAuthenticated(false);
        throw error;
      }
    },
    [clearCachedData]
  );

  const handleLogout = useCallback(() => {
    clearCachedData();
    logout();
    setUser(null);
    setIsAuthenticated(false);
  }, [clearCachedData]);

  const value = useMemo(
    () => ({
      isAuthenticated,
      user,
      isRestoringSession,
      login: handleLogin,
      logout: handleLogout,
    }),
    [
      isAuthenticated,
      user,
      isRestoringSession,
      handleLogin,
      handleLogout,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside an AuthProvider."
    );
  }

  return context;
}

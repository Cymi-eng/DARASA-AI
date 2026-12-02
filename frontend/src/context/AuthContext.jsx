
import {
  createContext,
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
  logout as clearStoredAuthentication,
} from "../auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();

  const [isAuthenticated, setIsAuthenticated] = useState(
    Boolean(getAccessToken())
  );

  const [user, setUser] = useState(null);

  // Clear all cached protected data.
  const clearUserData = () => {
    queryClient.clear();
  };

  // Restore the authenticated user.
  useEffect(() => {
    let active = true;

    const restoreUser = async () => {
      const token = getAccessToken();

      if (!token) {
        if (active) {
          setIsAuthenticated(false);
          setUser(null);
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
          clearStoredAuthentication();
          clearUserData();

          setUser(null);
          setIsAuthenticated(false);
        }
      }
    };

    restoreUser();

    return () => {
      active = false;
    };
  }, []);

  // Synchronize logout between browser tabs.
  useEffect(() => {
    const handleStorageChange = (event) => {
      if (
        event.key === "darasa_access_token" &&
        !event.newValue
      ) {
        clearUserData();
        setUser(null);
        setIsAuthenticated(false);
      }
    };

    window.addEventListener("storage", handleStorageChange);

    return () => {
      window.removeEventListener(
        "storage",
        handleStorageChange
      );
    };
  }, []);

  const handleLogin = async (
    credentialsOrUsername,
    passwordArgument
  ) => {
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

    // Never carry another account's cached information
    // into the new authenticated session.
    clearUserData();

    setUser(null);
    setIsAuthenticated(false);

    await authenticate(username.trim(), password);

    try {
      const response = await api.get("/users/me/");

      setUser(response.data);
      setIsAuthenticated(true);

      return response.data;
    } catch (error) {
      clearStoredAuthentication();
      clearUserData();

      setUser(null);
      setIsAuthenticated(false);

      throw error;
    }
  };

  const handleLogout = () => {
    clearStoredAuthentication();
    clearUserData();

    setUser(null);
    setIsAuthenticated(false);
  };

  const value = useMemo(
    () => ({
      isAuthenticated,
      user,
      login: handleLogin,
      logout: handleLogout,
    }),
    [isAuthenticated, user]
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

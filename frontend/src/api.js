
import axios from "axios";
import { SYSTEM_CONFIG } from "./system/systemConfig";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000/api"
).replace(/\/+$/, "");

const ACCESS_TOKEN_KEY = "darasa_access_token";
const REFRESH_TOKEN_KEY = "darasa_refresh_token";

const LOGIN_URL = "/auth/token/";
const REFRESH_URL = "/auth/token/refresh/";

export const DATA_CHANGED_EVENT = "darasa:data-changed";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: SYSTEM_CONFIG.requestTimeout,
  headers: {
    Accept: "application/json",
  },
});

let refreshPromise = null;

// Attach authentication credentials.
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

const clearAuthentication = () => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

const redirectToLogin = () => {
  clearAuthentication();

  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
};

// Refresh expired access tokens.
const refreshAccessToken = async () => {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);

  if (!refreshToken) {
    throw new Error("No refresh token available.");
  }

  const response = await axios.post(
    `${API_BASE_URL}${REFRESH_URL}`,
    { refresh: refreshToken },
    {
      timeout: SYSTEM_CONFIG.requestTimeout,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    }
  );

  const newAccessToken = response.data.access;

  if (!newAccessToken) {
    throw new Error("Token refresh returned no access token.");
  }

  localStorage.setItem(ACCESS_TOKEN_KEY, newAccessToken);

  if (response.data.refresh) {
    localStorage.setItem(
      REFRESH_TOKEN_KEY,
      response.data.refresh
    );
  }

  return newAccessToken;
};

// Notify the centralized system after successful changes.
const notifyDataChanged = (response) => {
  const method = (
    response.config?.method || "get"
  ).toLowerCase();

  const url = response.config?.url || "";

  const isWriteOperation = [
    "post",
    "put",
    "patch",
    "delete",
  ].includes(method);

  const isAuthenticationRequest =
    url.includes(LOGIN_URL) ||
    url.includes(REFRESH_URL);

  if (isWriteOperation && !isAuthenticationRequest) {
    window.dispatchEvent(
      new CustomEvent(DATA_CHANGED_EVENT, {
        detail: {
          method,
          url,
          timestamp: Date.now(),
        },
      })
    );
  }
};

// Handle successful API responses.
api.interceptors.response.use(
  (response) => {
    notifyDataChanged(response);
    return response;
  },

  async (error) => {
    const originalRequest = error.config;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const requestURL = originalRequest.url || "";

    const isAuthenticationRequest =
      requestURL.includes(LOGIN_URL) ||
      requestURL.includes(REFRESH_URL);

    const method = (
      originalRequest.method || "get"
    ).toLowerCase();

    const status = error.response?.status;

    const temporaryFailure =
      !error.response ||
      [502, 503, 504].includes(status);

    // Retry temporary GET failures once.
    if (
      method === "get" &&
      temporaryFailure &&
      !originalRequest._networkRetry &&
      !isAuthenticationRequest
    ) {
      originalRequest._networkRetry = true;

      await new Promise((resolve) =>
        setTimeout(resolve, 800)
      );

      return api(originalRequest);
    }

    // Recover expired authentication.
    if (
      status !== 401 ||
      originalRequest._retry ||
      isAuthenticationRequest
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(
          () => {
            refreshPromise = null;
          }
        );
      }

      const newAccessToken = await refreshPromise;

      originalRequest.headers =
        originalRequest.headers || {};

      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return api(originalRequest);
    } catch (refreshError) {
      refreshPromise = null;
      redirectToLogin();

      return Promise.reject(refreshError);
    }
  }
);

export { API_BASE_URL };

export default api;

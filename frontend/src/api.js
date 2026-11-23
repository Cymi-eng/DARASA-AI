
import axios from "axios";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000/api"
).replace(/\/+$/, "");

const ACCESS_TOKEN_KEY = "darasa_access_token";
const REFRESH_TOKEN_KEY = "darasa_refresh_token";

const LOGIN_URL = "/auth/token/";
const REFRESH_URL = "/auth/token/refresh/";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: "application/json",
  },
});

// Shared refresh request prevents simultaneous token refreshes.
let refreshPromise = null;

// Attach access token to authenticated requests.
api.interceptors.request.use(
  (config) => {
    const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);

    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Clear authentication credentials.
const clearAuthentication = () => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
};

// Redirect to login when authentication expires.
const redirectToLogin = () => {
  clearAuthentication();

  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
};

// Refresh access token.
const refreshAccessToken = async () => {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);

  if (!refreshToken) {
    throw new Error("No refresh token available.");
  }

  const response = await axios.post(
    `${API_BASE_URL}${REFRESH_URL}`,
    {
      refresh: refreshToken,
    },
    {
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
    },
  );

  const newAccessToken = response.data.access;

  if (!newAccessToken) {
    throw new Error("Token refresh returned no access token.");
  }

  localStorage.setItem(
    ACCESS_TOKEN_KEY,
    newAccessToken,
  );

  // Support refresh-token rotation.
  if (response.data.refresh) {
    localStorage.setItem(
      REFRESH_TOKEN_KEY,
      response.data.refresh,
    );
  }

  return newAccessToken;
};

// Handle expired access tokens.
api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    const requestURL = originalRequest.url || "";

    const isAuthenticationRequest =
      requestURL.includes(LOGIN_URL) ||
      requestURL.includes(REFRESH_URL);

    if (
      error.response?.status !== 401 ||
      originalRequest._retry ||
      isAuthenticationRequest
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      // All simultaneous failed requests share one refresh operation.
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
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
  },
);

export { API_BASE_URL };

export default api;

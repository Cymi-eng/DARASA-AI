
export const SYSTEM_CONFIG = {
  // How long cached data remains fresh.
  staleTime: 30 * 1000,

  // Keep cached data for five minutes.
  gcTime: 5 * 60 * 1000,

  // Background synchronization interval.
  syncInterval: 60 * 1000,

  // Retry temporary failures once.
  retryCount: 1,

  // Request timeout in milliseconds.
  requestTimeout: 30000,
};

export const SYSTEM_EVENTS = {
  ONLINE: "online",
  OFFLINE: "offline",
  FOCUS: "focus",
  VISIBILITY: "visibilitychange",
};

export default SYSTEM_CONFIG;

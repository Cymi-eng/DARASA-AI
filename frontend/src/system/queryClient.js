
import { QueryClient } from "@tanstack/react-query";
import { SYSTEM_CONFIG } from "./systemConfig";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: SYSTEM_CONFIG.staleTime,
      gcTime: SYSTEM_CONFIG.gcTime,

      retry: (failureCount, error) => {
        const status = error?.response?.status;

        // Do not retry authentication or missing-resource errors.
        if ([400, 401, 403, 404, 422].includes(status)) {
          return false;
        }

        return failureCount < SYSTEM_CONFIG.retryCount;
      },

      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchOnMount: true,

      networkMode: "online",
    },

    mutations: {
      retry: false,
      networkMode: "online",
    },
  },
});

export default queryClient;

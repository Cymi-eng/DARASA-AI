
import { useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";

import queryClient from "./queryClient";
import useSystemSync from "./useSystemSync";
import { DATA_CHANGED_EVENT } from "../api";

function SystemSyncManager() {
  useSystemSync();

  useEffect(() => {
    let syncTimer = null;

    const handleDataChanged = () => {
      // Combine closely spaced updates into one synchronization cycle.
      if (syncTimer) {
        window.clearTimeout(syncTimer);
      }

      syncTimer = window.setTimeout(() => {
        queryClient.invalidateQueries({
          predicate: (query) =>
            query.meta?.systemSync === true,
          refetchType: "active",
        });

        syncTimer = null;
      }, 300);
    };

    window.addEventListener(
      DATA_CHANGED_EVENT,
      handleDataChanged
    );

    return () => {
      window.removeEventListener(
        DATA_CHANGED_EVENT,
        handleDataChanged
      );

      if (syncTimer) {
        window.clearTimeout(syncTimer);
      }
    };
  }, []);

  return null;
}

export default function SystemProvider({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <SystemSyncManager />
      {children}
    </QueryClientProvider>
  );
}

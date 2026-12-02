
import { useEffect } from "react";
import { QueryClientProvider } from "@tanstack/react-query";

import queryClient from "./queryClient";
import useSystemSync from "./useSystemSync";
import { DATA_CHANGED_EVENT } from "../api";

function SystemSyncManager() {
  useSystemSync();

  useEffect(() => {
    const handleDataChanged = () => {
      queryClient.invalidateQueries({
        refetchType: "active",
      });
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

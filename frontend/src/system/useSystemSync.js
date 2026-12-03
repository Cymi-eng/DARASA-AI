
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { SYSTEM_CONFIG } from "./systemConfig";

export default function useSystemSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const synchronize = () => {
      if (
        document.visibilityState !== "visible" ||
        !navigator.onLine
      ) {
        return;
      }

      queryClient.refetchQueries({
        type: "active",
        stale: true,
        predicate: (query) =>
          query.meta?.systemSync === true,
      });
    };

    const interval = window.setInterval(
      synchronize,
      SYSTEM_CONFIG.syncInterval
    );

    const handleOnline = () => {
      synchronize();
    };

    window.addEventListener("online", handleOnline);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", handleOnline);
    };
  }, [queryClient]);
}

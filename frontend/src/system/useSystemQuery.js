
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import api from "../api";
import { DATA_CHANGED_EVENT } from "../api";
import { SYSTEM_CONFIG } from "./systemConfig";

export default function useSystemQuery(
  queryKey,
  endpoint,
  options = {}
) {
  const queryClient = useQueryClient();

  const {
    enabled = true,
    staleTime = SYSTEM_CONFIG.staleTime,
    refetchInterval,
    params,
    transform,
  } = options;

  const query = useQuery({
    queryKey: [...queryKey, params || null],

    queryFn: async () => {
      const response = await api.get(endpoint, {
        params,
      });

      return transform
        ? transform(response.data)
        : response.data;
    },

    enabled,
    staleTime,

    refetchInterval: refetchInterval ?? false,
    refetchIntervalInBackground: false,

    refetchOnWindowFocus: true,
    refetchOnReconnect: true,

    // Identifies queries managed by the DARASA synchronization engine.
    meta: {
      systemSync: true,
    },
  });

  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey,
    });

  return {
    ...query,
    refresh,
  };
}

export function useSystemInvalidation(queryKeys = []) {
  const queryClient = useQueryClient();

  const queryKeysSignature = JSON.stringify(queryKeys);

  useEffect(() => {
    const handleChange = () => {
      const keys = JSON.parse(queryKeysSignature);

      keys.forEach((queryKey) => {
        queryClient.invalidateQueries({
          queryKey,
        });
      });
    };

    window.addEventListener(
      DATA_CHANGED_EVENT,
      handleChange
    );

    return () => {
      window.removeEventListener(
        DATA_CHANGED_EVENT,
        handleChange
      );
    };
  }, [queryClient, queryKeysSignature]);
}

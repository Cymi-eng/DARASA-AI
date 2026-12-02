import React from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../api";
import { DATA_CHANGED_EVENT } from "../api";
import { SYSTEM_CONFIG } from "./systemConfig";

/**
 * Centralized API data hook.
 *
 * Usage:
 * const { data, isLoading, error, refetch } =
 *   useSystemQuery(["students"], "/students/");
 */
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

    refetchInterval:
      refetchInterval ?? false,

    refetchIntervalInBackground: false,

    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  return {
    ...query,

    refresh: () =>
      queryClient.invalidateQueries({
        queryKey,
      }),
  };
}

/**
 * Subscribe to global successful API changes.
 */
export function useSystemInvalidation(queryKeys = []) {
  const queryClient = useQueryClient();

  React.useEffect(() => {
    const handleChange = () => {
      queryKeys.forEach((queryKey) => {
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
  }, [queryClient, queryKeys]);
}

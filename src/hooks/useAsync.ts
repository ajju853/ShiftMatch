import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, toApiError } from '../api/client';

export interface AsyncState<T> {
  data: T | null;
  error: ApiError | null;
  isLoading: boolean;
  isRefreshing: boolean;
  reload: () => Promise<void>;
  setData: (data: T) => void;
}

/**
 * Standard screen data state: initial loading, error (typed ApiError so UI
 * can distinguish offline/session/forbidden), pull-refresh, retry.
 * `deps` re-runs the loader when they change.
 */
export const useAsync = <T,>(
  loader: () => Promise<T>,
  deps: unknown[] = [],
): AsyncState<T> => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const runId = useRef(0);

  const run = useCallback(async (refresh: boolean) => {
    const id = ++runId.current;
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    try {
      const result = await loaderRef.current();
      if (runId.current === id) {
        setData(result);
        setError(null);
      }
    } catch (e) {
      if (runId.current === id) {
        setError(toApiError(e));
      }
    } finally {
      if (runId.current === id) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    run(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, ...deps]);

  const reload = useCallback(() => run(true), [run]);

  return { data, error, isLoading, isRefreshing, reload, setData };
};

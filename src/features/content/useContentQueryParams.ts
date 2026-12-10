import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { ContentType, PublicationStatus, Visibility } from '@/graphql/generated/graphql';
import {
  CONTENT_TYPES,
  DEFAULT_PAGE_SIZE,
  PAGE_SIZES,
  PUBLICATION_STATUSES,
  VISIBILITIES,
} from './types';

export interface ContentFilterParams {
  q?: string;
  type?: ContentType;
  status?: PublicationStatus;
  visibility?: Visibility;
}

export interface ContentQueryParams extends ContentFilterParams {
  page: number;
  pageSize: number;
}

const FILTER_KEYS = ['q', 'type', 'status', 'visibility'] as const;

/** Upper bound for `page`, so a pasted `page=1e400` cannot reach the API as Infinity. */
export const MAX_PAGE = 100_000;

export function clampPage(page: number): number {
  return Number.isFinite(page) ? Math.min(MAX_PAGE, Math.max(1, Math.floor(page))) : 1;
}

function parseEnum<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return value !== null && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;
}

function parsePositiveInt(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return n >= 1 ? n : undefined;
}

/** Strict parse: anything unrecognised falls back to "not set" rather than reaching the API. */
export function parseContentQueryParams(params: URLSearchParams): ContentQueryParams {
  const q = params.get('q')?.trim();
  const pageSize = parsePositiveInt(params.get('pageSize'));
  return {
    q: q ? q : undefined,
    type: parseEnum(params.get('type'), CONTENT_TYPES),
    status: parseEnum(params.get('status'), PUBLICATION_STATUSES),
    visibility: parseEnum(params.get('visibility'), VISIBILITIES),
    page: clampPage(parsePositiveInt(params.get('page')) ?? 1),
    // Only the sizes the UI offers (all within the server's 1..50).
    pageSize: pageSize && PAGE_SIZES.includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE,
  };
}

export function countActiveFilters(p: ContentFilterParams): number {
  return FILTER_KEYS.filter((k) => p[k] !== undefined).length;
}

/**
 * The URL is the single source of truth for list state (shareable, back/forward-able).
 * Nothing here is mirrored into React state.
 */
export function useContentQueryParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(() => parseContentQueryParams(searchParams), [searchParams]);

  /**
   * Any filter change resets to page 1. Typing in search replaces the history entry
   * (one entry per debounced keystroke would make Back useless); discrete filter
   * changes push so Back undoes them.
   */
  const setFilter = useCallback(
    (patch: ContentFilterParams) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const key of FILTER_KEYS) {
            if (!(key in patch)) continue;
            const value = patch[key];
            if (value === undefined || value === '') next.delete(key);
            else next.set(key, value);
          }
          next.set('page', '1');
          return next;
        },
        { replace: 'q' in patch },
      );
    },
    [setSearchParams],
  );

  const setPage = useCallback(
    (page: number) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('page', String(clampPage(page)));
        return next;
      });
    },
    [setSearchParams],
  );

  const setPageSize = useCallback(
    (pageSize: number) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('pageSize', String(pageSize));
        next.set('page', '1');
        return next;
      });
    },
    [setSearchParams],
  );

  const clear = useCallback(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const key of FILTER_KEYS) next.delete(key);
      next.delete('page');
      return next;
    });
  }, [setSearchParams]);

  return {
    params,
    activeFilterCount: countActiveFilters(params),
    setFilter,
    setPage,
    setPageSize,
    clear,
  };
}

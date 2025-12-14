import { useCallback, useEffect, useState } from "react";
import type { ActiveFilters } from "../../utils/photoIndex";

type FacetKey = keyof Omit<ActiveFilters, "q">;

function parseArrayParam<T extends string>(sp: URLSearchParams, key: string): T[] | undefined {
  const raw = sp.get(key);
  if (!raw) return undefined;
  const arr = raw.split(",").map((v) => v.trim()).filter(Boolean) as T[];
  return arr.length ? arr : undefined;
}

export function useUrlFilters() {
  const [filters, setFilters] = useState<ActiveFilters>(() => {
    const sp = new URLSearchParams(window.location.search);
    return {
      periods: parseArrayParam<string>(sp, "periods"),
      locations: parseArrayParam<string>(sp, "locations"),
      subjects: parseArrayParam<string>(sp, "subjects"),
      techniques: parseArrayParam<string>(sp, "techniques"),
      formats: parseArrayParam<string>(sp, "formats"),
      q: sp.get("q") ?? undefined,
    };
  });

  // Update URL when filters change
  useEffect(() => {
    const sp = new URLSearchParams();
    const addArr = (key: string, arr?: string[]) => {
      if (arr?.length) sp.set(key, arr.join(","));
    };
    addArr("periods", filters.periods);
    addArr("locations", filters.locations);
    addArr("subjects", filters.subjects);
    addArr("techniques", filters.techniques);
    addArr("formats", filters.formats);
    if (filters.q && filters.q.trim()) sp.set("q", filters.q.trim());

    const newUrl = `${window.location.pathname}${sp.toString() ? "?" + sp.toString() : ""}`;
    // Use history API to avoid reload
    window.history.replaceState(null, "", newUrl);
  }, [filters]);

  const updateFacet = useCallback(
    (facet: FacetKey, values: string[] | undefined) => {
      setFilters((prev) => ({ ...prev, [facet]: values && values.length ? values : undefined }));
    },
    []
  );

  const updateQuery = useCallback((q?: string) => {
    setFilters((prev) => ({ ...prev, q: q && q.trim() ? q : undefined }));
  }, []);

  const clearAll = useCallback(() => {
    setFilters({});
  }, []);

  return { filters, setFilters, updateFacet, updateQuery, clearAll };
}

export function useIsMobile() {
  const [isMobile, setIsMobile] = useState<boolean>(window.matchMedia("(max-width: 768px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return isMobile;
}

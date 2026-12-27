import { useCallback, useEffect, useState } from 'react';

const SHORTLIST_STORAGE_KEY = 'nexora_shortlist_v1';
const MAX_COMPARE_ITEMS = 3;

function loadShortlist(): string[] {
  try {
    const raw = window.localStorage.getItem(SHORTLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function useShortlist() {
  const [savedIds, setSavedIds] = useState<string[]>(() => loadShortlist());
  const [compareIds, setCompareIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage failures
    }
  }, [savedIds]);

  const toggleSaved = useCallback((id: string) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }, []);

  const clearSaved = useCallback(() => {
    setSavedIds([]);
  }, []);

  const toggleCompare = useCallback((id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_COMPARE_ITEMS) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  }, []);

  const removeCompare = useCallback((id: string) => {
    setCompareIds((prev) => prev.filter((item) => item !== id));
  }, []);

  const clearCompare = useCallback(() => {
    setCompareIds([]);
  }, []);

  return {
    savedIds,
    compareIds,
    maxCompare: MAX_COMPARE_ITEMS,
    toggleSaved,
    clearSaved,
    toggleCompare,
    removeCompare,
    clearCompare,
  };
}

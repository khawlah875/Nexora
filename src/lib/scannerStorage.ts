import type { WebsiteScanReport } from '../types/platform';

const SCAN_HISTORY_PREFIX = 'nexora_scans_v1:';
const MAX_HISTORY = 15;

export function listSavedScans(ownerId: string): WebsiteScanReport[] {
  try {
    const raw = window.localStorage.getItem(`${SCAN_HISTORY_PREFIX}${ownerId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WebsiteScanReport[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveScanReport(ownerId: string, report: WebsiteScanReport): WebsiteScanReport[] {
  const existing = listSavedScans(ownerId).filter((r) => r.id !== report.id);
  const next = [report, ...existing].slice(0, MAX_HISTORY);
  try {
    window.localStorage.setItem(`${SCAN_HISTORY_PREFIX}${ownerId}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function deleteScanReport(ownerId: string, reportId: string): WebsiteScanReport[] {
  const next = listSavedScans(ownerId).filter((r) => r.id !== reportId);
  try {
    window.localStorage.setItem(`${SCAN_HISTORY_PREFIX}${ownerId}`, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

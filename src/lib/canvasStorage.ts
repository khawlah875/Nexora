import type { NexoraCanvasRecord } from '../types/platform';

const CANVAS_STORAGE_PREFIX = 'nexora_canvases_v1:';
const LAST_CANVAS_PREFIX = 'nexora_last_canvas_v1:';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function listSavedCanvases(ownerId: string): NexoraCanvasRecord[] {
  const items = readJson<NexoraCanvasRecord[]>(`${CANVAS_STORAGE_PREFIX}${ownerId}`, []);
  return Array.isArray(items)
    ? [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    : [];
}

export function saveCanvasRecord(record: NexoraCanvasRecord): NexoraCanvasRecord[] {
  const existing = listSavedCanvases(record.ownerId);
  const updatedRecord: NexoraCanvasRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  const next = [updatedRecord, ...existing.filter((item) => item.id !== record.id)];
  writeJson(`${CANVAS_STORAGE_PREFIX}${record.ownerId}`, next);
  writeJson(`${LAST_CANVAS_PREFIX}${record.ownerId}`, updatedRecord.id);
  return next;
}

export function deleteCanvasRecord(ownerId: string, canvasId: string): NexoraCanvasRecord[] {
  const next = listSavedCanvases(ownerId).filter((item) => item.id !== canvasId);
  writeJson(`${CANVAS_STORAGE_PREFIX}${ownerId}`, next);
  if (getLastCanvasId(ownerId) === canvasId) {
    writeJson(`${LAST_CANVAS_PREFIX}${ownerId}`, next[0]?.id ?? null);
  }
  return next;
}

export function getLastCanvasId(ownerId: string): string | null {
  return readJson<string | null>(`${LAST_CANVAS_PREFIX}${ownerId}`, null);
}

export function setLastCanvasId(ownerId: string, canvasId: string | null): void {
  writeJson(`${LAST_CANVAS_PREFIX}${ownerId}`, canvasId);
}

export function createBlankCanvas(
  ownerId: string,
  title: string,
  mode: NexoraCanvasRecord['mode'] = 'mindmap'
): NexoraCanvasRecord {
  const now = new Date().toISOString();
  return {
    id: `canvas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    ownerId,
    title: title.trim() || 'Untitled Canvas',
    mode,
    nodes: [],
    edges: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function createStarterCanvas(
  ownerId: string,
  template: 'mindmap' | 'flowchart'
): NexoraCanvasRecord {
  const now = new Date().toISOString();
  if (template === 'flowchart') {
    return {
      id: `canvas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      ownerId,
      title: 'Product Launch Flow',
      mode: 'flowchart',
      nodes: [
        { id: 'n1', kind: 'topic', x: 80, y: 180, width: 190, height: 86, title: 'User Request', body: 'Capture problem & success metrics', color: 'blue' },
        { id: 'n2', kind: 'process', x: 340, y: 180, width: 195, height: 86, title: 'Design & Spec', body: 'Wireframes, API contract & scope', color: 'white' },
        { id: 'n3', kind: 'decision', x: 605, y: 170, width: 190, height: 106, title: 'QA Passed?', body: 'Verify accessibility & core flows', color: 'amber' },
        { id: 'n4', kind: 'process', x: 865, y: 180, width: 185, height: 86, title: 'Ship Release', body: 'Monitor logs & user feedback', color: 'emerald' },
        { id: 'n5', kind: 'note', x: 605, y: 340, width: 190, height: 82, title: 'Fix Issues', body: 'Resolve blockers and re-test', color: 'rose' },
      ],
      edges: [
        { id: 'e1', from: 'n1', to: 'n2', label: 'approved' },
        { id: 'e2', from: 'n2', to: 'n3', label: 'build' },
        { id: 'e3', from: 'n3', to: 'n4', label: 'yes' },
        { id: 'e4', from: 'n3', to: 'n5', label: 'no' },
        { id: 'e5', from: 'n5', to: 'n2', label: 'iterate' },
      ],
      createdAt: now,
      updatedAt: now,
    };
  }

  return {
    id: `canvas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    ownerId,
    title: 'Project Strategy Map',
    mode: 'mindmap',
    nodes: [
      { id: 'm0', kind: 'topic', x: 400, y: 190, width: 220, height: 92, title: 'Core Platform Vision', body: 'One unified workspace for builders', color: 'blue' },
      { id: 'm1', kind: 'process', x: 100, y: 60, width: 205, height: 88, title: 'Audience', body: 'Founders, students & product teams', color: 'white' },
      { id: 'm2', kind: 'process', x: 700, y: 60, width: 205, height: 88, title: 'Key Capabilities', body: 'Scanning, visual canvas & exports', color: 'emerald' },
      { id: 'm3', kind: 'note', x: 100, y: 315, width: 205, height: 88, title: 'Differentiators', body: 'Fast workflows & honest AI checks', color: 'amber' },
      { id: 'm4', kind: 'process', x: 700, y: 315, width: 205, height: 88, title: 'Next Milestones', body: 'Beta launch, docs & templates', color: 'slate' },
    ],
    edges: [
      { id: 'me1', from: 'm0', to: 'm1' },
      { id: 'me2', from: 'm0', to: 'm2' },
      { id: 'me3', from: 'm0', to: 'm3' },
      { id: 'me4', from: 'm0', to: 'm4' },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

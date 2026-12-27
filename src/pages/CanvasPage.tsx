import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  CheckCircle2,
  Diamond,
  Download,
  FileText,
  FolderKanban,
  GitBranch,
  Layers,
  LayoutGrid,
  Loader2,
  Plus,
  Redo2,
  Save,
  Sparkles,
  StickyNote,
  Trash2,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { useAuth } from '../context/AuthContext';
import {
  createBlankCanvas,
  createStarterCanvas,
  deleteCanvasRecord,
  getLastCanvasId,
  listSavedCanvases,
  saveCanvasRecord,
  setLastCanvasId,
} from '../lib/canvasStorage';
import { exportCanvasAsPdf } from '../lib/exportService';
import { requestCanvasAssist } from '../lib/platformApi';
import { downloadSingleFile } from '../lib/zipExport';
import type {
  CanvasAssistAction,
  CanvasEdge,
  CanvasNode,
  CanvasNodeKind,
  NexoraCanvasRecord,
} from '../types/platform';

const COLOR_STYLES: Record<CanvasNode['color'], { card: string; badge: string; dot: string }> = {
  blue: {
    card: 'bg-[#EFF6FF] border-[#2563EB] text-[#0B1220]',
    badge: 'bg-[#2563EB] text-white',
    dot: 'bg-[#2563EB]',
  },
  white: {
    card: 'bg-white border-[#CBD5E1] text-[#0B1220]',
    badge: 'bg-[#F1F5F9] text-[#334155]',
    dot: 'bg-white border border-[#94A3B8]',
  },
  slate: {
    card: 'bg-[#F8FAFC] border-[#64748B] text-[#0B1220]',
    badge: 'bg-[#334155] text-white',
    dot: 'bg-[#64748B]',
  },
  emerald: {
    card: 'bg-emerald-50 border-emerald-500 text-[#0B1220]',
    badge: 'bg-emerald-600 text-white',
    dot: 'bg-emerald-500',
  },
  amber: {
    card: 'bg-amber-50 border-amber-500 text-[#0B1220]',
    badge: 'bg-amber-600 text-white',
    dot: 'bg-amber-500',
  },
  rose: {
    card: 'bg-rose-50 border-rose-500 text-[#0B1220]',
    badge: 'bg-rose-600 text-white',
    dot: 'bg-rose-500',
  },
};

const NODE_KINDS: Array<{ id: CanvasNodeKind; label: string; icon: typeof Layers }> = [
  { id: 'topic', label: 'Topic', icon: Layers },
  { id: 'process', label: 'Step', icon: GitBranch },
  { id: 'decision', label: 'Decision', icon: Diamond },
  { id: 'note', label: 'Note', icon: StickyNote },
  { id: 'group', label: 'Group', icon: LayoutGrid },
];

type DragState =
  | { type: 'node'; id: string; startX: number; startY: number; origX: number; origY: number }
  | { type: 'resize'; id: string; startX: number; startY: number; origW: number; origH: number }
  | { type: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
  | null;

interface CanvasSnapshot {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
}

export function CanvasPage() {
  const { user } = useAuth();
  const ownerId = user?.uid ?? 'guest';

  const [savedCanvases, setSavedCanvases] = useState<NexoraCanvasRecord[]>([]);
  const [canvas, setCanvas] = useState<NexoraCanvasRecord>(() => createBlankCanvas(ownerId, 'Untitled Canvas', 'mindmap'));
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectMode, setConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragState, setDragState] = useState<DragState>(null);

  const [undoStack, setUndoStack] = useState<CanvasSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<CanvasSnapshot[]>([]);

  const [aiOpen, setAiOpen] = useState(true);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState<CanvasAssistAction | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const boardRef = useRef<HTMLDivElement>(null);
  const snapshotBeforeDragRef = useRef<CanvasSnapshot | null>(null);
  const hydratedOwnerRef = useRef<string | null>(null);

  // Hydrate saved canvases on mount / user switch
  useEffect(() => {
    if (hydratedOwnerRef.current === ownerId) return;
    hydratedOwnerRef.current = ownerId;

    const list = listSavedCanvases(ownerId);
    setSavedCanvases(list);
    if (list.length > 0) {
      const lastId = getLastCanvasId(ownerId);
      const match = list.find((c) => c.id === lastId) ?? list[0];
      setCanvas(match);
    } else {
      setCanvas(createBlankCanvas(ownerId, 'Untitled Canvas', 'mindmap'));
    }
    setUndoStack([]);
    setRedoStack([]);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
  }, [ownerId]);

  const pushUndoSnapshot = useCallback((snapshot: CanvasSnapshot) => {
    setUndoStack((prev) => [...prev.slice(-24), snapshot]);
    setRedoStack([]);
  }, []);

  const persistCanvas = useCallback(
    (next: NexoraCanvasRecord, showMsg = false) => {
      const updatedList = saveCanvasRecord(next);
      setSavedCanvases(updatedList);
      setLastCanvasId(ownerId, next.id);
      if (showMsg) {
        setNotice(`Saved "${next.title}".`);
        window.setTimeout(() => setNotice(''), 2400);
      }
    },
    [ownerId]
  );

  // Auto-save whenever nodes/edges/title change after initial load
  useEffect(() => {
    if (canvas.nodes.length === 0 && canvas.edges.length === 0 && !savedCanvases.some((c) => c.id === canvas.id)) {
      return;
    }
    const timer = window.setTimeout(() => {
      persistCanvas(canvas, false);
    }, 500);
    return () => window.clearTimeout(timer);
  }, [canvas, persistCanvas, savedCanvases]);

  const selectedNode = useMemo(
    () => canvas.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [canvas.nodes, selectedNodeId]
  );

  const selectedEdge = useMemo(
    () => canvas.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [canvas.edges, selectedEdgeId]
  );

  const handleDeleteSelection = useCallback(() => {
    if (selectedNodeId) {
      pushUndoSnapshot({ nodes: canvas.nodes, edges: canvas.edges });
      setCanvas((prev) => ({
        ...prev,
        nodes: prev.nodes.filter((n) => n.id !== selectedNodeId),
        edges: prev.edges.filter((e) => e.from !== selectedNodeId && e.to !== selectedNodeId),
      }));
      setSelectedNodeId(null);
    } else if (selectedEdgeId) {
      pushUndoSnapshot({ nodes: canvas.nodes, edges: canvas.edges });
      setCanvas((prev) => ({
        ...prev,
        edges: prev.edges.filter((e) => e.id !== selectedEdgeId),
      }));
      setSelectedEdgeId(null);
    }
  }, [canvas.edges, canvas.nodes, pushUndoSnapshot, selectedEdgeId, selectedNodeId]);

  // Keyboard Delete/Backspace when not typing in an input
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (selectedNodeId || selectedEdgeId) {
          event.preventDefault();
          handleDeleteSelection();
        }
      }
      if (event.key === 'Escape') {
        setConnectMode(false);
        setConnectSourceId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDeleteSelection, selectedEdgeId, selectedNodeId]);

  // Pointer dragging for nodes, resize handle, and canvas panning
  useEffect(() => {
    if (!dragState) return;

    const onMove = (event: PointerEvent) => {
      const dx = (event.clientX - dragState.startX) / zoom;
      const dy = (event.clientY - dragState.startY) / zoom;

      if (dragState.type === 'pan') {
        setPan({
          x: dragState.origPanX + (event.clientX - dragState.startX),
          y: dragState.origPanY + (event.clientY - dragState.startY),
        });
        return;
      }

      if (dragState.type === 'node') {
        setCanvas((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === dragState.id
              ? { ...n, x: Math.round(dragState.origX + dx), y: Math.round(dragState.origY + dy) }
              : n
          ),
        }));
      }

      if (dragState.type === 'resize') {
        setCanvas((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === dragState.id
              ? {
                  ...n,
                  width: Math.max(130, Math.min(480, Math.round(dragState.origW + dx))),
                  height: Math.max(72, Math.min(320, Math.round(dragState.origH + dy))),
                }
              : n
          ),
        }));
      }
    };

    const onUp = () => {
      if ((dragState.type === 'node' || dragState.type === 'resize') && snapshotBeforeDragRef.current) {
        pushUndoSnapshot(snapshotBeforeDragRef.current);
      }
      snapshotBeforeDragRef.current = null;
      setDragState(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragState, pushUndoSnapshot, zoom]);

  const handleAddNode = (kind: CanvasNodeKind) => {
    pushUndoSnapshot({ nodes: canvas.nodes, edges: canvas.edges });
    const count = canvas.nodes.length;
    const baseColor: CanvasNode['color'] =
      kind === 'topic' ? 'blue' : kind === 'decision' ? 'amber' : kind === 'note' ? 'emerald' : 'white';
    const newNode: CanvasNode = {
      id: `node-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      kind,
      x: Math.round((120 + (count % 4) * 230 - pan.x) / zoom),
      y: Math.round((90 + Math.floor(count / 4) * 140 - pan.y) / zoom),
      width: kind === 'group' ? 280 : 200,
      height: kind === 'group' ? 160 : 94,
      title: `New ${kind[0].toUpperCase()}${kind.slice(1)}`,
      body: kind === 'note' ? 'Double-click or edit in the right panel.' : 'Add details or expand with AI.',
      color: baseColor,
    };
    setCanvas((prev) => ({ ...prev, nodes: [...prev.nodes, newNode] }));
    setSelectedNodeId(newNode.id);
    setSelectedEdgeId(null);
  };

  const handleNodePointerDown = (event: ReactPointerEvent, node: CanvasNode) => {
    event.stopPropagation();

    if (connectMode) {
      if (!connectSourceId) {
        setConnectSourceId(node.id);
        setSelectedNodeId(node.id);
        setNotice(`Select a target node to connect from "${node.title}".`);
      } else if (connectSourceId !== node.id) {
        const exists = canvas.edges.some((e) => e.from === connectSourceId && e.to === node.id);
        if (!exists) {
          pushUndoSnapshot({ nodes: canvas.nodes, edges: canvas.edges });
          const newEdge: CanvasEdge = {
            id: `edge-${Date.now().toString(36)}`,
            from: connectSourceId,
            to: node.id,
          };
          setCanvas((prev) => ({ ...prev, edges: [...prev.edges, newEdge] }));
          setSelectedEdgeId(newEdge.id);
          setNotice('Connection created.');
        }
        setConnectSourceId(null);
        setConnectMode(false);
      }
      return;
    }

    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    snapshotBeforeDragRef.current = { nodes: canvas.nodes, edges: canvas.edges };
    setDragState({
      type: 'node',
      id: node.id,
      startX: event.clientX,
      startY: event.clientY,
      origX: node.x,
      origY: node.y,
    });
  };

  const handleResizePointerDown = (event: ReactPointerEvent, node: CanvasNode) => {
    event.stopPropagation();
    setSelectedNodeId(node.id);
    snapshotBeforeDragRef.current = { nodes: canvas.nodes, edges: canvas.edges };
    setDragState({
      type: 'resize',
      id: node.id,
      startX: event.clientX,
      startY: event.clientY,
      origW: node.width,
      origH: node.height,
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((stack) => [...stack, { nodes: canvas.nodes, edges: canvas.edges }]);
    setUndoStack((stack) => stack.slice(0, -1));
    setCanvas((c) => ({ ...c, nodes: prev.nodes, edges: prev.edges }));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((stack) => [...stack, { nodes: canvas.nodes, edges: canvas.edges }]);
    setRedoStack((stack) => stack.slice(0, -1));
    setCanvas((c) => ({ ...c, nodes: next.nodes, edges: next.edges }));
  };

  const handleAutoOrganize = () => {
    if (canvas.nodes.length === 0) return;
    pushUndoSnapshot({ nodes: canvas.nodes, edges: canvas.edges });
    const cols = Math.max(2, Math.ceil(Math.sqrt(canvas.nodes.length)));
    setCanvas((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node, idx) => ({
        ...node,
        x: 60 + (idx % cols) * 260,
        y: 60 + Math.floor(idx / cols) * 155,
      })),
    }));
    setPan({ x: 0, y: 0 });
    setZoom(1);
    setNotice('Nodes organized into grid.');
  };

  const handleAiAssist = async (action: CanvasAssistAction) => {
    if (aiLoading) return;
    if (action === 'generate' && !aiPrompt.trim()) {
      setError('Enter a topic or workflow description to generate a canvas.');
      return;
    }
    if (action !== 'generate' && canvas.nodes.length === 0) {
      setError('Add at least one node first, or use Generate.');
      return;
    }

    setError('');
    setNotice('');
    setAiLoading(action);
    try {
      const result = await requestCanvasAssist({
        action,
        prompt: aiPrompt.trim(),
        mode: canvas.mode,
        nodes: canvas.nodes,
        edges: canvas.edges,
        selectedNodeId: selectedNodeId ?? undefined,
      });
      pushUndoSnapshot({ nodes: canvas.nodes, edges: canvas.edges });
      const nextCanvas: NexoraCanvasRecord = {
        ...canvas,
        nodes: result.nodes,
        edges: result.edges,
        updatedAt: new Date().toISOString(),
      };
      setCanvas(nextCanvas);
      persistCanvas(nextCanvas, false);
      setPan({ x: 0, y: 0 });
      setZoom(0.95);
      setNotice(result.summary);
      if (action === 'generate') setAiPrompt('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI canvas action failed.');
    } finally {
      setAiLoading(null);
    }
  };

  const handleNewCanvas = () => {
    const fresh = createBlankCanvas(ownerId, `Canvas ${savedCanvases.length + 1}`, canvas.mode);
    setCanvas(fresh);
    persistCanvas(fresh, false);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setUndoStack([]);
    setRedoStack([]);
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  const handleLoadStarter = (template: 'mindmap' | 'flowchart') => {
    const starter = createStarterCanvas(ownerId, template);
    setCanvas(starter);
    persistCanvas(starter, true);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setPan({ x: 0, y: 0 });
    setZoom(0.92);
  };

  const handleDeleteCanvas = (id: string) => {
    const remaining = deleteCanvasRecord(ownerId, id);
    setSavedCanvases(remaining);
    if (canvas.id === id) {
      setCanvas(remaining[0] ?? createBlankCanvas(ownerId, 'Untitled Canvas', 'mindmap'));
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
    }
  };

  const nodeMap = useMemo(() => new Map(canvas.nodes.map((n) => [n.id, n])), [canvas.nodes]);

  const handleExportPdf = async () => {
    try {
      await exportCanvasAsPdf(canvas);
      setNotice('Canvas PDF downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF export failed.');
    }
  };

  const handleExportJson = () => {
    const safeName = canvas.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nexora-canvas';
    downloadSingleFile(`${safeName}.json`, JSON.stringify(canvas, null, 2), 'application/json');
    setNotice('Canvas JSON downloaded.');
  };

  return (
    <div className="h-[calc(100vh-64px)] flex flex-col bg-white overflow-hidden">
      {/* Top Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#E2E8F2] bg-[#F6F8FC] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <input
            type="text"
            value={canvas.title}
            onChange={(e) => setCanvas((prev) => ({ ...prev, title: e.target.value }))}
            aria-label="Canvas title"
            className="h-8 px-2.5 rounded-md bg-white border border-[#CBD5E1] text-[13px] font-semibold text-[#0B1220] w-[170px] sm:w-[210px]"
          />
          <select
            value={canvas.mode}
            onChange={(e) =>
              setCanvas((prev) => ({ ...prev, mode: e.target.value as NexoraCanvasRecord['mode'] }))
            }
            aria-label="Canvas mode"
            className="h-8 px-2 rounded-md bg-white border border-[#CBD5E1] text-[12px] text-[#334155]"
          >
            <option value="mindmap">Mind Map</option>
            <option value="flowchart">Flowchart</option>
            <option value="diagram">Diagram</option>
            <option value="notes">Brainstorm Notes</option>
          </select>

          <button
            type="button"
            onClick={handleNewCanvas}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#EEF2F8] text-[12px] font-medium text-[#0B1220] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New</span>
          </button>

          <button
            type="button"
            onClick={() => persistCanvas(canvas, true)}
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#EEF2F8] text-[12px] font-medium text-[#0B1220] cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#2563EB]" />
            <span className="hidden sm:inline">Save</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            aria-label="Undo"
            title="Undo"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            aria-label="Redo"
            title="Redo"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setConnectMode((m) => !m);
              setConnectSourceId(null);
            }}
            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-md border text-[12px] font-medium cursor-pointer ${
              connectMode
                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                : 'bg-white text-[#0B1220] border-[#CBD5E1] hover:bg-[#EEF2F8]'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>{connectMode ? 'Connecting...' : 'Connect'}</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            aria-label="Zoom out"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-white cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11.5px] font-mono text-[#475569] w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(2))))}
            aria-label="Zoom in"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-[#CBD5E1] bg-white cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf()}
            title="Export canvas summary as PDF"
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#EEF2F8] text-[12px] font-medium text-[#0B1220] cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
            <span className="hidden md:inline">PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            title="Download canvas JSON"
            className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#EEF2F8] text-[12px] font-medium text-[#0B1220] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#2563EB]" />
            <span className="hidden md:inline">JSON</span>
          </button>
          <ExportButtonGroup
            compact
            projectTitle={canvas.title}
            projectType="design"
            summary={`${canvas.mode.toUpperCase()} canvas with ${canvas.nodes.length} nodes and ${canvas.edges.length} connections.`}
            files={[
              {
                path: 'canvas.json',
                language: 'json',
                content: JSON.stringify(canvas, null, 2),
              },
            ]}
          />
          <button
            type="button"
            onClick={() => setAiOpen((o) => !o)}
            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-md text-[12px] font-semibold cursor-pointer ${
              aiOpen ? 'bg-[#2563EB] text-white' : 'bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Panel</span>
          </button>
        </div>
      </div>

      {/* Add-Node Strip + Status */}
      <div className="px-4 py-2 border-b border-[#E2E8F2] bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B] mr-1">
            Add:
          </span>
          {NODE_KINDS.map((k) => {
            const Icon = k.icon;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => handleAddNode(k.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#F6F8FC] border border-[#E2E8F2] hover:border-[#2563EB] hover:text-[#2563EB] text-[12px] font-medium text-[#334155] cursor-pointer"
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{k.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleAutoOrganize}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#E2E8F2] hover:bg-[#F6F8FC] text-[12px] text-[#475569] cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Tidy Grid</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[12px] min-w-0">
          {error && (
            <span className="inline-flex items-center gap-1 text-red-600 truncate">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </span>
          )}
          {!error && notice && (
            <span className="inline-flex items-center gap-1 text-[#1D4ED8] truncate">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              {notice}
            </span>
          )}
          {!error && !notice && (
            <span className="text-[#94A3B8]">
              {canvas.nodes.length} nodes · {canvas.edges.length} links · Auto-saved locally
            </span>
          )}
        </div>
      </div>

      {/* Main Split Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Saved Canvases Rail */}
        <aside className="hidden xl:flex w-[200px] border-r border-[#E2E8F2] bg-[#F6F8FC] flex-col shrink-0">
          <div className="px-3 py-2.5 border-b border-[#E2E8F2] flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            <FolderKanban className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Saved ({savedCanvases.length})</span>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {savedCanvases.length === 0 ? (
              <p className="p-2 text-[12px] text-[#64748B]">
                Add a node or generate with AI to save your first canvas.
              </p>
            ) : (
              savedCanvases.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg text-[12px] ${
                    item.id === canvas.id
                      ? 'bg-[#2563EB] text-white'
                      : 'hover:bg-[#EEF2F8] text-[#334155]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCanvas(item);
                      setLastCanvasId(ownerId, item.id);
                      setSelectedNodeId(null);
                      setSelectedEdgeId(null);
                      setUndoStack([]);
                      setRedoStack([]);
                    }}
                    className="flex-1 text-left truncate cursor-pointer"
                  >
                    {item.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCanvas(item.id)}
                    aria-label={`Delete ${item.title}`}
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Interactive Board */}
        <div
          ref={boardRef}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true') {
              setSelectedNodeId(null);
              setSelectedEdgeId(null);
              if (connectMode) {
                setConnectMode(false);
                setConnectSourceId(null);
              }
              setDragState({
                type: 'pan',
                startX: e.clientX,
                startY: e.clientY,
                origPanX: pan.x,
                origPanY: pan.y,
              });
            }
          }}
          className="relative flex-1 min-w-0 overflow-hidden bg-[#F8FAFD] select-none cursor-grab active:cursor-grabbing"
          style={{
            backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          {canvas.nodes.length === 0 && (
            <div
              data-canvas-bg="true"
              className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none"
            >
              <div className="bg-white/95 border border-[#E2E8F2] rounded-2xl p-6 max-w-[440px] text-center shadow-sm pointer-events-auto">
                <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-3">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h2 className="font-display text-[19px] font-semibold text-[#0B1220]">
                  Start your visual canvas
                </h2>
                <p className="mt-1.5 text-[13.5px] text-[#64748B]">
                  Add nodes above, describe a diagram in the AI panel, or load a starter layout.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleLoadStarter('mindmap')}
                    className="px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12.5px] font-semibold cursor-pointer"
                  >
                    Mind Map Starter
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadStarter('flowchart')}
                    className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[#0B1220] text-[12.5px] font-medium cursor-pointer"
                  >
                    Flowchart Starter
                  </button>
                </div>
              </div>
            </div>
          )}

          <div
            data-canvas-bg="true"
            className="absolute inset-0 origin-top-left"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            {/* SVG Connections */}
            <svg className="absolute inset-0 w-[3000px] h-[2000px] pointer-events-none overflow-visible">
              <defs>
                <marker
                  id="nexora-arrow"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="#2563EB" />
                </marker>
              </defs>
              {canvas.edges.map((edge) => {
                const from = nodeMap.get(edge.from);
                const to = nodeMap.get(edge.to);
                if (!from || !to) return null;
                const x1 = from.x + from.width / 2;
                const y1 = from.y + from.height / 2;
                const x2 = to.x + to.width / 2;
                const y2 = to.y + to.height / 2;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                const dx = Math.abs(x2 - x1) * 0.45;
                const pathD = `M ${x1} ${y1} C ${x1 + (x2 >= x1 ? dx : -dx)} ${y1}, ${x2 - (x2 >= x1 ? dx : -dx)} ${y2}, ${x2} ${y2}`;
                const isSelected = selectedEdgeId === edge.id;
                return (
                  <g key={edge.id} className="pointer-events-auto cursor-pointer" onClick={() => {
                    setSelectedEdgeId(edge.id);
                    setSelectedNodeId(null);
                  }}>
                    <path d={pathD} fill="none" stroke="transparent" strokeWidth={14} />
                    <path
                      d={pathD}
                      fill="none"
                      stroke={isSelected ? '#1D4ED8' : '#2563EB'}
                      strokeOpacity={isSelected ? 1 : 0.65}
                      strokeWidth={isSelected ? 3 : 2}
                      markerEnd="url(#nexora-arrow)"
                    />
                    {edge.label && (
                      <g transform={`translate(${mx}, ${my})`}>
                        <rect
                          x={-Math.max(24, edge.label.length * 3.5 + 8)}
                          y={-10}
                          width={Math.max(48, edge.label.length * 7 + 16)}
                          height={20}
                          rx={6}
                          fill="#ffffff"
                          stroke={isSelected ? '#2563EB' : '#CBD5E1'}
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#334155"
                          fontSize={10.5}
                          fontWeight={600}
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Draggable / Resizable Nodes */}
            {canvas.nodes.map((node) => {
              const style = COLOR_STYLES[node.color] ?? COLOR_STYLES.white;
              const isSelected = selectedNodeId === node.id;
              const isSource = connectSourceId === node.id;
              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    width: `${node.width}px`,
                    height: `${node.height}px`,
                  }}
                  className={`absolute rounded-xl border-2 p-3 shadow-sm flex flex-col justify-between transition-shadow ${style.card} ${
                    isSelected || isSource ? 'ring-4 ring-[#2563EB]/25 shadow-md' : 'hover:shadow-md'
                  } ${connectMode ? 'cursor-crosshair' : 'cursor-move'}`}
                >
                  <div className="min-h-0 flex-1 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-semibold uppercase tracking-wide ${style.badge}`}>
                        {node.kind}
                      </span>
                    </div>
                    <div className="font-display text-[13.5px] font-semibold leading-tight truncate">
                      {node.title}
                    </div>
                    {node.body && (
                      <p className="mt-1 text-[11.5px] leading-snug text-[#475569] line-clamp-3 break-words">
                        {node.body}
                      </p>
                    )}
                  </div>

                  {/* Resize handle */}
                  <button
                    type="button"
                    aria-label={`Resize ${node.title}`}
                    onPointerDown={(e) => handleResizePointerDown(e, node)}
                    className="absolute right-1 bottom-1 w-4 h-4 rounded-sm cursor-nwse-resize flex items-end justify-end p-0.5 text-[#64748B] hover:text-[#2563EB]"
                  >
                    <span className="block w-2 h-2 border-r-2 border-b-2 border-current" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right AI Assist & Node Inspector */}
        {aiOpen && (
          <aside className="w-[290px] sm:w-[320px] border-l border-[#E2E8F2] bg-white flex flex-col overflow-y-auto shrink-0">
            {/* AI Generator / Enhancer */}
            <div className="p-4 border-b border-[#E2E8F2] space-y-3">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#0B1220]">
                <Wand2 className="w-4 h-4 text-[#2563EB]" />
                <span>AI Canvas Assistant</span>
              </div>
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g., Design a mobile onboarding flowchart with signup, email verification, and fallback steps..."
                className="w-full p-2.5 rounded-lg bg-[#F6F8FC] border border-[#CBD5E1] text-[12.5px] text-[#0B1220] focus:bg-white focus:border-[#2563EB] focus:outline-none resize-none"
              />
              <button
                type="button"
                disabled={Boolean(aiLoading)}
                onClick={() => void handleAiAssist('generate')}
                className="w-full h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {aiLoading === 'generate' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Generate Canvas</span>
              </button>

              <div className="grid grid-cols-3 gap-1.5">
                {(['expand', 'improve', 'organize'] as const).map((act) => (
                  <button
                    key={act}
                    type="button"
                    disabled={Boolean(aiLoading) || canvas.nodes.length === 0}
                    onClick={() => void handleAiAssist(act)}
                    className="h-8 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] disabled:opacity-45 text-[11.5px] font-medium capitalize text-[#0B1220] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {aiLoading === act && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>{act}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Node / Edge Inspector */}
            <div className="p-4 flex-1 space-y-4">
              {selectedNode ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Edit Node
                    </h3>
                    <button
                      type="button"
                      onClick={handleDeleteSelection}
                      className="inline-flex items-center gap-1 text-[12px] text-red-600 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11.5px] text-[#475569] mb-1">Title</label>
                    <input
                      type="text"
                      value={selectedNode.title}
                      onChange={(e) =>
                        setCanvas((prev) => ({
                          ...prev,
                          nodes: prev.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, title: e.target.value } : n
                          ),
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-[13px] text-[#0B1220]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11.5px] text-[#475569] mb-1">Description / Notes</label>
                    <textarea
                      rows={3}
                      value={selectedNode.body}
                      onChange={(e) =>
                        setCanvas((prev) => ({
                          ...prev,
                          nodes: prev.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, body: e.target.value } : n
                          ),
                        }))
                      }
                      className="w-full p-2.5 rounded-lg border border-[#CBD5E1] text-[12.5px] text-[#0B1220] resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11.5px] text-[#475569] mb-1">Node type</label>
                    <select
                      value={selectedNode.kind}
                      onChange={(e) =>
                        setCanvas((prev) => ({
                          ...prev,
                          nodes: prev.nodes.map((n) =>
                            n.id === selectedNode.id
                              ? { ...n, kind: e.target.value as CanvasNodeKind }
                              : n
                          ),
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[13px]"
                    >
                      {NODE_KINDS.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11.5px] text-[#475569] mb-1.5">Color accent</label>
                    <div className="flex items-center gap-2">
                      {(['blue', 'white', 'slate', 'emerald', 'amber', 'rose'] as const).map((clr) => (
                        <button
                          key={clr}
                          type="button"
                          aria-label={`Set color ${clr}`}
                          onClick={() =>
                            setCanvas((prev) => ({
                              ...prev,
                              nodes: prev.nodes.map((n) =>
                                n.id === selectedNode.id ? { ...n, color: clr } : n
                              ),
                            }))
                          }
                          className={`w-6 h-6 rounded-full cursor-pointer ${COLOR_STYLES[clr].dot} ${
                            selectedNode.color === clr ? 'ring-2 ring-offset-2 ring-[#2563EB]' : ''
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : selectedEdge ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[12.5px] font-semibold uppercase tracking-wide text-[#64748B]">
                      Edit Connection
                    </h3>
                    <button
                      type="button"
                      onClick={handleDeleteSelection}
                      className="inline-flex items-center gap-1 text-[12px] text-red-600 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                  <div>
                    <label className="block text-[11.5px] text-[#475569] mb-1">Link label</label>
                    <input
                      type="text"
                      value={selectedEdge.label ?? ''}
                      placeholder="e.g., approved, yes, next"
                      onChange={(e) =>
                        setCanvas((prev) => ({
                          ...prev,
                          edges: prev.edges.map((ed) =>
                            ed.id === selectedEdge.id ? { ...ed, label: e.target.value } : ed
                          ),
                        }))
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[#CBD5E1] text-[13px]"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-[12.5px] text-[#64748B] space-y-2">
                  <p className="font-medium text-[#0B1220]">Tips</p>
                  <p>• Drag any node to reposition it.</p>
                  <p>• Drag the bottom-right corner handle to resize.</p>
                  <p>• Click <strong>Connect</strong>, then pick source → target.</p>
                  <p>• Select a node or line and press <strong>Delete</strong> to remove it.</p>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

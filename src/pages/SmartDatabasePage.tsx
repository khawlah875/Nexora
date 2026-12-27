import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Database,
  Download,
  History,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ProUpgradePrompt } from '../components/ProUpgradePrompt';
import { useAuth } from '../context/AuthContext';
import { usePlatform } from '../context/PlatformContext';
import {
  generatePrismaSchema,
  generateSqlDdl,
  validateDatabaseSchema,
} from '../lib/databaseUtils';
import { fetchDatabaseStatus, suggestDatabaseSchema } from '../lib/platformApi';
import { databaseStorage } from '../lib/studioStorage';
import type {
  DatabaseBackupRecord,
  DatabaseConnectionStatus,
  DbFieldSpec,
  DbTableSpec,
  SmartDatabaseSchema,
} from '../types/platform';

const FIELD_TYPES: DbFieldSpec['type'][] = [
  'uuid',
  'text',
  'varchar(255)',
  'integer',
  'bigint',
  'numeric(12,2)',
  'boolean',
  'timestamp',
  'jsonb',
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function createStarterSchema(ownerId: string): SmartDatabaseSchema {
  const now = new Date().toISOString();
  const usersId = 'tbl-users';
  const projectsId = 'tbl-projects';
  return {
    id: makeId('schema'),
    ownerId,
    name: 'NEXORA App Schema',
    description: 'Starter relational schema with users and projects',
    createdAt: now,
    updatedAt: now,
    tables: [
      {
        id: usersId,
        name: 'users',
        description: 'Registered creator accounts',
        x: 40,
        y: 50,
        fields: [
          { id: 'f-u-id', name: 'id', type: 'uuid', primaryKey: true, nullable: false, unique: true },
          { id: 'f-u-email', name: 'email', type: 'varchar(255)', primaryKey: false, nullable: false, unique: true },
          { id: 'f-u-name', name: 'display_name', type: 'varchar(255)', primaryKey: false, nullable: false, unique: false },
          { id: 'f-u-created', name: 'created_at', type: 'timestamp', primaryKey: false, nullable: false, unique: false },
        ],
      },
      {
        id: projectsId,
        name: 'projects',
        description: 'Saved projects owned by users',
        x: 380,
        y: 50,
        fields: [
          { id: 'f-p-id', name: 'id', type: 'uuid', primaryKey: true, nullable: false, unique: true },
          { id: 'f-p-uid', name: 'user_id', type: 'uuid', primaryKey: false, nullable: false, unique: false },
          { id: 'f-p-title', name: 'title', type: 'varchar(255)', primaryKey: false, nullable: false, unique: false },
          { id: 'f-p-status', name: 'status', type: 'varchar(255)', primaryKey: false, nullable: false, unique: false },
          { id: 'f-p-created', name: 'created_at', type: 'timestamp', primaryKey: false, nullable: false, unique: false },
        ],
      },
    ],
    relations: [
      {
        id: 'rel-proj-user',
        fromTableId: projectsId,
        fromField: 'user_id',
        toTableId: usersId,
        toField: 'id',
        cardinality: '1:N',
      },
    ],
  };
}

function downloadText(filename: string, content: string, mime = 'text/plain') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function SmartDatabasePage() {
  const { user } = useAuth();
  const { canAccessFeature } = usePlatform();
  const ownerId = user?.uid || 'guest';

  const [savedSchemas, setSavedSchemas] = useState<SmartDatabaseSchema[]>(() =>
    databaseStorage.listSchemas(ownerId)
  );
  const [backups, setBackups] = useState<DatabaseBackupRecord[]>(() =>
    databaseStorage.listBackups(ownerId)
  );
  const [schema, setSchema] = useState<SmartDatabaseSchema>(() => {
    const existing = databaseStorage.listSchemas(ownerId);
    return existing[0] ?? createStarterSchema(ownerId);
  });
  const [selectedTableId, setSelectedTableId] = useState<string>(
    () => schema.tables[0]?.id ?? ''
  );
  const [activeTab, setActiveTab] = useState<'diagram' | 'export' | 'backups' | 'connections'>('diagram');
  const [exportFormat, setExportFormat] = useState<'postgres' | 'mysql' | 'sqlite' | 'prisma' | 'json'>('postgres');

  const [aiPrompt, setAiPrompt] = useState('');
  const [aiRationale, setAiRationale] = useState('');
  const [generating, setGenerating] = useState(false);

  const [connStatus, setConnStatus] = useState<DatabaseConnectionStatus | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Relation builder
  const [relFromTable, setRelFromTable] = useState('');
  const [relFromField, setRelFromField] = useState('');
  const [relToTable, setRelToTable] = useState('');
  const [relToField, setRelToField] = useState('');

  const dragRef = useRef<{ tableId: string; offsetX: number; offsetY: number } | null>(null);

  useEffect(() => {
    let active = true;
    fetchDatabaseStatus()
      .then((res) => {
        if (active) setConnStatus(res);
      })
      .catch(() => {
        if (active) setConnStatus(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const issues = useMemo(() => validateDatabaseSchema(schema), [schema]);
  const selectedTable = useMemo(
    () => schema.tables.find((t) => t.id === selectedTableId) ?? schema.tables[0] ?? null,
    [schema.tables, selectedTableId]
  );

  const exportedText = useMemo(() => {
    if (exportFormat === 'prisma') return generatePrismaSchema(schema);
    if (exportFormat === 'json') return JSON.stringify(schema, null, 2);
    return generateSqlDdl(schema, exportFormat);
  }, [schema, exportFormat]);

  const handleSave = () => {
    setSavedSchemas(databaseStorage.saveSchema(schema));
    setNotice('Schema saved locally.');
  };

  const handleCreateBackup = () => {
    const label = `${schema.name} snapshot (${new Date().toLocaleTimeString()})`;
    const record: DatabaseBackupRecord = {
      id: makeId('bkp'),
      label,
      createdAt: new Date().toISOString(),
      schema: JSON.parse(JSON.stringify(schema)) as SmartDatabaseSchema,
    };
    setBackups(databaseStorage.saveBackup(ownerId, record));
    setNotice('Timestamped backup created.');
  };

  const handleRestoreBackup = (record: DatabaseBackupRecord) => {
    setSchema(JSON.parse(JSON.stringify(record.schema)) as SmartDatabaseSchema);
    setSelectedTableId(record.schema.tables[0]?.id ?? '');
    setNotice(`Restored backup "${record.label}".`);
  };

  const handleAiSuggest = async () => {
    if (!aiPrompt.trim()) {
      setError('Describe the data model or tables you want AI to design.');
      return;
    }
    setError('');
    setNotice('');
    setGenerating(true);
    try {
      const idToken = user ? await user.getIdToken().catch(() => undefined) : undefined;
      const res = await suggestDatabaseSchema(
        {
          prompt: aiPrompt.trim(),
          existingSchema: schema.tables.length > 0 ? schema : undefined,
        },
        idToken
      );
      const now = new Date().toISOString();
      const next: SmartDatabaseSchema = {
        id: schema.id,
        ownerId,
        name: res.name || schema.name,
        description: res.description || schema.description,
        tables: res.tables,
        relations: res.relations,
        createdAt: schema.createdAt,
        updatedAt: now,
      };
      setSchema(next);
      setSelectedTableId(next.tables[0]?.id ?? '');
      setAiRationale(res.rationale);
      setSavedSchemas(databaseStorage.saveSchema(next));
      setNotice(`Schema updated using ${res.modelUsed}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI schema suggestion failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAddTable = () => {
    const idx = schema.tables.length;
    const newTable: DbTableSpec = {
      id: makeId('tbl'),
      name: `table_${idx + 1}`,
      description: 'New table',
      x: 60 + (idx % 3) * 280,
      y: 60 + Math.floor(idx / 3) * 240,
      fields: [
        { id: makeId('fld'), name: 'id', type: 'uuid', primaryKey: true, nullable: false, unique: true },
        { id: makeId('fld'), name: 'created_at', type: 'timestamp', primaryKey: false, nullable: false, unique: false },
      ],
    };
    setSchema({ ...schema, tables: [...schema.tables, newTable], updatedAt: new Date().toISOString() });
    setSelectedTableId(newTable.id);
  };

  const handleDeleteTable = (tableId: string) => {
    const nextTables = schema.tables.filter((t) => t.id !== tableId);
    const nextRelations = schema.relations.filter(
      (r) => r.fromTableId !== tableId && r.toTableId !== tableId
    );
    setSchema({ ...schema, tables: nextTables, relations: nextRelations });
    setSelectedTableId(nextTables[0]?.id ?? '');
  };

  const updateTable = (tableId: string, patch: Partial<DbTableSpec>) => {
    setSchema({
      ...schema,
      tables: schema.tables.map((t) => (t.id === tableId ? { ...t, ...patch } : t)),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddField = (tableId: string) => {
    const tbl = schema.tables.find((t) => t.id === tableId);
    if (!tbl) return;
    updateTable(tableId, {
      fields: [
        ...tbl.fields,
        {
          id: makeId('fld'),
          name: `column_${tbl.fields.length + 1}`,
          type: 'text',
          primaryKey: false,
          nullable: true,
          unique: false,
        },
      ],
    });
  };

  const handleAddRelation = () => {
    if (!relFromTable || !relFromField.trim() || !relToTable || !relToField.trim()) {
      setError('Select source/target tables and matching field names.');
      return;
    }
    setSchema({
      ...schema,
      relations: [
        ...schema.relations,
        {
          id: makeId('rel'),
          fromTableId: relFromTable,
          fromField: relFromField.trim(),
          toTableId: relToTable,
          toField: relToField.trim(),
          cardinality: '1:N',
        },
      ],
    });
    setNotice('Relationship added.');
  };

  const handlePointerDownTable = (e: PointerEvent<HTMLDivElement>, table: DbTableSpec) => {
    if ((e.target as HTMLElement).closest('button, input, select')) return;
    const rect = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      tableId: table.id,
      offsetX: e.clientX - rect.left - table.x,
      offsetY: e.clientY - rect.top - table.y,
    };
    setSelectedTableId(table.id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMoveTable = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const rect = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const x = Math.max(8, Math.round(e.clientX - rect.left - dragRef.current.offsetX));
    const y = Math.max(8, Math.round(e.clientY - rect.top - dragRef.current.offsetY));
    const targetId = dragRef.current.tableId;
    setSchema((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => (t.id === targetId ? { ...t, x, y } : t)),
    }));
  };

  const handlePointerUpTable = () => {
    dragRef.current = null;
  };

  const errCount = issues.filter((i) => i.severity === 'error').length;
  const warnCount = issues.filter((i) => i.severity === 'warning').length;

  return (
    <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 animate-nexora-in">
      {!canAccessFeature('smart_database') && (
        <ProUpgradePrompt
          compact
          featureName="Smart Database AI"
          description="Upgrade to NEXORA Pro to use AI schema design suggestions. Visual schema editing, validation, SQL/Prisma export, and backups stay accessible."
        />
      )}
      {/* Header & AI Designer */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Database className="w-4.5 h-4.5" />
            </div>
            <div>
              <input
                value={schema.name}
                onChange={(e) => setSchema({ ...schema, name: e.target.value })}
                className="font-display text-[17px] font-semibold text-[#0B1220] bg-transparent border-b border-transparent focus:border-[#2563EB] focus:outline-none"
              />
              <p className="text-[12px] text-[#64748B]">
                {schema.tables.length} tables · {schema.relations.length} relationships ·{' '}
                {errCount === 0 ? 'Valid' : `${errCount} error(s)`}
                {warnCount > 0 ? ` · ${warnCount} warning(s)` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {savedSchemas.length > 0 && (
              <select
                value={schema.id}
                onChange={(e) => {
                  const found = savedSchemas.find((s) => s.id === e.target.value);
                  if (found) {
                    setSchema(found);
                    setSelectedTableId(found.tables[0]?.id ?? '');
                  }
                }}
                className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[12px]"
              >
                {savedSchemas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleCreateBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>Snapshot Backup</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-semibold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Schema</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="AI Schema Designer: e.g. Design tables for an e-commerce store with orders, items, payments, and inventory..."
            className="flex-1 rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-[13px] focus:outline-none focus:border-[#2563EB]"
          />
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleAiSuggest()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{generating ? 'Designing...' : 'AI Suggest Schema'}</span>
          </button>
        </div>

        {aiRationale && (
          <p className="text-[12.5px] text-[#475569] bg-[#F6F8FC] border border-[#E2E8F2] rounded-lg px-3.5 py-2">
            {aiRationale}
          </p>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
        {notice && !error && (
          <div className="flex items-start gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-[12.5px] text-[#1D4ED8]">
            <Check className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        <div className="inline-flex p-1 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
          {([
            { id: 'diagram', label: 'Visual Designer' },
            { id: 'export', label: 'SQL / Prisma Export' },
            { id: 'backups', label: `Backups (${backups.length})` },
            { id: 'connections', label: 'Connection Status' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-md text-[12px] font-medium cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-[#0B1220] shadow-sm border border-[#E2E8F2]'
                  : 'text-[#64748B] hover:text-[#0B1220]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* VISUAL DIAGRAM TAB */}
      {activeTab === 'diagram' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-[#F6F8FC] border border-[#E2E8F2] rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 bg-white border-b border-[#E2E8F2] flex items-center justify-between">
              <span className="text-[12px] font-medium text-[#475569]">
                Drag table cards to arrange relationships
              </span>
              <button
                type="button"
                onClick={handleAddTable}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EFF6FF] text-[#2563EB] text-[12px] font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Table</span>
              </button>
            </div>
            <div className="relative overflow-auto min-h-[480px] flex-1 bg-[radial-gradient(#CBD5E1_1px,transparent_1px)] [background-size:20px_20px]">
              <svg className="absolute inset-0 w-[1200px] h-[900px] pointer-events-none">
                {schema.relations.map((rel) => {
                  const fromT = schema.tables.find((t) => t.id === rel.fromTableId);
                  const toT = schema.tables.find((t) => t.id === rel.toTableId);
                  if (!fromT || !toT) return null;
                  const x1 = fromT.x + 120;
                  const y1 = fromT.y + 42;
                  const x2 = toT.x + 120;
                  const y2 = toT.y + 42;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2;
                  return (
                    <g key={rel.id}>
                      <path
                        d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth={2}
                        strokeDasharray="4 3"
                      />
                      <text
                        x={midX}
                        y={midY - 6}
                        fill="#1D4ED8"
                        fontSize={11}
                        fontWeight={600}
                        textAnchor="middle"
                      >
                        {rel.cardinality}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="relative w-[1200px] h-[900px]">
                {schema.tables.map((table) => {
                  const isSelected = selectedTable?.id === table.id;
                  return (
                    <div
                      key={table.id}
                      onPointerDown={(e) => handlePointerDownTable(e, table)}
                      onPointerMove={handlePointerMoveTable}
                      onPointerUp={handlePointerUpTable}
                      style={{ left: table.x, top: table.y }}
                      className={`absolute w-[240px] rounded-xl bg-white border shadow-sm select-none cursor-grab active:cursor-grabbing ${
                        isSelected ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20' : 'border-[#CBD5E1]'
                      }`}
                    >
                      <div className="px-3 py-2 rounded-t-xl bg-[#0B1220] text-white flex items-center justify-between gap-2">
                        <span className="font-mono text-[12.5px] font-semibold truncate">
                          {table.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteTable(table.id)}
                          aria-label={`Delete table ${table.name}`}
                          className="text-slate-400 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <ul className="divide-y divide-[#EEF2F8] px-3 py-1.5 text-[11.5px] font-mono">
                        {table.fields.map((f) => (
                          <li key={f.id} className="py-1 flex items-center justify-between gap-2">
                            <span className="text-[#0B1220] truncate">
                              {f.primaryKey ? 'PK ' : ''}
                              {f.name}
                            </span>
                            <span className="text-[#64748B] shrink-0">{f.type}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Inspector & Validation */}
          <div className="lg:col-span-4 space-y-4">
            {selectedTable && (
              <div className="bg-white border border-[#E2E8F2] rounded-xl p-4 space-y-3">
                <div className="text-[13px] font-semibold text-[#0B1220]">Edit Selected Table</div>
                <input
                  value={selectedTable.name}
                  onChange={(e) => updateTable(selectedTable.id, { name: e.target.value })}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 font-mono text-[12.5px]"
                />
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {selectedTable.fields.map((f) => (
                    <div key={f.id} className="p-2 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2] space-y-1.5">
                      <div className="flex gap-1.5">
                        <input
                          value={f.name}
                          onChange={(e) =>
                            updateTable(selectedTable.id, {
                              fields: selectedTable.fields.map((col) =>
                                col.id === f.id ? { ...col, name: e.target.value } : col
                              ),
                            })
                          }
                          className="flex-1 min-w-0 rounded border border-[#CBD5E1] bg-white px-2 py-1 font-mono text-[11.5px]"
                        />
                        <select
                          value={f.type}
                          onChange={(e) =>
                            updateTable(selectedTable.id, {
                              fields: selectedTable.fields.map((col) =>
                                col.id === f.id
                                  ? { ...col, type: e.target.value as DbFieldSpec['type'] }
                                  : col
                              ),
                            })
                          }
                          className="rounded border border-[#CBD5E1] bg-white px-1.5 py-1 text-[11px]"
                        >
                          {FIELD_TYPES.map((ft) => (
                            <option key={ft} value={ft}>
                              {ft}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            updateTable(selectedTable.id, {
                              fields: selectedTable.fields.filter((col) => col.id !== f.id),
                            })
                          }
                          className="text-[#94A3B8] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#475569]">
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={f.primaryKey}
                            onChange={(e) =>
                              updateTable(selectedTable.id, {
                                fields: selectedTable.fields.map((col) =>
                                  col.id === f.id ? { ...col, primaryKey: e.target.checked } : col
                                ),
                              })
                            }
                          />
                          PK
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={f.nullable}
                            onChange={(e) =>
                              updateTable(selectedTable.id, {
                                fields: selectedTable.fields.map((col) =>
                                  col.id === f.id ? { ...col, nullable: e.target.checked } : col
                                ),
                              })
                            }
                          />
                          Null
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            checked={f.unique}
                            onChange={(e) =>
                              updateTable(selectedTable.id, {
                                fields: selectedTable.fields.map((col) =>
                                  col.id === f.id ? { ...col, unique: e.target.checked } : col
                                ),
                              })
                            }
                          />
                          Unique
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleAddField(selectedTable.id)}
                  className="w-full py-1.5 rounded-lg border border-dashed border-[#2563EB] text-[#2563EB] text-[12px] font-medium hover:bg-[#EFF6FF] cursor-pointer"
                >
                  + Add Column
                </button>
              </div>
            )}

            {/* Add Relation */}
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-4 space-y-2.5">
              <div className="text-[12.5px] font-semibold text-[#0B1220] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Add Foreign Key Relationship</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <select
                  value={relFromTable}
                  onChange={(e) => setRelFromTable(e.target.value)}
                  className="rounded border border-[#CBD5E1] bg-white px-2 py-1.5"
                >
                  <option value="">From table</option>
                  {schema.tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <input
                  value={relFromField}
                  onChange={(e) => setRelFromField(e.target.value)}
                  placeholder="from_field"
                  className="rounded border border-[#CBD5E1] px-2 py-1.5 font-mono"
                />
                <select
                  value={relToTable}
                  onChange={(e) => setRelToTable(e.target.value)}
                  className="rounded border border-[#CBD5E1] bg-white px-2 py-1.5"
                >
                  <option value="">To table</option>
                  {schema.tables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <input
                  value={relToField}
                  onChange={(e) => setRelToField(e.target.value)}
                  placeholder="to_field (id)"
                  className="rounded border border-[#CBD5E1] px-2 py-1.5 font-mono"
                />
              </div>
              <button
                type="button"
                onClick={handleAddRelation}
                className="w-full py-1.5 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] text-[12px] font-semibold hover:bg-[#DBEAFE] cursor-pointer"
              >
                Connect Tables
              </button>
            </div>

            {/* Validation Panel */}
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-4 space-y-2">
              <div className="text-[12.5px] font-semibold text-[#0B1220] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                <span>Schema Validation</span>
              </div>
              {issues.length === 0 ? (
                <div className="flex items-center gap-1.5 text-[12px] text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>All tables, keys, and relations look clean.</span>
                </div>
              ) : (
                <ul className="space-y-1.5 text-[12px]">
                  {issues.map((iss, idx) => (
                    <li
                      key={idx}
                      className={`px-2.5 py-1.5 rounded border ${
                        iss.severity === 'error'
                          ? 'bg-red-50 border-red-200 text-red-700'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {iss.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EXPORT TAB */}
      {activeTab === 'export' && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-[#F6F8FC] border-b border-[#E2E8F2] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['postgres', 'mysql', 'sqlite', 'prisma', 'json'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setExportFormat(fmt)}
                  className={`px-3 py-1 rounded-md text-[12px] font-medium uppercase cursor-pointer ${
                    exportFormat === fmt
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white border border-[#E2E8F2] text-[#334155]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const ext =
                  exportFormat === 'prisma' ? 'prisma' : exportFormat === 'json' ? 'json' : 'sql';
                downloadText(
                  `${schema.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'schema'}.${ext}`,
                  exportedText
                );
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563EB] text-white text-[12px] font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .{exportFormat === 'prisma' ? 'prisma' : exportFormat === 'json' ? 'json' : 'sql'}</span>
            </button>
          </div>
          <pre className="p-5 bg-[#0B1220] text-[#E2E8F0] font-mono text-[12.5px] overflow-auto max-h-[520px]">
            {exportedText}
          </pre>
        </div>
      )}

      {/* BACKUPS TAB */}
      {activeTab === 'backups' && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-[15px] font-semibold text-[#0B1220]">
              Schema Snapshots & Backups
            </h3>
            <button
              type="button"
              onClick={handleCreateBackup}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563EB] text-white text-[12px] font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Backup</span>
            </button>
          </div>
          {backups.length === 0 ? (
            <p className="text-[13px] text-[#64748B] py-8 text-center">
              No backups created yet. Take a snapshot before major schema changes.
            </p>
          ) : (
            <div className="divide-y divide-[#EEF2F8] border border-[#E2E8F2] rounded-lg">
              {backups.map((b) => (
                <div key={b.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[13.5px] font-semibold text-[#0B1220]">{b.label}</div>
                    <div className="text-[12px] text-[#64748B]">
                      {new Date(b.createdAt).toLocaleString()} · {b.schema.tables.length} tables
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRestoreBackup(b)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#CBD5E1] text-[12px] font-medium hover:bg-[#F6F8FC] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadText(
                          `${b.id}.json`,
                          JSON.stringify(b.schema, null, 2),
                          'application/json'
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#CBD5E1] text-[12px] font-medium hover:bg-[#F6F8FC] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>JSON</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONNECTIONS TAB */}
      {activeTab === 'connections' && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="font-display text-[15px] font-semibold text-[#0B1220]">
              Secure Server Database Readiness
            </h3>
            <p className="text-[12.5px] text-[#64748B] mt-0.5">
              Connection strings and credentials are never sent to or stored in the browser. Only
              server-side environment readiness is displayed below.
            </p>
          </div>
          {!connStatus ? (
            <div className="py-6 text-[13px] text-[#64748B]">Loading server database status...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {connStatus.providers.map((p) => (
                <div
                  key={p.id}
                  className="p-4 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[14.5px] font-semibold text-[#0B1220]">
                      {p.label}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                        p.configured
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                          : 'bg-amber-50 border border-amber-200 text-amber-800'
                      }`}
                    >
                      {p.configured ? 'Configured' : 'Not Configured'}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#475569]">{p.note}</p>
                  <div className="text-[11px] font-mono text-[#64748B]">
                    Server env keys: {p.envKeys.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

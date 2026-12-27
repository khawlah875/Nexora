import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Globe,
  History,
  Info,
  Loader2,
  Lock,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { exportScanReportAsPdf, formatByteSize } from '../lib/exportService';
import { scanWebsiteUrl } from '../lib/platformApi';
import { deleteScanReport, listSavedScans, saveScanReport } from '../lib/scannerStorage';
import type { ExportProgressState, WebsiteScanFinding, WebsiteScanReport } from '../types/platform';

function scoreTone(score: number): { bar: string; text: string; ring: string } {
  if (score >= 85) return { bar: 'bg-emerald-500', text: 'text-emerald-700', ring: 'border-emerald-200 bg-emerald-50/70' };
  if (score >= 65) return { bar: 'bg-[#2563EB]', text: 'text-[#1D4ED8]', ring: 'border-[#BFDBFE] bg-[#EFF6FF]/70' };
  if (score >= 45) return { bar: 'bg-amber-500', text: 'text-amber-700', ring: 'border-amber-200 bg-amber-50/70' };
  return { bar: 'bg-red-500', text: 'text-red-700', ring: 'border-red-200 bg-red-50/70' };
}

function severityMeta(severity: WebsiteScanFinding['severity']) {
  if (severity === 'critical') return { label: 'Critical', cls: 'bg-red-50 text-red-700 border-red-200', Icon: ShieldAlert };
  if (severity === 'warning') return { label: 'Warning', cls: 'bg-amber-50 text-amber-800 border-amber-200', Icon: AlertTriangle };
  if (severity === 'pass') return { label: 'Pass', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: CheckCircle2 };
  return { label: 'Info', cls: 'bg-[#F6F8FC] text-[#475569] border-[#E2E8F2]', Icon: Info };
}

export function WebsiteScannerPage() {
  const { user } = useAuth();
  const ownerScope = user?.uid ?? 'guest';

  const [urlInput, setUrlInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanStage, setScanStage] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState<WebsiteScanReport | null>(null);
  const [history, setHistory] = useState<WebsiteScanReport[]>([]);
  const [basisFilter, setBasisFilter] = useState<'all' | 'measured' | 'estimated'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [exportStatus, setExportStatus] = useState<ExportProgressState>({
    phase: 'idle',
    percent: 0,
    message: '',
  });

  useEffect(() => {
    setHistory(listSavedScans(ownerScope));
  }, [ownerScope]);

  const handleScan = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned || scanning) return;

    setError('');
    setExportStatus({ phase: 'idle', percent: 0, message: '' });
    setScanning(true);
    setScanStage('Validating URL & checking public DNS...');

    const stageTimer1 = window.setTimeout(() => setScanStage('Fetching live HTML and measuring server timing...'), 900);
    const stageTimer2 = window.setTimeout(() => setScanStage('Parsing SEO, accessibility & header checks...'), 2600);
    const stageTimer3 = window.setTimeout(() => setScanStage('Generating AI design & usability estimates...'), 4500);

    try {
      const result = await scanWebsiteUrl(cleaned);
      setReport(result);
      const updated = saveScanReport(ownerScope, result);
      setHistory(updated);
      setBasisFilter('all');
      setCategoryFilter('all');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete website scan.');
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      window.clearTimeout(stageTimer3);
      setScanning(false);
      setScanStage('');
    }
  };

  const handleDeleteHistory = (id: string) => {
    const next = deleteScanReport(ownerScope, id);
    setHistory(next);
    if (report?.id === id) setReport(next[0] ?? null);
  };

  const handleExportPdf = async () => {
    if (!report) return;
    try {
      await exportScanReportAsPdf(report, setExportStatus);
    } catch (err) {
      setExportStatus({
        phase: 'error',
        percent: 0,
        message: err instanceof Error ? err.message : 'PDF export failed.',
        format: 'pdf',
      });
    }
  };

  const filteredFindings = (report?.findings ?? []).filter((item) => {
    if (basisFilter !== 'all' && item.basis !== basisFilter) return false;
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
    return true;
  });

  return (
    <div className="max-w-[1220px] mx-auto px-5 sm:px-8 py-8 space-y-6 animate-nexora-in">
      {/* Input Card */}
      <form
        onSubmit={handleScan}
        className="bg-white border border-[#E2E8F2] rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex-1 min-w-0">
            <label htmlFor="scanner-url" className="block text-[13px] font-semibold text-[#0B1220] mb-1.5">
              Website URL to analyze
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="scanner-url"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com"
                disabled={scanning}
                className="w-full h-11 pl-10 pr-4 rounded-lg bg-[#F6F8FC] border border-[#CBD5E1] focus:bg-white focus:border-[#2563EB] focus:outline-none text-[14.5px] text-[#0B1220]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={scanning || !urlInput.trim()}
            className="h-11 px-5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors"
          >
            {scanning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Scanning...</span>
              </>
            ) : (
              <>
                <ScanSearch className="w-4 h-4" />
                <span>Scan Website</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#64748B]">
          <span>Analyzes live HTTP headers, HTML markup, SEO, accessibility, performance, design & usability.</span>
          <span className="inline-flex items-center gap-1 text-[#475569]">
            <Lock className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>Public HTTP/HTTPS only · Private network addresses blocked</span>
          </span>
        </div>

        {scanning && (
          <div className="p-3 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[13px] text-[#1D4ED8] flex items-center gap-2.5">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{scanStage || 'Analyzing website...'}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-[13px] text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Report Area */}
        <div className="lg:col-span-9 space-y-6 min-w-0">
          {!report ? (
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto mb-4">
                <ScanSearch className="w-6 h-6" />
              </div>
              <h2 className="font-display text-[20px] font-semibold text-[#0B1220]">
                Run your first website audit
              </h2>
              <p className="mt-2 text-[14px] text-[#64748B] max-w-[460px] mx-auto">
                Enter any public URL above. NEXORA fetches the real page on a secure backend, separates
                directly measured server/HTML results from AI estimates, and produces an exportable PDF report.
              </p>
            </div>
          ) : (
            <>
              {/* Report Header & Overall */}
              <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h2 className="font-display text-[20px] font-bold text-[#0B1220] truncate">
                        {report.measured.title || report.measured.finalUrl}
                      </h2>
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
                        HTTP {report.measured.statusCode}
                      </span>
                    </div>
                    <p className="text-[12.5px] font-mono text-[#64748B] truncate">
                      {report.measured.finalUrl}
                    </p>
                    <p className="mt-2.5 text-[14px] leading-relaxed text-[#334155]">
                      {report.executiveSummary}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <div className={`px-4 py-3 rounded-xl border text-center min-w-[116px] ${scoreTone(report.overallScore).ring}`}>
                      <div className={`font-display text-[30px] font-bold leading-none tabular-nums ${scoreTone(report.overallScore).text}`}>
                        {report.overallScore}
                      </div>
                      <div className="text-[11px] font-medium text-[#475569] mt-1">
                        Overall · Estimated
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleExportPdf()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium text-[#0B1220] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>

                {exportStatus.phase !== 'idle' && (
                  <div
                    className={`px-3 py-2 rounded-lg text-[12px] border flex items-center gap-2 ${
                      exportStatus.phase === 'error'
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                    }`}
                  >
                    {exportStatus.phase === 'done' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    {exportStatus.phase === 'error' && <AlertCircle className="w-4 h-4 shrink-0" />}
                    <span>{exportStatus.message}</span>
                  </div>
                )}

                <div className="p-3 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2] text-[12px] text-[#475569] flex items-start gap-2">
                  <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#0B1220]">Methodology:</strong> {report.methodologyNote}
                    {report.aiAvailable && report.modelUsed ? ` (AI analysis: ${report.modelUsed})` : ' (Measured-only fallback mode.)'}
                  </span>
                </div>

                {/* 5 Category Score Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {report.categoryScores.map((cat) => {
                    const tone = scoreTone(cat.score);
                    return (
                      <div key={cat.key} className="p-3.5 rounded-xl bg-[#F6F8FC] border border-[#E2E8F2] flex flex-col">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[12.5px] font-semibold text-[#0B1220]">{cat.label}</span>
                          <span
                            className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded border ${
                              cat.basis === 'measured'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-white text-[#64748B] border-[#CBD5E1]'
                            }`}
                          >
                            {cat.basis}
                          </span>
                        </div>
                        <div className={`font-display text-[24px] font-bold tabular-nums ${tone.text}`}>
                          {cat.score}
                          <span className="text-[12px] font-normal text-[#94A3B8]">/100</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#E2E8F2] overflow-hidden mt-2">
                          <div className={`h-full rounded-full ${tone.bar}`} style={{ width: `${cat.score}%` }} />
                        </div>
                        <p className="mt-2 text-[11px] leading-snug text-[#64748B]">{cat.summary}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Measured Metrics & Security Headers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E2E8F2] rounded-xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display text-[15px] font-semibold text-[#0B1220]">
                      Measured Server & HTML Facts
                    </h3>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Measured
                    </span>
                  </div>
                  <dl className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                    {[
                      ['TTFB / Fetch', `${report.measured.ttfbMs} ms / ${report.measured.loadTimeMs} ms`],
                      ['HTML Payload', formatByteSize(report.measured.htmlBytes)],
                      ['Compression', report.measured.compression || 'None detected'],
                      ['Redirects', String(report.measured.redirectCount)],
                      ['Title length', `${report.measured.titleLength} chars`],
                      ['Meta desc.', `${report.measured.metaDescriptionLength} chars`],
                      ['H1 / H2 / H3', `${report.measured.headingCounts.h1} / ${report.measured.headingCounts.h2} / ${report.measured.headingCounts.h3}`],
                      ['Images missing alt', `${report.measured.imagesMissingAlt} / ${report.measured.totalImages}`],
                      ['Inputs missing label', `${report.measured.inputsMissingLabel} / ${report.measured.totalInputs}`],
                      ['External scripts', String(report.measured.externalScripts)],
                      ['Word count', report.measured.wordCount.toLocaleString()],
                      ['OpenGraph tags', String(report.measured.openGraphTags.length)],
                    ].map(([label, val]) => (
                      <div key={label} className="p-2.5 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
                        <dt className="text-[11px] text-[#64748B]">{label}</dt>
                        <dd className="font-mono font-medium text-[#0B1220] mt-0.5 truncate">{val}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="bg-white border border-[#E2E8F2] rounded-xl p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display text-[15px] font-semibold text-[#0B1220]">
                      Response Security Headers
                    </h3>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Measured
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {report.measured.securityHeaders.map((h) => (
                      <li
                        key={h.name}
                        className="p-2.5 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC]/60 flex items-start gap-2.5"
                      >
                        {h.present ? (
                          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[12px] font-semibold text-[#0B1220] truncate">
                              {h.name}
                            </span>
                            <span
                              className={`text-[10.5px] font-medium ${
                                h.present ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {h.present ? 'Present' : 'Missing'}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[#64748B] mt-0.5">{h.impact}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Strengths */}
              {report.strengths.length > 0 && (
                <div className="bg-white border border-[#E2E8F2] rounded-xl p-5">
                  <h3 className="font-display text-[15px] font-semibold text-[#0B1220] mb-3">
                    Observed Strengths
                  </h3>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {report.strengths.map((s) => (
                      <li key={s} className="flex items-start gap-2 text-[13px] text-[#334155]">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Findings & Suggestions */}
              <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E2E8F2] flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-display text-[16px] font-semibold text-[#0B1220]">
                    Issues & Improvement Suggestions ({filteredFindings.length})
                  </h3>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] p-0.5 text-[11.5px]">
                      {(['all', 'measured', 'estimated'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setBasisFilter(mode)}
                          className={`px-2.5 py-1 rounded-md capitalize font-medium cursor-pointer ${
                            basisFilter === mode ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>

                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      aria-label="Filter findings by category"
                      className="h-8 px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[12px] text-[#0B1220]"
                    >
                      <option value="all">All categories</option>
                      <option value="design">Design</option>
                      <option value="usability">Usability</option>
                      <option value="accessibility">Accessibility</option>
                      <option value="performance">Performance</option>
                      <option value="seo">SEO</option>
                      <option value="security">Security</option>
                    </select>
                  </div>
                </div>

                {filteredFindings.length === 0 ? (
                  <div className="p-8 text-center text-[13.5px] text-[#64748B]">
                    No findings match the selected filter.
                  </div>
                ) : (
                  <ul className="divide-y divide-[#EEF2F8]">
                    {filteredFindings.map((item) => {
                      const sev = severityMeta(item.severity);
                      const Icon = sev.Icon;
                      return (
                        <li key={item.id} className="p-5 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${sev.cls}`}>
                              <Icon className="w-3 h-3" />
                              {sev.label}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded border text-[10.5px] font-mono uppercase ${
                                item.basis === 'measured'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-[#F6F8FC] text-[#475569] border-[#CBD5E1]'
                              }`}
                            >
                              {item.basis}
                            </span>
                            <span className="text-[11px] font-medium uppercase tracking-wide text-[#64748B]">
                              {item.category}
                            </span>
                          </div>
                          <h4 className="font-display text-[15px] font-semibold text-[#0B1220]">
                            {item.title}
                          </h4>
                          <p className="text-[13px] text-[#475569]">
                            <strong className="text-[#0B1220]">Evidence:</strong> {item.evidence}
                          </p>
                          <p className="text-[13px] text-[#1D4ED8] bg-[#EFF6FF]/60 border border-[#DBEAFE] rounded-lg px-3 py-2">
                            <strong>Suggestion:</strong> {item.suggestion}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>

        {/* Saved Scan History Rail */}
        <aside className="lg:col-span-3">
          <div className="bg-white border border-[#E2E8F2] rounded-xl overflow-hidden sticky top-[80px]">
            <div className="px-4 py-3.5 border-b border-[#E2E8F2] flex items-center gap-2">
              <History className="w-4 h-4 text-[#2563EB]" />
              <h3 className="font-display text-[14.5px] font-semibold text-[#0B1220]">
                Recent Scans ({history.length})
              </h3>
            </div>
            {history.length === 0 ? (
              <div className="p-6 text-center text-[12.5px] text-[#64748B]">
                Previous website reports will appear here for quick reopening.
              </div>
            ) : (
              <ul className="divide-y divide-[#EEF2F8] max-h-[540px] overflow-y-auto">
                {history.map((item) => {
                  const active = report?.id === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`p-3.5 flex items-start justify-between gap-2 transition-colors ${
                        active ? 'bg-[#EFF6FF]/70' : 'hover:bg-[#F6F8FC]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setReport(item)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-[13px] font-medium text-[#0B1220] truncate">
                          {item.measured.finalUrl.replace(/^https?:\/\//, '')}
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
                          Score {item.overallScore}/100 · {new Date(item.scannedAt).toLocaleDateString()}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteHistory(item.id)}
                        aria-label="Delete saved scan"
                        className="p-1 text-[#94A3B8] hover:text-red-600 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

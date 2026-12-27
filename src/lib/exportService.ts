import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import type {
  ExportProgressState,
  GuardianAnalysisResult,
  NexoraCanvasRecord,
  WebsiteScanReport,
} from '../types/platform';

export interface ExportFileEntry {
  path: string;
  content: string;
  language?: string;
}

export interface ExportResult {
  filename: string;
  byteSize: number;
  fileCount: number;
}

function slugifyFilename(value: string, fallback = 'nexora-export'): string {
  const safe = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return safe || fallback;
}

function sanitizeZipPath(rawPath: string): string | null {
  const normalized = rawPath.replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!normalized) return null;
  const parts = normalized.split('/').filter((seg) => seg && seg !== '.');
  if (parts.length === 0) return null;
  if (parts.some((seg) => seg === '..')) {
    return null;
  }
  return parts.join('/');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Exports project files as a ZIP archive while preserving exact nested folder structures
 * and reporting live compression progress.
 */
export async function exportProjectZip(
  projectTitle: string,
  files: ExportFileEntry[],
  onProgress?: (state: ExportProgressState) => void
): Promise<ExportResult> {
  if (!files || files.length === 0) {
    const err = new Error('No files available to export.');
    onProgress?.({ phase: 'error', percent: 0, message: err.message, format: 'zip' });
    throw err;
  }

  onProgress?.({
    phase: 'preparing',
    percent: 10,
    message: `Preparing ${files.length} file${files.length === 1 ? '' : 's'}...`,
    format: 'zip',
  });

  const zip = new JSZip();
  const seenPaths = new Set<string>();
  let includedCount = 0;

  for (const file of files) {
    const safePath = sanitizeZipPath(file.path);
    if (!safePath) continue;

    let finalPath = safePath;
    if (seenPaths.has(finalPath)) {
      const dot = safePath.lastIndexOf('.');
      const stem = dot > -1 ? safePath.slice(0, dot) : safePath;
      const ext = dot > -1 ? safePath.slice(dot) : '';
      let counter = 2;
      while (seenPaths.has(`${stem}-${counter}${ext}`)) counter += 1;
      finalPath = `${stem}-${counter}${ext}`;
    }

    seenPaths.add(finalPath);
    zip.file(finalPath, file.content ?? '');
    includedCount += 1;
  }

  if (includedCount === 0) {
    const err = new Error('No valid file paths were found for archive export.');
    onProgress?.({ phase: 'error', percent: 0, message: err.message, format: 'zip' });
    throw err;
  }

  const blob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    },
    (metadata) => {
      const scaled = Math.min(98, Math.max(15, Math.round(metadata.percent)));
      onProgress?.({
        phase: 'compressing',
        percent: scaled,
        message: metadata.currentFile
          ? `Packing ${metadata.currentFile}...`
          : 'Compressing archive...',
        format: 'zip',
      });
    }
  );

  const filename = `${slugifyFilename(projectTitle, 'nexora-project')}.zip`;
  triggerBlobDownload(blob, filename);

  onProgress?.({
    phase: 'done',
    percent: 100,
    message: `Downloaded ${filename} (${includedCount} file${includedCount === 1 ? '' : 's'}, ${formatByteSize(blob.size)})`,
    format: 'zip',
    filename,
    byteSize: blob.size,
    fileCount: includedCount,
  });

  return { filename, byteSize: blob.size, fileCount: includedCount };
}

// ---------- PDF Writer Utilities (Pure jsPDF, zero HTML injection) ----------

const PDF_MARGIN = 15;
const PDF_BLUE: [number, number, number] = [37, 99, 235];
const PDF_INK: [number, number, number] = [11, 18, 32];
const PDF_MUTED: [number, number, number] = [71, 85, 105];
const PDF_BORDER: [number, number, number] = [226, 232, 242];
const PDF_ICE: [number, number, number] = [246, 248, 252];

class PdfBuilder {
  doc: jsPDF;
  y: number;
  pageWidth: number;
  pageHeight: number;
  contentWidth: number;

  constructor(title: string, subtitle?: string) {
    this.doc = new jsPDF({ unit: 'mm', format: 'a4' });
    this.pageWidth = this.doc.internal.pageSize.getWidth();
    this.pageHeight = this.doc.internal.pageSize.getHeight();
    this.contentWidth = this.pageWidth - PDF_MARGIN * 2;
    this.y = 0;

    // Header banner
    this.doc.setFillColor(...PDF_BLUE);
    this.doc.rect(0, 0, this.pageWidth, 26, 'F');

    this.doc.setTextColor(255, 255, 255);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10);
    this.doc.text('NEXORA', PDF_MARGIN, 9);

    this.doc.setFontSize(16);
    const titleLines = this.doc.splitTextToSize(this.cleanText(title), this.contentWidth);
    this.doc.text(titleLines[0] ?? 'NEXORA Export', PDF_MARGIN, 17);

    if (subtitle) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(9);
      this.doc.text(this.cleanText(subtitle).slice(0, 110), PDF_MARGIN, 23);
    }

    this.y = 35;
  }

  private cleanText(value: string): string {
    return value
      .replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, ' ')
      .replace(/\t/g, '  ');
  }

  ensureSpace(heightNeeded: number): void {
    if (this.y + heightNeeded > this.pageHeight - 16) {
      this.doc.addPage();
      this.y = 18;
    }
  }

  addSectionHeading(text: string): void {
    this.ensureSpace(12);
    this.y += 3;
    this.doc.setDrawColor(...PDF_BORDER);
    this.doc.line(PDF_MARGIN, this.y, this.pageWidth - PDF_MARGIN, this.y);
    this.y += 6;
    this.doc.setTextColor(...PDF_INK);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(12);
    const lines = this.doc.splitTextToSize(this.cleanText(text), this.contentWidth);
    this.doc.text(lines, PDF_MARGIN, this.y);
    this.y += lines.length * 5.6 + 2;
  }

  addSubHeading(text: string): void {
    this.ensureSpace(9);
    this.doc.setTextColor(...PDF_BLUE);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10);
    const lines = this.doc.splitTextToSize(this.cleanText(text), this.contentWidth);
    this.doc.text(lines, PDF_MARGIN, this.y);
    this.y += lines.length * 4.8 + 1.5;
  }

  addParagraph(text: string, color: [number, number, number] = PDF_MUTED, size = 9.5): void {
    const cleaned = this.cleanText(text).trim();
    if (!cleaned) return;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(size);
    this.doc.setTextColor(...color);
    const lines = this.doc.splitTextToSize(cleaned, this.contentWidth);
    for (const line of lines) {
      this.ensureSpace(5.5);
      this.doc.text(line, PDF_MARGIN, this.y);
      this.y += 4.6;
    }
    this.y += 2;
  }

  addBullet(text: string): void {
    const cleaned = this.cleanText(text).trim();
    if (!cleaned) return;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.2);
    this.doc.setTextColor(...PDF_INK);
    const lines = this.doc.splitTextToSize(`• ${cleaned}`, this.contentWidth - 3);
    for (const line of lines) {
      this.ensureSpace(5);
      this.doc.text(line, PDF_MARGIN + 2, this.y);
      this.y += 4.5;
    }
    this.y += 1;
  }

  addKeyValueGrid(pairs: Array<{ label: string; value: string }>): void {
    const colWidth = (this.contentWidth - 4) / 2;
    for (let i = 0; i < pairs.length; i += 2) {
      this.ensureSpace(14);
      const row = pairs.slice(i, i + 2);
      row.forEach((pair, colIndex) => {
        const x = PDF_MARGIN + colIndex * (colWidth + 4);
        this.doc.setFillColor(...PDF_ICE);
        this.doc.setDrawColor(...PDF_BORDER);
        this.doc.roundedRect(x, this.y, colWidth, 12, 1.5, 1.5, 'FD');
        this.doc.setFont('helvetica', 'normal');
        this.doc.setFontSize(7.5);
        this.doc.setTextColor(...PDF_MUTED);
        this.doc.text(this.cleanText(pair.label), x + 3, this.y + 4.5);
        this.doc.setFont('helvetica', 'bold');
        this.doc.setFontSize(9.5);
        this.doc.setTextColor(...PDF_INK);
        const valLines = this.doc.splitTextToSize(this.cleanText(pair.value), colWidth - 6);
        this.doc.text(valLines[0] ?? '-', x + 3, this.y + 9.2);
      });
      this.y += 14.5;
    }
  }

  addCodeBlock(content: string): void {
    const lines = this.cleanText(content).replace(/\r\n/g, '\n').split('\n').slice(0, 180);
    this.doc.setFont('courier', 'normal');
    this.doc.setFontSize(7.2);

    for (const rawLine of lines) {
      const wrapped = this.doc.splitTextToSize(rawLine || ' ', this.contentWidth - 6);
      for (const seg of wrapped) {
        this.ensureSpace(4.2);
        this.doc.setFillColor(248, 250, 252);
        this.doc.rect(PDF_MARGIN, this.y - 3, this.contentWidth, 3.8, 'F');
        this.doc.setTextColor(30, 41, 59);
        this.doc.text(seg, PDF_MARGIN + 2, this.y);
        this.y += 3.5;
      }
    }
    this.y += 3;
  }

  addNoticeBox(text: string): void {
    const lines = this.doc.splitTextToSize(this.cleanText(text), this.contentWidth - 8);
    const height = Math.max(12, lines.length * 4.5 + 6);
    this.ensureSpace(height + 4);
    this.doc.setFillColor(239, 246, 255);
    this.doc.setDrawColor(191, 219, 254);
    this.doc.roundedRect(PDF_MARGIN, this.y, this.contentWidth, height, 2, 2, 'FD');
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(30, 58, 138);
    this.doc.text(lines, PDF_MARGIN + 4, this.y + 5.5);
    this.y += height + 4;
  }

  finalizeAndDownload(baseName: string, onProgress?: (state: ExportProgressState) => void): ExportResult {
    const totalPages = this.doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p += 1) {
      this.doc.setPage(p);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.5);
      this.doc.setTextColor(148, 163, 184);
      this.doc.text(
        `Generated by NEXORA · ${new Date().toLocaleDateString()}`,
        PDF_MARGIN,
        this.pageHeight - 8
      );
      this.doc.text(`Page ${p} of ${totalPages}`, this.pageWidth - PDF_MARGIN - 18, this.pageHeight - 8);
    }

    const filename = `${slugifyFilename(baseName, 'nexora-document')}.pdf`;
    const blob = this.doc.output('blob');
    triggerBlobDownload(blob, filename);

    onProgress?.({
      phase: 'done',
      percent: 100,
      message: `Downloaded ${filename} (${totalPages} page${totalPages === 1 ? '' : 's'}, ${formatByteSize(blob.size)})`,
      format: 'pdf',
      filename,
      byteSize: blob.size,
      fileCount: totalPages,
    });

    return { filename, byteSize: blob.size, fileCount: totalPages };
  }
}

function stripHtmlToReadableText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<\/(h[1-6]|p|li|div|section|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function exportProjectAsPdf(
  projectTitle: string,
  options: {
    summary?: string;
    type?: string;
    previewHtml?: string;
    files?: ExportFileEntry[];
  },
  onProgress?: (state: ExportProgressState) => void
): Promise<ExportResult> {
  onProgress?.({ phase: 'preparing', percent: 25, message: 'Formatting PDF layout...', format: 'pdf' });

  const pdf = new PdfBuilder(
    projectTitle,
    `Project Export${options.type ? ` · ${options.type.toUpperCase()}` : ''}`
  );

  if (options.summary) {
    pdf.addSectionHeading('Overview');
    pdf.addParagraph(options.summary, PDF_INK);
  }

  const files = options.files ?? [];
  const docFiles = files.filter((f) => /\.(md|txt)$/i.test(f.path));

  if (docFiles.length > 0) {
    for (const file of docFiles) {
      pdf.addSectionHeading(file.path);
      const lines = file.content.split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) {
          pdf.y += 2;
        } else if (trimmed.startsWith('### ')) {
          pdf.addSubHeading(trimmed.slice(4));
        } else if (trimmed.startsWith('## ')) {
          pdf.addSectionHeading(trimmed.slice(3));
        } else if (trimmed.startsWith('# ')) {
          pdf.addSectionHeading(trimmed.slice(2));
        } else if (/^[-*]\s+/.test(trimmed)) {
          pdf.addBullet(trimmed.replace(/^[-*]\s+/, ''));
        } else {
          pdf.addParagraph(trimmed);
        }
      }
    }
  } else if (options.previewHtml && options.type && ['document', 'presentation', 'design'].includes(options.type)) {
    pdf.addSectionHeading('Content Summary');
    const readable = stripHtmlToReadableText(options.previewHtml);
    readable.split(/\n\n+/).forEach((block) => pdf.addParagraph(block));
  }

  const nonDocFiles = files.filter((f) => !/\.(md|txt)$/i.test(f.path));
  if (nonDocFiles.length > 0) {
    pdf.addSectionHeading(`Project Files (${nonDocFiles.length})`);
    nonDocFiles.forEach((f) => pdf.addBullet(`${f.path} (${f.content.length.toLocaleString()} chars)`));

    for (const file of nonDocFiles.slice(0, 8)) {
      onProgress?.({
        phase: 'compressing',
        percent: 65,
        message: `Rendering ${file.path}...`,
        format: 'pdf',
      });
      pdf.addSubHeading(file.path);
      pdf.addCodeBlock(file.content);
    }

    if (nonDocFiles.length > 8) {
      pdf.addNoticeBox(
        `Showing first 8 source files in PDF for readability. Export as ZIP to download all ${nonDocFiles.length} files with full directory structure.`
      );
    }
  }

  if (files.length === 0 && !options.previewHtml) {
    pdf.addParagraph('No attached files were included in this project export.');
  }

  return pdf.finalizeAndDownload(projectTitle, onProgress);
}

export async function exportScanReportAsPdf(
  report: WebsiteScanReport,
  onProgress?: (state: ExportProgressState) => void
): Promise<ExportResult> {
  onProgress?.({ phase: 'preparing', percent: 30, message: 'Building website scan PDF...', format: 'pdf' });

  const pdf = new PdfBuilder(
    `Website Audit Report`,
    `${report.measured.finalUrl} · Scanned ${new Date(report.scannedAt).toLocaleString()}`
  );

  pdf.addNoticeBox(report.methodologyNote);

  pdf.addSectionHeading(`Overall Score: ${report.overallScore}/100 (${report.overallBasis})`);
  pdf.addParagraph(report.executiveSummary, PDF_INK);

  pdf.addSectionHeading('Category Breakdown');
  pdf.addKeyValueGrid(
    report.categoryScores.map((cat) => ({
      label: `${cat.label} (${cat.basis.toUpperCase()})`,
      value: `${cat.score}/100 — ${cat.summary.slice(0, 56)}`,
    }))
  );

  pdf.addSectionHeading('Measured Server & HTML Metrics');
  pdf.addKeyValueGrid([
    { label: 'HTTP Status', value: `${report.measured.statusCode} (${report.measured.redirectCount} redirects)` },
    { label: 'HTTPS Encryption', value: report.measured.https ? 'Yes (HTTPS)' : 'No (HTTP)' },
    { label: 'Server TTFB / Load', value: `${report.measured.ttfbMs} ms / ${report.measured.loadTimeMs} ms` },
    { label: 'HTML Size', value: formatByteSize(report.measured.htmlBytes) },
    { label: 'Title Length', value: `${report.measured.titleLength} chars` },
    { label: 'Meta Description', value: `${report.measured.metaDescriptionLength} chars` },
    { label: 'Images Missing Alt', value: `${report.measured.imagesMissingAlt} of ${report.measured.totalImages}` },
    { label: 'Inputs Missing Label', value: `${report.measured.inputsMissingLabel} of ${report.measured.totalInputs}` },
  ]);

  pdf.addSectionHeading('Security Headers (Measured)');
  report.measured.securityHeaders.forEach((h) => {
    pdf.addBullet(`${h.name}: ${h.present ? 'Present' : 'Missing'} — ${h.impact}`);
  });

  if (report.strengths.length > 0) {
    pdf.addSectionHeading('Observed Strengths');
    report.strengths.forEach((s) => pdf.addBullet(s));
  }

  pdf.addSectionHeading(`Findings & Recommendations (${report.findings.length})`);
  report.findings.forEach((f) => {
    pdf.addSubHeading(`[${f.severity.toUpperCase()} · ${f.basis.toUpperCase()} · ${f.category.toUpperCase()}] ${f.title}`);
    pdf.addParagraph(`Evidence: ${f.evidence}`, PDF_INK, 9);
    pdf.addParagraph(`Suggestion: ${f.suggestion}`, PDF_MUTED, 9);
  });

  const hostname = (() => {
    try {
      return new URL(report.measured.finalUrl).hostname;
    } catch {
      return 'website';
    }
  })();

  return pdf.finalizeAndDownload(`nexora-scan-${hostname}`, onProgress);
}

export async function exportGuardianReportAsPdf(
  projectTitle: string,
  result: GuardianAnalysisResult,
  onProgress?: (state: ExportProgressState) => void
): Promise<ExportResult> {
  onProgress?.({ phase: 'preparing', percent: 30, message: 'Generating Guardian report PDF...', format: 'pdf' });

  const pdf = new PdfBuilder(
    `Project Guardian: ${projectTitle}`,
    `${result.filesScanned} files · ${result.totalLines} lines · ${new Date(result.analyzedAt).toLocaleString()}`
  );

  pdf.addNoticeBox(result.disclaimer);
  pdf.addSectionHeading('Executive Summary');
  pdf.addParagraph(result.summary, PDF_INK);

  pdf.addKeyValueGrid([
    { label: 'Critical Findings', value: String(result.countsBySeverity.critical) },
    { label: 'High Findings', value: String(result.countsBySeverity.high) },
    { label: 'Medium Findings', value: String(result.countsBySeverity.medium) },
    { label: 'Low / Info', value: `${result.countsBySeverity.low} / ${result.countsBySeverity.info}` },
  ]);

  pdf.addSectionHeading(`Detailed Findings (${result.findings.length})`);
  if (result.findings.length === 0) {
    pdf.addParagraph('No automated issues matched the current checks. Remember to perform manual review and runtime testing.');
  } else {
    result.findings.forEach((f) => {
      const location = f.line ? `${f.filePath}:${f.line}` : f.filePath;
      pdf.addSubHeading(`[${f.severity.toUpperCase()} · ${f.category.toUpperCase()} · ${f.source.toUpperCase()}] ${f.title}`);
      pdf.addParagraph(`Location: ${location}`, PDF_INK, 8.8);
      pdf.addParagraph(`Explanation: ${f.explanation}`, PDF_MUTED, 9);
      pdf.addParagraph(`Suggested Fix: ${f.suggestion}`, PDF_INK, 9);
    });
  }

  return pdf.finalizeAndDownload(`nexora-guardian-${projectTitle}`, onProgress);
}

export async function exportCanvasAsPdf(
  canvas: NexoraCanvasRecord,
  onProgress?: (state: ExportProgressState) => void
): Promise<ExportResult> {
  onProgress?.({ phase: 'preparing', percent: 30, message: 'Rendering canvas PDF summary...', format: 'pdf' });

  const pdf = new PdfBuilder(
    canvas.title,
    `NEXORA AI Canvas · ${canvas.mode.toUpperCase()} · ${canvas.nodes.length} nodes · ${canvas.edges.length} connections`
  );

  pdf.addSectionHeading('Canvas Nodes');
  if (canvas.nodes.length === 0) {
    pdf.addParagraph('This canvas currently has no nodes.');
  } else {
    canvas.nodes.forEach((node) => {
      pdf.addSubHeading(`[${node.kind.toUpperCase()}] ${node.title}`);
      if (node.body.trim()) {
        pdf.addParagraph(node.body);
      }
    });
  }

  if (canvas.edges.length > 0) {
    pdf.addSectionHeading('Connections');
    const byId = new Map(canvas.nodes.map((n) => [n.id, n.title]));
    canvas.edges.forEach((edge) => {
      const fromLabel = byId.get(edge.from) ?? edge.from;
      const toLabel = byId.get(edge.to) ?? edge.to;
      pdf.addBullet(`${fromLabel} -> ${toLabel}${edge.label ? ` (${edge.label})` : ''}`);
    });
  }

  return pdf.finalizeAndDownload(`nexora-canvas-${canvas.title}`, onProgress);
}

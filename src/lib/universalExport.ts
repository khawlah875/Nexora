import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import PptxGenJS from 'pptxgenjs';
import type {
  ExportFormat,
  ExportHistoryRecord,
  ExportProgressState,
  PresentationDeck,
} from '../types/platform';
import { auth } from './firebase';
import { cacheExportBlob } from './exportBlobStore';
import { formatByteSize, type ExportFileEntry } from './exportService';
import { createExportRecord } from './firestoreService';

export interface UniversalExportPayload {
  projectId?: string;
  projectTitle: string;
  projectType?: string;
  summary?: string;
  previewHtml?: string;
  svgMarkup?: string;
  files: ExportFileEntry[];
  deck?: PresentationDeck;
}

export interface GeneratedExportArtifact {
  blob: Blob;
  filename: string;
  mimeType: string;
  byteSize: number;
  fileCount: number;
  note?: string;
}

export function slugifyExportName(value: string, fallback = 'nexora-export'): string {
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
  if (parts.length === 0 || parts.some((seg) => seg === '..')) return null;
  return parts.join('/');
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<\/(h[1-6]|p|li|div|section|tr|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanPdfText(value: string): string {
  return value.replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, ' ').replace(/\t/g, '  ');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function triggerDownloadFromBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1800);
}

function buildCombinedHtml(payload: UniversalExportPayload): string {
  if (payload.previewHtml && /<html/i.test(payload.previewHtml)) {
    return payload.previewHtml;
  }
  const htmlFile = payload.files.find((f) => f.path.toLowerCase().endsWith('.html'));
  let doc =
    htmlFile?.content ??
    `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${escapeXml(payload.projectTitle)}</title>\n</head>\n<body>\n  <main style="max-width:860px;margin:48px auto;font-family:system-ui,sans-serif;padding:0 24px;color:#0b1220;">\n    <h1>${escapeXml(payload.projectTitle)}</h1>\n    <p>${escapeXml(payload.summary || 'Exported from NEXORA.')}</p>\n    ${payload.files
      .map(
        (f) =>
          `<section><h2>${escapeXml(f.path)}</h2><pre style="background:#f6f8fc;padding:16px;border-radius:8px;overflow:auto;">${escapeXml(f.content)}</pre></section>`
      )
      .join('\n')}\n  </main>\n</body>\n</html>`;

  const css = payload.files
    .filter((f) => f.path.toLowerCase().endsWith('.css'))
    .map((f) => f.content)
    .join('\n\n');
  const js = payload.files
    .filter((f) => f.path.toLowerCase().endsWith('.js') && !f.path.toLowerCase().endsWith('.jsx'))
    .map((f) => f.content)
    .join('\n\n');

  if (css && !doc.includes(css)) {
    doc = doc.includes('</head>')
      ? doc.replace('</head>', `<style>\n${css}\n</style>\n</head>`)
      : `<style>\n${css}\n</style>\n${doc}`;
  }
  if (js && !doc.includes(js)) {
    doc = doc.includes('</body>')
      ? doc.replace('</body>', `<script>\n${js}\n<\/script>\n</body>`)
      : `${doc}\n<script>\n${js}\n<\/script>`;
  }
  return doc;
}

function buildPlainText(payload: UniversalExportPayload): string {
  const parts: string[] = [
    payload.projectTitle,
    '='.repeat(Math.min(60, Math.max(12, payload.projectTitle.length))),
    `Type: ${(payload.projectType || 'project').toUpperCase()}`,
    `Exported: ${new Date().toISOString()}`,
    '',
  ];
  if (payload.summary) {
    parts.push('OVERVIEW', '--------', payload.summary, '');
  }
  if (payload.deck) {
    parts.push(`PRESENTATION SLIDES (${payload.deck.slides.length})`, '-------------------');
    payload.deck.slides.forEach((s, idx) => {
      parts.push(`\nSlide ${idx + 1}: ${s.title}`);
      if (s.subtitle) parts.push(`  ${s.subtitle}`);
      s.bullets.forEach((b) => parts.push(`  - ${b}`));
      if (s.speakerNotes) parts.push(`  Notes: ${s.speakerNotes}`);
    });
    parts.push('');
  }
  if (payload.files.length > 0) {
    payload.files.forEach((f) => {
      parts.push(`\nFILE: ${f.path}`, '-'.repeat(Math.min(60, f.path.length + 6)), f.content, '');
    });
  } else if (payload.previewHtml) {
    parts.push('CONTENT', '-------', stripHtmlToText(payload.previewHtml));
  }
  return parts.join('\n').trim() + '\n';
}

function buildReactComponentSource(payload: UniversalExportPayload): string {
  const compName =
    payload.projectTitle
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('')
      .replace(/^[0-9]+/, '') || 'NexoraProject';

  const existingReact = payload.files.find((f) => /\.(tsx|jsx)$/i.test(f.path));
  if (existingReact) return existingReact.content;

  const htmlSource = buildCombinedHtml(payload);
  const bodyMatch = htmlSource.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const innerHtml = bodyMatch ? bodyMatch[1] : htmlSource;
  const escaped = JSON.stringify(innerHtml);

  return `import React from 'react';

/**
 * Generated by NEXORA Universal Export
 * Project: ${payload.projectTitle}
 * Type: ${(payload.projectType || 'project').toUpperCase()}
 * Note: For full interactive multi-file source code, export as ZIP.
 */
export default function ${compName}() {
  const markup = ${escaped};
  return (
    <div
      className="nexora-exported-root"
      style={{ width: '100%', minHeight: '100vh' }}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
`;
}

function buildProjectSvg(payload: UniversalExportPayload): string {
  if (payload.svgMarkup && /<svg\b/i.test(payload.svgMarkup)) {
    return payload.svgMarkup
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  const existingSvg = payload.files.find((f) => f.path.toLowerCase().endsWith('.svg'));
  if (existingSvg && /<svg\b/i.test(existingSvg.content)) {
    return existingSvg.content;
  }

  const title = escapeXml(payload.projectTitle.slice(0, 42));
  const subtitle = escapeXml(
    (payload.summary || `${(payload.projectType || 'Project').toUpperCase()} · NEXORA`).slice(0, 78)
  );
  const fileCount = payload.files.length;
  const lines = payload.files.slice(0, 4).map((f) => escapeXml(f.path.slice(0, 44)));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="nexoraBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0B1220"/>
      <stop offset="100%" stop-color="#1E3A8A"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#nexoraBg)"/>
  <rect x="0" y="0" width="1200" height="8" fill="#2563EB"/>
  <circle cx="1080" cy="140" r="190" fill="#2563EB" opacity="0.22"/>
  <circle cx="100" cy="560" r="160" fill="#60A5FA" opacity="0.1"/>
  <text x="72" y="110" fill="#60A5FA" font-family="Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="3">NEXORA</text>
  <text x="72" y="210" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="54" font-weight="700">${title}</text>
  <text x="72" y="268" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="24">${subtitle}</text>
  <rect x="72" y="325" width="1056" height="210" rx="16" fill="#111B2E" stroke="#334155" stroke-width="2"/>
  <text x="104" y="370" fill="#93C5FD" font-family="monospace" font-size="18">${escapeXml((payload.projectType || 'PROJECT').toUpperCase())} · ${fileCount} FILE${fileCount === 1 ? '' : 'S'}</text>
  ${lines
    .map(
      (line, idx) =>
        `<text x="104" y="${418 + idx * 30}" fill="#E2E8F0" font-family="monospace" font-size="18">• ${line}</text>`
    )
    .join('\n  ')}
  <text x="72" y="585" fill="#94A3B8" font-family="Arial, sans-serif" font-size="16">Generated by NEXORA · ${escapeXml(new Date().toLocaleDateString())}</text>
</svg>`;
}

async function rasterizeSvgToBlob(
  svgMarkup: string,
  mimeType: 'image/png' | 'image/jpeg',
  width = 1200,
  height = 630
): Promise<Blob> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('Raster image export requires a browser canvas.');
  }
  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not render image preview to canvas.'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    if (mimeType === 'image/jpeg') {
      ctx.fillStyle = '#0B1220';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mimeType, mimeType === 'image/jpeg' ? 0.92 : 1)
    );
    if (!blob || blob.size === 0) throw new Error('Failed to encode raster image.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function buildDocxBlob(payload: UniversalExportPayload): Promise<Blob> {
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      children: [
        new TextRun({ text: 'NEXORA', bold: true, color: '2563EB', size: 20 }),
      ],
      spacing: { after: 80 },
    }),
    new Paragraph({
      text: payload.projectTitle,
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Type: ${(payload.projectType || 'project').toUpperCase()}  ·  Files: ${payload.files.length}  ·  Exported: ${new Date().toLocaleDateString()}`,
          color: '475569',
          size: 20,
        }),
      ],
      spacing: { after: 240 },
    }),
  ];

  // Metadata summary table
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              },
              children: [new Paragraph({ children: [new TextRun({ text: 'Project Name', bold: true, size: 20 })] })],
            }),
            new TableCell({
              borders: {
                top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
                right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
              },
              children: [new Paragraph({ children: [new TextRun({ text: payload.projectTitle, size: 20 })] })],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: 'Project Type', bold: true, size: 20 })] })],
            }),
            new TableCell({
              children: [
                new Paragraph({
                  children: [new TextRun({ text: (payload.projectType || 'project').toUpperCase(), size: 20 })],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  if (payload.summary) {
    children.push(
      new Paragraph({ text: 'Overview', heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 100 } }),
      new Paragraph({ text: payload.summary, spacing: { after: 160 } })
    );
  }

  if (payload.deck) {
    children.push(
      new Paragraph({
        text: `Presentation Outline (${payload.deck.slides.length} slides)`,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 260, after: 100 },
      })
    );
    payload.deck.slides.forEach((s, i) => {
      children.push(
        new Paragraph({
          text: `${i + 1}. ${s.title}`,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 160, after: 60 },
        })
      );
      if (s.subtitle) children.push(new Paragraph({ text: s.subtitle, spacing: { after: 60 } }));
      s.bullets.forEach((b) =>
        children.push(new Paragraph({ text: b, bullet: { level: 0 }, spacing: { after: 40 } }))
      );
    });
  }

  if (payload.files.length > 0) {
    children.push(
      new Paragraph({
        text: 'Project Contents & Files',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 260, after: 100 },
      })
    );
    payload.files.slice(0, 10).forEach((f) => {
      children.push(
        new Paragraph({
          text: f.path,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 180, after: 60 },
        })
      );
      const lines = f.content.replace(/\r\n/g, '\n').split('\n').slice(0, 120);
      lines.forEach((line) => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: line || ' ',
                font: /\.(md|txt)$/i.test(f.path) ? 'Calibri' : 'Courier New',
                size: /\.(md|txt)$/i.test(f.path) ? 20 : 16,
              }),
            ],
            spacing: { after: 20 },
          })
        );
      });
    });
  } else if (payload.previewHtml) {
    children.push(
      new Paragraph({ text: 'Document Content', heading: HeadingLevel.HEADING_1, spacing: { before: 260, after: 100 } })
    );
    stripHtmlToText(payload.previewHtml)
      .split(/\n+/)
      .slice(0, 200)
      .forEach((p) => children.push(new Paragraph({ text: p, spacing: { after: 80 } })));
  }

  children.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: 'Generated by NEXORA · Not an executable app package', italics: true, color: '64748B', size: 16 })],
      spacing: { before: 360 },
    })
  );

  const doc = new Document({
    creator: 'NEXORA',
    title: payload.projectTitle,
    description: payload.summary || 'Exported from NEXORA',
    sections: [{ children }],
  });

  return Packer.toBlob(doc);
}

async function buildPptxBlob(payload: UniversalExportPayload): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = payload.projectTitle;
  pptx.author = 'NEXORA';

  const slidesData = payload.deck?.slides ?? [
    {
      id: 'cover',
      layout: 'title' as const,
      title: payload.projectTitle,
      subtitle: payload.summary || `${(payload.projectType || 'project').toUpperCase()} overview`,
      bullets: [`${payload.files.length} files included`, new Date().toLocaleDateString()],
    },
    {
      id: 'files',
      layout: 'bullets' as const,
      title: 'Project Structure & Contents',
      subtitle: 'Files included in this workspace',
      bullets:
        payload.files.length > 0
          ? payload.files.slice(0, 8).map((f) => `${f.path} (${f.language || 'file'})`)
          : ['Exported directly from NEXORA workspace'],
    },
    {
      id: 'notes',
      layout: 'closing' as const,
      title: 'Next Steps',
      subtitle: 'Export source code as ZIP for runnable development files.',
      bullets: [
        'Use Coding Workspace or Visual Builder to keep iterating',
        'Save versions before major edits to allow instant rollback',
      ],
    },
  ];

  slidesData.forEach((s, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: idx === 0 ? '0B1220' : 'FFFFFF' };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.14,
      fill: { color: '2563EB' },
      line: { type: 'none' },
    });
    slide.addText(s.title, {
      x: 0.65,
      y: idx === 0 ? 1.8 : 0.5,
      w: 8.7,
      h: 1.0,
      fontSize: idx === 0 ? 32 : 24,
      bold: true,
      color: idx === 0 ? 'FFFFFF' : '0B1220',
    });
    if (s.subtitle) {
      slide.addText(s.subtitle, {
        x: 0.65,
        y: idx === 0 ? 2.95 : 1.15,
        w: 8.7,
        h: 0.6,
        fontSize: idx === 0 ? 16 : 13,
        color: idx === 0 ? 'CBD5E1' : '475569',
      });
    }
    if (s.bullets.length > 0) {
      slide.addText(
        s.bullets.map((b) => ({ text: `${b}\n`, options: { bullet: true } })),
        {
          x: 0.65,
          y: idx === 0 ? 4.2 : 1.9,
          w: 8.7,
          h: idx === 0 ? 0.9 : 3.0,
          fontSize: idx === 0 ? 12 : 14,
          color: idx === 0 ? '93C5FD' : '1E293B',
          valign: 'top',
        }
      );
    }
    slide.addText(`${payload.projectTitle} · ${idx + 1} / ${slidesData.length}`, {
      x: 0.65,
      y: 5.15,
      w: 8.7,
      h: 0.3,
      fontSize: 9,
      color: idx === 0 ? '94A3B8' : '64748B',
      align: 'right',
    });
  });

  const out = await pptx.write({ outputType: 'blob' });
  if (out instanceof Blob) return out;
  return new Blob([out as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

async function buildProfessionalPdfBlob(payload: UniversalExportPayload): Promise<{
  blob: Blob;
  pageCount: number;
  note: string;
}> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const m = 15;
  const cw = w - m * 2;
  const isRunnableType = ['web', 'app', 'code', 'game', 'mobile'].includes(
    (payload.projectType || '').toLowerCase()
  );

  // Header
  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, w, 30, 'F');
  doc.setFillColor(37, 99, 235);
  doc.rect(0, 30, w, 2, 'F');
  doc.setTextColor(96, 165, 250);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('NEXORA PROJECT REPORT', m, 10);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.text(doc.splitTextToSize(cleanPdfText(payload.projectTitle), cw)[0] ?? 'NEXORA', m, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(
    cleanPdfText(
      `Type: ${(payload.projectType || 'project').toUpperCase()}  ·  Files: ${payload.files.length}  ·  ${new Date().toLocaleString()}`
    ),
    m,
    26.5
  );

  let y = 40;
  const ensure = (need: number) => {
    if (y + need > h - 16) {
      doc.addPage();
      y = 18;
    }
  };

  if (isRunnableType) {
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(191, 219, 254);
    const msgLines = doc.splitTextToSize(
      'Documentation Notice: This PDF provides project documentation, architecture overview, and source excerpts for review. It is NOT a runnable application. Export as ZIP to download complete executable source code.',
      cw - 8
    );
    const boxH = Math.max(14, msgLines.length * 4.5 + 6);
    doc.roundedRect(m, y, cw, boxH, 2, 2, 'FD');
    doc.setTextColor(30, 58, 138);
    doc.setFontSize(8.5);
    doc.text(msgLines, m + 4, y + 5.5);
    y += boxH + 6;
  }

  // Embed visual snapshot card when browser canvas is available
  if (typeof document !== 'undefined') {
    try {
      const svg = buildProjectSvg(payload);
      const pngBlob = await rasterizeSvgToBlob(svg, 'image/png', 1000, 520);
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.readAsDataURL(pngBlob);
      });
      ensure(64);
      doc.addImage(dataUrl, 'PNG', m, y, cw, cw * 0.42);
      y += cw * 0.42 + 7;
    } catch {
      // Skip embedded visual gracefully if rasterizer is unavailable
    }
  }

  if (payload.summary) {
    ensure(16);
    doc.setTextColor(11, 18, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Project Overview', m, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    for (const line of doc.splitTextToSize(cleanPdfText(payload.summary), cw)) {
      ensure(5);
      doc.text(line, m, y);
      y += 4.6;
    }
    y += 4;
  }

  if (payload.files.length > 0) {
    ensure(14);
    doc.setTextColor(11, 18, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`Project Files (${payload.files.length})`, m, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    payload.files.forEach((f) => {
      ensure(5);
      doc.text(cleanPdfText(`• ${f.path} (${f.content.length.toLocaleString()} chars)`), m + 2, y);
      y += 4.4;
    });
    y += 4;

    for (const file of payload.files.slice(0, 6)) {
      ensure(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(37, 99, 235);
      doc.text(cleanPdfText(file.path), m, y);
      y += 5;
      doc.setFont('courier', 'normal');
      doc.setFontSize(7.2);
      const lines = cleanPdfText(file.content).replace(/\r\n/g, '\n').split('\n').slice(0, 120);
      for (const rawLine of lines) {
        const segs = doc.splitTextToSize(rawLine || ' ', cw - 4);
        for (const seg of segs) {
          ensure(4);
          doc.setFillColor(246, 248, 252);
          doc.rect(m, y - 2.8, cw, 3.6, 'F');
          doc.setTextColor(30, 41, 59);
          doc.text(seg, m + 1.5, y);
          y += 3.4;
        }
      }
      y += 3;
    }
  } else if (payload.previewHtml) {
    ensure(12);
    doc.setTextColor(11, 18, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Content', m, y);
    y += 6;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    for (const line of doc.splitTextToSize(cleanPdfText(stripHtmlToText(payload.previewHtml)), cw)) {
      ensure(5);
      doc.text(line, m, y);
      y += 4.5;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generated by NEXORA · ${new Date().toLocaleDateString()}`, m, h - 8);
    doc.text(`Page ${p} of ${totalPages}`, w - m - 18, h - 8);
  }

  const blob = doc.output('blob');
  return {
    blob,
    pageCount: totalPages,
    note: isRunnableType
      ? 'Documentation PDF (not a runnable app — export ZIP for source code).'
      : 'Formatted PDF document.',
  };
}

/**
 * Generates a real binary artifact for any of the 13 supported export formats.
 * Never returns an empty or fake placeholder file.
 */
export async function generateExportArtifact(
  format: ExportFormat,
  payload: UniversalExportPayload,
  onProgress?: (state: ExportProgressState) => void
): Promise<GeneratedExportArtifact> {
  const stem = slugifyExportName(payload.projectTitle, 'nexora-project');
  onProgress?.({ phase: 'preparing', percent: 15, message: `Preparing ${format.toUpperCase()} export...`, format });

  if (format === 'zip') {
    const zip = new JSZip();
    const seen = new Set<string>();
    const sourceFiles =
      payload.files.length > 0
        ? payload.files
        : payload.previewHtml
          ? [{ path: 'index.html', language: 'html', content: payload.previewHtml }]
          : [];

    if (sourceFiles.length === 0) {
      throw new Error('No files or preview content found to archive into ZIP.');
    }

    let count = 0;
    for (const f of sourceFiles) {
      const safe = sanitizeZipPath(f.path);
      if (!safe) continue;
      let finalPath = safe;
      let n = 2;
      while (seen.has(finalPath)) {
        const dot = safe.lastIndexOf('.');
        finalPath = dot > -1 ? `${safe.slice(0, dot)}-${n}${safe.slice(dot)}` : `${safe}-${n}`;
        n += 1;
      }
      seen.add(finalPath);
      zip.file(finalPath, f.content ?? '');
      count += 1;
    }

    if (!seen.has('README.md')) {
      zip.file(
        'README.md',
        `# ${payload.projectTitle}\n\nType: ${(payload.projectType || 'project').toUpperCase()}\n\n${payload.summary || 'Exported from NEXORA.'}\n`
      );
      count += 1;
    }

    const blob = await zip.generateAsync(
      { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
      (meta) => {
        onProgress?.({
          phase: 'compressing',
          percent: Math.min(96, Math.max(20, Math.round(meta.percent))),
          message: meta.currentFile ? `Packing ${meta.currentFile}...` : 'Compressing ZIP...',
          format,
        });
      }
    );
    return {
      blob,
      filename: `${stem}.zip`,
      mimeType: 'application/zip',
      byteSize: blob.size,
      fileCount: count,
      note: `${count} files archived with folder structure`,
    };
  }

  if (format === 'pdf') {
    onProgress?.({ phase: 'compressing', percent: 55, message: 'Rendering PDF pages...', format });
    const res = await buildProfessionalPdfBlob(payload);
    return {
      blob: res.blob,
      filename: `${stem}.pdf`,
      mimeType: 'application/pdf',
      byteSize: res.blob.size,
      fileCount: res.pageCount,
      note: res.note,
    };
  }

  if (format === 'pptx') {
    onProgress?.({ phase: 'compressing', percent: 55, message: 'Building PPTX slides...', format });
    const blob = await buildPptxBlob(payload);
    return {
      blob,
      filename: `${stem}.pptx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      byteSize: blob.size,
      fileCount: payload.deck?.slides.length ?? 3,
      note: 'Editable PowerPoint deck (.pptx)',
    };
  }

  if (format === 'docx') {
    onProgress?.({ phase: 'compressing', percent: 55, message: 'Building DOCX document...', format });
    const blob = await buildDocxBlob(payload);
    return {
      blob,
      filename: `${stem}.docx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      byteSize: blob.size,
      fileCount: 1,
      note: 'Editable Microsoft Word document (.docx)',
    };
  }

  if (format === 'txt') {
    const content = buildPlainText(payload);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    return {
      blob,
      filename: `${stem}.txt`,
      mimeType: 'text/plain',
      byteSize: blob.size,
      fileCount: 1,
      note: 'Plain text export',
    };
  }

  if (format === 'html') {
    const content = buildCombinedHtml(payload);
    const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
    return {
      blob,
      filename: `${stem}.html`,
      mimeType: 'text/html',
      byteSize: blob.size,
      fileCount: 1,
      note: 'Standalone HTML file',
    };
  }

  if (format === 'css') {
    const cssFiles = payload.files.filter((f) => f.path.toLowerCase().endsWith('.css'));
    const content =
      cssFiles.length > 0
        ? cssFiles.map((f) => `/* ${f.path} */\n${f.content}`).join('\n\n')
        : `/* ${payload.projectTitle} — no dedicated CSS file found; starter styles below */\nbody { margin: 0; font-family: system-ui, sans-serif; color: #0b1220; background: #ffffff; }\n`;
    const blob = new Blob([content], { type: 'text/css;charset=utf-8' });
    return {
      blob,
      filename: `${stem}.css`,
      mimeType: 'text/css',
      byteSize: blob.size,
      fileCount: Math.max(1, cssFiles.length),
      note: cssFiles.length > 0 ? `${cssFiles.length} stylesheet(s) combined` : 'Starter stylesheet exported',
    };
  }

  if (format === 'js') {
    const jsFiles = payload.files.filter((f) => /\.(js|mjs)$/i.test(f.path));
    const content =
      jsFiles.length > 0
        ? jsFiles.map((f) => `// ${f.path}\n${f.content}`).join('\n\n')
        : `// ${payload.projectTitle} — no standalone JS file found\nconsole.log(${JSON.stringify(payload.projectTitle)});\n`;
    const blob = new Blob([content], { type: 'application/javascript;charset=utf-8' });
    return {
      blob,
      filename: `${stem}.js`,
      mimeType: 'application/javascript',
      byteSize: blob.size,
      fileCount: Math.max(1, jsFiles.length),
      note: jsFiles.length > 0 ? `${jsFiles.length} script(s) combined` : 'Starter script exported',
    };
  }

  if (format === 'react') {
    const content = buildReactComponentSource(payload);
    const blob = new Blob([content], { type: 'text/javascript;charset=utf-8' });
    return {
      blob,
      filename: `${stem}.jsx`,
      mimeType: 'text/javascript',
      byteSize: blob.size,
      fileCount: 1,
      note: 'React component (.jsx)',
    };
  }

  if (format === 'json') {
    const jsonPayload = {
      exportedBy: 'NEXORA',
      exportedAt: new Date().toISOString(),
      project: {
        id: payload.projectId,
        title: payload.projectTitle,
        type: payload.projectType || 'project',
        summary: payload.summary || '',
      },
      files: payload.files,
      ...(payload.deck ? { deck: payload.deck } : {}),
    };
    const blob = new Blob([JSON.stringify(jsonPayload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    return {
      blob,
      filename: `${stem}.json`,
      mimeType: 'application/json',
      byteSize: blob.size,
      fileCount: 1,
      note: 'Structured project JSON bundle',
    };
  }

  if (format === 'svg') {
    const svg = buildProjectSvg(payload);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    return {
      blob,
      filename: `${stem}.svg`,
      mimeType: 'image/svg+xml',
      byteSize: blob.size,
      fileCount: 1,
      note: payload.svgMarkup ? 'Vector asset SVG' : 'Generated project card SVG',
    };
  }

  if (format === 'png' || format === 'jpg') {
    onProgress?.({ phase: 'compressing', percent: 60, message: `Rendering ${format.toUpperCase()} image...`, format });
    const svg = buildProjectSvg(payload);
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const blob = await rasterizeSvgToBlob(svg, mime, 1200, 630);
    return {
      blob,
      filename: `${stem}.${format}`,
      mimeType: mime,
      byteSize: blob.size,
      fileCount: 1,
      note: `1200×630 ${format.toUpperCase()} preview image`,
    };
  }

  throw new Error(`Unsupported export format: ${format}`);
}

/**
 * Generates, downloads, caches in IndexedDB, and logs metadata to Firestore
 * Download Center (when signed in with a verified account).
 */
export async function executeUniversalExport(
  format: ExportFormat,
  payload: UniversalExportPayload,
  onProgress?: (state: ExportProgressState) => void
): Promise<{ artifact: GeneratedExportArtifact; record?: ExportHistoryRecord }> {
  const artifact = await generateExportArtifact(format, payload, onProgress);

  if (artifact.byteSize === 0) {
    throw new Error('Generated file was empty — export aborted.');
  }

  triggerDownloadFromBlob(artifact.blob, artifact.filename);

  let record: ExportHistoryRecord | undefined;
  const uid = auth.currentUser?.uid;
  const verified = auth.currentUser?.emailVerified === true;
  if (uid && verified) {
    try {
      record = await createExportRecord(uid, {
        filename: artifact.filename,
        format,
        mimeType: artifact.mimeType,
        byteSize: artifact.byteSize,
        projectTitle: payload.projectTitle,
        projectType: payload.projectType || 'project',
        projectId: payload.projectId,
        note: artifact.note,
      });
      if (record) {
        await cacheExportBlob(record.id, artifact.blob);
      }
    } catch {
      // Download already succeeded; never fail UX if metadata recording hiccups
    }
  } else {
    // Still cache locally using synthetic id? Only store metadata for signed-in users.
  }

  onProgress?.({
    phase: 'done',
    percent: 100,
    message: `Downloaded ${artifact.filename} (${formatByteSize(artifact.byteSize)})`,
    format,
    filename: artifact.filename,
    byteSize: artifact.byteSize,
    fileCount: artifact.fileCount,
  });

  return { artifact, record };
}

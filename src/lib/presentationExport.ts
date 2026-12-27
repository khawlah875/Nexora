import PptxGenJS from 'pptxgenjs';
import { jsPDF } from 'jspdf';
import type { PresentationDeck, PresentationThemeId } from '../types/platform';

export interface ThemePalette {
  name: string;
  bg: string;
  surface: string;
  primary: string;
  accent: string;
  text: string;
  muted: string;
  border: string;
}

export const PRESENTATION_THEMES: Record<PresentationThemeId, ThemePalette> = {
  'executive-navy': {
    name: 'Executive Navy',
    bg: '0B1220',
    surface: '132038',
    primary: '2563EB',
    accent: '60A5FA',
    text: 'FFFFFF',
    muted: 'CBD5E1',
    border: '1E3A5F',
  },
  'electric-blue': {
    name: 'Electric Blue',
    bg: 'FFFFFF',
    surface: 'EFF6FF',
    primary: '2563EB',
    accent: '1D4ED8',
    text: '0B1220',
    muted: '475569',
    border: 'BFDBFE',
  },
  'minimal-light': {
    name: 'Minimal Light',
    bg: 'FFFFFF',
    surface: 'F6F8FC',
    primary: '0B1220',
    accent: '2563EB',
    text: '0B1220',
    muted: '64748B',
    border: 'E2E8F2',
  },
  'slate-modern': {
    name: 'Slate Modern',
    bg: 'F8FAFC',
    surface: 'FFFFFF',
    primary: '0F172A',
    accent: '0EA5E9',
    text: '0F172A',
    muted: '475569',
    border: 'CBD5E1',
  },
};

function safeFilename(value: string, fallback: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || fallback
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export async function exportPresentationAsPptx(deck: PresentationDeck): Promise<string> {
  const theme = PRESENTATION_THEMES[deck.theme] ?? PRESENTATION_THEMES['electric-blue'];
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.title = deck.title;
  pptx.subject = deck.subtitle;
  pptx.author = 'NEXORA AI Presentation Maker';

  deck.slides.forEach((s, index) => {
    const slide = pptx.addSlide();
    slide.background = { color: theme.bg };

    // Top accent bar
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 10,
      h: 0.14,
      fill: { color: theme.primary },
      line: { type: 'none' },
    });

    if (s.layout === 'title' || index === 0) {
      slide.addText(s.title, {
        x: 0.7,
        y: 1.85,
        w: 8.6,
        h: 1.2,
        fontSize: 34,
        bold: true,
        color: theme.text,
        fontFace: 'Calibri',
      });
      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.7,
          y: 3.15,
          w: 7.8,
          h: 0.8,
          fontSize: 16,
          color: theme.muted,
          fontFace: 'Calibri',
        });
      }
      if (s.bullets.length > 0) {
        slide.addText(s.bullets.join('   ·   '), {
          x: 0.7,
          y: 4.5,
          w: 8.6,
          h: 0.5,
          fontSize: 12,
          color: theme.accent,
          fontFace: 'Calibri',
        });
      }
    } else {
      slide.addText(s.title, {
        x: 0.65,
        y: 0.45,
        w: 8.7,
        h: 0.65,
        fontSize: 24,
        bold: true,
        color: theme.text,
        fontFace: 'Calibri',
      });

      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.65,
          y: 1.05,
          w: 8.7,
          h: 0.35,
          fontSize: 12,
          color: theme.muted,
          fontFace: 'Calibri',
        });
      }

      if (s.layout === 'metrics' && s.metrics && s.metrics.length > 0) {
        const count = Math.min(4, s.metrics.length);
        const cardW = (8.7 - (count - 1) * 0.25) / count;
        s.metrics.slice(0, count).forEach((m, mIdx) => {
          const x = 0.65 + mIdx * (cardW + 0.25);
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y: 1.6,
            w: cardW,
            h: 1.5,
            fill: { color: theme.surface },
            line: { color: theme.border, width: 1 },
          });
          slide.addText(m.value, {
            x: x + 0.15,
            y: 1.85,
            w: cardW - 0.3,
            h: 0.65,
            fontSize: 24,
            bold: true,
            color: theme.accent,
            align: 'center',
          });
          slide.addText(m.label, {
            x: x + 0.15,
            y: 2.55,
            w: cardW - 0.3,
            h: 0.4,
            fontSize: 11,
            color: theme.muted,
            align: 'center',
          });
        });

        if (s.bullets.length > 0) {
          slide.addText(
            s.bullets.map((b) => ({ text: `${b}\n`, options: { bullet: true } })),
            {
              x: 0.65,
              y: 3.4,
              w: 8.7,
              h: 1.7,
              fontSize: 14,
              color: theme.text,
              valign: 'top',
            }
          );
        }
      } else if (s.layout === 'process' && s.diagramSteps && s.diagramSteps.length > 0) {
        const count = Math.min(5, s.diagramSteps.length);
        const boxW = (8.7 - (count - 1) * 0.22) / count;
        s.diagramSteps.slice(0, count).forEach((step, idx) => {
          const x = 0.65 + idx * (boxW + 0.22);
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y: 1.8,
            w: boxW,
            h: 1.4,
            fill: { color: theme.surface },
            line: { color: theme.primary, width: 1.25 },
          });
          slide.addText(`${idx + 1}. ${step}`, {
            x: x + 0.12,
            y: 2.0,
            w: boxW - 0.24,
            h: 1.0,
            fontSize: 12,
            bold: true,
            color: theme.text,
            align: 'center',
            valign: 'middle',
          });
        });

        if (s.bullets.length > 0) {
          slide.addText(
            s.bullets.map((b) => ({ text: `${b}\n`, options: { bullet: true } })),
            {
              x: 0.65,
              y: 3.55,
              w: 8.7,
              h: 1.5,
              fontSize: 13.5,
              color: theme.muted,
              valign: 'top',
            }
          );
        }
      } else if (s.layout === 'two_column' && s.bullets.length >= 2) {
        const mid = Math.ceil(s.bullets.length / 2);
        const left = s.bullets.slice(0, mid);
        const right = s.bullets.slice(mid);
        slide.addText(
          left.map((b) => ({ text: `${b}\n`, options: { bullet: true } })),
          { x: 0.65, y: 1.65, w: 4.1, h: 3.3, fontSize: 14.5, color: theme.text, valign: 'top' }
        );
        slide.addText(
          right.map((b) => ({ text: `${b}\n`, options: { bullet: true } })),
          { x: 5.2, y: 1.65, w: 4.1, h: 3.3, fontSize: 14.5, color: theme.text, valign: 'top' }
        );
      } else {
        slide.addText(
          s.bullets.map((b) => ({ text: `${b}\n`, options: { bullet: true } })),
          {
            x: 0.65,
            y: 1.65,
            w: 8.7,
            h: 3.35,
            fontSize: 15.5,
            color: theme.text,
            valign: 'top',
            lineSpacingMultiple: 1.25,
          }
        );
      }
    }

    // Slide footer
    slide.addText(`${deck.title}  ·  ${index + 1} / ${deck.slides.length}`, {
      x: 0.65,
      y: 5.15,
      w: 8.7,
      h: 0.3,
      fontSize: 9,
      color: theme.muted,
      align: 'right',
    });

    if (s.speakerNotes) {
      slide.addNotes(s.speakerNotes);
    }
  });

  const filename = `${safeFilename(deck.title, 'nexora-presentation')}.pptx`;
  await pptx.writeFile({ fileName: filename });
  return filename;
}

export async function exportPresentationAsPdf(deck: PresentationDeck): Promise<string> {
  const theme = PRESENTATION_THEMES[deck.theme] ?? PRESENTATION_THEMES['electric-blue'];
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  const bgRgb = hexToRgb(theme.bg);
  const surfRgb = hexToRgb(theme.surface);
  const primRgb = hexToRgb(theme.primary);
  const accentRgb = hexToRgb(theme.accent);
  const textRgb = hexToRgb(theme.text);
  const mutedRgb = hexToRgb(theme.muted);
  const borderRgb = hexToRgb(theme.border);

  const clean = (t: string) => t.replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, ' ');

  deck.slides.forEach((s, idx) => {
    if (idx > 0) doc.addPage();

    doc.setFillColor(...bgRgb);
    doc.rect(0, 0, w, h, 'F');

    doc.setFillColor(...primRgb);
    doc.rect(0, 0, w, 4, 'F');

    if (s.layout === 'title' || idx === 0) {
      doc.setTextColor(...textRgb);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(30);
      const tLines = doc.splitTextToSize(clean(s.title), w - 40);
      doc.text(tLines, 20, 74);

      if (s.subtitle) {
        doc.setTextColor(...mutedRgb);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(14);
        const subLines = doc.splitTextToSize(clean(s.subtitle), w - 50);
        doc.text(subLines, 20, 74 + tLines.length * 14 + 6);
      }

      if (s.bullets.length > 0) {
        doc.setTextColor(...accentRgb);
        doc.setFontSize(11);
        doc.text(clean(s.bullets.join('  ·  ')).slice(0, 120), 20, h - 32);
      }
    } else {
      doc.setTextColor(...textRgb);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text(doc.splitTextToSize(clean(s.title), w - 36)[0] ?? '', 18, 26);

      let y = 36;
      if (s.subtitle) {
        doc.setTextColor(...mutedRgb);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(11);
        doc.text(clean(s.subtitle).slice(0, 130), 18, y);
        y += 10;
      }

      if (s.metrics && s.metrics.length > 0 && s.layout === 'metrics') {
        const count = Math.min(4, s.metrics.length);
        const cardW = (w - 36 - (count - 1) * 6) / count;
        s.metrics.slice(0, count).forEach((m, mi) => {
          const x = 18 + mi * (cardW + 6);
          doc.setFillColor(...surfRgb);
          doc.setDrawColor(...borderRgb);
          doc.roundedRect(x, y, cardW, 34, 3, 3, 'FD');
          doc.setTextColor(...accentRgb);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(20);
          doc.text(clean(m.value), x + cardW / 2, y + 16, { align: 'center' });
          doc.setTextColor(...mutedRgb);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.5);
          doc.text(clean(m.label), x + cardW / 2, y + 26, { align: 'center' });
        });
        y += 44;
      }

      if (s.diagramSteps && s.diagramSteps.length > 0 && s.layout === 'process') {
        const count = Math.min(5, s.diagramSteps.length);
        const boxW = (w - 36 - (count - 1) * 5) / count;
        s.diagramSteps.slice(0, count).forEach((step, si) => {
          const x = 18 + si * (boxW + 5);
          doc.setFillColor(...surfRgb);
          doc.setDrawColor(...primRgb);
          doc.roundedRect(x, y, boxW, 32, 3, 3, 'FD');
          doc.setTextColor(...textRgb);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          const sLines = doc.splitTextToSize(`${si + 1}. ${clean(step)}`, boxW - 6);
          doc.text(sLines, x + boxW / 2, y + 14, { align: 'center' });
        });
        y += 42;
      }

      doc.setTextColor(...textRgb);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(13);
      for (const bullet of s.bullets.slice(0, 7)) {
        const lines = doc.splitTextToSize(`• ${clean(bullet)}`, w - 40);
        doc.text(lines, 20, y);
        y += lines.length * 7 + 4;
        if (y > h - 24) break;
      }
    }

    doc.setTextColor(...mutedRgb);
    doc.setFontSize(9);
    doc.text(clean(`${deck.title}  ·  Slide ${idx + 1} of ${deck.slides.length}`), w - 18, h - 10, {
      align: 'right',
    });
  });

  const filename = `${safeFilename(deck.title, 'nexora-presentation')}.pdf`;
  doc.save(filename);
  return filename;
}

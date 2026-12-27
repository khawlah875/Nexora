import { jsPDF } from 'jspdf';
import { exportProjectZip } from './exportService';
import type { BrandIdentityRecord } from '../types/platform';

function escXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Strips script tags, event handlers, and unsafe URLs from generated SVG logos
 * so they remain safe static vector graphics.
 */
export function sanitizeSvgMarkup(raw: string): string {
  const cleaned = raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:xlink:)?href\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '');
  if (!/<svg\b/i.test(cleaned)) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect x="10" y="10" width="60" height="60" rx="16" fill="#2563EB"/><circle cx="40" cy="40" r="14" fill="#FFFFFF"/></svg>`;
  }
  return cleaned;
}

export function extractSvgInner(svgMarkup: string): string {
  const safe = sanitizeSvgMarkup(svgMarkup);
  const match = safe.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
  return match ? match[1] : safe;
}

export function buildSocialAvatarSvg(brand: BrandIdentityRecord): string {
  const logo = brand.logos.find((l) => l.id === brand.selectedLogoId) ?? brand.logos[0];
  const primary = brand.palette[0]?.hex || '#2563EB';
  const inner = logo ? extractSvgInner(logo.svgMarkup) : '<circle cx="40" cy="40" r="18" fill="#FFFFFF"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="96" fill="${escXml(primary)}" />
  <g transform="translate(116, 116) scale(3.5)">${inner}</g>
</svg>`;
}

export function buildSocialBannerSvg(brand: BrandIdentityRecord): string {
  const logo = brand.logos.find((l) => l.id === brand.selectedLogoId) ?? brand.logos[0];
  const primary = brand.palette[0]?.hex || '#2563EB';
  const dark = brand.palette[1]?.hex || '#0B1220';
  const accent = brand.palette[2]?.hex || '#60A5FA';
  const inner = logo ? extractSvgInner(logo.svgMarkup) : '<circle cx="40" cy="40" r="18" fill="#FFFFFF"/>';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${escXml(dark)}" />
      <stop offset="100%" stop-color="${escXml(primary)}" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)" />
  <circle cx="1060" cy="120" r="220" fill="${escXml(accent)}" opacity="0.16" />
  <circle cx="140" cy="560" r="190" fill="#FFFFFF" opacity="0.06" />
  <g transform="translate(96, 210) scale(2.1)">${inner}</g>
  <text x="305" y="290" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="68" font-weight="700">${escXml(brand.brandName)}</text>
  <text x="305" y="348" fill="#E2E8F0" font-family="Arial, sans-serif" font-size="28">${escXml(brand.tagline.slice(0, 62))}</text>
  <text x="96" y="555" fill="${escXml(accent)}" font-family="Arial, sans-serif" font-size="20" font-weight="600">${escXml(brand.industry.toUpperCase())}</text>
</svg>`;
}

export async function exportBrandPackageZip(brand: BrandIdentityRecord): Promise<void> {
  const cssVars = [
    `:root {`,
    ...brand.palette.map(
      (c, i) => `  --brand-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || `color-${i + 1}`}: ${c.hex};`
    ),
    `  --brand-font-display: "${brand.typography.displayFont}", sans-serif;`,
    `  --brand-font-body: "${brand.typography.bodyFont}", sans-serif;`,
    `  --brand-font-mono: "${brand.typography.monoFont}", monospace;`,
    `}`,
  ].join('\n');

  const guidelinesMd = [
    `# ${brand.brandName} — Brand Identity Guidelines`,
    ``,
    `**Industry:** ${brand.industry}`,
    `**Tagline:** ${brand.tagline}`,
    ``,
    `## Mission`,
    brand.mission,
    ``,
    `## Voice & Tone`,
    brand.voiceTone,
    ``,
    `## Color Palette`,
    ...brand.palette.map((c) => `- **${c.name}** (\`${c.hex}\`) — ${c.usage}`),
    ``,
    `## Typography`,
    `- Display: ${brand.typography.displayFont}`,
    `- Body: ${brand.typography.bodyFont}`,
    `- Mono: ${brand.typography.monoFont}`,
    `- Notes: ${brand.typography.notes}`,
    ``,
    `## Logo Usage Do's`,
    ...brand.dos.map((d) => `- ${d}`),
    ``,
    `## Logo Usage Don'ts`,
    ...brand.donts.map((d) => `- ${d}`),
    ``,
    `> Original geometric concepts created by NEXORA AI Brand Studio. Review trademark availability in your target jurisdiction before commercial registration.`,
  ].join('\n');

  const files = [
    ...brand.logos.map((logo, idx) => ({
      path: `logos/concept-${idx + 1}-${logo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`,
      content: sanitizeSvgMarkup(logo.svgMarkup),
    })),
    { path: 'social/avatar-512x512.svg', content: buildSocialAvatarSvg(brand) },
    { path: 'social/banner-1200x630.svg', content: buildSocialBannerSvg(brand) },
    { path: 'tokens/brand-tokens.css', content: cssVars },
    { path: 'tokens/brand-tokens.json', content: JSON.stringify(brand, null, 2) },
    { path: 'guidelines/brand-guidelines.md', content: guidelinesMd },
  ];

  await exportProjectZip(`${brand.brandName}-brand-kit`, files);
}

export async function exportBrandGuidelinesPdf(brand: BrandIdentityRecord): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const clean = (s: string) => s.replace(/[^\x09\x0A\x0D\x20-\x7E\u00A0-\u00FF]/g, ' ');

  doc.setFillColor(11, 18, 32);
  doc.rect(0, 0, w, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(clean(brand.brandName), 16, 17);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(clean(brand.tagline).slice(0, 90), 16, 26);

  let y = 46;
  doc.setTextColor(11, 18, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Mission & Positioning', 16, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const mLines = doc.splitTextToSize(clean(brand.mission), w - 32);
  doc.text(mLines, 16, y);
  y += mLines.length * 5 + 8;

  doc.setTextColor(11, 18, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Color Palette', 16, y);
  y += 8;
  brand.palette.slice(0, 6).forEach((c, idx) => {
    const x = 16 + (idx % 3) * 60;
    const rowY = y + Math.floor(idx / 3) * 24;
    const hex = c.hex.replace('#', '');
    const num = Number.parseInt(hex, 16) || 0;
    doc.setFillColor((num >> 16) & 255, (num >> 8) & 255, num & 255);
    doc.roundedRect(x, rowY, 54, 12, 2, 2, 'F');
    doc.setTextColor(11, 18, 32);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(clean(`${c.name} (${c.hex})`).slice(0, 26), x, rowY + 17);
  });
  y += Math.ceil(Math.min(6, brand.palette.length) / 3) * 24 + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Typography', 16, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(clean(`Display: ${brand.typography.displayFont}  ·  Body: ${brand.typography.bodyFont}  ·  Mono: ${brand.typography.monoFont}`), 16, y);
  y += 10;

  doc.setTextColor(11, 18, 32);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text("Logo Usage Do's", 16, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  brand.dos.slice(0, 5).forEach((item) => {
    doc.text(clean(`• ${item}`), 18, y);
    y += 5.5;
  });
  y += 4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text("Logo Usage Don'ts", 16, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  brand.donts.slice(0, 5).forEach((item) => {
    doc.text(clean(`• ${item}`), 18, y);
    y += 5.5;
  });

  doc.save(`${brand.brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'brand'}-guidelines.pdf`);
}

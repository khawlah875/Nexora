import type { BuilderBlock } from '../types/platform';

export function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function compileBlocksToHtml(siteTitle: string, blocks: BuilderBlock[]): string {
  const body = blocks
    .map((block) => {
      const bg =
        block.accentStyle === 'blue'
          ? 'background:#2563EB;color:#FFFFFF;'
          : block.accentStyle === 'ink'
            ? 'background:#0B1220;color:#FFFFFF;'
            : 'background:#FFFFFF;color:#0B1220;';
      const mutedColor =
        block.accentStyle === 'light' ? 'color:#475569;' : 'color:rgba(255,255,255,0.82);';
      const btnBg =
        block.accentStyle === 'blue'
          ? 'background:#FFFFFF;color:#1D4ED8;'
          : block.accentStyle === 'ink'
            ? 'background:#2563EB;color:#FFFFFF;'
            : 'background:#2563EB;color:#FFFFFF;';
      const borderTop = block.accentStyle === 'light' ? 'border-top:1px solid #E2E8F2;' : '';

      if (block.type === 'hero') {
        return `<section style="padding:88px 24px;text-align:center;${bg}">
          <div style="max-width:820px;margin:0 auto;">
            <h1 style="font-size:clamp(2.2rem,5vw,3.8rem);font-weight:700;letter-spacing:-0.03em;line-height:1.08;margin:0;">${escapeHtml(block.heading)}</h1>
            <p style="font-size:1.125rem;line-height:1.65;margin:20px auto 32px;max-width:600px;${mutedColor}">${escapeHtml(block.subheading)}</p>
            <a href="#cta" style="display:inline-block;padding:13px 28px;border-radius:8px;font-weight:600;text-decoration:none;${btnBg}">${escapeHtml(block.ctaLabel)}</a>
          </div>
        </section>`;
      }

      if (block.type === 'features') {
        const cards = block.items
          .map(
            (item) =>
              `<div style="padding:24px;border-radius:10px;border:1px solid ${
                block.accentStyle === 'light' ? '#E2E8F2' : 'rgba(255,255,255,0.18)'
              };background:${
                block.accentStyle === 'light' ? '#F6F8FC' : 'rgba(255,255,255,0.06)'
              };">
                <p style="margin:0;font-weight:600;font-size:1rem;">${escapeHtml(item)}</p>
              </div>`
          )
          .join('');
        return `<section style="padding:68px 24px;${bg}${borderTop}">
          <div style="max-width:1040px;margin:0 auto;">
            <h2 style="font-size:2rem;font-weight:600;letter-spacing:-0.02em;margin:0 0 12px;">${escapeHtml(block.heading)}</h2>
            <p style="margin:0 0 32px;max-width:600px;${mutedColor}">${escapeHtml(block.subheading)}</p>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;">${cards}</div>
          </div>
        </section>`;
      }

      if (block.type === 'stats') {
        const statItems = block.items
          .map((raw) => {
            const [val, label] = raw.split('|').map((s) => s.trim());
            return `<div style="padding:20px;border-left:1px solid ${
              block.accentStyle === 'light' ? '#E2E8F2' : 'rgba(255,255,255,0.2)'
            };">
              <div style="font-size:2rem;font-weight:700;font-variant-numeric:tabular-nums;">${escapeHtml(val || raw)}</div>
              <div style="font-size:0.9rem;margin-top:4px;${mutedColor}">${escapeHtml(label || '')}</div>
            </div>`;
          })
          .join('');
        return `<section style="padding:56px 24px;${bg}${borderTop}">
          <div style="max-width:1040px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:20px;">${statItems}</div>
        </section>`;
      }

      if (block.type === 'split') {
        return `<section style="padding:68px 24px;${bg}${borderTop}">
          <div style="max-width:1040px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:40px;align-items:center;">
            <div>
              <h2 style="font-size:2rem;font-weight:600;margin:0 0 14px;">${escapeHtml(block.heading)}</h2>
              <p style="line-height:1.65;margin:0 0 24px;${mutedColor}">${escapeHtml(block.subheading)}</p>
              <a href="#cta" style="display:inline-block;padding:11px 22px;border-radius:8px;font-weight:600;text-decoration:none;${btnBg}">${escapeHtml(block.ctaLabel)}</a>
            </div>
            <div style="padding:32px;border-radius:12px;border:1px solid ${
              block.accentStyle === 'light' ? '#E2E8F2' : 'rgba(255,255,255,0.18)'
            };background:${block.accentStyle === 'light' ? '#EFF6FF' : 'rgba(255,255,255,0.06)'};">
              ${block.items
                .map(
                  (line) =>
                    `<div style="padding:10px 0;border-bottom:1px solid ${
                      block.accentStyle === 'light' ? '#DBEAFE' : 'rgba(255,255,255,0.12)'
                    };font-size:0.95rem;">${escapeHtml(line)}</div>`
                )
                .join('')}
            </div>
          </div>
        </section>`;
      }

      if (block.type === 'cta') {
        return `<section id="cta" style="padding:72px 24px;text-align:center;${bg}${borderTop}">
          <div style="max-width:680px;margin:0 auto;">
            <h2 style="font-size:2.1rem;font-weight:700;margin:0;">${escapeHtml(block.heading)}</h2>
            <p style="margin:14px auto 28px;line-height:1.65;${mutedColor}">${escapeHtml(block.subheading)}</p>
            <a href="#" style="display:inline-block;padding:13px 28px;border-radius:8px;font-weight:600;text-decoration:none;${btnBg}">${escapeHtml(block.ctaLabel)}</a>
          </div>
        </section>`;
      }

      return `<footer style="padding:32px 24px;text-align:center;font-size:0.875rem;${bg}${borderTop}">
        <div style="max-width:1040px;margin:0 auto;${mutedColor}">${escapeHtml(block.heading)} — ${escapeHtml(block.subheading)}</div>
      </footer>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(siteTitle)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; line-height: 1.5; }
  </style>
</head>
<body>
${body}
</body>
</html>`;
}

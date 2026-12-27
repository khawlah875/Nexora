import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  FileText,
  FolderArchive,
  FolderOpen,
  Loader2,
  Palette,
  Save,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ExportButtonGroup } from '../components/ExportButtonGroup';
import { useAuth } from '../context/AuthContext';
import {
  buildSocialAvatarSvg,
  buildSocialBannerSvg,
  exportBrandGuidelinesPdf,
  exportBrandPackageZip,
  sanitizeSvgMarkup,
} from '../lib/brandExport';
import { generateBrandIdentity } from '../lib/platformApi';
import { brandStorage } from '../lib/studioStorage';
import type { BrandIdentityRecord } from '../types/platform';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function downloadSvg(filename: string, svgMarkup: string) {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toSafeSvgDataUri(raw: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(sanitizeSvgMarkup(raw))}`;
}

export function BrandStudioPage() {
  const { user } = useAuth();
  const ownerId = user?.uid || 'guest';

  const [savedBrands, setSavedBrands] = useState<BrandIdentityRecord[]>(() =>
    brandStorage.list(ownerId)
  );
  const [brand, setBrand] = useState<BrandIdentityRecord | null>(null);

  // Inputs
  const [brandName, setBrandName] = useState('');
  const [industry, setIndustry] = useState('');
  const [audience, setAudience] = useState('');
  const [tone, setTone] = useState('Modern, confident, approachable');
  const [styleHint, setStyleHint] = useState('Clean abstract geometric mark');

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<'zip' | 'pdf' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const selectedLogo = useMemo(() => {
    if (!brand) return null;
    return brand.logos.find((l) => l.id === brand.selectedLogoId) ?? brand.logos[0] ?? null;
  }, [brand]);

  const avatarSvg = useMemo(() => (brand ? buildSocialAvatarSvg(brand) : ''), [brand]);
  const bannerSvg = useMemo(() => (brand ? buildSocialBannerSvg(brand) : ''), [brand]);

  const handleGenerate = async () => {
    if (!brandName.trim() || !industry.trim()) {
      setError('Enter both a brand name and industry to generate an identity.');
      return;
    }
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await generateBrandIdentity({
        brandName: brandName.trim(),
        industry: industry.trim(),
        audience: audience.trim() || 'Modern digital customers',
        tone: tone.trim(),
        styleHint: styleHint.trim(),
      });
      const now = new Date().toISOString();
      const next: BrandIdentityRecord = {
        ...res,
        id: makeId('brand'),
        ownerId,
        selectedLogoId: res.logos[0]?.id || '',
        logoLayout: 'horizontal',
        logoScale: 1,
        createdAt: now,
        updatedAt: now,
      };
      setBrand(next);
      setSavedBrands(brandStorage.save(next));
      setNotice(`Generated 3 original logo concepts and full identity kit for "${next.brandName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Brand generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (!brand) return;
    setSavedBrands(brandStorage.save(brand));
    setNotice('Brand kit saved locally.');
  };

  const handleExport = async (format: 'zip' | 'pdf') => {
    if (!brand) return;
    setExporting(format);
    setError('');
    try {
      if (format === 'zip') {
        await exportBrandPackageZip(brand);
        setNotice('Downloaded brand package ZIP.');
      } else {
        await exportBrandGuidelinesPdf(brand);
        setNotice('Downloaded brand guidelines PDF.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5 animate-nexora-in">
      {/* Generator Panel */}
      <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <Palette className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="font-display text-[17px] font-semibold text-[#0B1220]">
                NEXORA AI Brand Studio
              </h2>
              <p className="text-[12.5px] text-[#64748B]">
                Original geometric SVG logo concepts, color palettes, typography, guidelines & social assets
              </p>
            </div>
          </div>

          {brand && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Save</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('pdf')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F6F8FC] text-[12px] font-medium disabled:opacity-60 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Guidelines PDF</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('zip')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[12px] font-semibold disabled:opacity-60 cursor-pointer"
              >
                <FolderArchive className="w-3.5 h-3.5" />
                <span>{exporting === 'zip' ? 'Packing...' : 'Export Brand Kit ZIP'}</span>
              </button>
              <ExportButtonGroup
                compact
                projectTitle={`${brand.brandName} Brand Kit`}
                projectType="design"
                summary={brand.mission || brand.tagline}
                svgMarkup={
                  brand.logos.find((l) => l.id === brand.selectedLogoId)?.svgMarkup ??
                  brand.logos[0]?.svgMarkup
                }
                files={[
                  {
                    path: 'brand-identity.json',
                    language: 'json',
                    content: JSON.stringify(brand, null, 2),
                  },
                  ...brand.logos.map((logo, idx) => ({
                    path: `logos/logo-${idx + 1}.svg`,
                    language: 'svg',
                    content: sanitizeSvgMarkup(logo.svgMarkup),
                  })),
                ]}
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3">
          <input
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Brand name (e.g. HelioGrid)"
            className="lg:col-span-3 rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
          />
          <input
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder="Industry (e.g. Clean Energy SaaS)"
            className="lg:col-span-3 rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
          />
          <input
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            placeholder="Target audience"
            className="lg:col-span-2 rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
          />
          <input
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            placeholder="Voice & tone"
            className="lg:col-span-2 rounded-lg border border-[#CBD5E1] px-3 py-2 text-[13px]"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate()}
            className="lg:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'Designing...' : 'Generate Brand'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <input
            value={styleHint}
            onChange={(e) => setStyleHint(e.target.value)}
            placeholder="Visual style direction (e.g. Minimal geometric prism)"
            className="flex-1 min-w-[220px] rounded-md border border-[#E2E8F2] bg-[#F6F8FC] px-3 py-1.5 text-[12px]"
          />
          {savedBrands.length > 0 && (
            <div className="flex items-center gap-2">
              <FolderOpen className="w-3.5 h-3.5 text-[#64748B]" />
              <select
                value={brand?.id || ''}
                onChange={(e) => {
                  const found = savedBrands.find((b) => b.id === e.target.value);
                  if (found) setBrand(found);
                }}
                className="rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-[12px]"
              >
                <option value="">Open saved brand ({savedBrands.length})</option>
                {savedBrands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.brandName}
                  </option>
                ))}
              </select>
              {brand && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedBrands(brandStorage.remove(ownerId, brand.id));
                    setBrand(null);
                  }}
                  className="p-1 text-[#94A3B8] hover:text-red-600 cursor-pointer"
                  title="Delete saved brand"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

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
      </div>

      {!brand && !loading && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center space-y-2">
          <Palette className="w-8 h-8 text-[#2563EB] mx-auto opacity-80" />
          <h3 className="font-display text-[17px] font-semibold text-[#0B1220]">
            Design a complete brand identity
          </h3>
          <p className="text-[13.5px] text-[#64748B] max-w-[500px] mx-auto">
            Generate 3 original geometric SVG logos, editable color palettes, font pairings, voice
            guidelines, and ready-to-download social avatars and banners.
          </p>
        </div>
      )}

      {loading && (
        <div className="bg-white border border-[#E2E8F2] rounded-xl p-12 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-[#2563EB] mx-auto" />
          <div className="font-display text-[16px] font-semibold text-[#0B1220]">
            Crafting original logo concepts, palette & brand guidelines...
          </div>
        </div>
      )}

      {brand && !loading && (
        <div className="space-y-5">
          {/* 3 Logo Concepts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {brand.logos.map((logo) => {
              const selected = logo.id === selectedLogo?.id;
              return (
                <button
                  key={logo.id}
                  type="button"
                  onClick={() => setBrand({ ...brand, selectedLogoId: logo.id })}
                  className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-2 ring-[#2563EB]/20'
                      : 'border-[#E2E8F2] bg-white hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="h-32 rounded-lg bg-white border border-[#E2E8F2] flex items-center justify-center p-4 mb-3">
                    <img
                      src={toSafeSvgDataUri(logo.svgMarkup)}
                      alt={logo.name}
                      className="w-20 h-20 object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[14.5px] font-semibold text-[#0B1220]">
                      {logo.name}
                    </span>
                    {selected && (
                      <span className="text-[11px] font-mono text-[#2563EB]">Selected</span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#64748B] mt-1">{logo.rationale}</p>
                </button>
              );
            })}
          </div>

          {/* Live Lockup Preview + Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-[#E2E8F2] rounded-xl p-8 flex items-center justify-center min-h-[260px]">
              {selectedLogo && (
                <div
                  className={`flex items-center justify-center gap-4 ${
                    brand.logoLayout === 'stacked' ? 'flex-col text-center' : 'flex-row'
                  }`}
                  style={{ transform: `scale(${brand.logoScale})` }}
                >
                  <img
                    src={toSafeSvgDataUri(selectedLogo.svgMarkup)}
                    alt={selectedLogo.name}
                    className="w-16 h-16 object-contain"
                  />
                  {brand.logoLayout !== 'icon' && (
                    <div>
                      <div
                        className="font-display text-[30px] font-bold leading-tight"
                        style={{ color: brand.palette[1]?.hex || '#0B1220' }}
                      >
                        {brand.brandName}
                      </div>
                      <div className="text-[13px] text-[#64748B]">{brand.tagline}</div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-3.5">
              <div className="text-[13px] font-semibold text-[#0B1220]">Customize Lockup</div>
              <input
                value={brand.brandName}
                onChange={(e) => setBrand({ ...brand, brandName: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-[13px]"
                placeholder="Brand name"
              />
              <input
                value={brand.tagline}
                onChange={(e) => setBrand({ ...brand, tagline: e.target.value })}
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-1.5 text-[13px]"
                placeholder="Tagline"
              />
              {brand.taglineOptions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {brand.taglineOptions.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setBrand({ ...brand, tagline: opt })}
                      className="text-[11px] px-2 py-1 rounded bg-[#F6F8FC] border border-[#E2E8F2] hover:border-[#2563EB] text-[#334155] cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[#475569]">Layout</span>
                <div className="inline-flex p-0.5 rounded-md bg-[#F6F8FC] border border-[#E2E8F2]">
                  {(['horizontal', 'stacked', 'icon'] as const).map((ly) => (
                    <button
                      key={ly}
                      type="button"
                      onClick={() => setBrand({ ...brand, logoLayout: ly })}
                      className={`px-2.5 py-1 rounded text-[11.5px] capitalize cursor-pointer ${
                        brand.logoLayout === ly ? 'bg-[#2563EB] text-white' : 'text-[#475569]'
                      }`}
                    >
                      {ly}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[12px] text-[#475569] mb-1">
                  Scale ({brand.logoScale.toFixed(2)}x)
                </label>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={brand.logoScale}
                  onChange={(e) => setBrand({ ...brand, logoScale: Number(e.target.value) })}
                  className="w-full accent-[#2563EB]"
                />
              </div>
            </div>
          </div>

          {/* Palette & Typography */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-3">
              <h3 className="font-display text-[15px] font-semibold text-[#0B1220]">
                Editable Color Palette
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {brand.palette.map((c, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg border border-[#E2E8F2] bg-[#F6F8FC] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="color"
                        value={c.hex}
                        onChange={(e) =>
                          setBrand({
                            ...brand,
                            palette: brand.palette.map((p, i) =>
                              i === idx ? { ...p, hex: e.target.value } : p
                            ),
                          })
                        }
                        className="w-9 h-9 rounded border-0 cursor-pointer bg-transparent"
                      />
                      <span className="font-mono text-[12px] text-[#334155]">{c.hex}</span>
                    </div>
                    <div className="text-[12.5px] font-semibold text-[#0B1220]">{c.name}</div>
                    <div className="text-[11px] text-[#64748B]">{c.usage}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-3">
              <h3 className="font-display text-[15px] font-semibold text-[#0B1220]">
                Typography & Voice
              </h3>
              <div className="space-y-2 text-[13px]">
                <div className="p-2.5 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
                  <span className="text-[11px] uppercase text-[#64748B] block">Display Font</span>
                  <span className="font-display text-[18px] font-bold text-[#0B1220]">
                    {brand.typography.displayFont}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F6F8FC] border border-[#E2E8F2]">
                  <span className="text-[11px] uppercase text-[#64748B] block">Body & Mono</span>
                  <span className="text-[#0B1220]">
                    {brand.typography.bodyFont} · <span className="font-mono">{brand.typography.monoFont}</span>
                  </span>
                </div>
                <p className="text-[12.5px] text-[#475569]">{brand.mission}</p>
                <p className="text-[12px] text-[#64748B]">Voice: {brand.voiceTone}</p>
              </div>
            </div>
          </div>

          {/* Usage Guidelines */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-2">
              <h3 className="text-[13.5px] font-semibold text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Logo Usage Do&apos;s</span>
              </h3>
              <ul className="space-y-1.5 text-[12.5px] text-[#334155]">
                {brand.dos.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-2">
              <h3 className="text-[13.5px] font-semibold text-red-700 flex items-center gap-1.5">
                <XCircle className="w-4 h-4" />
                <span>Logo Usage Don&apos;ts</span>
              </h3>
              <ul className="space-y-1.5 text-[12.5px] text-[#334155]">
                {brand.donts.map((d, i) => (
                  <li key={i}>• {d}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Social Assets */}
          <div className="bg-white border border-[#E2E8F2] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-[15px] font-semibold text-[#0B1220]">
                Social Media Assets
              </h3>
              <span className="text-[11.5px] text-[#64748B]">
                Verify trademark availability in your target market before commercial registration.
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-4 space-y-2">
                <div className="rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-4 flex items-center justify-center">
                  <img
                    src={toSafeSvgDataUri(avatarSvg)}
                    alt="Social avatar 512x512"
                    className="w-36 h-36 rounded-2xl object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => downloadSvg(`${brand.brandName}-avatar-512.svg`, avatarSvg)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#CBD5E1] text-[12px] font-medium hover:bg-[#F6F8FC] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Avatar (512×512 SVG)</span>
                </button>
              </div>
              <div className="md:col-span-8 space-y-2">
                <div className="rounded-xl border border-[#E2E8F2] bg-[#F6F8FC] p-3">
                  <img
                    src={toSafeSvgDataUri(bannerSvg)}
                    alt="Social banner 1200x630"
                    className="w-full h-auto rounded-lg object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => downloadSvg(`${brand.brandName}-banner-1200x630.svg`, bannerSvg)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-[#CBD5E1] text-[12px] font-medium hover:bg-[#F6F8FC] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Banner (1200×630 SVG)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

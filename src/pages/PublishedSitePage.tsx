import { useEffect, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { getPublishedSite } from '../lib/firestoreService';
import type { PublishedSiteRecord } from '../types/platform';
import { NexoraLogo } from '../components/NexoraLogo';

interface PublishedSitePageProps {
  slug: string;
  onBackHome: () => void;
}

export function PublishedSitePage({ slug, onBackHome }: PublishedSitePageProps) {
  const [site, setSite] = useState<PublishedSiteRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    void getPublishedSite(slug)
      .then((found) => {
        if (cancelled) return;
        if (!found) setError('This published site could not be found.');
        setSite(found);
      })
      .catch(() => {
        if (!cancelled) setError('Unable to load this published site.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <header className="h-12 px-4 border-b border-[#E2E8F2] bg-[#F6F8FC] flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#334155] hover:text-[#2563EB] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Built with</span>
          <NexoraLogo size={18} showWordmark />
        </button>
        <span className="text-[12px] font-mono text-[#64748B] truncate">/site/{slug}</span>
      </header>

      {loading ? (
        <div className="flex-1 flex items-center justify-center gap-2 text-[14px] text-[#475569]">
          <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
          <span>Loading published website...</span>
        </div>
      ) : error || !site ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <h1 className="font-display text-[22px] font-bold text-[#0B1220]">Site not found</h1>
          <p className="mt-2 text-[14px] text-[#64748B]">{error}</p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-[13px] font-medium cursor-pointer"
          >
            Return to NEXORA
          </button>
        </div>
      ) : (
        <iframe
          title={site.title}
          srcDoc={site.html}
          sandbox="allow-scripts"
          className="flex-1 w-full min-h-[calc(100vh-48px)] border-0 bg-white"
        />
      )}
    </div>
  );
}

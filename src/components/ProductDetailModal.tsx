import { useEffect } from 'react';
import { ArrowRight, Bookmark, Check, Scale, X } from 'lucide-react';
import type { Product } from '../types/nexora';
import { getDivisionById } from '../services/productService';
import { ProductSchematic } from './ProductSchematic';
import { SafeImage } from './SafeImage';

interface ProductDetailModalProps {
  product: Product | null;
  isSaved: boolean;
  isCompared: boolean;
  onClose: () => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onRequestBriefing: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  isSaved,
  isCompared,
  onClose,
  onToggleSave,
  onToggleCompare,
  onRequestBriefing,
}: ProductDetailModalProps) {
  useEffect(() => {
    if (!product) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [product, onClose]);

  if (!product) return null;

  const division = getDivisionById(product.division);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="absolute inset-0 bg-[#08080A]/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[920px] max-h-[90vh] overflow-y-auto bg-[#0C0D10] border border-[rgba(212,216,224,0.18)] rounded-xl shadow-2xl">
        <div className="sticky top-0 z-20 flex items-center justify-between px-6 py-4 bg-[#0C0D10]/95 backdrop-blur-md border-b border-[rgba(212,216,224,0.1)]">
          <div className="flex items-center gap-2 text-[12px] text-[#9196A1] min-w-0">
            <span className="font-mono tabular-nums">{product.code}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{division.name}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.category}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[rgba(212,216,224,0.14)] text-[#B8BDC7] hover:text-[#F4F5F7] hover:bg-[#15171C] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 relative aspect-[16/10] md:aspect-auto md:min-h-[300px] bg-[#08080A] border-b md:border-b-0 md:border-r border-[rgba(212,216,224,0.1)]">
            {product.featured ? (
              <SafeImage
                src={product.image}
                alt={product.name}
                fallbackTitle={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <ProductSchematic variant={product.visualVariant} code={product.code} />
            )}
          </div>

          <div className="md:col-span-7 p-6 md:p-8">
            <h2
              id="product-modal-title"
              className="font-display text-[30px] font-semibold tracking-tight text-[#F4F5F7]"
            >
              {product.name}
            </h2>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-[#B8BDC7]">{product.tagline}</p>
            <p className="mt-4 text-[14px] leading-[1.68] text-[#9196A1]">{product.description}</p>

            <div className="mt-6 pt-5 border-t border-[rgba(212,216,224,0.1)] flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <div className="text-[12px] text-[#6D727C]">Starting investment</div>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="font-mono text-[22px] font-medium text-[#F4F5F7] tabular-nums">
                    {product.startingPrice}
                  </span>
                  <span className="text-[12px] text-[#9196A1]">{product.billingNote}</span>
                </div>
              </div>
              <div className="text-left sm:text-right text-[12px] text-[#9196A1]">
                <div>Release {product.releaseYear}</div>
                <div className="mt-0.5">{product.deployment.join(' · ')}</div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onRequestBriefing(product)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#F4F5F7] text-[#08080A] text-[13px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Request Evaluation</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onToggleCompare(product.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isCompared
                    ? 'border-[#D4D8E0] bg-[#D4D8E0] text-[#08080A] font-medium'
                    : 'border-[rgba(212,216,224,0.18)] text-[#F4F5F7] hover:bg-[#15171C]'
                }`}
              >
                {isCompared ? <Check className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
                <span>{isCompared ? 'In Comparison' : 'Add to Compare'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleSave(product.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border text-[13px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSaved
                    ? 'border-[#D4D8E0] bg-[#D4D8E0]/15 text-[#F4F5F7]'
                    : 'border-[rgba(212,216,224,0.18)] text-[#B8BDC7] hover:bg-[#15171C] hover:text-[#F4F5F7]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 md:p-8 border-t border-[rgba(212,216,224,0.1)] bg-[#111216] grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-4">
            <h3 className="text-[13px] font-semibold text-[#F4F5F7] mb-4">
              Technical Specifications
            </h3>
            <dl className="divide-y divide-[rgba(212,216,224,0.08)]">
              {product.specs.map((spec) => (
                <div key={spec.label} className="py-2.5 flex items-baseline justify-between gap-4">
                  <dt className="text-[13px] text-[#9196A1]">{spec.label}</dt>
                  <dd className="font-mono text-[13px] text-[#F4F5F7] tabular-nums text-right">
                    {spec.value}
                  </dd>
                </div>
              ))}
              <div className="py-2.5 flex items-baseline justify-between gap-4">
                <dt className="text-[13px] text-[#9196A1]">Audience</dt>
                <dd className="text-[13px] text-[#F4F5F7] text-right">
                  {product.audience.join(', ')}
                </dd>
              </div>
            </dl>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-[13px] font-semibold text-[#F4F5F7] mb-4">Core Capabilities</h3>
            <ul className="space-y-2.5 text-[13px] leading-[1.6] text-[#B8BDC7]">
              {product.capabilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="text-[#6D727C] select-none">—</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-[13px] font-semibold text-[#F4F5F7] mb-4">Typical Deployments</h3>
            <ul className="space-y-2.5 text-[13px] leading-[1.6] text-[#9196A1]">
              {product.useCases.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="text-[#6D727C] select-none">—</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

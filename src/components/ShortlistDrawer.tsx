import { useEffect } from 'react';
import { ArrowRight, Trash2, X } from 'lucide-react';
import type { Product } from '../types/nexora';
import { getDivisionById } from '../services/productService';

interface ShortlistDrawerProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onInspect: (product: Product) => void;
  onRequestBriefing: (product: Product) => void;
}

export function ShortlistDrawer({
  open,
  products,
  onClose,
  onRemove,
  onClear,
  onInspect,
  onRequestBriefing,
}: ShortlistDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Saved shortlist">
      <div
        className="absolute inset-0 bg-[#08080A]/75 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-[420px] h-full bg-[#0C0D10] border-l border-[rgba(212,216,224,0.16)] flex flex-col">
        <div className="px-6 py-5 border-b border-[rgba(212,216,224,0.1)] flex items-center justify-between">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-[#F4F5F7]">
              Saved Shortlist
            </h2>
            <p className="text-[12px] text-[#9196A1] mt-0.5 tabular-nums">
              {products.length} {products.length === 1 ? 'platform' : 'platforms'} saved locally
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortlist"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[rgba(212,216,224,0.14)] text-[#B8BDC7] hover:text-[#F4F5F7] hover:bg-[#15171C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {products.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-[14px] text-[#B8BDC7]">No platforms saved yet.</p>
              <p className="mt-2 text-[13px] text-[#6D727C]">
                Use the bookmark button on any product card to build your evaluation shortlist.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[rgba(212,216,224,0.1)]">
              {products.map((product) => {
                const division = getDivisionById(product.division);
                return (
                  <li key={product.id} className="py-4 first:pt-0">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-[12px] text-[#9196A1]">
                          {division.name} · {product.code}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onInspect(product);
                          }}
                          className="mt-1 font-display text-[17px] font-medium text-[#F4F5F7] hover:text-[#D4D8E0] text-left cursor-pointer"
                        >
                          {product.name}
                        </button>
                        <div className="mt-1 font-mono text-[13px] text-[#B8BDC7] tabular-nums">
                          {product.startingPrice}{' '}
                          <span className="font-sans text-[12px] text-[#6D727C]">
                            {product.billingNote}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="p-2 text-[#6D727C] hover:text-[#F4F5F7] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequestBriefing(product);
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#D4D8E0] hover:text-[#F4F5F7] cursor-pointer"
                    >
                      <span>Request Evaluation</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {products.length > 0 && (
          <div className="px-6 py-4 border-t border-[rgba(212,216,224,0.1)] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClear}
              className="text-[13px] text-[#9196A1] hover:text-[#F4F5F7] transition-colors cursor-pointer"
            >
              Clear All
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestBriefing(products[0]);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#F4F5F7] text-[#08080A] text-[13px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Inquire About Shortlist</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

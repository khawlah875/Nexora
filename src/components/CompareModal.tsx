import { useEffect } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { Product } from '../types/nexora';
import { getDivisionById } from '../services/productService';

interface CompareModalProps {
  open: boolean;
  products: Product[];
  onClose: () => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onRequestBriefing: (product: Product) => void;
}

export function CompareModal({
  open,
  products,
  onClose,
  onRemove,
  onClear,
  onRequestBriefing,
}: CompareModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open || products.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Compare platforms"
    >
      <div
        className="absolute inset-0 bg-[#08080A]/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[1040px] max-h-[88vh] overflow-y-auto bg-[#0C0D10] border border-[rgba(212,216,224,0.18)] rounded-xl shadow-2xl">
        <div className="sticky top-0 z-10 px-6 py-4 bg-[#0C0D10]/95 backdrop-blur-md border-b border-[rgba(212,216,224,0.1)] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-[20px] font-semibold text-[#F4F5F7]">
              Platform Comparison
            </h2>
            <p className="text-[12px] text-[#9196A1] tabular-nums">
              Comparing {products.length} of 3 selected platforms
            </p>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onClear}
              className="text-[13px] text-[#9196A1] hover:text-[#F4F5F7] cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[rgba(212,216,224,0.14)] text-[#B8BDC7] hover:text-[#F4F5F7] hover:bg-[#15171C] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[rgba(212,216,224,0.1)]">
                <th className="w-[180px] px-6 py-5 text-[12px] font-medium text-[#6D727C] align-top">
                  Attribute
                </th>
                {products.map((product) => {
                  const division = getDivisionById(product.division);
                  return (
                    <th key={product.id} className="px-6 py-5 align-top">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[12px] font-normal text-[#9196A1]">
                            {division.name} · {product.code}
                          </div>
                          <div className="mt-1 font-display text-[19px] font-semibold text-[#F4F5F7]">
                            {product.name}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemove(product.id)}
                          aria-label={`Remove ${product.name} from comparison`}
                          className="p-1 text-[#6D727C] hover:text-[#F4F5F7] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(212,216,224,0.08)] text-[13px]">
              <tr>
                <td className="px-6 py-4 text-[#9196A1]">Category</td>
                {products.map((p) => (
                  <td key={p.id} className="px-6 py-4 text-[#F4F5F7]">
                    {p.category}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-4 text-[#9196A1]">Starting price</td>
                {products.map((p) => (
                  <td key={p.id} className="px-6 py-4">
                    <span className="font-mono text-[#F4F5F7] tabular-nums">{p.startingPrice}</span>
                    <div className="text-[12px] text-[#6D727C] mt-0.5">{p.billingNote}</div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-4 text-[#9196A1]">Deployment</td>
                {products.map((p) => (
                  <td key={p.id} className="px-6 py-4 text-[#B8BDC7]">
                    {p.deployment.join(' · ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-4 text-[#9196A1]">Audience</td>
                {products.map((p) => (
                  <td key={p.id} className="px-6 py-4 text-[#B8BDC7]">
                    {p.audience.join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-4 text-[#9196A1] align-top">Key specification</td>
                {products.map((p) => (
                  <td key={p.id} className="px-6 py-4 align-top">
                    <div className="space-y-1.5">
                      {p.specs.slice(0, 3).map((spec) => (
                        <div key={spec.label} className="flex justify-between gap-3">
                          <span className="text-[#9196A1]">{spec.label}</span>
                          <span className="font-mono text-[#F4F5F7] tabular-nums">{spec.value}</span>
                        </div>
                      ))}
                    </div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-6 py-5 text-[#9196A1]">Action</td>
                {products.map((p) => (
                  <td key={p.id} className="px-6 py-5">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRequestBriefing(p);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#F4F5F7] text-[#08080A] text-[12px] font-medium hover:bg-[#D4D8E0] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>Request Evaluation</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

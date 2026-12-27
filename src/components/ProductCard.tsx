import { ArrowUpRight, Bookmark, Check, Scale } from 'lucide-react';
import type { Product } from '../types/nexora';
import { getDivisionById } from '../services/productService';
import { ProductSchematic } from './ProductSchematic';
import { SafeImage } from './SafeImage';

interface ProductCardProps {
  product: Product;
  isSaved: boolean;
  isCompared: boolean;
  onInspect: (product: Product) => void;
  onToggleSave: (id: string) => void;
  onToggleCompare: (id: string) => void;
  preferPhoto?: boolean;
}

export function ProductCard({
  product,
  isSaved,
  isCompared,
  onInspect,
  onToggleSave,
  onToggleCompare,
  preferPhoto = false,
}: ProductCardProps) {
  const division = getDivisionById(product.division);
  const usePhoto = preferPhoto || product.featured;

  return (
    <article className="group surface-elevated surface-elevated-hover rounded-lg overflow-hidden flex flex-col h-full">
      <button
        type="button"
        onClick={() => onInspect(product)}
        className="relative block w-full aspect-[16/10] overflow-hidden bg-[#0C0D10] text-left cursor-pointer"
      >
        {usePhoto ? (
          <>
            <SafeImage
              src={product.image}
              alt={`${product.name} — ${division.name}`}
              fallbackTitle={product.name}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0C0D10]/85 via-[#0C0D10]/20 to-transparent" />
            <span className="absolute bottom-3 left-4 font-mono text-[11px] tracking-[0.08em] text-[#D4D8E0] tabular-nums">
              {product.code}
            </span>
          </>
        ) : (
          <ProductSchematic variant={product.visualVariant} code={product.code} />
        )}
      </button>

      <div className="p-6 flex flex-col flex-1">
        <div className="flex items-center gap-2 text-[12px] text-[#9196A1] mb-2.5">
          <span>{division.name}</span>
          <span aria-hidden="true">·</span>
          <span>{product.category}</span>
        </div>

        <button
          type="button"
          onClick={() => onInspect(product)}
          className="text-left cursor-pointer"
        >
          <h3 className="font-display text-[20px] font-semibold tracking-tight text-[#F4F5F7] group-hover:text-[#D4D8E0] transition-colors">
            {product.name}
          </h3>
        </button>

        <p className="mt-2.5 text-[14px] leading-[1.6] text-[#9196A1] flex-1">
          {product.tagline}
        </p>

        <div className="mt-5 pt-4 border-t border-[rgba(212,216,224,0.09)] flex items-baseline justify-between gap-3">
          <div className="min-w-0">
            <span className="font-mono text-[15px] font-medium text-[#F4F5F7] tabular-nums">
              {product.startingPrice}
            </span>
            <span className="ml-2 text-[12px] text-[#6D727C] truncate">
              {product.billingNote}
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onInspect(product)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1B1D24] hover:bg-[#F4F5F7] text-[#F4F5F7] hover:text-[#08080A] text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View Details</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              aria-pressed={isCompared}
              title={isCompared ? 'Remove from comparison' : 'Add to comparison'}
              className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-md border text-[12px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCompared
                  ? 'border-[#D4D8E0] bg-[#D4D8E0] text-[#08080A] font-medium'
                  : 'border-[rgba(212,216,224,0.14)] text-[#B8BDC7] hover:border-[rgba(212,216,224,0.3)] hover:text-[#F4F5F7]'
              }`}
            >
              {isCompared ? <Check className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
              <span>Compare</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(product.id)}
              aria-pressed={isSaved}
              aria-label={isSaved ? `Remove ${product.name} from shortlist` : `Save ${product.name} to shortlist`}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-md border transition-colors shrink-0 cursor-pointer ${
                isSaved
                  ? 'border-[#D4D8E0] bg-[#D4D8E0]/15 text-[#F4F5F7]'
                  : 'border-[rgba(212,216,224,0.14)] text-[#9196A1] hover:border-[rgba(212,216,224,0.3)] hover:text-[#F4F5F7]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

import { DIVISIONS, PRODUCTS } from '../data/catalog';
import type {
  ApiResult,
  DivisionId,
  DivisionProfile,
  Product,
  ProductQueryParams,
} from '../types/nexora';
import { apiRequest } from './apiClient';
import { SERVICE_CONFIG } from './config';

function matchesSearch(product: Product, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const searchable = [
    product.name,
    product.code,
    product.category,
    product.tagline,
    product.description,
    product.division,
    ...product.capabilities,
    ...product.useCases,
    ...product.audience,
    ...product.deployment,
  ]
    .join(' ')
    .toLowerCase();

  return q
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => searchable.includes(token));
}

export function queryProductsSync(params: ProductQueryParams = {}): Product[] {
  const { search = '', division = 'all', audience = 'all', sort = 'featured' } = params;

  const filtered = PRODUCTS.filter((product) => {
    if (division !== 'all' && product.division !== division) return false;
    if (audience !== 'all' && !product.audience.includes(audience)) return false;
    return matchesSearch(product, search);
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sort === 'name-asc') return a.name.localeCompare(b.name);
    if (sort === 'year-desc') {
      if (b.releaseYear !== a.releaseYear) return b.releaseYear - a.releaseYear;
      return a.name.localeCompare(b.name);
    }
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return a.code.localeCompare(b.code);
  });

  return sorted;
}

export async function fetchProducts(params: ProductQueryParams = {}): Promise<ApiResult<Product[]>> {
  if (SERVICE_CONFIG.mode === 'remote') {
    const query = new URLSearchParams();
    if (params.search) query.set('search', params.search);
    if (params.division && params.division !== 'all') query.set('division', params.division);
    if (params.audience && params.audience !== 'all') query.set('audience', params.audience);
    if (params.sort) query.set('sort', params.sort);

    const data = await apiRequest<Product[]>(`/products?${query.toString()}`);
    return { data, source: 'remote', timestamp: new Date().toISOString() };
  }

  return {
    data: queryProductsSync(params),
    source: 'local',
    timestamp: new Date().toISOString(),
  };
}

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((product) => product.id === id);
}

export function getProductsByDivision(division: DivisionId): Product[] {
  return PRODUCTS.filter((product) => product.division === division);
}

export function getDivisionById(division: DivisionId): DivisionProfile {
  const found = DIVISIONS.find((item) => item.id === division);
  return found ?? DIVISIONS[0];
}

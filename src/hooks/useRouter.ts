import { useCallback, useEffect, useState } from 'react';
import type { DivisionId, RouteId } from '../types/nexora';

export interface NavigationContext {
  productId?: string;
  division?: DivisionId;
  search?: string;
}

export interface RouterState {
  route: RouteId;
  context: NavigationContext;
}

const VALID_ROUTES: RouteId[] = [
  'home',
  'products',
  'ai',
  'productivity',
  'creative',
  'learning',
  'about',
  'contact',
];

const ROUTE_TITLES: Record<RouteId, string> = {
  home: 'NEXORA — Technology Beyond Limits',
  products: 'Explore Products — NEXORA',
  ai: 'NEXORA AI — Technology Beyond Limits',
  productivity: 'NEXORA Productivity — Technology Beyond Limits',
  creative: 'NEXORA Creative — Technology Beyond Limits',
  learning: 'NEXORA Learning — Technology Beyond Limits',
  about: 'About Us — NEXORA',
  contact: 'Contact — NEXORA',
};

function parseHash(): RouterState {
  const rawHash = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = rawHash.split('?');
  const cleanedPath = (pathPart || 'home').toLowerCase() as RouteId;
  const route: RouteId = VALID_ROUTES.includes(cleanedPath) ? cleanedPath : 'home';

  const context: NavigationContext = {};
  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    const productId = params.get('product');
    const division = params.get('division') as DivisionId | null;
    const search = params.get('q');

    if (productId) context.productId = productId;
    if (division && ['ai', 'productivity', 'creative', 'learning'].includes(division)) {
      context.division = division;
    }
    if (search) context.search = search;
  }

  return { route, context };
}

function buildHash(route: RouteId, context: NavigationContext = {}): string {
  const params = new URLSearchParams();
  if (context.productId) params.set('product', context.productId);
  if (context.division) params.set('division', context.division);
  if (context.search) params.set('q', context.search);
  const query = params.toString();
  const base = route === 'home' ? '/' : `/${route}`;
  return `#${base}${query ? `?${query}` : ''}`;
}

export function useRouter() {
  const [state, setState] = useState<RouterState>(() => parseHash());

  useEffect(() => {
    const handleHashChange = () => {
      setState(parseHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[state.route];
  }, [state.route]);

  const navigate = useCallback((route: RouteId, context: NavigationContext = {}) => {
    const nextHash = buildHash(route, context);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setState({ route, context });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return {
    route: state.route,
    context: state.context,
    navigate,
  };
}

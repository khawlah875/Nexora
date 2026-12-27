import type { AppRoute } from '../types/platform';

export interface NexoraModuleDescriptor {
  key: string;
  route: AppRoute;
  title: string;
  shortDesc: string;
  category: 'build' | 'collaborate' | 'analyze' | 'create';
  tier: 'free' | 'pro';
  marketplaceReady: boolean;
}

/**
 * Central modular registry enabling future Pro plan gating and Seller Marketplace packaging
 * without rebuilding pages or navigation.
 */
export const NEXORA_MODULES: NexoraModuleDescriptor[] = [
  { key: 'studio', route: 'studio', title: 'Creation Studio', shortDesc: 'Websites, decks & docs', category: 'create', tier: 'free', marketplaceReady: true },
  { key: 'coder', route: 'coder', title: 'Coding Workspace', shortDesc: 'Edit, debug & export ZIP', category: 'build', tier: 'free', marketplaceReady: true },
  { key: 'builder', route: 'builder', title: 'Visual Builder', shortDesc: 'Drag-and-drop web builder', category: 'build', tier: 'free', marketplaceReady: true },
  { key: 'design-to-code', route: 'design-to-code', title: 'Design-to-Code AI', shortDesc: 'Images to React or HTML/CSS/JS', category: 'build', tier: 'free', marketplaceReady: true },
  { key: 'reverse-engineer', route: 'reverse-engineer', title: 'AI Reverse Engineer', shortDesc: 'URL or screenshot to editable code', category: 'build', tier: 'free', marketplaceReady: true },
  { key: 'presentations', route: 'presentations', title: 'AI Presentation Maker', shortDesc: 'Decks with PPTX & PDF export', category: 'create', tier: 'free', marketplaceReady: true },
  { key: 'database', route: 'database', title: 'Smart Database', shortDesc: 'AI schema design, SQL & backups', category: 'build', tier: 'free', marketplaceReady: true },
  { key: 'games', route: 'games', title: 'AI Game Studio', shortDesc: 'Playable 2D HTML5 games', category: 'create', tier: 'free', marketplaceReady: true },
  { key: 'brand', route: 'brand', title: 'AI Brand Studio', shortDesc: 'Logos, palettes & social kit', category: 'create', tier: 'free', marketplaceReady: true },
  { key: 'team', route: 'team', title: 'Team Workspace', shortDesc: 'Shared projects, invites & RBAC', category: 'collaborate', tier: 'free', marketplaceReady: false },
  { key: 'canvas', route: 'canvas', title: 'AI Canvas', shortDesc: 'Mind maps, flowcharts & notes', category: 'create', tier: 'free', marketplaceReady: true },
  { key: 'scanner', route: 'scanner', title: 'AI Website Scanner', shortDesc: 'Audit SEO, UX, speed & headers', category: 'analyze', tier: 'free', marketplaceReady: false },
  { key: 'guardian', route: 'guardian', title: 'Project Guardian', shortDesc: 'Review bugs, security & fixes', category: 'analyze', tier: 'free', marketplaceReady: false },
  { key: 'mobile', route: 'mobile', title: 'Mobile Builder', shortDesc: 'Pro React Native studio', category: 'build', tier: 'pro', marketplaceReady: true },
  { key: 'chat', route: 'chat', title: 'Master AI Assistant', shortDesc: 'Quick, Detailed & Study modes', category: 'create', tier: 'free', marketplaceReady: false },
];

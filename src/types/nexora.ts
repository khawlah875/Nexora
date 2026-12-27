export type RouteId =
  | 'home'
  | 'products'
  | 'ai'
  | 'productivity'
  | 'creative'
  | 'learning'
  | 'about'
  | 'contact';

export type DivisionId = 'ai' | 'productivity' | 'creative' | 'learning';

export type AudienceTier = 'Enterprise' | 'Teams' | 'Developers' | 'Individual';

export type DeploymentModel = 'Cloud' | 'Private Cloud' | 'On-Premise' | 'Hybrid';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  division: DivisionId;
  category: string;
  tagline: string;
  description: string;
  audience: AudienceTier[];
  deployment: DeploymentModel[];
  startingPrice: string;
  billingNote: string;
  featured: boolean;
  releaseYear: number;
  image: string;
  visualVariant: 'matrix' | 'orbit' | 'prism' | 'lattice' | 'horizon' | 'monolith';
  capabilities: string[];
  specs: ProductSpec[];
  useCases: string[];
}

export interface DivisionCapability {
  index: string;
  title: string;
  description: string;
  outcome: string;
}

export interface DivisionInteractiveTab {
  id: string;
  label: string;
  title: string;
  summary: string;
  highlights: string[];
  metrics: ProductSpec[];
}

export interface DivisionProfile {
  id: DivisionId;
  route: RouteId;
  name: string;
  shortName: string;
  headline: string;
  subheadline: string;
  summary: string;
  image: string;
  heroCaption: string;
  keyMetrics: ProductSpec[];
  capabilities: DivisionCapability[];
  interactiveSectionTitle: string;
  interactiveSectionSubtitle: string;
  interactiveTabs: DivisionInteractiveTab[];
}

export interface GlobalOffice {
  id: string;
  city: string;
  country: string;
  region: 'Europe' | 'Asia-Pacific' | 'North America';
  role: string;
  address: string;
  email: string;
  phone: string;
  timeZone: string;
  focusAreas: string[];
}

export interface LeaderProfile {
  name: string;
  role: string;
  location: string;
  bio: string;
  monogram: string;
}

export interface CompanyPrinciple {
  index: string;
  title: string;
  description: string;
}

export interface InquiryPayload {
  fullName: string;
  email: string;
  company: string;
  role: string;
  division: DivisionId | 'general';
  productId?: string;
  productName?: string;
  message: string;
  inquiryType: 'Enterprise Briefing' | 'Product Evaluation' | 'Strategic Partnership' | 'Press & Research';
}

export interface InquiryRecord extends InquiryPayload {
  id: string;
  referenceCode: string;
  submittedAt: string;
  status: 'Received';
}

export interface NewsletterRecord {
  email: string;
  subscribedAt: string;
}

export interface ApiResult<T> {
  data: T;
  source: 'local' | 'remote';
  timestamp: string;
}

export interface ProductQueryParams {
  search?: string;
  division?: DivisionId | 'all';
  audience?: AudienceTier | 'all';
  sort?: 'featured' | 'name-asc' | 'year-desc';
}

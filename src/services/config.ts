/**
 * Centralized runtime configuration prepared for future backend and AI integrations.
 * Client-side environment variables in Vite must use the VITE_ prefix.
 * Never store secret keys here; route AI provider requests through a backend proxy.
 */
export interface NexoraServiceConfig {
  mode: 'local' | 'remote';
  apiBaseUrl: string;
  aiProxyEndpoint: string;
  requestTimeoutMs: number;
  enableTelemetry: boolean;
}

const rawApiBase = import.meta.env.VITE_API_BASE_URL as string | undefined;

export const SERVICE_CONFIG: NexoraServiceConfig = {
  mode: rawApiBase && rawApiBase.trim().length > 0 ? 'remote' : 'local',
  apiBaseUrl: rawApiBase ? rawApiBase.replace(/\/+$/, '') : '/api',
  aiProxyEndpoint: '/api/ai',
  requestTimeoutMs: 12000,
  enableTelemetry: false,
};

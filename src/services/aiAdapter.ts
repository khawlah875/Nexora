import type { DivisionId } from '../types/nexora';
import { apiRequest } from './apiClient';
import { SERVICE_CONFIG } from './config';

export interface AiRecommendationRequest {
  objective: string;
  divisionPreference?: DivisionId;
  teamSize?: string;
}

export interface AiRecommendationResponse {
  summary: string;
  recommendedProductIds: string[];
  rationale: string[];
}

/**
 * Architectural adapter contract for future server-side AI integrations.
 * No API keys or direct model SDK calls are shipped in the frontend bundle.
 * Once a backend route is wired at SERVICE_CONFIG.aiProxyEndpoint, UI modules
 * can call this adapter directly without modifying component code.
 */
export async function requestArchitectureBrief(
  payload: AiRecommendationRequest
): Promise<AiRecommendationResponse> {
  if (SERVICE_CONFIG.mode !== 'remote') {
    throw new Error(
      'AI backend proxy is not configured yet. Connect VITE_API_BASE_URL to enable live briefs.'
    );
  }

  return apiRequest<AiRecommendationResponse>(`${SERVICE_CONFIG.aiProxyEndpoint}/brief`, {
    method: 'POST',
    body: payload,
  });
}

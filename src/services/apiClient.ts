import { SERVICE_CONFIG } from './config';

export class ApiError extends Error {
  public readonly status: number;
  public readonly endpoint: string;

  constructor(message: string, status: number, endpoint: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.endpoint = endpoint;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Typed HTTP client wrapper ready to connect the NEXORA frontend to a future
 * Express, Node.js, or serverless backend without refactoring page components.
 */
export async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), SERVICE_CONFIG.requestTimeoutMs);

  const mergedSignal = options.signal ?? controller.signal;
  const url = endpoint.startsWith('http') ? endpoint : `${SERVICE_CONFIG.apiBaseUrl}${endpoint}`;

  try {
    const response = await fetch(url, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: mergedSignal,
    });

    if (!response.ok) {
      throw new ApiError(
        `Request failed with status ${response.status}`,
        response.status,
        endpoint
      );
    }

    return (await response.json()) as T;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

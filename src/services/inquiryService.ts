import type {
  ApiResult,
  InquiryPayload,
  InquiryRecord,
  NewsletterRecord,
} from '../types/nexora';
import { apiRequest } from './apiClient';
import { SERVICE_CONFIG } from './config';

const INQUIRIES_STORAGE_KEY = 'nexora_inquiries_v1';
const NEWSLETTER_STORAGE_KEY = 'nexora_newsletter_v1';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode restrictions gracefully
  }
}

function createReferenceCode(): string {
  const now = new Date();
  const stamp = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}${String(now.getDate()).padStart(2, '0')}`;
  const random = Math.floor(1000 + Math.random() * 9000);
  return `NX-${stamp}-${random}`;
}

export function getStoredInquiries(): InquiryRecord[] {
  return readStorage<InquiryRecord[]>(INQUIRIES_STORAGE_KEY, []);
}

export async function submitInquiry(payload: InquiryPayload): Promise<ApiResult<InquiryRecord>> {
  if (SERVICE_CONFIG.mode === 'remote') {
    const record = await apiRequest<InquiryRecord>('/inquiries', {
      method: 'POST',
      body: payload,
    });
    return { data: record, source: 'remote', timestamp: new Date().toISOString() };
  }

  const record: InquiryRecord = {
    ...payload,
    id: crypto.randomUUID ? crypto.randomUUID() : `inq-${Date.now()}`,
    referenceCode: createReferenceCode(),
    submittedAt: new Date().toISOString(),
    status: 'Received',
  };

  const existing = getStoredInquiries();
  writeStorage(INQUIRIES_STORAGE_KEY, [record, ...existing].slice(0, 12));

  return {
    data: record,
    source: 'local',
    timestamp: record.submittedAt,
  };
}

export function getStoredSubscriptions(): NewsletterRecord[] {
  return readStorage<NewsletterRecord[]>(NEWSLETTER_STORAGE_KEY, []);
}

export async function subscribeNewsletter(email: string): Promise<ApiResult<NewsletterRecord>> {
  const normalized = email.trim().toLowerCase();

  if (SERVICE_CONFIG.mode === 'remote') {
    const record = await apiRequest<NewsletterRecord>('/newsletter', {
      method: 'POST',
      body: { email: normalized },
    });
    return { data: record, source: 'remote', timestamp: new Date().toISOString() };
  }

  const record: NewsletterRecord = {
    email: normalized,
    subscribedAt: new Date().toISOString(),
  };

  const existing = getStoredSubscriptions().filter((item) => item.email !== normalized);
  writeStorage(NEWSLETTER_STORAGE_KEY, [record, ...existing]);

  return {
    data: record,
    source: 'local',
    timestamp: record.subscribedAt,
  };
}

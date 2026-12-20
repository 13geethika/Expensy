import { z } from 'zod';

import { readSessionToken } from '@/services/session';
import { useAuthStore } from '@/store/auth';

const configuredBase = process.env.EXPO_PUBLIC_API_URL?.trim();
const API_BASE_URL = (configuredBase || 'https://nestory-14p8.onrender.com').replace(/\/+$/, '');
const parsedBase = new URL(API_BASE_URL);

if (parsedBase.protocol !== 'https:') {
  throw new Error('The mobile API URL must use HTTPS.');
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = await readSessionToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError('Unable to reach NetWise. Check your connection and try again.', 0);
  }

  const raw = await response.text();
  let payload: unknown = null;
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new ApiError('The server returned an invalid response.', response.status);
    }
  }

  if (!response.ok) {
    const body = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
    if (response.status === 401) await useAuthStore.getState().clear();
    const message = typeof body.error === 'string' ? body.error : `Request failed (${response.status}).`;
    throw new ApiError(message, response.status, typeof body.code === 'string' ? body.code : undefined);
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ApiError('The server response did not match the expected data format.', response.status);
  }
  return parsed.data;
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

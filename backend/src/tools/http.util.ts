/** Raised when a vendor API returns a non-2xx response. */
export class VendorApiError extends Error {
  constructor(
    readonly vendor: string,
    readonly status: number,
    readonly body: string,
  ) {
    super(`${vendor} API returned ${status}: ${body.slice(0, 300)}`);
    this.name = 'VendorApiError';
  }
}

const DEFAULT_TIMEOUT_MS = 20_000;

/**
 * Thin fetch wrapper: enforces a timeout, raises on non-2xx, and parses JSON.
 * Vendor calls happen inside a webhook request, so an upstream that hangs must
 * not hang the whole onboarding run.
 */
export async function requestJson<T = unknown>(
  vendor: string,
  url: string,
  init: RequestInit = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const text = await response.text();

    if (!response.ok) {
      throw new VendorApiError(vendor, response.status, text);
    }

    return (text ? JSON.parse(text) : {}) as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new VendorApiError(vendor, 504, `Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

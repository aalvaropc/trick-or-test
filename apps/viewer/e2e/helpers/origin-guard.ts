import type { Page } from "@playwright/test";

/**
 * Records every request to an origin other than `allowedOrigin`.
 * Only http(s) requests count; `data:` and `blob:` URLs stay in the page.
 */
export function installOriginGuard(page: Page, allowedOrigin: string): string[] {
  const foreign: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (url.origin !== allowedOrigin) foreign.push(request.url());
  });
  return foreign;
}

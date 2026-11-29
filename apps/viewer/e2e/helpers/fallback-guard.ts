import type { Page } from "@playwright/test";

/**
 * `vite preview` answers a missing file under the base path with the index page and status 200,
 * so a status check cannot see it. This records every response to a request that is not a
 * document but whose content type is `text/html`. Call before the first navigation.
 */
export function recordHtmlFallbacks(page: Page): string[] {
  const fallbacks: string[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "document") return;
    const contentType = response.headers()["content-type"] ?? "";
    if (contentType.startsWith("text/html")) {
      fallbacks.push(`${response.status()} ${contentType} ${response.url()}`);
    }
  });
  return fallbacks;
}

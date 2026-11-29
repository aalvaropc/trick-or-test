import type { Page } from "@playwright/test";

export interface Collected {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  readonly failedRequests: string[];
  readonly badResponses: string[];
}

/** Starts recording problems on a page. Call before the first navigation. */
export function collectProblems(page: Page): Collected {
  const collected: Collected = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    badResponses: [],
  };
  page.on("console", (message) => {
    if (message.type() === "error") collected.consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => {
    collected.pageErrors.push(error.message);
  });
  page.on("requestfailed", (request) => {
    collected.failedRequests.push(`${request.url()} ${request.failure()?.errorText ?? ""}`.trim());
  });
  page.on("response", (response) => {
    if (response.status() >= 400)
      collected.badResponses.push(`${response.status()} ${response.url()}`);
  });
  return collected;
}

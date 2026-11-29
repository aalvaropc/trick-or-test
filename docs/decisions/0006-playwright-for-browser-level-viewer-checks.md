---
status: accepted
date: 2026-11-28
---

# Playwright for browser-level viewer checks

## Context and problem statement

The viewer tests run in jsdom. jsdom does not lay out pages, does not compute running animations or transition durations, and makes no network requests. Defects of that kind (horizontal overflow at 375 px, motion under `prefers-reduced-motion`, console errors, failed requests) were found on the public site and no unit test could see them. The checks need a real browser.

## Considered options

- Playwright with Chromium.
- Cypress.
- Puppeteer with hand-written assertions.
- Manual checks only.

## Decision outcome

Chosen option: **Playwright** (`@playwright/test`, pinned, devDependency of `apps/viewer`), because it ships a test runner, web server management, viewport and media emulation, and request and console events, so the suite needs no extra glue. Only Chromium is used.

- The Browser_Suite lives in `apps/viewer/e2e/` and runs only through `npm run test:browser -w trick-or-test-viewer`. It is not part of `npm run check`, so the check stays fast and needs no browser download.
- The preview server uses the fixed port 4173 with `--strictPort` and never reuses a running server.
- `e2e/` has its own `tsconfig.e2e.json`, which `test:browser` type-checks because Playwright does not.

### Consequences

- Good: layout, computed animation and network behaviour are measured in a real browser.
- Good: no change to `npm run check`.
- Bad: one more devDependency and a browser download for anyone who runs the suite.
- Bad: only Chromium is covered; other engines are not tested.
- Bad: the fixed port means Playwright runs cannot be parallel.

## Pros and cons of the options

### Playwright

- Good: runner, server management, emulation and network events included.
- Bad: browser binaries to download.

### Cypress

- Good: mature runner and tooling.
- Bad: heavier, runs its own app shell, and its network and emulation model fits this static site less directly.

### Puppeteer with hand-written assertions

- Good: small API, Chromium only.
- Bad: no runner, server management or assertions, so the project would write and maintain them.

### Manual checks only

- Good: no dependency.
- Bad: not repeatable, and the defects already found were missed this way.

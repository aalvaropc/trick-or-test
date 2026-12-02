import { expect, type Page, test } from "@playwright/test";

const RUNS = ["before", "after"] as const;

const BONE = "rgb(233, 226, 208)";
const BONE_DIM = "rgb(185, 179, 166)";

async function open(page: Page, run: (typeof RUNS)[number], width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/#/demo/${run}`);
  await expect(page.locator(".page[data-screen='verdict'] h1.page__title")).toBeVisible();
  await expect(page.locator(".strays .stray-row").first()).toBeAttached();
  await expect(page.locator(".claims .claim").first()).toBeAttached();
  await page.waitForLoadState("networkidle");
}

function css(page: Page, selector: string, property: string): Promise<string> {
  return page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
}

type Box = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
};

function box(page: Page, selector: string): Promise<Box> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top + window.scrollY,
        bottom: r.bottom + window.scrollY,
        left: r.left,
        right: r.right,
        width: r.width,
        height: r.height,
      };
    });
}

for (const run of RUNS) {
  test.describe(`polish ${run}`, () => {
    test(`16.19 / 18.22 point 3: the claims legend sits between the sentence and the first row, 16px under the sentence and 16px above the rows (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const sentence = await box(page, ".claims .claims__sentence");
      const legend = await box(page, ".claims .claims__legend");
      const rows = await box(page, ".claims .claims__rows");
      expect(legend.top - sentence.bottom).toBeCloseTo(16, 0);
      expect(rows.top - legend.bottom).toBeCloseTo(16, 0);
    });

    test(`18.9 / 18.11 point 1: the dt fills its own line; numbers that share a line share a baseline; the column gap is 22px; caption left minus number right is 8px; the note is a sibling dd of the numbers and is not forced to 100% width; the wide entry wraps with a 22px column gap (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const figure = ".verdict__figures > .verdict__figure";
      expect(await css(page, figure, "column-gap")).toBe("22px");
      expect(await css(page, `${figure}[data-wide="true"]`, "column-gap")).toBe("22px");
      expect(await css(page, `${figure} dt`, "flex-basis")).toBe("100%");
      const result = await page.evaluate(() => {
        const rows: {
          dtFills: boolean;
          ddsBelowDt: boolean;
          baselines: boolean;
          noteBasis: string[];
          captionGaps: number[];
        }[] = [];
        for (const fig of document.querySelectorAll(".verdict__figures > .verdict__figure")) {
          const dt = fig.querySelector("dt");
          const dds = [...fig.querySelectorAll(":scope > dd")];
          if (dt === null) continue;
          const figStyle = getComputedStyle(fig);
          const inner =
            fig.getBoundingClientRect().width -
            Number.parseFloat(figStyle.paddingLeft) -
            Number.parseFloat(figStyle.paddingRight);
          const dtRect = dt.getBoundingClientRect();
          const baselineOf = (el: Element): number => {
            const target = el.firstElementChild ?? el;
            const probe = document.createElement("span");
            probe.style.cssText = "display:inline-block;width:0;height:0";
            target.insertBefore(probe, target.firstChild);
            const y = probe.getBoundingClientRect().bottom;
            probe.remove();
            return y;
          };
          const lines = new Map<number, number[]>();
          for (const dd of dds) {
            const top = Math.round(dd.getBoundingClientRect().top);
            const list = lines.get(top) ?? [];
            list.push(baselineOf(dd));
            lines.set(top, list);
          }
          const captionGaps: number[] = [];
          for (const dd of dds) {
            const n = dd.querySelector(".verdict__figure-number")?.getBoundingClientRect();
            const c = dd.querySelector(".verdict__figure-caption")?.getBoundingClientRect();
            if (n !== undefined && c !== undefined) captionGaps.push(c.left - n.right);
          }
          rows.push({
            dtFills: Math.abs(dtRect.width - inner) <= 1,
            ddsBelowDt: dds.every((dd) => dd.getBoundingClientRect().top >= dtRect.bottom - 0.5),
            baselines: [...lines.values()].every((ys) => Math.max(...ys) - Math.min(...ys) <= 1),
            noteBasis: dds
              .filter((dd) => dd.classList.contains("verdict__figure-note"))
              .map((dd) => getComputedStyle(dd).flexBasis),
            captionGaps,
          });
        }
        return rows;
      });
      expect(result.length).toBeGreaterThan(0);
      for (const row of result) {
        expect(row.dtFills).toBe(true);
        expect(row.ddsBelowDt).toBe(true);
        expect(row.baselines).toBe(true);
        for (const basis of row.noteBasis) expect(basis).not.toBe("100%");
        for (const gap of row.captionGaps) expect(gap).toBeCloseTo(8, 0);
      }
      // The note is a sibling dd of the numbers.
      const notes = page.locator(".verdict__figures > .verdict__figure > dd.verdict__figure-note");
      expect(await notes.count()).toBeGreaterThan(0);
    });

    test(`18.9 the row gaps of an entry that wraps are 6px, and 4px in the wide entry (${run})`, async ({
      page,
    }) => {
      await open(page, run, 375);
      const figure = ".verdict__figures > .verdict__figure";
      expect(await css(page, `${figure}:not([data-wide="true"])`, "row-gap")).toBe("6px");
      expect(await css(page, `${figure}[data-wide="true"]`, "row-gap")).toBe("4px");
    });

    test(`18.18 point 2: arrow, number and caption of each check item share a baseline within 1px, 10px apart, the caption starts at or right of the number's right edge plus 10px and never under it, also after the test narrows an item to 150px (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const measure = () =>
        page.evaluate(() => {
          const out: { arrowGap: number; numberGap: number; spread: number }[] = [];
          for (const li of document.querySelectorAll(".checks__band > li")) {
            const arrow = li.querySelector(".checks__arrow");
            const number = li.querySelector(".checks__number");
            const caption = li.querySelector(".checks__caption");
            if (number === null || caption === null) continue;
            const base = (el: Element) => {
              const probe = document.createElement("span");
              probe.style.cssText = "display:inline-block;width:0;height:0";
              el.insertBefore(probe, el.firstChild);
              const y = probe.getBoundingClientRect().bottom;
              probe.remove();
              return y;
            };
            const ys = [base(number), base(caption)];
            if (arrow !== null) ys.push(base(arrow));
            const n = number.getBoundingClientRect();
            const c = caption.getBoundingClientRect();
            out.push({
              arrowGap: arrow === null ? 10 : n.left - arrow.getBoundingClientRect().right,
              numberGap: c.left - n.right,
              spread: Math.max(...ys) - Math.min(...ys),
            });
          }
          return out;
        });
      const check = (items: Awaited<ReturnType<typeof measure>>) => {
        expect(items.length).toBeGreaterThan(0);
        for (const item of items) {
          expect(item.spread).toBeLessThanOrEqual(1);
          expect(item.arrowGap).toBeCloseTo(10, 0);
          expect(item.numberGap).toBeGreaterThanOrEqual(9.5);
        }
      };
      check(await measure());
      await page.evaluate(() => {
        for (const li of document.querySelectorAll<HTMLElement>(".checks__band > li")) {
          li.style.flex = "none";
          li.style.width = "150px";
        }
      });
      check(await measure());
    });

    test(`18.22 / 18.34 point 4: the claim name is 16px, bone, and the computed font-variant-ligatures of the screen root and of a claim name is none (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const name = ".claims .claim .claim__name";
      expect(await css(page, name, "font-size")).toBe("16px");
      expect(await css(page, name, "color")).toBe(BONE);
      expect(await css(page, name, "font-variant-ligatures")).toBe("none");
      expect(await css(page, ".page[data-screen='verdict']", "font-variant-ligatures")).toBe(
        "none",
      );
    });

    test(`16.20 / 16.21 point 5: p.strays__note is 14px, bone-dim, 16px under the line; when span.strays__twins exists it is inside that paragraph with the same size and colour (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const note = ".strays > p.strays__note";
      expect(await css(page, note, "font-size")).toBe("14px");
      expect(await css(page, note, "color")).toBe(BONE_DIM);
      const line = await box(page, ".strays > p.verdict__block-line");
      const noteBox = await box(page, note);
      expect(noteBox.top - line.bottom).toBeCloseTo(16, 0);
      const twins = page.locator(".strays > p.strays__note > span.strays__twins");
      if ((await twins.count()) > 0) {
        expect(await css(page, ".strays__twins", "font-size")).toBe("14px");
        expect(await css(page, ".strays__twins", "color")).toBe(BONE_DIM);
      }
    });

    test(`18.23 point 6: in each row with a through-line, the line and the first link have centres within 2px, the first link starts 16px right of the line, the line top is 4px under the squares, and every link is at least 44px high (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const rows = await page.evaluate(() => {
        const out: {
          centreGap: number;
          linkOffset: number;
          lineTop: number;
          minLink: number;
        }[] = [];
        for (const row of document.querySelectorAll(".strays .stray-row")) {
          const line = row.querySelector(".stray-row__through-line");
          const links = [...row.querySelectorAll(".stray-row__links a")];
          const squares = row.querySelector(".stray-row__squares");
          const first = links[0];
          if (line === null || first === undefined || squares === null) continue;
          const l = line.getBoundingClientRect();
          const a = first.getBoundingClientRect();
          out.push({
            centreGap: Math.abs((l.top + l.bottom) / 2 - (a.top + a.bottom) / 2),
            linkOffset: a.left - l.right,
            lineTop: l.top - squares.getBoundingClientRect().bottom,
            minLink: Math.min(...links.map((el) => el.getBoundingClientRect().height)),
          });
        }
        return out;
      });
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.centreGap).toBeLessThanOrEqual(2);
        expect(row.linkOffset).toBeCloseTo(16, 0);
        expect(row.lineTop).toBeCloseTo(4, 0);
        expect(row.minLink).toBeGreaterThanOrEqual(44);
      }
    });

    test(`16.24 point 7: each stray link href starts with #/mutant/, the tail re-encoded with encodeURIComponent after decodeURIComponent is the same string, and following the first link shows the Specimen of the same file and line (${run})`, async ({
      page,
    }) => {
      await open(page, run, 1280);
      const links = page.locator(".strays .stray-row__links a[aria-label]");
      const hrefs = await links.evaluateAll((els) =>
        els.map((el) => el.getAttribute("href") ?? ""),
      );
      expect(hrefs.length).toBeGreaterThan(0);
      for (const href of hrefs) {
        expect(href.startsWith("#/mutant/")).toBe(true);
        const tail = href.slice("#/mutant/".length);
        expect(encodeURIComponent(decodeURIComponent(tail))).toBe(tail);
      }
      const text = ((await links.first().textContent()) ?? "").trim();
      const at = text.lastIndexOf(":");
      const file = text.slice(0, at);
      const line = text.slice(at + 1);
      await links.first().click();
      await expect(page.locator(".specimen__where")).toBeVisible();
      await expect(page.locator(".specimen__where code")).toHaveText(file);
      await expect(page.locator(".specimen__where span")).toHaveText(line);
    });
  });
}

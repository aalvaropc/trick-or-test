import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FontLicences } from "../../src/app/FontLicences";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return cssFiles(path);
    return name.endsWith(".css") ? [path] : [];
  });
}

describe("font licences", () => {
  it("8.4 three licence headings IM Fell English, JetBrains Mono and IBM Plex Sans, and exactly three [data-licence] elements, each holding a SIL Open Font License text", () => {
    const { container } = render(<FontLicences />);
    const headings = [...container.querySelectorAll("h2")].map((h) => h.textContent);
    expect(headings).toEqual(["IM Fell English", "JetBrains Mono", "IBM Plex Sans"]);
    const texts = container.querySelectorAll("[data-licence]");
    expect(texts).toHaveLength(3);
    for (const text of texts) {
      expect(text.textContent).toMatch(/SIL OPEN FONT LICENSE/i);
    }
  });

  it("8.4 the sentence reads The licence text of IM Fell English, JetBrains Mono and IBM Plex Sans. All three are under the SIL Open Font License 1.1.", () => {
    const { container } = render(<FontLicences />);
    const summary = container.querySelector("summary");
    const sentence = summary?.nextElementSibling;
    expect(sentence?.tagName).toBe("P");
    expect(sentence?.textContent).toBe(
      "The licence text of IM Fell English, JetBrains Mono and IBM Plex Sans. All three are under the SIL Open Font License 1.1.",
    );
  });

  it("8.4 the third licence text is not a pre element", () => {
    const { container } = render(<FontLicences />);
    const texts = container.querySelectorAll("[data-licence]");
    expect(texts[2]?.tagName).toBe("CODE");
    expect(container.querySelectorAll("pre")).toHaveLength(2);
  });

  it("8.5 no remote font URL in index.html or any css under src", () => {
    const files = [join(root, "index.html"), ...cssFiles(join(root, "src"))];
    for (const file of files) {
      expect(readFileSync(file, "utf8")).not.toMatch(/https?:\/\//);
    }
  });

  it("8.5 there is no public/fonts directory", () => {
    expect(existsSync(join(root, "public/fonts"))).toBe(false);
  });

  it("8.1 apps/viewer/package.json holds @fontsource/ibm-plex-sans at the exact version 5.3.0 in dependencies", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      dependencies: Record<string, string>;
    };
    expect(pkg.dependencies["@fontsource/ibm-plex-sans"]).toBe("5.3.0");
  });

  it("8.3 only the weights 400 and 600 are imported", () => {
    const source = readFileSync(join(root, "src/fonts/fonts.ts"), "utf8");
    const imports = [...source.matchAll(/@fontsource\/ibm-plex-sans\/([^"]+)"/g)].map((m) => m[1]);
    expect(imports.sort()).toEqual(["latin-400.css", "latin-600.css"]);
  });
});

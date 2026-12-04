// Successor of font-licences.licence-file.test.ts, retired in a deletion-only commit for the link
// preview (share-preview 3.3). Every test is kept word for word except the first "8.5", which now
// lets index.html hold the two absolute addresses of the link preview, exactly, and nothing else.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const require = createRequire(import.meta.url);

const LICENCE_FILE = join(root, "public/font-licenses.txt");
const SENTENCE =
  "The licence text of IM Fell English, JetBrains Mono and IBM Plex Sans. All three are under the SIL Open Font License 1.1.";
const FAMILIES = [
  { name: "IM Fell English", slug: "im-fell-english" },
  { name: "JetBrains Mono", slug: "jetbrains-mono" },
  { name: "IBM Plex Sans", slug: "ibm-plex-sans" },
] as const;

/** The only absolute addresses index.html may hold: og:image first, then og:url (share-preview 1.6, 1.7). */
const PREVIEW_ADDRESSES = [
  "https://aalvaropc.github.io/trick-or-test/social-preview.png",
  "https://aalvaropc.github.io/trick-or-test/",
] as const;

/** The text with each preview address removed where it is a whole quoted attribute value. */
function withoutPreviewAddresses(text: string): string {
  return PREVIEW_ADDRESSES.reduce((rest, address) => rest.replaceAll(`"${address}"`, '""'), text);
}

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return cssFiles(path);
    return name.endsWith(".css") ? [path] : [];
  });
}

function dependencies(): Record<string, string> {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
    dependencies: Record<string, string>;
  };
  return pkg.dependencies;
}

interface Section {
  heading: string;
  body: string;
}

/**
 * Split the licence file on its lines of "=": the text before the first one, then for each family
 * the heading between two such lines and the body up to the next one. One blank line opens a body
 * and the blank lines that close it are dropped, so a body equals a LICENSE file ending in "\n".
 */
function readLicenceFile(): { preamble: string[]; sections: Section[] } {
  const lines = readFileSync(LICENCE_FILE, "utf8").split("\n");
  const marks = lines.flatMap((line, index) => (/^=+$/.test(line) ? [index] : []));
  const sections: Section[] = [];
  for (let k = 0; k < marks.length; k += 2) {
    const open = marks[k] ?? 0;
    const close = marks[k + 1] ?? open;
    const next = marks[k + 2] ?? lines.length;
    sections.push({
      heading: lines.slice(open + 1, close).join("\n"),
      body: `${lines
        .slice(close + 1, next)
        .join("\n")
        .replace(/^\n/, "")
        .replace(/\n+$/, "")}\n`,
    });
  }
  return { preamble: lines.slice(0, marks[0] ?? lines.length), sections };
}

describe("font licences file", () => {
  it("8.4 public/font-licenses.txt holds the sentence The licence text of IM Fell English, JetBrains Mono and IBM Plex Sans. All three are under the SIL Open Font License 1.1. on a line of its own before the first section", () => {
    expect(existsSync(LICENCE_FILE)).toBe(true);
    expect(readLicenceFile().preamble).toContain(SENTENCE);
  });

  it("8.4 one section per family, IM Fell English, JetBrains Mono and IBM Plex Sans in that order, each headed by the family, its package and its pinned version", () => {
    const pinned = dependencies();
    const headings = readLicenceFile().sections.map((section) => section.heading);
    expect(headings).toEqual(
      FAMILIES.map(
        ({ name, slug }) => `${name} (@fontsource/${slug} ${pinned[`@fontsource/${slug}`]})`,
      ),
    );
  });

  it("8.4 each section holds the copyright notice and the licence text byte for byte as the LICENSE file of its @fontsource package", () => {
    const { sections } = readLicenceFile();
    FAMILIES.forEach(({ slug }, index) => {
      const licence = readFileSync(require.resolve(`@fontsource/${slug}/LICENSE`), "utf8");
      expect(licence).toMatch(/SIL OPEN FONT LICENSE Version 1\.1/);
      expect(sections[index]?.body, slug).toBe(licence);
    });
  });

  it("8.4 every @fontsource dependency of apps/viewer has a section", () => {
    const headings = readLicenceFile().sections.map((section) => section.heading);
    for (const [name, version] of Object.entries(dependencies())) {
      if (!name.startsWith("@fontsource/")) continue;
      expect(
        headings.some((heading) => heading.endsWith(`(${name} ${version})`)),
        name,
      ).toBe(true);
    }
  });

  it("8.5 share-preview 3.3 no remote font URL in index.html or any css under src, index.html holding only the two addresses of the link preview", () => {
    const indexHtml = join(root, "index.html");
    const files = [indexHtml, ...cssFiles(join(root, "src"))];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(file === indexHtml ? withoutPreviewAddresses(text) : text).not.toMatch(/https?:\/\//);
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

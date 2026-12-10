import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

const PIXEL_PATH = new URL("../themes/pixel.css", import.meta.url);
const PIXEL = ':root[data-theme-preset="pixel"]:not(.dark)';
// A dark host area (`.app-theme-scope.dark`) must keep Default dark, which
// `.dark` already declares, so the reset only targets light host areas.
const HOST_RESET = `${PIXEL} .app-theme-scope:not(.dark, [data-mcpjam-chrome])`;
// MCPJam's own UI inside a host area gets the Pixel tokens back.
const CHROME = `${PIXEL} [data-mcpjam-chrome]:not(.dark, .dark *)`;

/** Splits a selector list on its top-level commas, not those inside `:not()`. */
function splitSelectors(list: string): string[] {
  const items: string[] = [];
  let depth = 0;
  let item = "";
  for (const char of list) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      items.push(item);
      item = "";
    } else {
      item += char;
    }
  }
  return [...items, item].map((text) => text.replace(/\s+/g, " ").trim());
}

/**
 * The custom properties declared in the first rule whose selector list has
 * `selector` as one of its items (the Default light tokens live under
 * `.theme-preview-light, :root`).
 */
function parseBlock(css: string, selector: string): Record<string, string> {
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const blocks = source.matchAll(/([^{}]+)\{([^{}]*)\}/g);
  for (const [, rawSelector, body] of blocks) {
    if (!splitSelectors(rawSelector).includes(selector)) continue;
    const vars: Record<string, string> = {};
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      vars[name] = value.replace(/\s+/g, " ").trim();
    }
    return vars;
  }
  throw new Error(`No block for selector ${selector}`);
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map(
    (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
  );
  const [r, g, b] = channels.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("Pixel theme preset", () => {
  it("only applies Pixel in light mode", () => {
    expect(existsSync(PIXEL_PATH)).toBe(true);
    const css = read("../themes/pixel.css");
    expect(css).toContain(PIXEL);
    expect(css).not.toContain('.app-theme-scope[data-theme-preset="pixel"]');
  });

  it("lets the Settings preview render in Pixel", () => {
    const css = read("../themes/pixel.css");
    expect(parseBlock(css, ".theme-preview-pixel")).toEqual(
      parseBlock(css, PIXEL),
    );
  });

  it("gives MCPJam's own UI inside a host area the Pixel tokens", () => {
    const css = read("../themes/pixel.css");
    expect(parseBlock(css, CHROME)).toEqual(parseBlock(css, PIXEL));
  });

  it("keeps shapes out of host areas and dark areas", () => {
    const css = read("../themes/pixel-shapes.css").replace(/\s+/g, " ");
    const limit = css.match(/ to \( ?(.*?) ?\) \{/)?.[1] ?? "";
    expect(splitSelectors(limit)).toEqual([
      ".app-theme-scope:not([data-mcpjam-chrome])",
      ".dark",
      ".theme-preview-light",
    ]);
    // Only a compare pane's frame is styled outside the scope.
    const outside = css
      .slice(css.lastIndexOf("} }") + 3)
      .replace(/\/\*.*?\*\//g, "");
    const selectors = [...outside.matchAll(/([^{}]+)\{/g)].map(([, s]) => s);
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors) {
      expect(selector.trim()).toMatch(
        /^:root\[data-theme-preset="pixel"\]:not\(\.dark\) \[data-slot="compare-pane"\]:not\(\.dark, \.dark \*\)/,
      );
    }
  });

  it("gives host areas back the font they inherit in Default", () => {
    const css = read("../themes/pixel.css").replace(/\s+/g, " ");
    const [, font] =
      css.match(
        /\.app-theme-scope:not\(\[data-mcpjam-chrome\]\) \{ font-family: ([^;]+);/,
      ) ?? [];
    const indexCss = read("../index.css");
    const defaults = {
      ...parseBlock(read("../tokens.css"), ":root"),
      ...parseBlock(indexCss, ":root"),
    };
    expect(font).toBe(defaults["--font-sans"]);
  });

  it("uses the handbook values", () => {
    const pixel = parseBlock(read("../themes/pixel.css"), PIXEL);
    expect(pixel).toMatchObject({
      "--background": "#fbfbf8",
      "--card": "#ffffff",
      "--secondary": "#f4f2ea",
      "--muted": "#f4f2ea",
      "--accent": "#fff1d6",
      "--border": "#e6e2d5",
      "--input": "#dcd7c7",
      "--foreground": "#1a1a17",
      "--muted-foreground": "#69675e",
      "--primary": "#ff5229",
      "--primary-foreground": "#1a1a17",
      "--ring": "#ff5229",
      "--radius": "2px",
      "--chrome-hover": "#ebe7da",
    });
  });

  it("keeps small text at 4.5:1", () => {
    const p = parseBlock(read("../themes/pixel.css"), PIXEL);
    const pairs: Array<[string, string]> = [
      ...["--background", "--card", "--secondary", "--accent"].flatMap(
        (surface): Array<[string, string]> => [
          ["--foreground", surface],
          ["--muted-foreground", surface],
        ],
      ),
      ["--primary-foreground", "--primary"],
      ["--primary-strong-foreground", "--primary-strong"],
      ["--primary-strong", "--background"],
      ["--muted-foreground", "--chrome-hover"],
      ["--sidebar-foreground", "--sidebar"],
      ["--sidebar-foreground", "--sidebar-accent"],
      ["--sidebar-foreground", "--chrome-hover"],
    ];
    for (const [text, surface] of pairs) {
      expect(
        contrast(p[text], p[surface]),
        `${text} on ${surface}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps status text at 4.5:1 on every surface it sits on", () => {
    const tokens = parseBlock(read("../themes/pixel.css"), PIXEL);
    const shapes = read("../themes/pixel-shapes.css");
    for (const status of ["success", "warning", "destructive"]) {
      const [, color] =
        shapes.match(
          new RegExp(`\\.text-${status}\\b[^{]*\\{\\s*color: (#[0-9a-f]{6});`),
        ) ?? [];
      for (const surface of ["--background", "--card", "--muted", "--accent"]) {
        expect(
          contrast(color, tokens[surface]),
          `${status} on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("resets Pixel-only tokens inside host areas", () => {
    const css = read("../themes/pixel.css");
    const pixel = parseBlock(css, PIXEL);
    const reset = parseBlock(css, HOST_RESET);
    const indexCss = read("../index.css");
    const scope = parseBlock(indexCss, ".app-theme-scope");
    // index.css imports tokens.css first, so its own :root wins the cascade.
    const defaults = {
      ...parseBlock(read("../tokens.css"), ":root"),
      ...parseBlock(indexCss, ":root"),
    };

    const leaking = Object.keys(pixel).filter((name) => !(name in scope));
    expect(Object.keys(reset).sort()).toEqual(leaking.sort());
    for (const name of leaking) {
      // A shell can hand its own font and shadows down as `--host-*`; Default
      // is then the fallback.
      const handedDown = reset[name].match(/^var\( ?--host-[\w-]+, (.*?) ?\)$/);
      expect(handedDown?.[1] ?? reset[name], name).toBe(defaults[name]);
    }
  });
});

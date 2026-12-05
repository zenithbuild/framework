import { describe, expect, test } from "bun:test";
import { chromium } from "playwright";
import { startSiteDevServer } from "./helpers/dev-server";

describe("Approved v1 website", () => {
  test("uses the signed-off desktop and mobile typography, panel, and section geometry", async () => {
    const port = 4149;
    const server = process.env.ZENITH_SITE_TEST_ORIGIN ? null : await startSiteDevServer(port);
    const origin = process.env.ZENITH_SITE_TEST_ORIGIN || `http://localhost:${port}`;
    const browser = await chromium.launch();
    try {
      for (const width of [390, 1440]) {
        const mobile = width === 390;
        const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => { if (message.type() === "error" && /Zenith (?:Runtime|Router)/.test(message.text())) errors.push(message.text()); });
        await page.goto(origin);
        await page.waitForFunction(() => document.documentElement.dataset.zenithIntroState === "complete");
        await page.evaluate(() => document.fonts.ready);
        const heading = page.locator("#hero-title");
        const type = await heading.evaluate((element) => {
          const style = getComputedStyle(element);
          return [style.fontFamily.split(",")[0].replaceAll('"', ""), style.fontWeight, style.fontSize, style.lineHeight, style.letterSpacing];
        });
        expect(type).toEqual(["Bricolage Grotesque", "600", mobile ? "52px" : "64px", mobile ? "52px" : "64px", mobile ? "-1.56px" : "-1.92px"]);
        const bounds = await heading.boundingBox();
        expect(bounds?.height).toBe(mobile ? 156 : 192);
        const faces = await page.evaluate(() => [...document.fonts].filter((font) => font.status === "loaded").map((font) => font.family.replaceAll('"', "")));
        for (const face of ["Bricolage Grotesque", "Roboto", "IBM Plex Mono"]) expect(faces).toContain(face);
        const panel = await page.locator("[data-hero-panel]").boundingBox();
        const install = await page.locator("[data-hero-start] .copy-box").boundingBox();
        expect([panel?.width, panel?.height]).toEqual(mobile ? [358, 454] : [792, 464]);
        expect([install?.width, install?.height]).toEqual(mobile ? [358, 48] : [440, 48]);
        const pipeline = await page.locator("#how-it-works").boundingBox();
        expect(pipeline?.y).toBe(mobile ? 983 : 649);
        if (mobile) {
          expect(await page.locator(".hero-source p").last().isVisible()).toBe(true);
          expect(await page.getByRole("button", { name: "Show the string-handler error" }).isVisible()).toBe(true);
          await page.getByRole("tab", { name: "Failing build" }).click();
          await page.waitForFunction(() => document.querySelector("[data-hero-panel]")?.getAttribute("data-hero-state") === "failed");
          await page.getByRole("button", { name: "Reset" }).click();
          await page.waitForFunction(() => document.querySelector("[data-hero-panel]")?.getAttribute("data-hero-state") === "compiled");
        }
        const routes = [
          { path: "/how-it-works/compiler", x: mobile ? 16 : 80, y: mobile ? 133 : 169 },
          { path: "/performance", x: mobile ? 16 : 80, y: mobile ? 135 : 187 },
          { path: "/docs/routing/pages-layouts-and-dynamic-routes", x: mobile ? 16 : 392, y: mobile ? 256 : 163 },
        ];
        if (!mobile) routes.push({ path: "/showcase", x: 80, y: 207 });
        for (const route of routes) {
          await page.goto(origin + route.path);
          await page.evaluate(() => document.fonts.ready);
          const title = page.getByRole("heading", { level: 1 });
          const box = await title.boundingBox();
          expect([box?.x, box?.y]).toEqual([route.x, route.y]);
          expect(await title.evaluate((el) => getComputedStyle(el).fontSize)).toBe(mobile ? "52px" : "64px");
          if (route.path.startsWith("/docs/")) {
            expect(await page.locator(".docs-breadcrumbs").evaluate((el) => getComputedStyle(el).textTransform)).toBe("uppercase");
            expect(await page.locator("[data-docs-edit]").isVisible()).toBe(!mobile);
          }
        }
        expect(errors).toEqual([]);
        await page.close();
      }
    } finally {
      await browser.close();
      await server?.stop();
    }
  }, 150_000);
});

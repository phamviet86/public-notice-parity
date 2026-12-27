// Opens dist/index.html from disk with the network blocked. Needs Playwright with Chromium, which is
// not a dependency of this package. Without it the test is skipped, unless REQUIRE_BROWSER=1.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { if (process.env.REQUIRE_BROWSER) throw new Error("Playwright is not installed."); }
const skip = chromium ? false : "Playwright is not installed";
const url = new URL("../dist/index.html", import.meta.url).href;

let browser;
before(async () => { if (chromium) browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
  await context.setOffline(true);
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  page.on("request", (r) => { if (r.url() !== url) requests.push(r.url()); });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(url);
  return { page, requests, errors, close: () => context.close() };
}

test("runs the sample offline and shows the grid", { skip }, async () => {
  const { page, requests, errors, close } = await open();
  await page.getByRole("button", { name: "Load a sample notice" }).click();
  assert.equal(await page.locator("#verdict").textContent(), "2 facts differ");
  assert.equal(await page.evaluate(() => document.activeElement.id), "verdict");
  assert.deepEqual(await page.locator("thead th").allTextContents(), ["Fact", "English", "Spanish", "French", "Arabic"]);
  const time = page.locator("tr.mismatch", { hasText: "French differs from the others" });
  assert.match(await time.locator("td.different").textContent(), /13 h 30.*Different/s);
  assert.match(await page.locator("tr.resolved th").textContent(), /can mean 4 October 2027 or 10 April 2027/);
  assert.equal(await page.locator(".fixes li").count(), 2);
  // Right-to-left text keeps its direction and language.
  const arabic = page.locator(".text[lang=ar]");
  assert.equal(await arabic.getAttribute("dir"), "rtl");
  assert.equal(await arabic.evaluate((e) => getComputedStyle(e).direction), "rtl");
  // A fact in the grid leads to its place in the text.
  await time.locator("td.different a").click();
  assert.match(await page.evaluate(() => document.querySelector(":target").textContent), /13 h 30/);
  assert.match(await page.locator("main, header").allTextContents().then((x) => x.join(" ")), /facts, not meaning/);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  await close();
});

test("detects the language and lets a person change it", { skip }, async () => {
  const { page, close } = await open();
  await page.locator("textarea").nth(0).fill("The office is open on 3 May 2027 for you.");
  await page.locator("textarea").nth(1).fill("Le bureau est ouvert le 3 mai 2027 pour vous.");
  const second = page.getByLabel("Language").nth(1);
  assert.equal(await second.locator("option:checked").textContent(), "Detected: French");
  await page.getByRole("button", { name: "Check the facts" }).click();
  assert.equal(await page.locator("#verdict").textContent(), "The facts match");
  await second.selectOption("es");
  assert.ok(await page.locator("#stale").isVisible());
  await page.getByRole("button", { name: "Check the facts" }).click();
  assert.deepEqual(await page.locator("thead th").allTextContents(), ["Fact", "English", "Spanish"]);
  assert.notEqual(await page.locator("#verdict").textContent(), "The facts match");
  await close();
});

test("trusted version, reference date, adding and removing versions, empty text", { skip }, async () => {
  const { page, close } = await open();
  await page.getByRole("button", { name: "Check the facts" }).click();
  assert.match(await page.locator("#error").textContent(), /Version 1 is empty/);
  for (let i = 0; i < 8; i++) await page.getByRole("button", { name: "Add a language" }).click();
  assert.ok(await page.getByRole("button", { name: "Add a language" }).isDisabled());
  for (let i = 0; i < 8; i++) await page.getByRole("button", { name: /Remove version/ }).last().click();
  await page.locator("textarea").nth(0).fill("The office is closed on Friday 9 March for you.");
  await page.locator("textarea").nth(1).fill("La oficina cierra el viernes 9 de marzo para usted.");
  await page.getByLabel("A day near the event").fill("2027-02-01");
  await page.getByLabel("Version to trust").selectOption("0");
  await page.getByRole("button", { name: "Check the facts" }).click();
  assert.equal(await page.locator("#verdict").textContent(), "2 weekdays do not fit their dates");
  assert.match(await page.locator("thead").textContent(), /trusted/);
  await close();
});

test("trust stays with its version when another is removed, and goes with it", { skip }, async () => {
  const { page, close } = await open();
  await page.getByRole("button", { name: "Add a language" }).click();
  for (const [i, t] of ["12", "13", "14"].entries()) await page.locator("textarea").nth(i).fill(t);
  const trust = page.getByLabel("Version to trust");
  await trust.selectOption("1");
  await page.getByRole("button", { name: "Remove version 1" }).click();
  assert.equal(await trust.inputValue(), "0");
  await page.getByRole("button", { name: "Check the facts" }).click();
  assert.match(await page.locator(".fixes").textContent(), /change “14” to 13/);
  await page.getByRole("button", { name: "Add a language" }).click();
  await page.getByRole("button", { name: "Remove version 1" }).click();
  assert.equal(await trust.inputValue(), "");
  await close();
});

test("a missing year is marked in words", { skip }, async () => {
  const { page, close } = await open();
  await page.locator("textarea").nth(0).fill("The office is closed on March 8, 2028 for you.");
  await page.locator("textarea").nth(1).fill("Le bureau est fermé le 8 mars pour vous.");
  await page.getByRole("button", { name: "Check the facts" }).click();
  assert.equal(await page.locator("#verdict").textContent(), "1 fact is unclear");
  assert.match(await page.locator("td.ambiguous").textContent(), /8 mars.*No year/s);
  assert.match(await page.locator(".fixes").textContent(), /French: check “8 mars”\. It has no year/);
  await close();
});

test("a dash that may be a minus sign is marked in words", { skip }, async () => {
  const { page, close } = await open();
  await page.locator("textarea").nth(0).fill("-€50 for you and the family");
  await page.locator("textarea").nth(1).fill("50 € pour vous et la famille");
  await page.getByRole("button", { name: "Check the facts" }).click();
  assert.match(await page.locator("td.ambiguous").textContent(), /Minus sign\?/);
  await close();
});

test("section titles in the grid are row group headers", { skip }, async () => {
  const { page, close } = await open();
  await page.getByRole("button", { name: "Load a sample notice" }).click();
  assert.deepEqual(await page.locator("tr.group th").evaluateAll((xs) => xs.map((x) => [x.scope, x.getAttribute("role"), x.closest("tbody") !== null])), [["rowgroup", "rowheader", true], ["rowgroup", "rowheader", true]]);
  await close();
});

test("works with the keyboard alone", { skip }, async () => {
  const { page, close } = await open();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement.id) === "sample") break;
  }
  assert.equal(await page.evaluate(() => document.activeElement.id), "sample");
  assert.notEqual(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), "none");
  await page.keyboard.press("Enter");
  assert.ok(await page.locator("table").isVisible());
  await close();
});

for (const width of [320, 390, 768, 1280]) {
  test(`no sideways page scroll at ${width} px`, { skip }, async () => {
    const { page, close } = await open({ viewport: { width, height: 800 } });
    await page.getByRole("button", { name: "Load a sample notice" }).click();
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    assert.ok(w[0] <= w[1], `${w}`);
    if (width < 700) assert.ok(await page.locator("td.cell .who").first().isVisible());
    await close();
  });
}

for (const colorScheme of ["light", "dark"]) {
  test(`text contrast is at least 4.5 to 1, ${colorScheme}`, { skip }, async () => {
    const { page, close } = await open({ colorScheme });
    const low = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      const lum = (name) => {
        const [r, g, b] = css.getPropertyValue(name).trim().match(/[\da-f]{2}/gi).map((x) => parseInt(x, 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
      const text = [["--ink", "--paper"], ["--ink", "--sheet"], ["--ink", "--stop-bg"], ["--soft", "--paper"], ["--soft", "--sheet"], ["--soft", "--stop-bg"], ["--sign", "--sheet"], ["--sign", "--paper"], ["--on-sign", "--sign"], ["--on-top", "--top"], ["--stop", "--stop-bg"], ["--stop", "--paper"], ["--ask", "--ask-bg"], ["--ask", "--sheet"], ["--ask", "--paper"]];
      const shapes = [["--field", "--sheet"], ["--field", "--paper"], ["--strand", "--sheet"], ["--stop", "--sheet"]];
      return [...text.filter(([a, b]) => ratio(a, b) < 4.5), ...shapes.filter(([a, b]) => ratio(a, b) < 3)].map(([a, b]) => `${a} on ${b}: ${ratio(a, b).toFixed(2)}`);
    });
    assert.deepEqual(low, []);
    await close();
  });
}

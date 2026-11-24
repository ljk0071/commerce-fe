/**
 * Checks prompts.html, the portfolio prompt log: html-validate, then axe (WCAG 2.2 AA tags) and horizontal
 * overflow at 390x844 dark and 1280x900 light. Saves a full-page screenshot of each view to .tools/check-prompts/.
 * Exits 1 on any validation error, axe violation or overflow.
 *
 *   npm run check:prompts
 */
import { mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "@playwright/test";
import { HtmlValidate } from "html-validate";

const FILE = fileURLToPath(new URL("../prompts.html", import.meta.url));
const OUT = fileURLToPath(new URL("../.tools/check-prompts/", import.meta.url));
const TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const VIEWS = [
  { name: "390x844-dark", viewport: { width: 390, height: 844 }, colorScheme: "dark", isMobile: true, hasTouch: true },
  { name: "1280x900-light", viewport: { width: 1280, height: 900 }, colorScheme: "light" },
];

const problems = [];

const report = await new HtmlValidate({ extends: ["html-validate:recommended"] }).validateFile(FILE);
for (const { messages } of report.results) {
  for (const m of messages) problems.push(`html-validate ${m.line}:${m.column} ${m.ruleId}: ${m.message}`);
}
console.log(`html-validate: ${report.errorCount} errors, ${report.warningCount} warnings`);

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const { name, ...options } of VIEWS) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.goto(pathToFileURL(FILE).href);
    const screenshot = `${OUT}${name}.png`;
    await page.screenshot({ path: screenshot, fullPage: true });

    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    for (const v of violations) problems.push(`${name} axe ${v.id}: ${v.nodes.map((node) => node.target.join(" ")).join(", ")}`);

    // Elements whose right edge passes the viewport, when the page scrolls sideways.
    const overflow = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth <= width) return [];
      return [...document.body.querySelectorAll("*")]
        .filter((el) => el.getBoundingClientRect().right > width + 0.5)
        .map((el) => `${el.tagName.toLowerCase()}${el.className ? `.${el.className}` : ""}`)
        .slice(0, 5);
    });
    if (overflow.length > 0) problems.push(`${name} horizontal overflow: ${overflow.join(", ")}`);

    console.log(`${name}: ${violations.length} axe violations, ${overflow.length > 0 ? "overflows" : "no overflow"}, screenshot ${screenshot}`);
    await context.close();
  }
} finally {
  await browser.close();
}

for (const problem of problems) console.error(`FAIL ${problem}`);
if (problems.length > 0) process.exitCode = 1;
else console.log("prompts.html passes.");

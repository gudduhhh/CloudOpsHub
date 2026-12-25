import { chromium } from "playwright";
import fs from "node:fs";

const base = "http://localhost:3000";
const output = "docs/screenshots";

fs.mkdirSync(output, { recursive: true });

const email = process.env.SCREENSHOT_EMAIL;
const password = process.env.SCREENSHOT_PASSWORD;

if (!email || !password) {
  throw new Error("Set SCREENSHOT_EMAIL and SCREENSHOT_PASSWORD first.");
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
});

async function save(name: string, path: string) {
  await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.screenshot({
    path: `${output}/${name}.png`,
    fullPage: true,
  });
  console.log(`Saved ${name}.png`);
}

await page.goto(`${base}/login`, { waitUntil: "networkidle" });

await page.getByLabel("Work email").fill(email);
await page.getByLabel("Password").fill(password);
await page.getByRole("button", { name: /sign in/i }).click();

await page.waitForURL("**/dashboard");
await page.waitForTimeout(1500);

await save("overview", "/dashboard");
await save("shipments", "/shipments");
await save("alerts", "/alerts");
await save("sensors", "/sensors");
await save("reports", "/reports");
await save("settings-profile", "/settings?section=profile");
await save("settings-organization", "/settings?section=organization");
await save("settings-team", "/settings?section=team");
await save("track", "/track");

await browser.close();

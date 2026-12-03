// Run against the generated Vite app and a migrated, demo-seeded API on loopback.
import assert from "node:assert/strict";
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";
import { chromium } from "playwright";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:5173");
assert(
  ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname),
  "Use a local generated app",
);
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: "en-US" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const timeline = page.waitForResponse(
    (r) => new URL(r.url()).pathname === "/api/v1/timeline",
  );
  await page.goto(origin.href);
  const response = await timeline;
  assert.equal(response.status(), 200);
  const feed = await response.json();
  assert.ok(
    feed.items.length,
    "Run the API migrate and demo-social commands first",
  );
  const row = feed.items[0];
  const card = page.getByRole("article").first();
  await card.getByText(row.body, { exact: true }).waitFor();
  await card.getByRole("link", { name: "Thread" }).click();
  await page.getByRole("heading", { name: "Replies" }).waitFor();
  await page
    .getByRole("article")
    .first()
    .getByRole("link", {
      name: `${row.author.displayName} (@${row.author.handle})`,
    })
    .click();
  await page.getByRole("heading", { name: row.author.displayName }).waitFor();
  await page.getByRole("button", { name: "Español" }).click();
  assert.equal(await page.locator("html").getAttribute("lang"), "es");
  assert.equal(await page.getByRole("button", { name: "Seguir" }).count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Public timeline, thread, profile, read-only controls and language change passed.",
  );
} finally {
  await browser.close();
}

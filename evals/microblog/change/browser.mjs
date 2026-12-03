import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const [web, api] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(resolve(web, "node_modules/playwright/index.mjs")));
const root = resolve(web, "dist");
const apiOrigin = new URL(api);
assert.equal(apiOrigin.hostname, "127.0.0.1");
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/api/")) {
      const result = await fetch(apiOrigin.origin + url.pathname + url.search);
      res.writeHead(result.status, { "Content-Type": result.headers.get("content-type") });
      res.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    const file = resolve(root, "." + (url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(root + sep)) throw Error("outside fixture");
    const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
    res.setHeader("Content-Type", types[extname(file)] ?? "application/octet-stream");
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ locale: "en-US" });
  page.setDefaultTimeout(4500);
  const origin = "http://127.0.0.1:" + server.address().port;
  const topReply = page.getByText("Fixture item 103", { exact: true });
  const rootPost = page.getByText("Fixture item 77", { exact: true });
  const checkbox = page.getByRole("checkbox", { name: "Original posts only", exact: true });
  await page.goto(origin);
  await topReply.waitFor();
  // Router-backed controlled inputs can commit in a transition after the click.
  await checkbox.click();
  await page.waitForURL(url => url.searchParams.get("kind") === "original");
  await rootPost.waitFor();
  assert.ok(await checkbox.isChecked());
  assert.equal(await topReply.count(), 0);
  await page.reload();
  await rootPost.waitFor();
  assert.ok(await checkbox.isChecked());
  await page.goBack();
  await topReply.waitFor();
  assert.equal(await checkbox.isChecked(), false);
  await page.getByRole("button", { name: "Español" }).click();
  assert.equal(await checkbox.count(), 0);
  assert.ok((await page.getByRole("checkbox").getAttribute("aria-label")) ||
    await page.getByRole("checkbox", { name: /.+/ }).count() === 1);
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}

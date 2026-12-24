import { expect, type Page, test } from "@playwright/test";

const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/atqXIcAAAAASUVORK5CYII=",
  "base64",
);

async function openDashboard(page: Page) {
  const dashboardTab = page.getByRole("tab", { name: "Dashboard" });
  if ((await dashboardTab.count()) > 0) {
    await dashboardTab.click();
    return;
  }
  await page.getByRole("button", { name: "Dashboard" }).click();
}

test("completes the ValueLens demo valuation flow", async ({ page }) => {
  await page.goto("/");

  await page.setInputFiles('input[type="file"]', {
    name: "product-photo.png",
    mimeType: "image/png",
    buffer: tinyPng,
  });
  await expect(page.getByText("1 of 10 photos")).toBeVisible();

  await page.getByRole("button", { name: /Load sample details/i }).click();
  await expect(
    page.getByRole("heading", { name: "Identify product" }),
  ).toBeVisible();

  await page.getByLabel("Brand").fill("Louis Vuitton");
  await page.getByLabel("Model").fill("Speedy 30");
  await page.getByLabel("Style code / SKU").fill("SP3199");
  await page.getByRole("button", { name: /Continue to condition/i }).click();

  await expect(
    page.getByRole("heading", { name: "Confirm condition" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Good", exact: true }).click();
  await page.getByRole("button", { name: /Find comparable sales/i }).click();

  await expect(
    page.getByRole("heading", { name: "Find comparable sales" }),
  ).toBeVisible();
  const search = page.getByPlaceholder(
    "Search comps by model, size, condition",
  );
  await search.fill("Neverfull");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await search.clear();
  const wrongComparable = page.locator("tr", { hasText: "Neverfull" });
  await wrongComparable.getByRole("switch").click();
  await page.getByRole("button", { name: /Review valuation/i }).click();

  await expect(
    page.getByRole("heading", { name: "Valuation result" }),
  ).toBeVisible();
  await expect(page.getByText("Fair market").first()).toBeVisible();
  await page
    .getByRole("button", { name: /Generate listing/i })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: /Copy reviewed listing/i }),
  ).toBeVisible();

  await page.getByRole("button", { name: /Save valuation/i }).click();
  await page.reload();
  await openDashboard(page);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Louis Vuitton Speedy 30").first()).toBeVisible();

  await page.getByRole("button", { name: "Reopen" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Valuation result" }),
  ).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export JSON" }).click();
  const file = await download;
  const { readFile } = await import("node:fs/promises");
  const report = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(
    report.valuation.excludedComparables.some(
      (row: { title: string; excluded: boolean }) =>
        row.title.includes("Neverfull") && row.excluded,
    ),
  ).toBe(true);
  await openDashboard(page);
  await page.getByRole("button", { name: "Delete" }).first().click();
  await expect(page.getByText("Valuation deleted.")).toBeVisible();
});

test("rejects unsupported previews before reading the file", async ({
  page,
}) => {
  await page.goto("/");
  await page.setInputFiles('input[type="file"]', {
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("example"),
  });
  await expect(page.getByText(/Unsupported image type/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete photo" })).toHaveCount(
    0,
  );
});

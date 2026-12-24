import { expect, test } from "@playwright/test";

test("Hindi toggle translates page text and restores the English labels", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("momentum_language", "en"));
  await page.route("**/api/translate", async (route) => {
    const body = route.request().postDataJSON() as { texts: string[] };
    const dictionary: Record<string, string> = { Home: "घर" };
    await route.fulfill({
      json: { translations: body.texts.map((text) => dictionary[text] ?? text) },
    });
  });

  await page.goto("/");
  const toggle = page.getByTestId("button-language");
  const home = page.getByTestId("nav-home");

  await expect(toggle).toHaveText("हिंदी");
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(toggle).toHaveText("EN");
  await expect(home).toHaveText("घर");

  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(toggle).toHaveText("हिंदी");
  await expect(home).toHaveText("Home");
});

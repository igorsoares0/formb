import { expect, test } from "@playwright/test";
import { publish, signIn, openForm } from "./helpers";

test("build a form from blank: slash menu, canvas editing, undo, reorder, logic, publish, respond", async ({ page, browser }) => {
  await signIn(page);
  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Start blank/ }).click();
  await page.getByRole("button", { name: "Open a blank form" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();

  // Name the form and the first question on the canvas.
  await page.getByLabel("Form name").fill("Coffee order");
  await page.getByLabel("Question").fill("What's your name?");

  // Undo restores the previous title (edits more than a second apart are separate steps).
  await page.waitForTimeout(1100);
  await page.getByLabel("Question").fill("What's your name?!");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.getByLabel("Question")).toHaveValue("What's your name?");

  // Add a Yes/No block through the "/" menu.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("/");
  await page.getByRole("combobox", { name: "Search block types" }).fill("yes");
  await page.keyboard.press("Enter");
  await page.getByLabel("Question").fill("Milk?");

  // And a multiple choice block with edited options.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("/");
  await page.getByRole("combobox", { name: "Search block types" }).fill("multiple");
  await page.keyboard.press("Enter");
  await page.getByLabel("Question").fill("Size?");
  await page.getByRole("textbox", { name: "Option 1", exact: true }).fill("Small");
  await page.getByRole("textbox", { name: "Option 2", exact: true }).fill("Large");

  // Reorder with the keyboard: move "Size?" above "Milk?".
  const handle = page.getByRole("button", { name: "Reorder Size?" });
  await handle.focus();
  // dnd-kit measures between steps, so give each key a frame.
  for (const key of ["Space", "ArrowUp", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
  }
  const rows = page.getByRole("navigation", { name: "Blocks" }).locator("ol li");
  await expect(rows.nth(1)).toContainText("Size?");
  await expect(rows.nth(2)).toContainText("Milk?");

  // Logic on "Milk?": No → second ending.
  await page.getByRole("button", { name: "Add an ending" }).click();
  await page.getByLabel("Ending title").fill("Black coffee it is!");
  await page.getByRole("button", { name: "Milk?", exact: true }).click();
  await page.getByRole("tab", { name: "logic" }).click();
  await page.getByRole("button", { name: "Add rule" }).click();
  await page.getByLabel("Value").selectOption("false");
  await page.getByLabel("Jump to").selectOption({ label: "Ending: Black coffee it is!" });

  const publicUrl = await publish(page);

  const respondent = await browser.newPage();
  await openForm(respondent, publicUrl);
  await respondent.getByRole("textbox").fill("Ana");
  await respondent.keyboard.press("Enter");
  await respondent.keyboard.press("b"); // Large
  await expect(respondent.getByRole("heading", { name: "Milk?" })).toBeVisible();
  await respondent.keyboard.press("n");
  await expect(respondent.getByRole("heading", { name: "Black coffee it is!" })).toBeVisible();
});

test("paste questions creates typed blocks", async ({ page }) => {
  await signIn(page);
  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Paste questions/ }).click();
  await page.getByLabel("Paste your questions, one per line").fill("Name\nEmail address\nAre you coming? yes/no\nWhich day? Friday, Saturday");
  await expect(page.getByTestId("paste-preview").locator("li")).toHaveCount(4);
  await page.getByRole("button", { name: "Create form" }).click();
  const rows = page.getByRole("navigation", { name: "Blocks" }).locator("ol li");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(2)).toContainText("Are you coming?");
});

test("dashboard: rename, duplicate, trash and restore", async ({ page }) => {
  await signIn(page);
  await page.goto("/forms/new");
  await page.getByRole("button", { name: /Use template: Contact form/ }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await page.goto("/");

  await page.getByRole("button", { name: "Actions for Contact us" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Get in touch");
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await expect(page.getByRole("link", { name: "Get in touch" })).toBeVisible();

  await page.getByRole("button", { name: "Actions for Get in touch" }).click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(page.getByRole("link", { name: "Get in touch (copy)" })).toBeVisible();

  await page.getByRole("button", { name: "Actions for Get in touch (copy)" }).click();
  await page.getByRole("menuitem", { name: "Move to trash" }).click();
  await expect(page.getByText(/Moved to trash/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Get in touch (copy)" })).toHaveCount(0);

  await page.getByRole("link", { name: /Trash · 1 form/ }).click();
  await page.getByRole("button", { name: "Actions for Get in touch (copy)" }).click();
  await page.getByRole("menuitem", { name: "Restore" }).click();
  await expect(page.getByText("Form restored")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Get in touch (copy)" })).toBeVisible();

  await page.getByLabel("Search forms").fill("copy");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("list", { name: "Forms" }).locator("li")).toHaveCount(1);
});

test("Free workspaces can preview Pro themes but not publish them", async ({ page }) => {
  await signIn(page);
  await page.goto("/forms/new");
  await page.getByRole("radio", { name: /Start blank/ }).click();
  await page.getByRole("button", { name: "Open a blank form" }).click();
  await page.getByLabel("Question").fill("Hello?");
  await page.getByRole("button", { name: "paper", exact: true }).click();
  await page.getByRole("button", { name: "riso theme (Pro)" }).click();
  await expect(page.getByText("Pro theme: preview it freely; publishing needs Pro.")).toBeVisible();
  await expect(page.getByTestId("save-status")).toHaveText("Saved");
  await page.getByRole("button", { name: /^Publish/ }).click();
  await expect(page.getByText("The riso theme is part of Pro.")).toBeVisible();
});

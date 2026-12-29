import { expect, type Page } from "@playwright/test";

export const pick = (page: Page, control: string, option: string) =>
  page
    .getByRole("radiogroup", { name: control, exact: true })
    .getByRole("radio", { name: option, exact: true })
    .check();

export const expectLoading = (page: Page, loading: boolean) =>
  expect(page.getByTestId("stage")).toHaveAttribute("aria-busy", String(loading));

export async function choose(page: Page, control: string, option: string) {
  await pick(page, control, option);
  await expectLoading(page, false);
}

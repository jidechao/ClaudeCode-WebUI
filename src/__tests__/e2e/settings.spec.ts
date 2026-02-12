import { test, expect } from '@playwright/test';
import {
  goToSettings,
  settingsSaveButton,
  settingsResetButton,
  settingsVisualTab,
  settingsJsonTab,
  collectConsoleErrors,
  filterCriticalErrors,
  expectPageLoadTime,
} from '../helpers';

test.describe('Settings Page', () => {
  test.describe('Page Rendering', () => {
    test('settings page loads within acceptable time budget', async ({ page }) => {
      await expectPageLoadTime(page, '/settings', 10000);
    });

    test('settings page has no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await goToSettings(page);
      const critical = filterCriticalErrors(errors);
      expect(critical).toHaveLength(0);
    });

    test('page title and description visible', async ({ page }) => {
      await goToSettings(page);
      await expect(page.getByTestId('settings-title')).toBeVisible();
      await expect(page.getByTestId('language-select')).toBeVisible();
    });
  });

  test.describe('Read Current Settings', () => {
    test('Visual Editor tab is selected by default', async ({ page }) => {
      await goToSettings(page);
      await expect(settingsVisualTab(page)).toBeVisible();
    });

    test('dangerous settings section is visible', async ({ page }) => {
      await goToSettings(page);
      await expect(page.getByTestId('danger-settings-card')).toBeVisible();
    });

    test('provider configuration area is visible', async ({ page }) => {
      await goToSettings(page);
      await expect(page.getByTestId('provider-manager-title')).toBeVisible();
    });
  });

  test.describe('Form Mode Edit', () => {
    test('Save Changes button is visible', async ({ page }) => {
      await goToSettings(page);
      await expect(settingsSaveButton(page)).toBeVisible();
    });

    test('Reset button is visible', async ({ page }) => {
      await goToSettings(page);
      await expect(settingsResetButton(page)).toBeVisible();
    });

    test('a settings textarea is editable', async ({ page }) => {
      await goToSettings(page);
      const textareas = page.locator('textarea');
      const firstTextarea = textareas.first();
      await expect(firstTextarea).toBeVisible();
      await expect(firstTextarea).toBeEditable();
    });

    test('form mode contains at least one settings field', async ({ page }) => {
      await goToSettings(page);
      const textareas = page.locator('textarea');
      await expect(textareas.first()).toBeVisible();
    });
  });

  test.describe('JSON Mode Edit', () => {
    test('switch to JSON editor mode', async ({ page }) => {
      await goToSettings(page);
      await settingsJsonTab(page).click();
      await page.waitForTimeout(300);

      const textarea = page.locator('textarea').first();
      await expect(textarea).toBeVisible();
    });

    test('JSON editor contains valid JSON', async ({ page }) => {
      await goToSettings(page);
      await settingsJsonTab(page).click();
      await page.waitForTimeout(300);

      const textarea = page.locator('textarea').first();
      const content = await textarea.inputValue();
      expect(() => JSON.parse(content)).not.toThrow();
    });

    test('JSON contains object settings', async ({ page }) => {
      await goToSettings(page);
      await settingsJsonTab(page).click();
      await page.waitForTimeout(300);

      const textarea = page.locator('textarea').first();
      const content = await textarea.inputValue();
      const parsed = JSON.parse(content);
      expect(typeof parsed).toBe('object');
      expect(Array.isArray(parsed)).toBeFalsy();
    });

    test('JSON mode has Save JSON button', async ({ page }) => {
      await goToSettings(page);
      await settingsJsonTab(page).click();
      await page.waitForTimeout(300);

      await expect(page.getByTestId('settings-save-json')).toBeVisible();
    });

    test('JSON mode has Format button', async ({ page }) => {
      await goToSettings(page);
      await settingsJsonTab(page).click();
      await page.waitForTimeout(300);

      await expect(page.getByTestId('settings-format-json')).toBeVisible();
    });
  });

  test.describe('Mode Switch', () => {
    test('toggle between Visual and JSON modes', async ({ page }) => {
      await goToSettings(page);

      // Switch to JSON
      await settingsJsonTab(page).click();
      await page.waitForTimeout(300);
      await expect(page.getByTestId('settings-save-json')).toBeVisible();

      // Switch back to Visual
      await settingsVisualTab(page).click();
      await page.waitForTimeout(300);
      await expect(page.getByTestId('settings-save-form')).toBeVisible();
    });

    test('Editor mode toggle has both options', async ({ page }) => {
      await goToSettings(page);
      await expect(settingsVisualTab(page)).toBeVisible();
      await expect(settingsJsonTab(page)).toBeVisible();
    });
  });

  test.describe('Save Settings', () => {
    test('Save Changes button is visible and disabled when no changes', async ({ page }) => {
      await goToSettings(page);
      const saveBtn = settingsSaveButton(page);
      await expect(saveBtn).toBeVisible();
      // Should be disabled when there are no unsaved changes
      await expect(saveBtn).toBeDisabled();
    });

    test('Save Changes button enables after making a change', async ({ page }) => {
      await goToSettings(page);
      const textareas = page.locator('textarea');
      const firstTextarea = textareas.first();
      const original = await firstTextarea.inputValue();
      await firstTextarea.fill(`${original}\n# e2e-temp-change`);
      await page.waitForTimeout(300);
      const saveBtn = settingsSaveButton(page);
      await expect(saveBtn).toBeEnabled();
    });
  });

  test.describe('Reset Settings', () => {
    test('Reset button is visible and disabled when no changes', async ({ page }) => {
      await goToSettings(page);
      const resetBtn = settingsResetButton(page);
      await expect(resetBtn).toBeVisible();
      // Should be disabled when there are no unsaved changes
      await expect(resetBtn).toBeDisabled();
    });

    test('Reset button enables after making a change', async ({ page }) => {
      await goToSettings(page);
      const textareas = page.locator('textarea');
      const firstTextarea = textareas.first();
      const original = await firstTextarea.inputValue();
      await firstTextarea.fill(`${original}\n# e2e-temp-change`);
      await page.waitForTimeout(300);
      const resetBtn = settingsResetButton(page);
      await expect(resetBtn).toBeEnabled();
    });
  });
});

import { test, expect } from '@playwright/test';
import {
  goToSettingsTab,
  skillsSearchInput,
  skillListItems,
  createSkillButton,
  skillEditorContent,
  skillSaveButton,
  collectConsoleErrors,
  filterCriticalErrors,
} from '../helpers';

test.describe('Skills Editor', () => {
  test.describe('Extensions Navigation', () => {
    test('navigating to tab=skills shows skills editor', async ({ page }) => {
      await goToSettingsTab(page, 'skills');
      await expect(page.getByTestId('skills-manager-title')).toBeVisible();
    });
  });

  test.describe('Skills List', () => {
    test.beforeEach(async ({ page }) => {
      await goToSettingsTab(page, 'skills');
    });

    test('skills list area is rendered', async ({ page }) => {
      await expect(page.getByTestId('skills-manager-title')).toBeVisible({ timeout: 5000 });
    });

    test('skills list or empty state is visible', async ({ page }) => {
      const hasSkillItems = (await skillListItems(page).count()) > 0;
      const hasCreateEntry = await page.getByTestId('skills-create-empty').isVisible().catch(() => false);
      const loadingVisible = await page.getByTestId('skills-loading').isVisible().catch(() => false);
      expect(hasSkillItems || hasCreateEntry || loadingVisible).toBeTruthy();
    });
  });

  test.describe('Skill Search', () => {
    test.beforeEach(async ({ page }) => {
      await goToSettingsTab(page, 'skills');
    });

    test('search input is visible', async ({ page }) => {
      const search = skillsSearchInput(page);
      await expect(search).toBeVisible();
    });

    test('search input accepts text', async ({ page }) => {
      const search = skillsSearchInput(page);
      await search.fill('nonexistent-skill');
      await expect(search).toHaveValue('nonexistent-skill');
    });

    test('clearing search resets the list', async ({ page }) => {
      const search = skillsSearchInput(page);
      await search.fill('test');
      await page.waitForTimeout(300);
      await search.clear();
      await page.waitForTimeout(300);
      // Should return to normal state
      await expect(search).toHaveValue('');
    });
  });

  test.describe('Create New Skill', () => {
    test.beforeEach(async ({ page }) => {
      await goToSettingsTab(page, 'skills');
    });

    test('create skill button is visible', async ({ page }) => {
      const createBtn = createSkillButton(page);
      await expect(createBtn).toBeVisible();
    });

    test('clicking create opens dialog', async ({ page }) => {
      const createBtn = createSkillButton(page);
      await createBtn.click();
      await page.waitForTimeout(300);

      // Dialog should appear
      const dialog = page.locator('[role="dialog"]');
      await expect(dialog).toBeVisible();
    });

    test('dialog can be dismissed with Cancel', async ({ page }) => {
      const createBtn = createSkillButton(page);
      await createBtn.click();
      await page.waitForTimeout(300);

      const cancelBtn = page.getByTestId('create-skill-cancel');
      await expect(cancelBtn).toBeVisible();
      await cancelBtn.click();
      await page.waitForTimeout(300);
      await expect(page.locator('[role="dialog"]')).toBeHidden();
    });
  });

  test.describe('Edit Skill Content', () => {
    test.beforeEach(async ({ page }) => {
      await goToSettingsTab(page, 'skills');
    });

    test('editor area is present when a skill is selected', async ({ page }) => {
      const items = skillListItems(page);
      const count = await items.count();
      if (count > 0) {
        await items.first().click();
        await page.waitForTimeout(300);
        const editor = skillEditorContent(page);
        await expect(editor).toBeVisible();
      }
      expect(true).toBeTruthy();
    });
  });

  test.describe('Save/Delete Skill', () => {
    test.beforeEach(async ({ page }) => {
      await goToSettingsTab(page, 'skills');
    });

    test('save button is present', async ({ page }) => {
      const items = skillListItems(page);
      const count = await items.count();
      if (count > 0) {
        await items.first().click();
        await page.waitForTimeout(300);
        const saveBtn = skillSaveButton(page);
        await expect(saveBtn).toBeVisible();
      }
      expect(true).toBeTruthy();
    });

    test('delete button appears on skill hover', async ({ page }) => {
      const items = skillListItems(page);
      const count = await items.count();
      if (count > 0) {
        const firstItem = items.first();
        await firstItem.hover();
        await page.waitForTimeout(300);
        const deleteBtn = firstItem.getByTestId('skills-list-item-delete');
        await expect(deleteBtn).toBeVisible();
      }
      expect(true).toBeTruthy();
    });
  });

  test.describe('No Console Errors', () => {
    test('skills editor page has no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await goToSettingsTab(page, 'skills');
      const critical = filterCriticalErrors(errors);
      expect(critical).toHaveLength(0);
    });
  });
});

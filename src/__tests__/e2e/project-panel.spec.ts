import { test, expect } from '@playwright/test';
import {
  goToChat,
  goToSettings,
  goToPlugins,
  rightPanel,
  panelCloseButton,
  panelOpenButton,
  fileSearchInput,
  fileTreeRefreshButton,
  collectConsoleErrors,
  filterCriticalErrors,
  waitForPageReady,
} from '../helpers';

test.describe('Project Panel', () => {
  test.describe('Panel Auto-Show', () => {
    test('right panel is visible on /chat/[id] route', async ({ page }) => {
      await page.goto('/chat/test-session');
      await waitForPageReady(page);
      await expect(rightPanel(page)).toBeVisible({ timeout: 5000 });
    });

    test('right panel is hidden on /settings route', async ({ page }) => {
      await goToSettings(page);
      const panel = rightPanel(page);
      await expect(panel).toBeHidden();
    });

    test('right panel is hidden on /extensions route', async ({ page }) => {
      await goToPlugins(page);
      const panel = rightPanel(page);
      await expect(panel).toBeHidden();
    });

    test('right panel is hidden on /chat (no id) route', async ({ page }) => {
      await goToChat(page);
      // On /chat without an id, the panel should not auto-open
      const panel = rightPanel(page);
      await expect(panel).toBeHidden();
    });
  });

  test.describe('Panel Content', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/chat/test-session');
      await waitForPageReady(page);
    });

    test('panel header and sections are visible', async ({ page }) => {
      await expect(rightPanel(page).getByTestId('right-panel-chat-info')).toBeVisible();
      await expect(rightPanel(page).getByTestId('right-panel-name-label')).toBeVisible();
      await expect(rightPanel(page).getByTestId('right-panel-files-label')).toBeVisible();
    });

    test('file tree header shows working directory status', async ({ page }) => {
      await expect(rightPanel(page).getByTestId('file-tree-no-directory')).toBeVisible();
    });
  });

  test.describe('Panel Collapse/Expand', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/chat/test-session');
      await waitForPageReady(page);
    });

    test('close button collapses the panel', async ({ page }) => {
      // Panel should be open initially
      await expect(rightPanel(page)).toBeVisible();

      // Click close
      await panelCloseButton(page).click();
      await page.waitForTimeout(300);

      // Full panel should be hidden
      await expect(rightPanel(page)).toBeHidden();

      // Open button should be visible in the collapsed strip
      await expect(panelOpenButton(page)).toBeVisible();
    });

    test('open button expands the panel', async ({ page }) => {
      // Collapse first
      await panelCloseButton(page).click();
      await page.waitForTimeout(300);

      // Click open
      await panelOpenButton(page).click();
      await page.waitForTimeout(300);

      // Panel should be visible again
      await expect(rightPanel(page)).toBeVisible();
    });

    test('panel has correct width when open', async ({ page }) => {
      const panel = rightPanel(page);
      const box = await panel.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(200);
      expect(box!.width).toBeLessThanOrEqual(480);
    });
  });

  test.describe('File Tree', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/chat/test-session');
      await waitForPageReady(page);
    });

    test('file search input is visible', async ({ page }) => {
      const search = fileSearchInput(page);
      await expect(search).toBeVisible();
      // Placeholder is i18n; tests run with en-US so expect English
      await expect(search).toHaveAttribute('placeholder', 'Filter files...');
    });

    test('refresh button is visible', async ({ page }) => {
      await expect(fileTreeRefreshButton(page)).toBeVisible();
    });

    test('search input accepts text and filters', async ({ page }) => {
      const search = fileSearchInput(page);
      await search.fill('nonexistent-xyz');
      await expect(search).toHaveValue('nonexistent-xyz');
    });

    test('clearing search restores the tree', async ({ page }) => {
      const search = fileSearchInput(page);
      await search.fill('test');
      await page.waitForTimeout(300);
      await search.clear();
      await page.waitForTimeout(300);
      await expect(search).toHaveValue('');
      const tree = rightPanel(page).locator('[role="tree"]').first();
      const emptyState = rightPanel(page).getByTestId('file-tree-empty-state');
      const hasTree = await tree.isVisible().catch(() => false);
      const hasEmptyState = await emptyState.isVisible().catch(() => false);
      expect(hasTree || hasEmptyState).toBeTruthy();
    });

    test('empty state appears when no working directory', async ({ page }) => {
      const emptyState = rightPanel(page).getByTestId('file-tree-empty-state');
      await expect(emptyState).toBeVisible();
    });
  });

  test.describe('No Console Errors', () => {
    test('project panel page has no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await page.goto('/chat/test-session');
      await waitForPageReady(page);
      const critical = filterCriticalErrors(errors).filter(
        (e) =>
          !e.includes('405') &&
          !e.includes('404') &&
          !e.includes('Failed to load resource')
      );
      expect(critical).toHaveLength(0);
    });
  });
});

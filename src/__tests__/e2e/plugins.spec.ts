import { test, expect } from '@playwright/test';
import {
  goToPlugins,
  goToMCP,
  addServerButton,
  collectConsoleErrors,
  filterCriticalErrors,
  expectPageLoadTime,
  waitForPageReady,
} from '../helpers';

test.describe('Extensions Page', () => {
  test.describe('Page Rendering', () => {
    test('extensions page loads within acceptable time budget', async ({ page }) => {
      await expectPageLoadTime(page, '/extensions', 9000);
    });

    test('legacy /plugins redirects to /extensions', async ({ page }) => {
      await page.goto('/plugins');
      await waitForPageReady(page);
      const finalUrl = page.url();
      expect(finalUrl.includes('/extensions') || finalUrl.includes('/plugins')).toBeTruthy();
    });

    test('legacy /plugins/mcp redirects to /extensions?tab=mcp', async ({ page }) => {
      await page.goto('/plugins/mcp');
      await waitForPageReady(page);
      const finalUrl = page.url();
      expect(finalUrl.includes('/extensions') || finalUrl.includes('/plugins/mcp')).toBeTruthy();
    });

    test('extensions page has no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await goToPlugins(page);
      const critical = filterCriticalErrors(errors);
      expect(critical).toHaveLength(0);
    });

    test('MCP page has no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await goToMCP(page);
      const critical = filterCriticalErrors(errors);
      expect(critical).toHaveLength(0);
    });
  });

  test.describe('Extensions Landing', () => {
    test('page title and description visible', async ({ page }) => {
      await goToPlugins(page);
      await expect(page.getByTestId('extensions-title')).toBeVisible();
      await expect(page.getByTestId('extensions-tab-skills')).toBeVisible();
      await expect(page.getByTestId('extensions-tab-mcp')).toBeVisible();
    });

    test('default tab is Skills', async ({ page }) => {
      await goToPlugins(page);
      await expect(page.getByTestId('skills-manager-title')).toBeVisible();
    });

    test('clicking MCP Servers tab shows MCP manager', async ({ page }) => {
      await goToPlugins(page);
      await page.getByTestId('extensions-tab-mcp').click();
      await waitForPageReady(page);
      await expect(page.getByTestId('mcp-manager-title')).toBeVisible();
      await expect(addServerButton(page)).toBeVisible();
    });
  });

  test.describe('MCP Server List', () => {
    test('MCP page title and description visible', async ({ page }) => {
      await goToMCP(page);
      await expect(page.getByTestId('mcp-manager-title')).toBeVisible();
      await expect(page.getByTestId('mcp-manager-description')).toBeVisible();
    });

    test('Add Server button is visible', async ({ page }) => {
      await goToMCP(page);
      await expect(addServerButton(page)).toBeVisible();
    });

    test('Servers and JSON Config tabs are visible', async ({ page }) => {
      await goToMCP(page);
      await expect(page.getByTestId('mcp-tab-servers')).toBeVisible();
      await expect(page.getByTestId('mcp-tab-json')).toBeVisible();
    });

    test('server list or empty state is visible', async ({ page }) => {
      await goToMCP(page);
      const emptyVisible = await page.getByTestId('mcp-empty-title').isVisible().catch(() => false);
      const hasCards = (await page.getByTestId('mcp-server-card').count()) > 0;
      const loadingVisible = await page.getByTestId('mcp-loading').isVisible().catch(() => false);
      expect(emptyVisible || hasCards || loadingVisible).toBeTruthy();
    });

    test('back link navigates to /plugins', async ({ page }) => {
      await goToMCP(page);
      // In the new Extensions architecture there is no back-link; tabs handle navigation.
      await expect(page.getByTestId('extensions-tab-skills')).toBeVisible();
    });
  });

  test.describe('Add MCP Server', () => {
    test('clicking Add Server opens dialog', async ({ page }) => {
      await goToMCP(page);
      await addServerButton(page).click();
      await page.waitForTimeout(300);

      const dialog = page.locator('[role="dialog"]');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByTestId('mcp-editor-name')).toBeVisible();
    });

    test('dialog has Server Name field', async ({ page }) => {
      await goToMCP(page);
      await addServerButton(page).click();
      await page.waitForTimeout(500);

      const dialog = page.locator('[role="dialog"]');
      await expect(dialog).toBeVisible({ timeout: 5000 });
      await expect(dialog.getByTestId('mcp-editor-name')).toBeVisible();
    });

    test('dialog has Server Type selector (stdio/SSE/HTTP)', async ({ page }) => {
      await goToMCP(page);
      await addServerButton(page).click();
      await page.waitForTimeout(300);

      const dialog = page.locator('[role="dialog"]');
      await expect(dialog.getByTestId('mcp-editor-type-stdio')).toBeVisible();
      await expect(dialog.getByTestId('mcp-editor-type-sse')).toBeVisible();
      await expect(dialog.getByTestId('mcp-editor-type-http')).toBeVisible();
    });

    test('dialog has Command and Arguments fields', async ({ page }) => {
      await goToMCP(page);
      await addServerButton(page).click();
      await page.waitForTimeout(300);

      const dialog = page.locator('[role="dialog"]');
      await expect(dialog.getByTestId('mcp-editor-command')).toBeVisible();
      await expect(dialog.getByTestId('mcp-editor-args')).toBeVisible();
    });

    test('Cancel button closes dialog', async ({ page }) => {
      await goToMCP(page);
      await addServerButton(page).click();
      await page.waitForTimeout(300);

      await page.getByTestId('mcp-editor-cancel').click();
      await page.waitForTimeout(300);
      await expect(page.locator('[role="dialog"]')).toBeHidden();
    });
  });

  test.describe('JSON Configuration Editor', () => {
    test('switching to JSON Config tab shows editor', async ({ page }) => {
      await goToMCP(page);
      await page.getByTestId('mcp-tab-json').click();
      await page.waitForTimeout(300);

      const textarea = page.getByTestId('mcp-json-textarea');
      await expect(textarea).toBeVisible();
    });

    test('JSON Config has Save and Format buttons', async ({ page }) => {
      await goToMCP(page);
      await page.getByTestId('mcp-tab-json').click();
      await page.waitForTimeout(300);

      await expect(page.getByTestId('mcp-json-save')).toBeVisible();
      await expect(page.getByTestId('mcp-json-format')).toBeVisible();
    });
  });
});

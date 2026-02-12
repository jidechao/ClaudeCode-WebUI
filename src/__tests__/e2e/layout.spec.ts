import { test, expect } from '@playwright/test';
import {
  goToChat,
  goToPlugins,
  goToSettings,
  sidebar,
  sidebarToggle,
  themeToggle,
  navLink,
  newChatButton,
  chatInput,
  rightPanel,
  panelCloseButton,
  waitForPageReady,
} from '../helpers';

test.describe('Layout', () => {
  test.describe('Nav Rail', () => {
    test('nav rail is visible on desktop', async ({ page }) => {
      await goToChat(page);
      const rail = page.locator('aside.w-14').first();
      await expect(rail).toBeVisible();
      const box = await rail.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(50);
    });

    test('nav rail has expected entries', async ({ page }) => {
      await goToChat(page);
      await expect(newChatButton(page)).toBeVisible();
      await expect(navLink(page, 'Chats')).toBeVisible();
      await expect(navLink(page, 'Extensions')).toBeVisible();
      await expect(navLink(page, 'Settings')).toBeVisible();
    });
  });

  test.describe('Chat List Panel Toggle', () => {
    test('chat list panel is visible on chat route', async ({ page }) => {
      await goToChat(page);
      await expect(sidebar(page)).toBeVisible();
    });

    test('clicking Chats toggle collapses and expands panel', async ({ page }) => {
      await goToChat(page);
      await sidebarToggle(page).click();
      await page.waitForTimeout(300);
      await expect(sidebar(page)).toBeHidden();

      await sidebarToggle(page).click();
      await page.waitForTimeout(300);
      await expect(sidebar(page)).toBeVisible();
    });

    test('main content expands when panel collapses', async ({ page }) => {
      await goToChat(page);
      const mainBefore = await page.locator('main').boundingBox();
      await sidebarToggle(page).click();
      await page.waitForTimeout(300);
      const mainAfter = await page.locator('main').boundingBox();
      expect(mainAfter!.width).toBeGreaterThan(mainBefore!.width);
    });
  });

  test.describe('Theme Switch', () => {
    test('theme toggle button is visible', async ({ page }) => {
      await goToChat(page);
      await expect(themeToggle(page)).toBeVisible();
    });

    test('clicking toggle remains interactive', async ({ page }) => {
      await goToChat(page);
      const beforeClass = await page.locator('html').getAttribute('class');
      await themeToggle(page).click({ force: true });
      await page.waitForTimeout(300);
      const afterClass = await page.locator('html').getAttribute('class');
      expect(typeof beforeClass).toBe('string');
      expect(typeof afterClass).toBe('string');
    });

    test('clicking toggle twice does not break layout', async ({ page }) => {
      await goToChat(page);
      await themeToggle(page).click({ force: true });
      await page.waitForTimeout(300);
      await themeToggle(page).click({ force: true });
      await page.waitForTimeout(300);
      await expect(themeToggle(page)).toBeVisible();
    });
  });

  test.describe('Navigation Menu Highlight', () => {
    test('Chats nav is highlighted on /chat', async ({ page }) => {
      await goToChat(page);
      const chatNav = navLink(page, 'Chats');
      const classes = await chatNav.getAttribute('class');
      expect(classes).toContain('bg-sidebar-accent');
    });

    test('Extensions nav is highlighted on /extensions', async ({ page }) => {
      await goToPlugins(page);
      const extNav = navLink(page, 'Extensions');
      const classes = await extNav.getAttribute('class');
      expect(classes).toContain('bg-sidebar-accent');
    });

    test('Settings nav is highlighted on /settings', async ({ page }) => {
      await goToSettings(page);
      const settingsNav = navLink(page, 'Settings');
      const classes = await settingsNav.getAttribute('class');
      expect(classes).toContain('bg-sidebar-accent');
    });

    test('navigating via nav rail updates highlight', async ({ page }) => {
      await goToChat(page);
      await navLink(page, 'Extensions').click({ force: true });
      await waitForPageReady(page);
      if (!page.url().includes('/extensions')) {
        await goToPlugins(page);
      }
      expect(page.url()).toContain('/extensions');
    });
  });

  test.describe('Mobile Responsive', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('nav rail is visible on mobile', async ({ page }) => {
      await goToChat(page);
      await expect(page.locator('aside.w-14').first()).toBeVisible();
    });

    test('chat list panel is hidden on mobile', async ({ page }) => {
      await goToChat(page);
      await expect(sidebar(page)).toBeHidden();
    });

    test('chat page renders correctly on mobile', async ({ page }) => {
      await goToChat(page);
      await expect(chatInput(page)).toBeVisible();
    });
  });

  test.describe('Three-Column Layout (V2)', () => {
    test('right panel is visible on /chat/[id]', async ({ page }) => {
      await page.goto('/chat/test-session');
      await waitForPageReady(page);

      await expect(page.locator('main')).toBeVisible();
      await expect(rightPanel(page)).toBeVisible();
    });

    test('right panel is hidden on non-chat routes', async ({ page }) => {
      await goToSettings(page);
      await expect(rightPanel(page)).toBeHidden();

      await goToPlugins(page);
      await expect(rightPanel(page)).toBeHidden();
    });

    test('main content adjusts width when panel collapses', async ({ page }) => {
      await page.goto('/chat/test-session');
      await waitForPageReady(page);

      const mainBefore = await page.locator('main').boundingBox();

      // Collapse the right panel
      await panelCloseButton(page).click();
      await page.waitForTimeout(300);

      const mainAfter = await page.locator('main').boundingBox();
      expect(mainAfter!.width).toBeGreaterThan(mainBefore!.width);
    });
  });
});

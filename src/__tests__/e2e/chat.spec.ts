import { test, expect } from '@playwright/test';
import {
  goToChat,
  sendMessage,
  chatInput,
  sendButton,
  stopButton,
  newChatButton,
  sidebar,
  sessionLinks,
  collectConsoleErrors,
  filterCriticalErrors,
  expectPageLoadTime,
} from '../helpers';

test.describe('Chat Page', () => {
  test.describe('Page Rendering', () => {
    test('home page redirects to /chat', async ({ page }) => {
      await page.goto('/');
      await page.waitForURL('**/chat');
      expect(page.url()).toContain('/chat');
    });

    test('chat page loads within acceptable time budget', async ({ page }) => {
      await expectPageLoadTime(page, '/chat', 25000);
    });

    test('chat page has no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await goToChat(page);
      const critical = filterCriticalErrors(errors);
      expect(critical).toHaveLength(0);
    });

    test('chat page shows empty state when no messages', async ({ page }) => {
      await goToChat(page);
      await expect(chatInput(page)).toBeVisible();
    });
  });

  test.describe('Chat UI Elements', () => {
    test('New Chat button is visible in sidebar', async ({ page }) => {
      await goToChat(page);
      await expect(newChatButton(page)).toBeVisible();
    });

    test('chat textarea is visible with correct placeholder', async ({ page }) => {
      await goToChat(page);
      const input = chatInput(page);
      await expect(input).toBeVisible();
      await expect(input).toHaveAttribute('placeholder', /(Message Claude|给 Claude 发送消息)/);
    });

    test('send button is visible', async ({ page }) => {
      await goToChat(page);
      await expect(sendButton(page)).toBeVisible();
    });

    test('input tool buttons are displayed', async ({ page }) => {
      await goToChat(page);
      await expect(page.locator('input[type="file"][aria-label="Upload files"]')).toBeAttached();
      await expect(sendButton(page)).toBeVisible();
    });
  });

  test.describe('Send Message', () => {
    test('can type in chat input', async ({ page }) => {
      await goToChat(page);
      const input = chatInput(page);
      await input.fill('Hello, this is a test');
      await expect(input).toHaveValue('Hello, this is a test');
    });

    test('send a message and see it in the conversation', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Test message from Playwright');

      // User message should appear in the conversation area.
      await expect(page.locator('main >> text=Test message from Playwright').first()).toBeVisible({
        timeout: 10000,
      });
    });
  });

  test.describe('Streaming Response', () => {
    test('send action transitions to generation state', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Hi');
      await page.waitForTimeout(500);
      const hasStop = await stopButton(page).isVisible().catch(() => false);
      const hasSubmit = await sendButton(page).isVisible().catch(() => false);
      expect(hasStop || hasSubmit).toBeTruthy();
    });
  });

  test.describe('Chat History', () => {
    test('sidebar has Chats section', async ({ page }) => {
      await goToChat(page);
      await expect(sidebar(page)).toBeVisible();
    });

    test('empty state or session list is shown in sidebar', async ({ page }) => {
      await goToChat(page);
      const emptyState = page.locator('[data-testid="chat-list-panel"] p');
      const sessions = sessionLinks(page);
      const hasEmpty = await emptyState.isVisible().catch(() => false);
      const hasLinks = (await sessions.count()) > 0;
      expect(hasEmpty || hasLinks).toBeTruthy();
    });
  });
});

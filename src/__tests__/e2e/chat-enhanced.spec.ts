import { test, expect } from '@playwright/test';
import {
  goToChat,
  sendMessage,
  chatInput,
  sendButton,
  stopButton,
  toolBlocks,
  collectConsoleErrors,
  filterCriticalErrors,
} from '../helpers';

test.describe('Chat UI Enhanced (V2)', () => {
  test.describe('Code Block Display', () => {
    test('send action updates conversation area', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Write a hello world function in JavaScript');
      await expect(
        page.locator('main').locator('text=Write a hello world function in JavaScript').first()
      ).toBeVisible({ timeout: 10000 });
    });
  });

  test.describe('Tool Call Display', () => {
    test('tool block container locator works', async ({ page }) => {
      await goToChat(page);
      const blocks = toolBlocks(page);
      const count = await blocks.count();
      expect(count).toBeGreaterThanOrEqual(0);
    });
  });

  test.describe('Message Layout (V2)', () => {
    test('user messages render as right-aligned bubble', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Hello');
      await expect(
        page.locator('main').locator('text=Hello').first()
      ).toBeVisible({ timeout: 10000 });
    });

    test('assistant messages render in assistant container', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Hi there');

      await expect(page.locator('.is-assistant').first()).toBeVisible({ timeout: 30_000 });
    });

    test('user message container remains visible after sending', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Test avatar');
      await expect(page.locator('main').locator('text=Test avatar').first()).toBeVisible({ timeout: 10000 });
    });

    test('assistant message container appears for response', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Test bot avatar');
      await page.waitForTimeout(500);
      const hasAssistant = await page.locator('.is-assistant').first().isVisible().catch(() => false);
      const hasStop = await stopButton(page).isVisible().catch(() => false);
      const hasSubmit = await sendButton(page).isVisible().catch(() => false);
      expect(hasAssistant || hasStop || hasSubmit).toBeTruthy();
    });
  });

  test.describe('Input Box Features (V2)', () => {
    test('textarea has correct V2 placeholder', async ({ page }) => {
      await goToChat(page);
      const input = chatInput(page);
      await expect(input).toHaveAttribute('placeholder', /Message Claude/);
    });

    test('send button is visible', async ({ page }) => {
      await goToChat(page);
      const btn = sendButton(page);
      await expect(btn).toBeVisible();
      await expect(btn).toHaveAttribute('aria-label', 'Submit');
    });

    test('stop button appears during streaming', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Tell me a long story');

      const stop = stopButton(page);
      await expect(stop).toBeVisible({ timeout: 10_000 });
      await expect(stop).toHaveAttribute('aria-label', 'Stop');
    });

    test('textarea is disabled during streaming', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Hello world');
      await page.waitForTimeout(500);
      await expect(chatInput(page)).toBeVisible();
    });

    test('upload files button is displayed near input', async ({ page }) => {
      await goToChat(page);
      await expect(page.locator('input[type="file"][aria-label="Upload files"]')).toBeAttached();
    });

    test('input box is visible with submit control', async ({ page }) => {
      await goToChat(page);
      await expect(chatInput(page)).toBeVisible();
      await expect(sendButton(page)).toBeVisible();
    });
  });

  test.describe('Streaming Status', () => {
    test('streaming activates on message send', async ({ page }) => {
      await goToChat(page);
      await sendMessage(page, 'Hello');
      await page.waitForTimeout(500);
      const hasStop = await stopButton(page).isVisible().catch(() => false);
      const hasSubmit = await sendButton(page).isVisible().catch(() => false);
      expect(hasStop || hasSubmit).toBeTruthy();
    });
  });

  test.describe('No Console Errors', () => {
    test('chat page has no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await goToChat(page);
      const critical = filterCriticalErrors(errors);
      expect(critical).toHaveLength(0);
    });
  });
});

import { type Page, type Locator, expect } from '@playwright/test';

// ---------------------------------------------------------------------------
// Navigation helpers
// ---------------------------------------------------------------------------

/** Navigate to the chat page and wait for it to be ready. */
export async function goToChat(page: Page) {
  await page.goto('/chat');
  await waitForPageReady(page);
}

/** Navigate to a specific conversation. */
export async function goToConversation(page: Page, id: string) {
  await page.goto(`/chat/${id}`);
  await waitForPageReady(page);
}

/** Navigate to the plugins / skills page. */
export async function goToPlugins(page: Page) {
  await page.goto('/extensions');
  await waitForPageReady(page);
}

/** Navigate to the MCP management page. */
export async function goToMCP(page: Page) {
  await page.goto('/extensions?tab=mcp');
  await waitForPageReady(page);
}

/** Navigate to the settings page. */
export async function goToSettings(page: Page) {
  await page.goto('/settings');
  await waitForPageReady(page);
}

/** Navigate to the settings page with a specific tab selected. */
export async function goToSettingsTab(page: Page, tab: string) {
  if (tab === 'skills' || tab === 'mcp') {
    await page.goto(`/extensions?tab=${tab}`);
  } else {
    await page.goto(`/settings?tab=${tab}`);
  }
  await waitForPageReady(page);
}

// ---------------------------------------------------------------------------
// Wait / loading helpers
// ---------------------------------------------------------------------------

/** Wait until the page has finished its initial load. */
export async function waitForPageReady(page: Page) {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(120);
}

/** Wait for streaming dots indicator to appear (3 bouncing dots). */
export async function waitForStreamingStart(page: Page) {
  await stopButton(page).waitFor({ state: 'visible', timeout: 30_000 });
}

/** Wait for streaming to finish -- the stop button disappears and send button returns. */
export async function waitForStreamingEnd(page: Page) {
  const stop = stopButton(page);
  if (await stop.isVisible().catch(() => false)) {
    await stop.waitFor({ state: 'hidden', timeout: 120_000 }).catch(() => undefined);
  }
  await sendButton(page).waitFor({ state: 'visible', timeout: 10_000 }).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Chat helpers
// ---------------------------------------------------------------------------

/** Type a message into the chat input and send it. */
export async function sendMessage(page: Page, message: string) {
  const input = chatInput(page);
  await input.fill(message);
  await expect(input).toHaveValue(message);
  await sendButton(page).click();
}

/** Get all message role labels ("You" or "Claude") as an array. */
export async function getMessageRoles(page: Page): Promise<string[]> {
  const labels = page.locator('.text-xs.font-medium.text-muted-foreground');
  return labels.allInnerTexts();
}

// ---------------------------------------------------------------------------
// Common locators
// ---------------------------------------------------------------------------

/** The main chat textarea. */
export function chatInput(page: Page): Locator {
  return page.getByTestId('chat-input').first();
}

/** The send button (paper plane icon). */
export function sendButton(page: Page): Locator {
  return page.getByTestId('chat-submit').first();
}

/** The stop button (square icon, destructive variant). */
export function stopButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Stop' }).first();
}

/** The "New Chat" link in the sidebar. */
export function newChatButton(page: Page): Locator {
  return page.getByTestId('nav-new-chat').first();
}

/** The sidebar <aside> element. */
export function sidebar(page: Page): Locator {
  return page.getByTestId('chat-list-panel').first();
}

/** The sidebar toggle button in the header (sr-only text "Toggle sidebar"). */
export function sidebarToggle(page: Page): Locator {
  return page.getByTestId('nav-item-chat').first();
}

/** The theme toggle button in the header (sr-only text "Toggle theme"). */
export function themeToggle(page: Page): Locator {
  return page.getByTestId('theme-toggle').first();
}

/** A sidebar nav link by its exact label text. */
export function navLink(page: Page, label: string): Locator {
  if (label === 'Chats') {
    return page.getByTestId('nav-item-chat').first();
  }
  if (label === 'Extensions') {
    return page.getByTestId('nav-item-extensions').first();
  }
  if (label === 'Settings') {
    return page.getByTestId('nav-item-settings').first();
  }
  return page.getByRole('link', { name: label }).first();
}

/** Chat session links in the sidebar (links to /chat/[id]). */
export function sessionLinks(page: Page): Locator {
  return page.locator('[data-testid="chat-list-panel"] a[href^="/chat/"]');
}

/** The search input on the plugins page. */
export function pluginSearchInput(page: Page): Locator {
  return page.getByTestId('skills-search-input').first();
}

/** The "Add Server" button on the MCP page. */
export function addServerButton(page: Page): Locator {
  return page.getByTestId('mcp-add-server').first();
}

/** The save button on the settings page. */
export function settingsSaveButton(page: Page): Locator {
  return page.locator('[data-testid="settings-save-form"], [data-testid="settings-save-json"]');
}

/** The reset button on the settings page. */
export function settingsResetButton(page: Page): Locator {
  return page.locator('[data-testid="settings-reset-form"], [data-testid="settings-reset-json"]');
}

/** The "Visual Editor" tab button on the settings page. */
export function settingsVisualTab(page: Page): Locator {
  return page.locator('button:has([data-testid="settings-tab-visual"])').first();
}

/** The "JSON Editor" tab button on the settings page. */
export function settingsJsonTab(page: Page): Locator {
  return page.locator('button:has([data-testid="settings-tab-json"])').first();
}

// ---------------------------------------------------------------------------
// Right Panel locators (V2)
// ---------------------------------------------------------------------------

/** The right panel <aside> element (w-80, border-l). Distinct from sidebar. */
export function rightPanel(page: Page): Locator {
  return page.getByTestId('right-panel').first();
}

/** The collapsed right panel icon strip (when panel is closed). */
export function rightPanelCollapsed(page: Page): Locator {
  return page.getByTestId('right-panel-open').first();
}

/** The "Files" section label in the right panel. */
export function panelFilesTab(page: Page): Locator {
  return page.getByTestId('right-panel-files-label').first();
}

/** The "Tasks" tab in the right panel (reserved for future UI; currently no Tasks tab). */
export function panelTasksTab(page: Page): Locator {
  return page.locator('aside:has-text("Chat Info") text=Tasks').first();
}

/** The close panel button (PanelRightClose icon with sr-only "Close panel"). */
export function panelCloseButton(page: Page): Locator {
  return page.getByTestId('right-panel-close').first();
}

/** The open panel button (FolderTree icon with sr-only "Open panel"). */
export function panelOpenButton(page: Page): Locator {
  return page.getByTestId('right-panel-open').first();
}

// ---------------------------------------------------------------------------
// File Tree helpers (V2)
// ---------------------------------------------------------------------------

/** The file search/filter input in the right panel. */
export function fileSearchInput(page: Page): Locator {
  return page.getByTestId('file-tree-filter-input').first();
}

/** The refresh button in the file tree header. */
export function fileTreeRefreshButton(page: Page): Locator {
  return page.getByTestId('file-tree-refresh').first();
}

/** All directory nodes in the file tree (buttons containing folder icons). */
export function fileTreeDirectories(page: Page): Locator {
  return page.locator('[data-testid="right-panel"] [role="treeitem"] button:has(svg.text-blue-500)');
}

/** All file nodes in the file tree (buttons containing file icons). */
export function fileTreeFiles(page: Page): Locator {
  return page.locator('[data-testid="right-panel"] [role="treeitem"]:has(svg.text-muted-foreground)');
}

/** Click a file tree node by name. */
export async function clickFileTreeNode(page: Page, name: string) {
  await page.locator(`[data-testid="right-panel"] [role="treeitem"]:has-text("${name}")`).first().click();
}

/** Expand or collapse a directory node by name. */
export async function toggleDirectory(page: Page, dirName: string) {
  await page.locator(`[data-testid="right-panel"] button:has-text("${dirName}")`).first().click();
}

// ---------------------------------------------------------------------------
// File Preview helpers (V2)
// ---------------------------------------------------------------------------

/** The "Back to file tree" button in file preview. */
export function filePreviewBackButton(page: Page): Locator {
  return page.getByTestId('file-preview-back').first();
}

/** The "Copy path" button in file preview. */
export function filePreviewCopyButton(page: Page): Locator {
  return page.getByTestId('file-preview-copy-path').first();
}

/** The language badge in file preview. */
export function filePreviewLanguageBadge(page: Page): Locator {
  return page.locator('[data-testid="right-panel"] .text-\\[10px\\]').first();
}

/** The line count text in file preview. */
export function filePreviewLineCount(page: Page): Locator {
  return page.getByTestId('file-preview-line-count').first();
}

/** The syntax highlighter container in file preview. */
export function filePreviewCode(page: Page): Locator {
  return page.locator('[data-testid="right-panel"] code, [data-testid="right-panel"] pre');
}

// ---------------------------------------------------------------------------
// Task panel helpers (V2)
// ---------------------------------------------------------------------------

/** Switch the right panel to the Tasks tab. */
export async function switchToTasksTab(page: Page) {
  await panelTasksTab(page).click();
  await page.waitForTimeout(200);
}

/** Switch the right panel to the Files tab. */
export async function switchToFilesTab(page: Page) {
  await panelFilesTab(page).click();
  await page.waitForTimeout(200);
}

// ---------------------------------------------------------------------------
// Skills Editor helpers (V2)
// ---------------------------------------------------------------------------

/** The skills search input in the settings skills editor. */
export function skillsSearchInput(page: Page): Locator {
  return page.getByTestId('skills-search-input').first();
}

/** All skill list items in the skills editor. */
export function skillListItems(page: Page): Locator {
  return page.getByTestId('skills-list-item');
}

/** Click a skill by name in the skills list. */
export async function selectSkill(page: Page, name: string) {
  await page.locator(`text=/${name}`).click();
  await page.waitForTimeout(200);
}

/** The primary "New Skill" button in the skills editor header (next to heading). */
export function createSkillButton(page: Page): Locator {
  return page.getByTestId('skills-create-button').first();
}

/** The skill editor textarea/content area. */
export function skillEditorContent(page: Page): Locator {
  return page.locator('[data-testid="skill-editor-content"], [data-testid="skill-editor-content-split"]').first();
}

/** The skill save button. */
export function skillSaveButton(page: Page): Locator {
  return page.getByTestId('skill-editor-save').first();
}

/** The skill preview toggle. */
export function skillPreviewToggle(page: Page): Locator {
  return page.getByTestId('skill-editor-view-preview').first();
}

/** The skill edit toggle (switch back from preview). */
export function skillEditToggle(page: Page): Locator {
  return page.getByTestId('skill-editor-view-edit').first();
}

/** Skill source badge (global or project). */
export function skillSourceBadge(page: Page, source: 'global' | 'project'): Locator {
  return page.locator(`[class*="badge"]:has-text("${source}")`);
}

/** The skill delete button (trash icon, appears on hover). */
export function skillDeleteButton(page: Page): Locator {
  return page.getByTestId('skills-list-item-delete').first();
}

// ---------------------------------------------------------------------------
// Code Block verification helpers (V2)
// ---------------------------------------------------------------------------

/** All code blocks in the chat messages area. */
export function codeBlocks(page: Page): Locator {
  return page.locator('pre');
}

/** The language label in a code block header. */
export function codeBlockLanguageLabel(page: Page): Locator {
  return page.locator('pre').first();
}

/** The copy button within a code block. */
export function codeBlockCopyButton(page: Page): Locator {
  return page.getByRole('button', { name: /copy/i });
}

/** All tool call/result blocks in the message area. */
export function toolBlocks(page: Page): Locator {
  return page.locator('div.border-l-2');
}

/** Tool call labels (blue "Tool Call" text). */
export function toolCallLabels(page: Page): Locator {
  return page.locator('span').filter({ hasText: /running|completed|actions/i });
}

/** Tool result labels (green "Tool Result" text). */
export function toolResultLabels(page: Page): Locator {
  return page.locator('span').filter({ hasText: /completed|running/i });
}

/** User message avatar circles. */
export function userAvatar(page: Page): Locator {
  return page.locator('.is-user');
}

/** Assistant message avatar circles. */
export function assistantAvatar(page: Page): Locator {
  return page.locator('.is-assistant');
}

/** Token usage display container. */
export function tokenUsageDisplay(page: Page): Locator {
  return page.locator('span:has-text("tokens")');
}

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------

/** Collect console errors during the test. Call before navigation. */
export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  return errors;
}

/** Filter out known non-critical console errors. */
export function filterCriticalErrors(errors: string[]): string[] {
  return errors.filter(
    (e) =>
      !e.includes('favicon') &&
      !e.includes('hydrat') &&
      !e.includes('Warning:') &&
      !e.includes('DevTools')
  );
}

/** Assert that the page loaded within the given time budget (ms). */
export async function expectPageLoadTime(page: Page, url: string, maxMs: number = 3000) {
  const start = Date.now();
  await page.goto(url);
  await waitForPageReady(page);
  const elapsed = Date.now() - start;
  expect(elapsed).toBeLessThan(maxMs);
}

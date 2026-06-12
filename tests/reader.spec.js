const { test, expect } = require("@playwright/test");

async function resetApp(page) {
  await page.goto("/");
  await page.evaluate(async () => {
    localStorage.clear();
    if ("indexedDB" in window) {
      await new Promise((resolve) => {
        const request = indexedDB.deleteDatabase("reading-companion-books");
        request.onsuccess = resolve;
        request.onerror = resolve;
        request.onblocked = resolve;
      });
    }
  });
  await page.reload();
}

test.beforeEach(async ({ page }) => {
  await page.route("**/chat/completions", async (route) => {
    const payload = route.request().postDataJSON();
    const authorization = route.request().headers().authorization || "";
    if (authorization === "Bearer bad-key") {
      await route.fulfill({
        status: 401,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify({ error: { message: "Invalid API key" } })
      });
      return;
    }

    const isConnectionTest = payload.messages?.some((message) => /连接成功/.test(message.content || ""));
    const content = isConnectionTest
      ? "连接成功"
      : JSON.stringify({
          title: "针对你的问题",
          excerpt: "测试原文片段",
          evidence: [
            { label: "选中原文", source: "测试章节", content: "这是一条可核对的原文证据。" }
          ],
          sections: [
            { label: "直接答案", content: "这是一个测试回答。" },
            { label: "原文证据", content: "答案来自测试章节的原文片段。" },
            { label: "可能误读", content: "不要把测试回答当成整本书结论。" },
            { label: "下一步读法", content: "继续回到原文阅读。" }
          ]
        });

    await route.fulfill({
      status: 200,
      contentType: "application/json; charset=utf-8",
      body: JSON.stringify({
        choices: [
          {
            message: { content }
          }
        ]
      })
    });
  });
  await resetApp(page);
  await page.evaluate(() => {
    localStorage.setItem(
      "reading-companion-deepseek-config-v1",
      JSON.stringify({ model: "deepseek-chat", apiKey: "test-key" })
    );
  });
  await page.reload();
});

test("loads reader and renders demo content", async ({ page }) => {
  await expect(page).toHaveTitle("阅伴 AI");
  await expect(page.locator("#current-title")).toHaveText("为什么我们读不下去");
  await expect(page.locator("#reader")).toContainText("读书困难不是懒");
  await expect(page.locator("#book-list .book-item")).toHaveCount(2);
  await expect(page.locator(".app-shell")).toHaveClass(/library-collapsed/);
  await expect(page.locator(".app-shell")).toHaveClass(/panel-collapsed/);
  await page.locator("#toggle-panel").click();
  await expect(page.locator(".workbench-hero")).toContainText("证据链式 AI 阅读");
});

test("toggles sidebars and reading modes", async ({ page }) => {
  await page.locator("#toggle-library").click();
  await expect(page.locator(".app-shell")).not.toHaveClass(/library-collapsed/);

  await page.locator("#toggle-library").click();
  await expect(page.locator(".app-shell")).toHaveClass(/library-collapsed/);

  await page.locator("#toggle-panel").click();
  await expect(page.locator(".app-shell")).not.toHaveClass(/panel-collapsed/);

  await page.locator("#toggle-panel").click();
  await expect(page.locator(".app-shell")).toHaveClass(/panel-collapsed/);

  await page.locator("#open-settings").click();
  await expect(page.locator('[data-tab="settings"]')).toHaveClass(/is-active/);
  await expect(page.locator(".app-shell")).not.toHaveClass(/panel-collapsed/);

  await page.locator('[data-tab="settings"]').click();
  await page.locator('[data-reading-mode="page"]').click();
  await expect(page.locator("body")).toHaveClass(/reading-page-mode/);

  await page.locator('[data-reading-mode="scroll"]').click();
  await expect(page.locator("body")).not.toHaveClass(/reading-page-mode/);
});

test("updates appearance settings", async ({ page }) => {
  await page.locator("#open-settings").click();
  await page.locator("#font-slider").fill("22");
  await page.locator("#paragraph-slider").fill("1.4");
  await page.locator('[data-font-family="kai"]').click();
  await page.locator('[data-reader-bg="warm"]').click();
  await page.locator('[data-reader-ink="gray"]').click();

  await expect(page.locator(":root")).toHaveCSS("--reader-font", "22px");
  await expect(page.locator(":root")).toHaveCSS("--reader-paragraph", "1.4em");
  await expect(page.locator('[data-font-family="kai"]')).toHaveClass(/is-active/);
  await expect(page.locator('[data-reader-bg="warm"]')).toHaveClass(/is-active/);
  await expect(page.locator('[data-reader-ink="gray"]')).toHaveClass(/is-active/);
});

test("saves a DeepSeek API key locally", async ({ page }) => {
  await page.locator("#open-settings").click();
  await expect(page.locator("#api-base-url")).toHaveValue("https://api.deepseek.com");
  await expect(page.locator("#api-model")).toHaveValue("deepseek-chat");
  await expect(page.locator('[data-api-preset="deepseek"]')).toHaveClass(/is-active/);

  await expect(page.locator("#api-base-url")).toHaveAttribute("readonly", "");
  await page.locator("#api-model").fill("deepseek-reasoner");
  await page.locator("#api-key").fill("test-key");
  await page.locator("#api-config-form button[type='submit']").click();

  await expect(page.locator("#api-config-message")).toHaveText("已保存到当前浏览器，可直接提问");
  await expect(page.locator("#api-key")).toHaveValue("");
  await expect(page.locator("#ai-config-status")).toContainText("deepseek-reasoner");
});

test("tests the DeepSeek connection", async ({ page }) => {
  await page.locator("#open-settings").click();
  await page.locator('[data-api-preset="deepseek"]').click();
  await expect(page.locator("#api-base-url")).toHaveValue("https://api.deepseek.com");
  await expect(page.locator("#api-model")).toHaveValue("deepseek-chat");
  await expect(page.locator("#api-config-message")).toHaveText("已使用 DeepSeek 接入");

  await page.locator("#api-key").fill("test-key");
  await page.locator("#test-api-config").click();
  await expect(page.locator("#api-config-message")).toHaveText("连接成功，可以用于阅读。");

  await page.locator("#api-key").fill("bad-key");
  await page.locator("#test-api-config").click();
  await expect(page.locator("#api-config-message")).toHaveText("API Key 不对或没有权限，请检查后再试。");
});

test("asks AI and saves the answer as a note", async ({ page }) => {
  await page.locator("#toggle-panel").click();
  await page.locator('[data-tab="ask"]').click();
  await page.locator("#ask-input").fill("我想读解决方法，应该去第几章？");
  await page.locator("#ask-form button").click();

  await expect(page.locator(".answer-card").first()).toContainText("针对你的问题");
  await expect(page.locator(".answer-card").first()).toContainText("这是一个测试回答");
  await expect(page.locator(".answer-card").first().locator(".answer-compact")).toContainText("一句话答案");
  await expect(page.locator(".answer-card").first().locator(".answer-compact")).toContainText("原文依据");
  await expect(page.locator(".answer-card").first().locator(".answer-details")).toContainText("展开证据链与完整解释");
  await expect(page.locator(".answer-card").first().locator(".evidence-chain")).toBeHidden();
  await page.locator(".answer-card").first().locator(".answer-details summary").click();
  await expect(page.locator(".answer-card").first().locator(".evidence-chain")).toContainText("这是一条可核对的原文证据");
  await expect(page.locator(".answer-card").first().locator(".answer-details")).toContainText("可能误读");
  await expect(page.locator('[data-answer-action="source"]').first()).toBeVisible();

  await page.locator('[data-answer-action="follow"]').first().click();
  await expect(page.locator("#ask-input")).toHaveValue(/继续追问/);

  await page.locator('[data-answer-action="note"]').first().click();
  await expect(page.locator('[data-tab="notes"]')).toHaveClass(/is-active/);

  await page.locator('[data-tab="notes"]').click();
  await expect(page.locator("#notes-list")).toContainText("AI 问答笔记");
  await page.locator('[data-note-filter="ai"]').click();
  await expect(page.locator("#notes-list")).toContainText("这是一个测试回答");
  await expect(page.locator("#notes-list")).toContainText("位置");
  await expect(page.locator("#notes-list")).toContainText("关键词");
  await expect(page.locator("#notes-list")).not.toContainText("证据链");
});

test("runs a 30 minute reading sprint and records it", async ({ page }) => {
  await page.locator("#toggle-panel").click();
  await expect(page.locator(".sprint-card")).toContainText("30 分钟阅读冲刺");
  await page.locator('[data-sprint-action="start"]').click();
  await expect(page.locator('.sprint-card[data-sprint-status="running"]')).toBeVisible();
  await expect(page.locator(".sprint-card")).toContainText("剩余");

  await page.locator('[data-sprint-action="pause"]').click();
  await expect(page.locator('.sprint-card[data-sprint-status="paused"]')).toBeVisible();

  await page.locator('[data-sprint-action="resume"]').click();
  await page.locator('[data-sprint-action="advance"]').click();
  await expect(page.locator(".sprint-plan .is-done").first()).toBeVisible();

  await page.locator('[data-sprint-action="complete"]').click();
  await expect(page.locator('.sprint-card[data-sprint-status="completed"]')).toBeVisible();
  await page.locator('[data-tab="notes"]').click();
  await expect(page.locator("#notes-list")).toContainText("30 分钟阅读冲刺");
});

test("adds bookmark and switches note filters", async ({ page }) => {
  await page.locator("#toggle-panel").click();
  await page.locator('[data-tab="notes"]').click();
  await page.locator("#add-bookmark").click();

  await expect(page.locator("#notes-list")).toContainText("阅读书签");
  await page.locator('[data-note-filter="bookmark"]').click();
  await expect(page.locator('[data-note-filter="bookmark"]')).toHaveClass(/is-active/);
  await expect(page.locator("#notes-list")).toContainText("阅读书签");
});

test("exports a full local backup", async ({ page }) => {
  await page.locator("#toggle-panel").click();
  await page.locator('[data-tab="notes"]').click();
  await page.locator("#add-bookmark").click();

  const downloadPromise = page.waitForEvent("download");
  await page.locator("#export-backup").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/阅伴AI-本地备份-/);
});

test("selection popover previews text and triggers an AI card", async ({ page }) => {
  await expect(page.locator("#reader p").first()).toBeVisible();
  await page.evaluate(() => {
    const paragraph = document.querySelector("#reader p");
    const textNode = paragraph?.firstChild;
    if (!textNode) throw new Error("Reader paragraph text is missing");

    const range = document.createRange();
    range.setStart(textNode, 0);
    range.setEnd(textNode, Math.min(36, textNode.textContent.length));

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
  });

  await expect(page.locator("#selection-popover")).toBeVisible();
  await expect(page.locator("#selection-count")).toContainText("36");
  await expect(page.locator("#selection-preview")).not.toBeEmpty();

  await page.locator('[data-action="plain"] strong').click();
  await expect(page.locator(".answer-card").first()).toBeVisible();
});

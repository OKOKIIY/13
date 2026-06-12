const http = require("http");
const fs = require("fs");
const path = require("path");
const JSZip = require("jszip");

const ROOT = __dirname;
const ENV_PATH = path.join(ROOT, ".env");
const PORT = Number(process.env.PORT || 4173);

loadEnv(ENV_PATH);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function formatEnvValue(value) {
  const stringValue = String(value || "");
  if (!stringValue) return "";
  if (/[\s#"'\\]/.test(stringValue)) {
    return `"${stringValue.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  }
  return stringValue;
}

function writeEnvValues(filePath, values) {
  const content = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  const lines = content ? content.split(/\r?\n/) : [];
  const updatedKeys = new Set();
  const nextLines = lines.map((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (!match) return line;
    const key = match[1];
    if (!Object.prototype.hasOwnProperty.call(values, key)) return line;
    updatedKeys.add(key);
    return `${key}=${formatEnvValue(values[key])}`;
  });

  for (const [key, value] of Object.entries(values)) {
    if (!updatedKeys.has(key)) {
      nextLines.push(`${key}=${formatEnvValue(value)}`);
    }
  }

  fs.writeFileSync(filePath, `${nextLines.join("\n").replace(/\n{3,}$/g, "\n\n")}\n`, "utf8");
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function getAiConfigStatus() {
  const apiKey = process.env.OPENAI_API_KEY || "";
  const configured = Boolean(apiKey && apiKey !== "sk-your-api-key-here");
  return {
    configured,
    baseUrl: normalizeBaseUrl(process.env.OPENAI_BASE_URL),
    model: process.env.OPENAI_MODEL || "gpt-4o-mini"
  };
}

function hasLineBreak(value) {
  return /[\r\n]/.test(String(value || ""));
}

function validateBaseUrl(value) {
  const baseUrl = normalizeBaseUrl(String(value || "").trim());
  if (!baseUrl) return { error: "请填写接口地址。" };
  if (hasLineBreak(baseUrl)) return { error: "接口地址不能包含换行。" };
  try {
    const url = new URL(baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { error: "接口地址需要以 http:// 或 https:// 开头。" };
    }
    return { value: baseUrl };
  } catch {
    return { error: "接口地址格式不正确。" };
  }
}

function validateAiConnectionPayload(payload, options = {}) {
  const baseUrlResult = validateBaseUrl(payload.baseUrl);
  if (baseUrlResult.error) return { error: baseUrlResult.error };

  const model = String(payload.model || "").trim();
  if (!model) return { error: "请填写模型名称。" };
  if (hasLineBreak(model)) return { error: "模型名称不能包含换行。" };

  const incomingKey = String(payload.apiKey || "").trim();
  if (hasLineBreak(incomingKey)) return { error: "API Key 不能包含换行。" };

  const currentKey = process.env.OPENAI_API_KEY || "";
  const apiKey = incomingKey || (options.allowSavedKey ? currentKey : "");
  if (!apiKey || apiKey === "sk-your-api-key-here") return { error: "请填写 API Key。" };

  return {
    value: {
      baseUrl: baseUrlResult.value,
      model,
      apiKey
    }
  };
}

function getConnectionErrorMessage(status, raw) {
  const detail = String(raw || "").slice(0, 500);
  if (status === 401 || status === 403) return "API Key 不对或没有权限，请检查后再试。";
  if (status === 404) return "接口地址或模型名可能不对，请检查后再试。";
  if (status === 400 && /model|模型/i.test(detail)) return "模型名可能不可用，请换一个模型再试。";
  if (status === 400) return "请求被服务商拒绝，请检查接口地址、模型和 Key。";
  if (status === 429) return "服务商限流了，稍后再试或检查额度。";
  if (status >= 500) return "服务商暂时没有正常响应，稍后再试。";
  return `连接失败，服务商返回 ${status}。`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error("Request body is too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function readBuffer(req, limit = 60 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > limit) {
        reject(new Error("EPUB 文件太大，当前最多支持 60MB。"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function normalizeBaseUrl(value) {
  return (value || "https://api.openai.com/v1").replace(/\/+$/, "");
}

function stripXmlTags(value = "") {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function xmlText(xml, tagName) {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = xml.match(new RegExp(`<(?:[\\w-]+:)?${escaped}[^>]*>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${escaped}>`, "i"));
  return match ? stripXmlTags(match[1]) : "";
}

function xmlAttrs(tag) {
  const attrs = {};
  for (const match of tag.matchAll(/([\w:-]+)\s*=\s*["']([^"']*)["']/g)) {
    attrs[match[1]] = match[2];
  }
  return attrs;
}

function normalizeZipPath(filePath) {
  const parts = [];
  for (const part of filePath.replaceAll("\\", "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

function joinZipPath(basePath, href) {
  const cleanHref = decodeURIComponent((href || "").split("#")[0]);
  return normalizeZipPath(basePath ? `${basePath}/${cleanHref}` : cleanHref);
}

function htmlToMarkdown(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, text) => `\n\n# ${stripXmlTags(text)}\n\n`)
    .replace(/<h[2-6][^>]*>([\s\S]*?)<\/h[2-6]>/gi, (_, text) => `\n\n## ${stripXmlTags(text)}\n\n`)
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, text) => `\n- ${stripXmlTags(text)}`)
    .replace(/<(p|div|section|article|blockquote)[^>]*>/gi, "\n\n")
    .replace(/<\/(p|div|section|article|blockquote)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function getChapterTitle(markdown, fallback) {
  const match = markdown.match(/^#{1,3}\s+(.+)$/m);
  return match?.[1]?.trim() || fallback;
}

async function parseEpubBuffer(buffer, fileName = "book.epub") {
  const zip = await JSZip.loadAsync(buffer);
  const containerFile = zip.file("META-INF/container.xml");
  if (!containerFile) throw new Error("这个 EPUB 缺少 META-INF/container.xml。");

  const containerXml = await containerFile.async("text");
  const rootfileTag = containerXml.match(/<rootfile\b[^>]*>/i)?.[0];
  const rootfilePath = rootfileTag ? xmlAttrs(rootfileTag)["full-path"] : "";
  if (!rootfilePath) throw new Error("这个 EPUB 没有找到 OPF 主文件。");

  const opfFile = zip.file(rootfilePath);
  if (!opfFile) throw new Error(`EPUB 主文件不存在：${rootfilePath}`);

  const opfXml = await opfFile.async("text");
  const opfBasePath = rootfilePath.includes("/") ? rootfilePath.slice(0, rootfilePath.lastIndexOf("/")) : "";
  const title = xmlText(opfXml, "title") || decodeURIComponent(fileName).replace(/\.epub$/i, "");
  const author = xmlText(opfXml, "creator") || "EPUB 导入";
  const manifest = new Map();

  for (const match of opfXml.matchAll(/<item\b[^>]*>/gi)) {
    const attrs = xmlAttrs(match[0]);
    if (attrs.id && attrs.href) {
      manifest.set(attrs.id, {
        href: attrs.href,
        mediaType: attrs["media-type"] || "",
        path: joinZipPath(opfBasePath, attrs.href)
      });
    }
  }

  let chapterItems = [];
  for (const match of opfXml.matchAll(/<itemref\b[^>]*>/gi)) {
    const attrs = xmlAttrs(match[0]);
    const item = manifest.get(attrs.idref);
    if (item && (/x?html/i.test(item.mediaType) || /\.x?html?$/i.test(item.href))) chapterItems.push(item);
  }
  if (!chapterItems.length) {
    chapterItems = [...manifest.values()].filter((item) => /x?html/i.test(item.mediaType) || /\.x?html?$/i.test(item.href));
  }
  if (!chapterItems.length) throw new Error("没有在 EPUB 中找到可阅读章节。");

  const chapters = [];
  for (const [index, item] of chapterItems.entries()) {
    const chapterFile = zip.file(item.path);
    if (!chapterFile) continue;
    const markdown = htmlToMarkdown(await chapterFile.async("text"));
    if (markdown) {
      chapters.push({
        id: item.href || `chapter-${index + 1}`,
        title: getChapterTitle(markdown, `第 ${index + 1} 章`),
        href: item.href,
        content: markdown
      });
    }
  }
  if (!chapters.length) throw new Error("EPUB 章节为空，可能是图片扫描版、加密文件或特殊排版文件。");

  return {
    id: `epub-${Date.now()}`,
    title,
    author,
    content: chapters.map((chapter) => chapter.content).join("\n\n"),
    chapters
  };
}

function buildPrompt(payload) {
  const modeText = {
    explain: "拆解选中的原文：先说明这段在说什么，再把关键概念拆开",
    plain: "把选中的原文翻译成大白话，但不要丢掉作者原意",
    example: "围绕选中的原文举一个生活化例子，帮助读者建立理解",
    extract: "提炼选中原文的核心观点、关键词和可保存笔记",
    question: "基于选中原文反问读者一个能继续思考的问题",
    note: "把选中的原文整理成一条读书笔记",
    custom: "回答读者的问题，但必须回到原文和全书语境"
  }[payload.mode] || "解释选中的原文";
  const relatedChapters = Array.isArray(payload.relatedChapters)
    ? payload.relatedChapters
        .slice(0, 5)
        .map((chapter) => {
          const index = Number(chapter.index) + 1;
          return `- 第 ${index} 章「${chapter.title || "未命名章节"}」：${chapter.snippet || ""}`;
        })
        .join("\n")
    : "";
  const toc = Array.isArray(payload.toc)
    ? payload.toc
        .slice(0, 80)
        .map((chapter) => `第 ${Number(chapter.index) + 1} 章：${chapter.title || "未命名章节"}`)
        .join("\n")
    : "";

  return [
    `书名：${payload.bookTitle || "未知书名"}`,
    payload.bookAuthor ? `作者：${payload.bookAuthor}` : "",
    payload.chapterCount ? `全书章节数：${payload.chapterCount}` : "",
    payload.currentChapterTitle ? `当前阅读位置：第 ${(Number(payload.currentChapterIndex) || 0) + 1} 章「${payload.currentChapterTitle}」` : "",
    `任务：${modeText}`,
    payload.question ? `读者问题：${payload.question}` : "",
    `选中原文：${payload.excerpt || ""}`,
    `当前附近原文：${payload.nearbyText || payload.bookText || ""}`,
    toc ? `目录：\n${toc}` : "",
    relatedChapters ? `可能相关的章节候选：\n${relatedChapters}` : "",
    "",
    "要求：",
    "1. 回答要像阅读辅助，不要像普通聊天。默认要短，先给一句话答案。",
    "2. 必须基于选中原文、附近原文和章节候选回答；证据不足时要明确说“只能初步判断”。",
    "3. 必须给 evidence 数组，列出 1-4 条证据。证据只能来自选中原文、附近原文、目录或章节候选。",
    "4. sections 必须包含：直接答案、原文证据、下一步读法、可能误读。可额外增加上下文或一句话笔记。",
    "5. 如果读者问“哪里讲、读哪章、第几章、解决方法”，要优先推荐章节，并说明为什么推荐。",
    "6. 不要替读者总结整本书，要告诉读者下一步该怎么读。",
    "7. 直接答案控制在 80 字以内；原文证据和下一步读法控制在 100 字以内；每条 evidence 的 content 控制在 120 字以内。",
    "8. 如果任务是反问，不要给标准答案，要给一个能推动继续阅读的问题。",
    "",
    "请输出严格 JSON，不要 Markdown，不要代码块。格式如下：",
    '{"title":"针对你的问题","excerpt":"引用或概括选中/附近原文","evidence":[{"label":"选中原文","source":"当前章节名","content":"可核对的原文证据"}],"sections":[{"label":"直接答案","content":"一句话回答读者问题"},{"label":"原文证据","content":"最关键的一条依据"},{"label":"下一步读法","content":"给一个具体阅读动作"},{"label":"可能误读","content":"提醒读者不要怎样误解"}]}'
  ]
    .filter(Boolean)
    .join("\n");
}

function parseAiJson(text) {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    return {
      title: "AI 陪读卡片",
      excerpt: "",
      body: cleaned ? [cleaned] : ["AI 返回为空。"]
    };
  }
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return {
      title: "AI 陪读卡片",
      excerpt: "",
      body: cleaned ? [cleaned] : ["AI 返回了无法解析的内容。"],
      parseWarning: true
    };
  }
}

async function handleAsk(req, res) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "sk-your-api-key-here") {
    sendJson(res, 400, {
      message: "缺少 OPENAI_API_KEY。请在 .env 里配置中转站 API Key。"
    });
    return;
  }

  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch {
    sendJson(res, 400, { message: "请求 JSON 格式不正确。" });
    return;
  }
  const baseUrl = normalizeBaseUrl(process.env.OPENAI_BASE_URL);
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const url = `${baseUrl}/chat/completions`;

  const upstream = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      messages: [
        {
          role: "system",
          content:
            "你是一个克制、清楚、擅长陪读的中文 AI 阅读助手。你不替用户读完书，而是帮助用户理解原文、建立背景、形成自己的判断。"
        },
        {
          role: "user",
          content: buildPrompt(payload)
        }
      ]
    })
  });

  const raw = await upstream.text();
  if (!upstream.ok) {
    sendJson(res, upstream.status, {
      message: `中转站请求失败：${raw.slice(0, 500)}`
    });
    return;
  }

  const data = JSON.parse(raw);
  const content = data.choices?.[0]?.message?.content || "";
  const card = parseAiJson(content);
  const sections = Array.isArray(card.sections)
    ? card.sections
        .map((item) => ({
          label: String(item.label || "陪读提示").slice(0, 20),
          content: String(item.content || item.text || "").slice(0, 520)
        }))
        .filter((item) => item.content)
        .slice(0, 5)
    : [];
  const body = sections.length
    ? sections.map((item) => item.content)
    : Array.isArray(card.body)
      ? card.body.map((item) => String(item)).slice(0, 5)
      : [String(card.body || content)];
  const evidence = Array.isArray(card.evidence)
    ? card.evidence
        .map((item) => ({
          label: String(item.label || "证据").slice(0, 24),
          source: String(item.source || "").slice(0, 80),
          content: String(item.content || item.text || "").slice(0, 260)
        }))
        .filter((item) => item.content)
        .slice(0, 4)
    : [];

  sendJson(res, 200, {
    title: String(card.title || "AI 陪读卡片").slice(0, 56),
    excerpt: String(card.excerpt || payload.excerpt || "").slice(0, 220),
    evidence,
    sections,
    body
  });
}

async function testAiConnection(config) {
  const url = `${config.baseUrl}/chat/completions`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0,
      max_tokens: 12,
      messages: [
        {
          role: "user",
          content: "回复：连接成功"
        }
      ]
    })
  });
  const raw = await response.text();
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message: getConnectionErrorMessage(response.status, raw)
    };
  }
  return { ok: true, status: response.status, message: "连接成功，可以用于阅读。" };
}

async function handleTestConfig(req, res) {
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch {
    sendJson(res, 400, { message: "请求 JSON 格式不正确。" });
    return;
  }

  const result = validateAiConnectionPayload(payload, { allowSavedKey: true });
  if (result.error) {
    sendJson(res, 400, { message: result.error });
    return;
  }

  try {
    const testResult = await testAiConnection(result.value);
    sendJson(res, testResult.ok ? 200 : 400, testResult);
  } catch (error) {
    sendJson(res, 400, {
      ok: false,
      message: "接口地址连不上，请检查地址或网络。"
    });
  }
}

async function handleSaveConfig(req, res) {
  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch {
    sendJson(res, 400, { message: "请求 JSON 格式不正确。" });
    return;
  }

  const result = validateAiConnectionPayload(payload, { allowSavedKey: true });
  if (result.error) {
    sendJson(res, 400, { message: result.error });
    return;
  }

  const values = {
    OPENAI_BASE_URL: result.value.baseUrl,
    OPENAI_MODEL: result.value.model,
    OPENAI_API_KEY: result.value.apiKey
  };

  writeEnvValues(ENV_PATH, values);
  Object.assign(process.env, values);
  sendJson(res, 200, getAiConfigStatus());
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
  const filePath = path.resolve(ROOT, `.${pathname}`);
  const relativePath = path.relative(ROOT, filePath);
  const normalizedRelativePath = relativePath.replace(/\\/g, "/");
  const allowedRootFiles = new Set(["index.html", "styles.css", "app.js"]);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  if (!allowedRootFiles.has(normalizedRelativePath) && !normalizedRelativePath.startsWith("assets/")) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream"
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/config") {
      sendJson(res, 200, getAiConfigStatus());
      return;
    }
    if (req.method === "POST" && req.url === "/api/config") {
      await handleSaveConfig(req, res);
      return;
    }
    if (req.method === "POST" && req.url === "/api/config/test") {
      await handleTestConfig(req, res);
      return;
    }
    if (req.method === "POST" && req.url === "/api/ask") {
      await handleAsk(req, res);
      return;
    }
    if (req.method === "POST" && req.url === "/api/parse-epub") {
      try {
        const buffer = await readBuffer(req);
        const fileName = req.headers["x-file-name"] || "book.epub";
        sendJson(res, 200, await parseEpubBuffer(buffer, fileName));
      } catch (error) {
        sendJson(res, 400, { message: error.message || "EPUB 解析失败。" });
      }
      return;
    }
    if (req.method === "GET") {
      serveStatic(req, res);
      return;
    }
    res.writeHead(405);
    res.end("Method not allowed");
  } catch (error) {
    sendJson(res, 500, { message: error.message || "Server error" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`阅伴 AI running at http://127.0.0.1:${PORT}`);
});

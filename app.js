const STORAGE_KEY = "reading-companion-state-v1";
const API_CONFIG_KEY = "reading-companion-deepseek-config-v1";
const BOOK_DB_NAME = "reading-companion-books";
const BOOK_DB_VERSION = 1;
const BOOK_STORE = "books";
const apiPresets = {
  deepseek: {
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-chat"
  }
};
const DEEPSEEK_BASE_URL = apiPresets.deepseek.baseUrl;
const DEEPSEEK_DEFAULT_MODEL = apiPresets.deepseek.model;

const demoBooks = [
  {
    id: "demo-slow-reading",
    title: "为什么我们读不下去",
    author: "阅伴 AI 示例",
    content: `# 为什么我们读不下去

## 读书困难不是懒

很多人以为自己读不下去，是因为不够自律，或者天生不喜欢学习。但真实情况往往更复杂。一本书能不能被读懂，取决于读者已有的经验、概念储备、注意力状态，以及作者的表达方式。

当一本书不断调用你还没有建立起来的知识背景时，阅读就会变成一种持续的挫败。你不是不努力，而是每一句话都在要求你先补上前面的台阶。

## 摘要不能替代理解

AI 可以把一本书压缩成几段话，但压缩不等于理解。摘要告诉你作者说了什么，理解则要求你知道作者为什么这么说、这句话在全书结构里承担什么作用，以及它和你的生活经验有什么关系。

如果工具只给摘要，它其实是在替你完成阅读。一个真正有价值的阅读助手，应该在读者卡住的时候，把复杂概念拆开，把陌生背景补齐，再把解释带回原文。

## 带着问题阅读

阅读不是机械地从第一页翻到最后一页。好的阅读过程更像一次提问：这一章要解决什么问题？作者反对谁？这里的例子证明了什么？我是否真的接受这个结论？

当你带着问题读，注意力会变得更稳定。你不再只是接收文字，而是在和作者一起推进思考。

## 读懂之后才有自己的判断

有些书很深，值得慢慢读。有些书只是重复流行观点，读导读就够了。AI 阅读工具不应该鼓励所有人读完所有书，而应该帮助读者判断：这本书是否值得我投入时间？如果值得，我应该如何进入它？

读书的目标不是显得博学，而是在一次次理解中，让自己的判断力变得更可靠。`
  },
  {
    id: "demo-effective-notes",
    title: "笔记不是摘抄",
    author: "阅伴 AI 示例",
    content: `# 笔记不是摘抄

## 划线只是开始

很多人的笔记系统里有大量漂亮的摘录，但很少有真正属于自己的想法。划线可以保留一个瞬间的触动，却不能自动转化成理解。

一条有用的读书笔记，至少应该回答三个问题：这句话是什么意思？它为什么让我停下来？我可以在哪个场景里使用它？

## 把原文翻译成自己的语言

当你试着用自己的话复述一段内容时，会立刻发现自己到底懂了多少。复述不是降低原文，而是检查理解有没有落地。

如果你无法复述，说明你可能只是熟悉了词语，却没有抓住关系。AI 在这里可以扮演陪练，提醒你概念之间的连接。

## 让笔记回到问题

真正能长期留下来的笔记，通常不是孤立的金句，而是围绕问题积累起来的材料。比如：如何做决策？如何面对亲密关系里的误解？如何培养稳定的注意力？

当一本书里的片段被放进你的问题系统里，它就不再只是别人的观点，而会慢慢变成你思考的一部分。`
  }
];

const defaultState = {
  books: demoBooks,
  activeBookId: demoBooks[0].id,
  progress: {},
  currentChapter: {},
  notes: {},
  answers: {},
  readingSprints: {},
  settings: {
    font: 18,
    width: 760,
    line: 1.82,
    paragraph: 1.05,
    fontFamily: "serif",
    theme: "paper",
    readingMode: "scroll",
    libraryCollapsed: true,
    panelCollapsed: true,
    backgroundTone: "paper",
    textTone: "soft",
    curtain: 0.9
  }
};

let state = loadState();
let selectedText = "";
let pageTurnLock = false;
let noteFilter = "all";
let renderSession = 0;
let bookStorageAvailable = "indexedDB" in window;
let sprintTimer = 0;

const sprintStepDurations = [3, 12, 9, 6];
const sprintTotalMinutes = sprintStepDurations.reduce((sum, minutes) => sum + minutes, 0);

const readerBackgrounds = {
  paper: {
    page: "#f3f5f2",
    surface: "250, 249, 244"
  },
  warm: {
    page: "#f4efe5",
    surface: "255, 250, 240"
  },
  mist: {
    page: "#e9efed",
    surface: "244, 248, 246"
  },
  night: {
    page: "#181a1c",
    surface: "32, 35, 37"
  }
};

const readerFontFamilies = {
  serif: 'Georgia, "Times New Roman", "Noto Serif SC", "Songti SC", SimSun, serif',
  song: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", SimSun, serif',
  sans: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif',
  kai: '"Kaiti SC", KaiTi, STKaiti, "楷体", serif',
  mono: '"SFMono-Regular", Consolas, "Liberation Mono", "Courier New", "Microsoft YaHei Mono", monospace',
  system: 'ui-serif, Georgia, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
};

const readerInks = {
  soft: {
    text: "#2f3633",
    heading: "#2f6f68",
    muted: "#6b7772"
  },
  ink: {
    text: "#171d1b",
    heading: "#235f59",
    muted: "#59645f"
  },
  gray: {
    text: "#3f4643",
    heading: "#3a6f6a",
    muted: "#737d78"
  },
  night: {
    text: "#e6e1d7",
    heading: "#8fc8b8",
    muted: "#aaa49a"
  }
};

const els = {
  body: document.body,
  bookList: document.querySelector("#book-list"),
  reader: document.querySelector("#reader"),
  currentTitle: document.querySelector("#current-title"),
  currentAuthor: document.querySelector("#current-author"),
  readingProgress: document.querySelector("#reading-progress"),
  prevChapter: document.querySelector("#prev-chapter"),
  nextChapter: document.querySelector("#next-chapter"),
  upload: document.querySelector("#book-upload"),
  importStatus: document.querySelector("#import-status"),
  popover: document.querySelector("#selection-popover"),
  selectionPreview: document.querySelector("#selection-preview"),
  selectionCount: document.querySelector("#selection-count"),
  shell: document.querySelector(".app-shell"),
  togglePanel: document.querySelector("#toggle-panel"),
  guide: document.querySelector("#tab-guide"),
  toc: document.querySelector("#toc-list"),
  answers: document.querySelector("#answer-list"),
  notes: document.querySelector("#notes-list"),
  askForm: document.querySelector("#ask-form"),
  askInput: document.querySelector("#ask-input"),
  exportNotes: document.querySelector("#export-notes"),
  exportReport: document.querySelector("#export-report"),
  exportBackup: document.querySelector("#export-backup"),
  backupUpload: document.querySelector("#backup-upload"),
  panel: document.querySelector("#companion-panel"),
  library: document.querySelector(".library"),
  fontSlider: document.querySelector("#font-slider"),
  widthSlider: document.querySelector("#width-slider"),
  lineSlider: document.querySelector("#line-slider"),
  paragraphSlider: document.querySelector("#paragraph-slider"),
  curtainSlider: document.querySelector("#curtain-slider"),
  resetAppearance: document.querySelector("#reset-appearance"),
  aiConfigStatus: document.querySelector("#ai-config-status"),
  apiConfigForm: document.querySelector("#api-config-form"),
  apiBaseUrl: document.querySelector("#api-base-url"),
  apiModel: document.querySelector("#api-model"),
  apiKey: document.querySelector("#api-key"),
  testApiConfig: document.querySelector("#test-api-config"),
  apiConfigMessage: document.querySelector("#api-config-message")
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return structuredClone(defaultState);
    const next = {
      ...structuredClone(defaultState),
      ...saved,
      settings: { ...defaultState.settings, ...saved.settings }
    };
    next.settings.curtain = Math.round(Number(next.settings.curtain || defaultState.settings.curtain) * 20) / 20;
    next.settings.paragraph = Math.round(Number(next.settings.paragraph || defaultState.settings.paragraph) * 20) / 20;
    return next;
  } catch {
    return structuredClone(defaultState);
  }
}

function shouldStoreBooksInIndexedDb() {
  return bookStorageAvailable;
}

function getPersistableState() {
  const next = {
    ...state,
    books: shouldStoreBooksInIndexedDb() ? state.books.map(bookToMeta) : state.books
  };
  return next;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(getPersistableState()));
    if (els.importStatus?.dataset.storageWarning === "true") {
      setImportStatus("");
      delete els.importStatus.dataset.storageWarning;
    }
    return true;
  } catch (error) {
    const isQuotaError =
      error?.name === "QuotaExceededError" ||
      error?.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error?.code === 22 ||
      error?.code === 1014;
    const message = isQuotaError
      ? "本地存储已满：这本书或问答记录太大，建议先导出笔记并删除部分书籍。"
      : `保存失败：${error.message || "浏览器拒绝写入本地数据"}`;
    setImportStatus(message, "error");
    if (els.importStatus) els.importStatus.dataset.storageWarning = "true";
    return false;
  }
}

function resetAppearanceSettings() {
  const { font, width, line, paragraph, fontFamily, theme, backgroundTone, textTone, curtain } = defaultState.settings;
  state.settings = {
    ...state.settings,
    font,
    width,
    line,
    paragraph,
    fontFamily,
    theme,
    backgroundTone,
    textTone,
    curtain
  };
  updateCssSettings();
  saveState();
}

function getActiveBook() {
  return state.books.find((book) => book.id === state.activeBookId) || state.books[0];
}

function getSprintPlan(book = getActiveBook()) {
  const guide = makeGuide(book);
  return guide.thirtyMinute.map((label, index) => ({
    label,
    minutes: sprintStepDurations[index] || 5
  }));
}

function getSprint(book = getActiveBook()) {
  if (!book) return null;
  return state.readingSprints?.[book.id] || null;
}

function getSprintElapsedSeconds(sprint = getSprint()) {
  if (!sprint) return 0;
  const saved = Number(sprint.elapsedSeconds || 0);
  if (sprint.status !== "running" || !sprint.startedAt) return saved;
  return saved + Math.max(0, Math.floor((Date.now() - Date.parse(sprint.startedAt)) / 1000));
}

function getSprintStepIndex(elapsedSeconds) {
  const elapsedMinutes = elapsedSeconds / 60;
  let cursor = 0;
  for (let index = 0; index < sprintStepDurations.length; index += 1) {
    cursor += sprintStepDurations[index];
    if (elapsedMinutes < cursor) return index;
  }
  return sprintStepDurations.length - 1;
}

function getSprintSnapshot(book = getActiveBook()) {
  const sprint = getSprint(book);
  const elapsedSeconds = Math.min(sprintTotalMinutes * 60, getSprintElapsedSeconds(sprint));
  const currentStepIndex = getSprintStepIndex(elapsedSeconds);
  const remainingSeconds = Math.max(0, sprintTotalMinutes * 60 - elapsedSeconds);
  const progress = Math.min(1, elapsedSeconds / (sprintTotalMinutes * 60));
  return {
    sprint,
    elapsedSeconds,
    currentStepIndex,
    remainingSeconds,
    progress
  };
}

function formatSprintTime(seconds) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const rest = safeSeconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function saveSprint(bookId, sprint) {
  state.readingSprints = {
    ...(state.readingSprints || {}),
    [bookId]: sprint
  };
  saveState();
}

function ensureSprintTimer() {
  window.clearInterval(sprintTimer);
  const sprint = getSprint();
  if (!sprint || sprint.status !== "running") return;
  sprintTimer = window.setInterval(() => {
    const book = getActiveBook();
    const snapshot = getSprintSnapshot(book);
    if (snapshot.elapsedSeconds >= sprintTotalMinutes * 60) {
      completeSprint();
      return;
    }
    renderGuide();
  }, 1000);
}

function getSprintStepEndSeconds(stepIndex) {
  return sprintStepDurations.slice(0, stepIndex + 1).reduce((sum, minutes) => sum + minutes * 60, 0);
}

function startSprint() {
  const book = getActiveBook();
  const now = new Date().toISOString();
  saveSprint(book.id, {
    status: "running",
    startedAt: now,
    elapsedSeconds: 0,
    startedLocation: getReaderLocation(book),
    createdAt: now
  });
  renderGuide();
  ensureSprintTimer();
}

function pauseSprint() {
  const book = getActiveBook();
  const sprint = getSprint(book);
  if (!sprint) return;
  saveSprint(book.id, {
    ...sprint,
    status: "paused",
    elapsedSeconds: getSprintSnapshot(book).elapsedSeconds,
    startedAt: null,
    pausedAt: new Date().toISOString()
  });
  renderGuide();
  ensureSprintTimer();
}

function resumeSprint() {
  const book = getActiveBook();
  const sprint = getSprint(book);
  if (!sprint) return;
  saveSprint(book.id, {
    ...sprint,
    status: "running",
    startedAt: new Date().toISOString()
  });
  renderGuide();
  ensureSprintTimer();
}

function advanceSprintStep() {
  const book = getActiveBook();
  const sprint = getSprint(book);
  if (!sprint) return;
  const snapshot = getSprintSnapshot(book);
  const nextElapsed = Math.max(snapshot.elapsedSeconds, getSprintStepEndSeconds(snapshot.currentStepIndex));
  if (nextElapsed >= sprintTotalMinutes * 60) {
    completeSprint();
    return;
  }
  saveSprint(book.id, {
    ...sprint,
    status: sprint.status === "completed" ? "completed" : sprint.status,
    elapsedSeconds: nextElapsed,
    startedAt: sprint.status === "running" ? new Date().toISOString() : null,
    updatedAt: new Date().toISOString()
  });
  renderGuide();
  ensureSprintTimer();
}

function resetSprint() {
  const book = getActiveBook();
  if (!state.readingSprints?.[book.id]) return;
  const next = { ...(state.readingSprints || {}) };
  delete next[book.id];
  state.readingSprints = next;
  saveState();
  renderGuide();
  ensureSprintTimer();
}

function completeSprint() {
  const book = getActiveBook();
  const sprint = getSprint(book);
  if (!sprint || sprint.status === "completed") return;
  const snapshot = getSprintSnapshot(book);
  const completedAt = new Date().toISOString();
  const completedSprint = {
    ...sprint,
    status: "completed",
    startedAt: null,
    elapsedSeconds: Math.max(snapshot.elapsedSeconds, sprintTotalMinutes * 60),
    completedAt,
    completedLocation: getReaderLocation(book),
    completedProgress: getBookProgress(book)
  };
  saveSprint(book.id, completedSprint);
  addSprintNote(book, completedSprint);
  renderGuide();
  ensureSprintTimer();
}

function addSprintNote(book, sprint) {
  const notes = state.notes[book.id] || [];
  const noteId = `note-sprint-${Date.now()}`;
  const chapter = getCurrentChapter(book);
  const text = [
    `完成时间：${new Date(sprint.completedAt).toLocaleString("zh-CN")}`,
    `阅读进度：${Math.round(getBookProgress(book) * 100)}%`,
    `最后位置：${chapter?.title || book.title}`,
    "复盘提示：挑一句今天最值得留下的原文，补一条自己的判断。"
  ].join("\n");
  state.notes[book.id] = [
    ...notes,
    {
      id: noteId,
      type: "30 分钟阅读冲刺",
      text,
      location: sprint.completedLocation || getReaderLocation(book),
      createdAt: sprint.completedAt || new Date().toISOString()
    }
  ];
  renderNotes();
  saveState();
}

function getBookChapters(book) {
  if (Array.isArray(book?.chapters) && book.chapters.length) return book.chapters;
  const derived = deriveChaptersFromContent(book?.content || "");
  if (derived.length > 1) return derived;
  return [
    {
      id: "full-text",
      title: book?.title || "全文",
      content: book?.content || ""
    }
  ];
}

function deriveChaptersFromContent(content) {
  const lines = (content || "").split(/\r?\n/);
  const chapterStarts = [];

  lines.forEach((line, index) => {
    if (isChapterHeading(line)) {
      chapterStarts.push(index);
    }
  });

  if (chapterStarts.length <= 1) return [];

  return chapterStarts
    .map((start, index) => {
      const end = chapterStarts[index + 1] ?? lines.length;
      const chunkLines = lines.slice(start, end);
      const firstLine = chunkLines[0]?.trim() || "";
      if (firstLine && !firstLine.startsWith("#") && isChapterHeading(firstLine)) {
        chunkLines[0] = `## ${firstLine}`;
      }
      const chunk = chunkLines.join("\n").trim();
      return {
        id: `derived-${index + 1}`,
        title: getChapterTitle(chunk, `第 ${index + 1} 章`),
        content: chunk
      };
    })
    .filter((chapter) => chapter.content);
}

function isChapterHeading(line) {
  const text = line.trim();
  if (!text || text.length > 60) return false;
  if (/^#{1,3}\s+\S/.test(text)) return true;

  const normalized = text.replace(/\s+/g, " ");
  const chineseNumeral = "[零〇一二三四五六七八九十百千万两]+";
  const arabicNumeral = "\\d{1,5}";
  const chapterNumber = `(?:${arabicNumeral}|${chineseNumeral})`;

  return (
    new RegExp(`^第\\s*${chapterNumber}\\s*[章节回卷集部篇].{0,32}$`).test(normalized) ||
    new RegExp(`^[章节回卷集部篇]\\s*${chapterNumber}\\s*.{0,32}$`).test(normalized) ||
    /^(序章|序言|前言|楔子|引子|正文|后记|尾声|番外)(\s|$|[:：-]).{0,32}$/.test(normalized) ||
    /^chapter\s+\d{1,5}(\s|$|[:：.-]).{0,32}$/i.test(normalized) ||
    /^ch\.\s*\d{1,5}(\s|$|[:：.-]).{0,32}$/i.test(normalized)
  );
}

function getCurrentChapterIndex(book = getActiveBook()) {
  const chapters = getBookChapters(book);
  const saved = state.currentChapter?.[book.id] || 0;
  return Math.min(chapters.length - 1, Math.max(0, saved));
}

function getCurrentChapter(book = getActiveBook()) {
  return getBookChapters(book)[getCurrentChapterIndex(book)];
}

function getBookContent(book = getActiveBook()) {
  return getBookChapters(book)
    .map((chapter) => chapter.content)
    .join("\n\n");
}

function isScrollReadingMode() {
  return state.settings.readingMode === "scroll";
}

function getScrollProgressKey(book = getActiveBook()) {
  return `${book.id}:scroll`;
}

function getChapterTitle(markdown, fallback) {
  const heading = markdown.match(/^#{1,3}\s+(.+)$/m)?.[1]?.trim();
  return heading || fallback;
}

function getBookProgress(book) {
  const chapters = getBookChapters(book);
  if (chapters.length <= 1) return state.progress[book.id] || 0;
  if (isScrollReadingMode()) return state.progress[getScrollProgressKey(book)] || 0;
  const savedChapter = Math.min(chapters.length - 1, Math.max(0, state.currentChapter?.[book.id] || 0));
  const chapterProgress = state.progress[`${book.id}:chapter:${savedChapter}`] || 0;
  return Math.min(1, Math.max(0, (savedChapter + chapterProgress) / chapters.length));
}

function getCurrentChapterProgress(book = getActiveBook()) {
  return state.progress[getProgressKey(book)] || 0;
}

function plainText(content) {
  return content
    .replace(/^#+\s+/gm, "")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

function clipText(text, limit = 1200) {
  return plainText(text || "").replace(/\s+/g, " ").trim().slice(0, limit);
}

function looksLikeChapterFindingQuestion(question = "") {
  return /第几章|哪[一]?章|哪里讲|在哪|读哪|先读|解决|方法|方案|怎么做|如何做|实践|建议|对策|行动/.test(question);
}

function getQuestionKeywords(question = "") {
  const solutionWords = ["解决", "方法", "方案", "实践", "建议", "对策", "行动", "改变", "怎么做", "如何", "办法"];
  const conceptWords = ["原因", "为什么", "概念", "定义", "例子", "结论", "观点", "问题", "关系", "影响"];
  const words = new Set();

  [...solutionWords, ...conceptWords].forEach((word) => {
    if (question.includes(word)) words.add(word);
  });

  (question.match(/[a-zA-Z0-9][a-zA-Z0-9_-]{1,}/g) || []).forEach((word) => words.add(word.toLowerCase()));

  const chinese = question.replace(/[^\u4e00-\u9fff]/g, "");
  for (let size = 2; size <= 4; size += 1) {
    for (let index = 0; index <= chinese.length - size; index += 1) {
      const word = chinese.slice(index, index + size);
      if (!/^(我想|应该|一下|这个|那个|什么|哪里|第几|如何|怎么|可以|是否)$/.test(word)) {
        words.add(word);
      }
    }
  }

  return [...words].slice(0, 80);
}

function countKeywordHits(text, keyword) {
  if (!keyword) return 0;
  const normalizedText = text.toLowerCase();
  const normalizedKeyword = keyword.toLowerCase();
  let count = 0;
  let index = normalizedText.indexOf(normalizedKeyword);
  while (index !== -1 && count < 8) {
    count += 1;
    index = normalizedText.indexOf(normalizedKeyword, index + normalizedKeyword.length);
  }
  return count;
}

function getChapterSnippet(text, keywords) {
  const plain = clipText(text, 5000);
  const hit = keywords.find((keyword) => plain.toLowerCase().includes(keyword.toLowerCase()));
  if (!hit) return plain.slice(0, 260);
  const index = Math.max(0, plain.toLowerCase().indexOf(hit.toLowerCase()) - 90);
  return plain.slice(index, index + 360);
}

function findRelevantChapters(book, question = "", limit = 5) {
  const chapters = getBookChapters(book);
  const keywords = getQuestionKeywords(question);
  const chapterFinding = looksLikeChapterFindingQuestion(question);
  const fallbackKeywords = chapterFinding ? ["解决", "方法", "方案", "实践", "建议", "行动", "改变"] : [];
  const allKeywords = [...new Set([...keywords, ...fallbackKeywords])];

  return chapters
    .map((chapter, index) => {
      const title = chapter.title || `第 ${index + 1} 章`;
      const text = clipText(chapter.content, 8000);
      const titleText = title.toLowerCase();
      const bodyText = text.toLowerCase();
      const score = allKeywords.reduce((total, keyword) => {
        return total + countKeywordHits(titleText, keyword) * 8 + countKeywordHits(bodyText, keyword);
      }, 0);
      return {
        index,
        title,
        score,
        snippet: getChapterSnippet(chapter.content, allKeywords)
      };
    })
    .filter((chapter) => chapter.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit);
}

function getNearbyTextForQuestion(book, selected = "") {
  const chapter = getCurrentChapter(book);
  const chapterText = clipText(chapter?.content || getBookContent(book), 12000);
  const selectedPlain = clipText(selected, 1200);
  if (selectedPlain) {
    const index = chapterText.indexOf(selectedPlain.slice(0, 36));
    if (index >= 0) {
      return chapterText.slice(Math.max(0, index - 520), index + selectedPlain.length + 520);
    }
    return selectedPlain;
  }

  const progress = Math.min(1, Math.max(0, getCurrentChapterProgress(book) || 0));
  const anchor = Math.floor(chapterText.length * progress);
  return chapterText.slice(Math.max(0, anchor - 700), anchor + 900) || chapterText.slice(0, 1600);
}

function buildReadingQuestionContext(book, mode, question = "", selected = "") {
  const chapters = getBookChapters(book);
  const chapterIndex = getCurrentChapterIndex(book);
  const chapter = chapters[chapterIndex] || chapters[0];
  const nearbyText = getNearbyTextForQuestion(book, selected);
  const searchText = [question, selected, chapter?.title].filter(Boolean).join(" ");
  const relatedChapters = findRelevantChapters(book, searchText, looksLikeChapterFindingQuestion(question) ? 5 : 3);
  const excerpt = clipText(selected || nearbyText || question || chapter?.content || getBookContent(book), 1200);

  return {
    mode,
    question,
    excerpt,
    nearbyText: clipText(nearbyText, 1800),
    bookTitle: book.title,
    bookAuthor: book.author || "",
    currentChapterIndex: chapterIndex,
    currentChapterTitle: chapter?.title || book.title,
    chapterCount: chapters.length,
    toc: chapters.slice(0, 80).map((item, index) => ({
      index,
      title: item.title || `第 ${index + 1} 章`
    })),
    relatedChapters
  };
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function markdownToHtml(content) {
  const lines = content.trim().split(/\r?\n/);
  const html = [];
  let paragraph = [];

  function flushParagraph() {
    if (paragraph.length) {
      html.push(`<p>${escapeHtml(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      continue;
    }
    if (trimmed.startsWith("# ")) {
      flushParagraph();
      html.push(`<h1>${escapeHtml(trimmed.slice(2))}</h1>`);
      continue;
    }
    if (trimmed.startsWith("## ")) {
      flushParagraph();
      html.push(`<h2>${escapeHtml(trimmed.slice(3))}</h2>`);
      continue;
    }
    paragraph.push(trimmed);
  }

  flushParagraph();
  return html.join("\n");
}

function normalizeZipPath(filePath) {
  const parts = [];
  for (const part of filePath.replaceAll("\\", "/").split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      parts.pop();
    } else {
      parts.push(part);
    }
  }
  return parts.join("/");
}

function joinZipPath(basePath, href) {
  const cleanHref = decodeURIComponent((href || "").split("#")[0]);
  if (!basePath) return normalizeZipPath(cleanHref);
  return normalizeZipPath(`${basePath}/${cleanHref}`);
}

function parseXml(xmlText, type = "application/xml") {
  const doc = new DOMParser().parseFromString(xmlText, type);
  const error = doc.querySelector("parsererror");
  if (error) throw new Error(error.textContent || "XML 解析失败");
  return doc;
}

function getXmlText(root, localName) {
  const exact = root.getElementsByTagName(localName)[0];
  const namespaced = root.getElementsByTagName(`dc:${localName}`)[0];
  return (namespaced || exact)?.textContent?.trim() || "";
}

function getElementsByLocalName(root, localName) {
  return [...root.getElementsByTagName("*")].filter((node) => node.localName === localName || node.nodeName === localName);
}

function setImportStatus(message, type = "") {
  if (!els.importStatus) return;
  els.importStatus.textContent = message;
  els.importStatus.classList.toggle("is-error", type === "error");
  els.importStatus.classList.toggle("is-success", type === "success");
}

function idbRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function idbTransactionComplete(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction aborted"));
  });
}

function openBookDb() {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(BOOK_DB_NAME, BOOK_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BOOK_STORE)) {
        db.createObjectStore(BOOK_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function bookToMeta(book) {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    importedAt: book.importedAt,
    chapterCount: getBookChapters(book).length,
    storage: "indexeddb"
  };
}

async function putStoredBook(book) {
  const db = await openBookDb();
  if (!db) return false;
  try {
    const transaction = db.transaction(BOOK_STORE, "readwrite");
    transaction.objectStore(BOOK_STORE).put(book);
    await idbTransactionComplete(transaction);
    return true;
  } finally {
    db.close();
  }
}

async function getStoredBook(id) {
  const db = await openBookDb();
  if (!db) return null;
  try {
    const transaction = db.transaction(BOOK_STORE, "readonly");
    const book = await idbRequest(transaction.objectStore(BOOK_STORE).get(id));
    return book || null;
  } finally {
    db.close();
  }
}

async function clearStoredBooks() {
  const db = await openBookDb();
  if (!db) return false;
  try {
    const transaction = db.transaction(BOOK_STORE, "readwrite");
    transaction.objectStore(BOOK_STORE).clear();
    await idbTransactionComplete(transaction);
    return true;
  } finally {
    db.close();
  }
}

function createMissingBook(meta) {
  const title = meta.title || "正文未找到";
  return {
    ...meta,
    content: `# ${title}\n\n这本书的正文没有在本地存储中找到。可以重新导入原文件恢复阅读。`,
    chapters: [
      {
        id: "missing-content",
        title,
        content: `# ${title}\n\n这本书的正文没有在本地存储中找到。可以重新导入原文件恢复阅读。`
      }
    ],
    missingContent: true
  };
}

async function hydrateBooksFromStorage() {
  const hydrated = [];
  let migrated = 0;
  let missing = 0;

  for (const book of state.books) {
    if (book.content || book.chapters) {
      try {
        await putStoredBook(book);
      } catch {
        bookStorageAvailable = false;
      }
      hydrated.push(book);
      migrated += 1;
      continue;
    }

    const demoBook = demoBooks.find((item) => item.id === book.id);
    if (demoBook) {
      hydrated.push({ ...demoBook, ...book, content: demoBook.content, chapters: demoBook.chapters });
      continue;
    }

    const storedBook = await getStoredBook(book.id);
    if (storedBook) {
      hydrated.push({ ...storedBook, ...book, content: storedBook.content, chapters: storedBook.chapters });
    } else {
      hydrated.push(createMissingBook(book));
      missing += 1;
    }
  }

  state.books = hydrated;
  if (migrated) saveState();
  if (missing) setImportStatus(`有 ${missing} 本书的正文未找到，请重新导入原文件。`, "error");
}

async function persistBookContent(book) {
  if (!shouldStoreBooksInIndexedDb()) return false;
  try {
    await putStoredBook(book);
    return true;
  } catch (error) {
    bookStorageAvailable = false;
    setImportStatus(`IndexedDB 保存失败，已临时退回浏览器本地存储：${error.message || "未知错误"}`, "error");
    return false;
  }
}

function htmlDocumentToMarkdown(htmlText) {
  const doc = new DOMParser().parseFromString(htmlText, "text/html");
  doc.querySelectorAll("script, style, nav, aside").forEach((node) => node.remove());
  const body = doc.body || doc;
  const nodes = body.querySelectorAll("h1, h2, h3, p, li, blockquote");
  const chunks = [];

  nodes.forEach((node) => {
    const text = node.textContent.replace(/\s+/g, " ").trim();
    if (!text) return;
    const tag = node.tagName.toLowerCase();
    if (tag === "h1") chunks.push(`# ${text}`);
    else if (tag === "h2" || tag === "h3") chunks.push(`## ${text}`);
    else if (tag === "li") chunks.push(`- ${text}`);
    else chunks.push(text);
  });

  if (!chunks.length) {
    const text = body.textContent.replace(/\s+/g, " ").trim();
    if (text) chunks.push(text);
  }

  return chunks.join("\n\n");
}

async function parseEpubFile(file) {
  if (!window.JSZip) {
    throw new Error("EPUB 解析资源没有加载成功，请刷新页面后再试。");
  }

  const zip = await window.JSZip.loadAsync(file);
  const containerFile = zip.file("META-INF/container.xml");
  if (!containerFile) throw new Error("这个 EPUB 缺少 META-INF/container.xml。");

  const containerXml = parseXml(await containerFile.async("text"));
  const rootfilePath = getElementsByLocalName(containerXml, "rootfile")[0]?.getAttribute("full-path");
  if (!rootfilePath) throw new Error("这个 EPUB 没有找到 OPF 主文件。");

  const opfFile = zip.file(rootfilePath);
  if (!opfFile) throw new Error(`EPUB 主文件不存在：${rootfilePath}`);

  const opfXml = parseXml(await opfFile.async("text"));
  const opfBasePath = rootfilePath.includes("/") ? rootfilePath.slice(0, rootfilePath.lastIndexOf("/")) : "";
  const title = getXmlText(opfXml, "title") || file.name.replace(/\.epub$/i, "");
  const author = getXmlText(opfXml, "creator") || "EPUB 导入";
  const manifest = new Map();

  getElementsByLocalName(opfXml, "item").forEach((item) => {
    const id = item.getAttribute("id");
    const href = item.getAttribute("href");
    const mediaType = item.getAttribute("media-type") || "";
    if (id && href) {
      manifest.set(id, {
        href,
        mediaType,
        path: joinZipPath(opfBasePath, href)
      });
    }
  });

  let chapterItems = getElementsByLocalName(opfXml, "itemref")
    .map((itemref) => manifest.get(itemref.getAttribute("idref")))
    .filter(Boolean)
    .filter((item) => /x?html/i.test(item.mediaType) || /\.x?html?$/i.test(item.href));

  if (!chapterItems.length) {
    chapterItems = [...manifest.values()].filter((item) => /x?html/i.test(item.mediaType) || /\.x?html?$/i.test(item.href));
  }

  if (!chapterItems.length) throw new Error("没有在 EPUB 中找到可阅读章节。");

  const chapters = [];
  for (const [index, item] of chapterItems.entries()) {
    const chapterFile = zip.file(item.path);
    if (!chapterFile) continue;
    const markdown = htmlDocumentToMarkdown(await chapterFile.async("text"));
    if (markdown) {
      chapters.push({
        id: item.href || `chapter-${index + 1}`,
        title: getChapterTitle(markdown, `第 ${index + 1} 章`),
        href: item.href,
        content: markdown
      });
    }
  }

  if (!chapters.length) throw new Error("EPUB 章节为空，可能是图片扫描版或加密文件。");

  return {
    id: `epub-${Date.now()}`,
    title,
    author,
    content: chapters.map((chapter) => chapter.content).join("\n\n"),
    chapters
  };
}

function updateCssSettings() {
  const { font, width, line, paragraph, fontFamily, theme, readingMode, libraryCollapsed, panelCollapsed, backgroundTone, textTone, curtain } = state.settings;
  const background = readerBackgrounds[backgroundTone] || readerBackgrounds.paper;
  const ink = readerInks[textTone] || readerInks.soft;
  const family = readerFontFamilies[fontFamily] || readerFontFamilies.serif;
  document.documentElement.style.setProperty("--reader-font", `${font}px`);
  document.documentElement.style.setProperty("--reader-width", `${width}px`);
  document.documentElement.style.setProperty("--reader-line", line);
  document.documentElement.style.setProperty("--reader-paragraph", `${paragraph}em`);
  document.documentElement.style.setProperty("--reader-font-family", family);
  document.documentElement.style.setProperty("--reader-page-bg", background.page);
  document.documentElement.style.setProperty("--reader-surface-rgb", background.surface);
  document.documentElement.style.setProperty("--reader-curtain", curtain);
  document.documentElement.style.setProperty("--reader-ink", ink.text);
  document.documentElement.style.setProperty("--reader-heading", ink.heading);
  document.documentElement.style.setProperty("--reader-soft", ink.muted);
  els.body.classList.toggle("theme-mist", theme === "mist");
  els.body.classList.toggle("theme-night", theme === "night");
  els.body.classList.toggle("reading-page-mode", readingMode === "page");
  els.shell.classList.toggle("library-collapsed", Boolean(libraryCollapsed));
  els.shell.classList.toggle("panel-collapsed", Boolean(panelCollapsed));
  els.library.classList.toggle("is-open", !libraryCollapsed);
  els.panel.classList.toggle("is-open", !panelCollapsed);
  els.fontSlider.value = font;
  els.widthSlider.value = width;
  els.lineSlider.value = line;
  els.paragraphSlider.value = paragraph;
  els.curtainSlider.value = curtain;
  document.querySelectorAll("[data-theme]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.theme === theme);
  });
  document.querySelectorAll("[data-reading-mode]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.readingMode === readingMode);
  });
  document.querySelectorAll("[data-font-family]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.fontFamily === fontFamily);
  });
  document.querySelectorAll("[data-reader-bg]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.readerBg === backgroundTone);
  });
  document.querySelectorAll("[data-reader-ink]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.readerInk === textTone);
  });
}

function updateApiPresetButtons(presetKey) {
  document.querySelectorAll("[data-api-preset]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.apiPreset === presetKey);
  });
}

function setApiMessage(text, tone = "") {
  if (!els.apiConfigMessage) return;
  els.apiConfigMessage.textContent = text;
  els.apiConfigMessage.className = tone ? `is-${tone}` : "";
}

function getApiConfigPayload() {
  return {
    baseUrl: DEEPSEEK_BASE_URL,
    model: els.apiModel.value.trim() || DEEPSEEK_DEFAULT_MODEL,
    apiKey: els.apiKey.value.trim()
  };
}

function applyApiPreset(presetKey) {
  const preset = apiPresets[presetKey] || apiPresets.deepseek;
  if (preset.baseUrl && els.apiBaseUrl) els.apiBaseUrl.value = preset.baseUrl;
  if (preset.model && els.apiModel) els.apiModel.value = preset.model;
  updateApiPresetButtons("deepseek");
  setApiMessage("已使用 DeepSeek 接入", "pending");
}

function loadApiConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(API_CONFIG_KEY));
    return {
      baseUrl: DEEPSEEK_BASE_URL,
      model: saved?.model || DEEPSEEK_DEFAULT_MODEL,
      apiKey: saved?.apiKey || ""
    };
  } catch {
    return {
      baseUrl: DEEPSEEK_BASE_URL,
      model: DEEPSEEK_DEFAULT_MODEL,
      apiKey: ""
    };
  }
}

function saveApiConfigToLocal(config) {
  localStorage.setItem(
    API_CONFIG_KEY,
    JSON.stringify({
      model: config.model || DEEPSEEK_DEFAULT_MODEL,
      apiKey: config.apiKey || ""
    })
  );
}

function getSavedApiConfig() {
  const config = loadApiConfig();
  return {
    ...config,
    apiKey: config.apiKey || ""
  };
}

function renderAiConfigStatus() {
  if (!els.aiConfigStatus) return;
  const config = getSavedApiConfig();
  if (els.apiBaseUrl) els.apiBaseUrl.value = DEEPSEEK_BASE_URL;
  if (els.apiModel) els.apiModel.value = config.model || DEEPSEEK_DEFAULT_MODEL;
  if (els.apiKey) els.apiKey.value = "";
  updateApiPresetButtons("deepseek");
  els.aiConfigStatus.innerHTML = config.apiKey
    ? `已保存 DeepSeek Key。模型：<strong>${escapeHtml(config.model)}</strong><br>你的书、笔记和 Key 只保存在当前浏览器。`
    : `填入自己的 DeepSeek Key 后即可使用。Key 只保存在当前浏览器，不会上传到本站服务器。`;
  els.aiConfigStatus.classList.toggle("is-ready", Boolean(config.apiKey));
}

async function saveApiConfig(event) {
  event.preventDefault();
  if (!els.apiConfigForm) return;
  const button = els.apiConfigForm.querySelector("button[type='submit']");
  const incoming = getApiConfigPayload();
  const saved = getSavedApiConfig();
  const payload = {
    ...incoming,
    apiKey: incoming.apiKey || saved.apiKey
  };

  setApiMessage("正在保存...", "pending");
  if (button) button.disabled = true;

  try {
    validateDeepSeekConfig(payload);
    saveApiConfigToLocal(payload);

    if (els.apiKey) els.apiKey.value = "";
    setApiMessage("已保存到当前浏览器，可直接提问", "success");
    renderAiConfigStatus();
  } catch (error) {
    setApiMessage(error.message || "保存失败，请稍后再试。", "error");
  } finally {
    if (button) button.disabled = false;
  }
}

function validateDeepSeekConfig(config) {
  if (config.baseUrl !== DEEPSEEK_BASE_URL) throw new Error("当前版本只支持 DeepSeek。");
  if (!config.model || /[\r\n]/.test(config.model)) throw new Error("请填写正确的模型名称。");
  if (!config.apiKey || /[\r\n]/.test(config.apiKey)) throw new Error("请填写 DeepSeek API Key。");
}

function getDeepSeekErrorMessage(status, text) {
  const detail = String(text || "");
  if (status === 401 || status === 403) return "API Key 不对或没有权限，请检查后再试。";
  if (status === 404) return "模型名可能不对，请确认 DeepSeek 控制台里的模型名称。";
  if (status === 400 && /model|模型/i.test(detail)) return "模型名可能不可用，请换成 deepseek-chat 或 deepseek-reasoner。";
  if (status === 429) return "DeepSeek 限流或额度不足，稍后再试。";
  if (status >= 500) return "DeepSeek 暂时没有正常响应，稍后再试。";
  return `连接失败，DeepSeek 返回 ${status}。`;
}

async function requestDeepSeek(config, messages, options = {}) {
  validateDeepSeekConfig(config);
  const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.model,
      temperature: options.temperature ?? 0.35,
      max_tokens: options.maxTokens,
      messages
    })
  });
  const raw = await response.text();
  if (!response.ok) throw new Error(getDeepSeekErrorMessage(response.status, raw));
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("DeepSeek 返回内容无法解析。");
  }
}

async function testApiConfig() {
  if (!els.testApiConfig) return;
  const incoming = getApiConfigPayload();
  const saved = getSavedApiConfig();
  const payload = {
    ...incoming,
    apiKey: incoming.apiKey || saved.apiKey
  };
  els.testApiConfig.disabled = true;
  setApiMessage("正在测试连接...", "pending");

  try {
    await requestDeepSeek(
      payload,
      [
        {
          role: "user",
          content: "回复：连接成功"
        }
      ],
      { temperature: 0, maxTokens: 12 }
    );
    setApiMessage("连接成功，可以用于阅读。", "success");
  } catch (error) {
    setApiMessage(error.message || "连接失败，请检查接口和 Key。", "error");
  } finally {
    els.testApiConfig.disabled = false;
  }
}

function renderBookList() {
  els.bookList.innerHTML = state.books
    .map((book) => {
      const progress = Math.round(getBookProgress(book) * 100);
      return `
        <button class="book-item ${book.id === state.activeBookId ? "is-active" : ""}" data-book-id="${book.id}" type="button">
          <strong>${escapeHtml(book.title)}</strong>
          <span>${escapeHtml(book.author || "本地导入")} · ${progress}%</span>
          <div class="book-progress"><i style="width:${progress}%"></i></div>
        </button>
      `;
    })
    .join("");
}

function shouldRenderScrollInBatches(chapters) {
  const totalLength = chapters.reduce((sum, chapter) => sum + (chapter.content || "").length, 0);
  return chapters.length > 18 || totalLength > 180000;
}

function getEstimatedChapterHeight(chapter) {
  const length = plainText(chapter.content || "").length;
  return Math.max(180, Math.min(1400, Math.ceil(length / 260) * 34));
}

function renderScrollChapterShell(chapter, index, rendered = false) {
  const minHeight = rendered ? "" : ` style="min-height:${getEstimatedChapterHeight(chapter)}px"`;
  return `
    <section class="reader-chapter ${rendered ? "" : "is-loading"}" data-reader-chapter-index="${index}" data-rendered="${rendered ? "true" : "false"}"${minHeight}>
      ${
        rendered
          ? markdownToHtml(chapter.content)
          : `<h2>${escapeHtml(chapter.title || `第 ${index + 1} 章`)}</h2><p class="lead">章节内容正在加载...</p>`
      }
    </section>
  `;
}

function fillScrollChapter(chapter, index) {
  const node = els.reader.querySelector(`[data-reader-chapter-index="${index}"]`);
  if (!node || node.dataset.rendered === "true") return;
  node.innerHTML = markdownToHtml(chapter.content);
  node.dataset.rendered = "true";
  node.classList.remove("is-loading");
  node.style.minHeight = "";
}

function renderScrollReader(chapters, session) {
  if (!shouldRenderScrollInBatches(chapters)) {
    return `${chapters.map((chapter, index) => renderScrollChapterShell(chapter, index, true)).join("")}<p class="lead">选中任何一段文字，可以让 AI 用大白话拆开讲。</p>`;
  }

  const firstBatchSize = 8;
  window.setTimeout(() => renderRemainingScrollChapters(chapters, session, firstBatchSize), 0);
  return `${chapters
    .map((chapter, index) => renderScrollChapterShell(chapter, index, index < firstBatchSize))
    .join("")}<p class="lead">大书已启用分批渲染，目录锚点会先出现，章节内容会逐步加载。</p>`;
}

function renderRemainingScrollChapters(chapters, session, startIndex) {
  if (session !== renderSession || !isScrollReadingMode()) return;
  const batchSize = 5;
  const endIndex = Math.min(chapters.length, startIndex + batchSize);
  for (let index = startIndex; index < endIndex; index += 1) {
    fillScrollChapter(chapters[index], index);
  }
  if (endIndex < chapters.length) {
    window.setTimeout(() => renderRemainingScrollChapters(chapters, session, endIndex), 16);
  } else {
    updateProgress();
  }
}

function renderReader() {
  const book = getActiveBook();
  if (!book) {
    els.reader.innerHTML = `<div class="empty">导入一本书，或者选择左侧示例开始。</div>`;
    return;
  }

  const chapters = getBookChapters(book);
  const chapter = getCurrentChapter(book);
  const chapterCount = chapters.length;
  const chapterIndex = getCurrentChapterIndex(book);
  const session = ++renderSession;
  els.currentTitle.textContent = book.title;
  updateReaderMeta(book);
  els.prevChapter.disabled = false;
  els.nextChapter.disabled = false;
  els.prevChapter.hidden = false;
  els.nextChapter.hidden = false;
  els.prevChapter.title = isScrollReadingMode() ? "向上滚动一屏" : "上一页";
  els.nextChapter.title = isScrollReadingMode() ? "向下滚动一屏" : "下一页";
  els.reader.innerHTML = isScrollReadingMode()
    ? renderScrollReader(chapters, session)
    : `${markdownToHtml(chapter.content)}<p class="lead">选中任何一段文字，可以让 AI 用大白话拆开讲。</p>`;
  requestAnimationFrame(() => {
    const progressKey = getProgressKey(book);
    const savedTop = (state.progress[progressKey] || 0) * (els.reader.parentElement.scrollHeight - els.reader.parentElement.clientHeight);
    els.reader.parentElement.scrollTop = savedTop || 0;
    if (isScrollReadingMode()) {
      syncCurrentChapterFromScroll();
      updateReaderMeta(book);
      renderGuide();
      renderToc();
    }
    renderReadingProgress();
  });
}

function updateReaderMeta(book = getActiveBook()) {
  if (!book) return;
  const chapters = getBookChapters(book);
  const chapterIndex = getCurrentChapterIndex(book);
  const chapter = chapters[chapterIndex];
  if (chapters.length > 1) {
    const modeLabel = isScrollReadingMode() ? "连续阅读" : "翻页阅读";
    els.currentAuthor.textContent = `${book.author || "本地导入"} · ${modeLabel} · 第 ${chapterIndex + 1}/${chapters.length} 章 · ${chapter.title}`;
  } else {
    els.currentAuthor.textContent = book.author || "本地导入";
  }
}

function renderReadingProgress() {
  const book = getActiveBook();
  if (!book || !els.readingProgress) return;

  const chapters = getBookChapters(book);
  const chapterIndex = getCurrentChapterIndex(book);
  const chapterProgress = getCurrentChapterProgress(book);
  const totalProgress = getBookProgress(book);
  const percent = Math.round(totalProgress * 100);
  const chapterLabel = chapters.length > 1 ? `第 ${chapterIndex + 1}/${chapters.length} 章 · ` : "";
  const detailPercent = isScrollReadingMode() ? percent : Math.round(chapterProgress * 100);

  els.readingProgress.querySelector("i").style.width = `${percent}%`;
  els.readingProgress.querySelector("em").textContent = `${chapterLabel}${detailPercent}%`;
  els.readingProgress.title = `全书进度 ${percent}%`;
}

function makeGuide(book) {
  const text = plainText(getCurrentChapter(book).content || getBookContent(book));
  const firstSentence = text.split(/[。！？.!?]\s*/).find(Boolean) || text.slice(0, 80);
  const headings = [...(getCurrentChapter(book).content || getBookContent(book)).matchAll(/^##\s+(.+)$/gm)].map((match) => match[1]).slice(0, 4);
  const chapters = getBookChapters(book);
  const currentChapter = getCurrentChapterIndex(book);
  const focusChapter = chapters[currentChapter]?.title || book.title;
  const nextChapter = chapters[currentChapter + 1]?.title || chapters[currentChapter]?.title || book.title;

  return {
    overview: firstSentence,
    suitable: ["想读书但容易卡住的人", "需要快速判断一本书价值的人", "希望把摘录变成理解的人"],
    questions: headings.length ? headings : ["作者真正要解决的问题是什么？", "哪些观点值得慢读？", "这本书和我的经验有什么关系？"],
    method: "先读导读抓住问题，再按章节慢读。遇到不懂的段落时选中文字，让 AI 先拆概念，再带你回到原文。",
    thirtyMinute: [
      "0-3 分钟：先看本页导读，只抓住这本书或本章要解决的问题。",
      `3-15 分钟：慢读「${focusChapter}」，遇到卡住的句子直接选中问 AI。`,
      `15-24 分钟：跳到「${nextChapter}」或目录里最相关的一章，验证前面的观点是不是继续成立。`,
      "24-30 分钟：看自动生成的 AI 问答笔记，留下一个自己的判断或反问。"
    ]
  };
}

function renderGuide() {
  const book = getActiveBook();
  const chapter = getCurrentChapter(book);
  const chapterCount = getBookChapters(book).length;
  const guide = makeGuide(book);
  const answers = state.answers[book.id] || [];
  const notes = state.notes[book.id] || [];
  const latestAnswer = answers[answers.length - 1];
  const latestNote = notes[notes.length - 1];
  const progress = Math.round(getBookProgress(book) * 100);
  const hasApiKey = Boolean(getSavedApiConfig().apiKey);
  els.guide.innerHTML = `
    <div class="workbench-hero">
      <span>证据链式 AI 阅读</span>
      <h3>${escapeHtml(book.title)}</h3>
      <p>${escapeHtml(guide.overview)} 选中卡住的句子，让 AI 先给一句话答案，再给原文依据和下一步读法。</p>
      <div class="workbench-meter">
        <i style="width:${progress}%"></i>
        <em>${progress}%</em>
      </div>
    </div>
    <div class="guide-card onboarding-card">
      <h3>3 步开始</h3>
      <ol>
        <li class="${hasApiKey ? "is-done" : ""}"><strong>接入 DeepSeek</strong><span>${hasApiKey ? "已保存到当前浏览器" : "点 Aa 填入自己的 Key"}</span></li>
        <li><strong>导入一本书</strong><span>支持 EPUB / TXT / Markdown，本地解析</span></li>
        <li><strong>边读边问</strong><span>选中文字，生成带原文依据的读书卡片</span></li>
      </ol>
      <p>你的书籍、笔记和 API Key 都只留在当前浏览器。清缓存或换设备前，记得在“笔记”里导出备份。</p>
    </div>
    ${renderSprintPanel(book)}
    <div class="workbench-grid">
      <div class="guide-card compact-guide-card">
        <h3>当前位置</h3>
        <p>${chapterCount > 1 ? `第 ${getCurrentChapterIndex(book) + 1}/${chapterCount} 章 · ${escapeHtml(chapter.title)}` : "全书阅读"}</p>
      </div>
      <div class="guide-card compact-guide-card">
        <h3>读法</h3>
        <p>${escapeHtml(guide.method)}</p>
      </div>
    </div>
    <div class="guide-card">
      <h3>带着这些问题读</h3>
      <ul>${guide.questions.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
    </div>
    <div class="workbench-grid">
      <button class="guide-card workbench-link" type="button" data-workbench-tab="ask">
        <h3>最近回答</h3>
        <p>${latestAnswer ? escapeHtml(latestAnswer.title || "AI 陪读卡片") : "还没有问答，选中文字或直接提问。"}</p>
      </button>
      <button class="guide-card workbench-link" type="button" data-workbench-tab="notes">
        <h3>最近笔记</h3>
        <p>${latestNote ? escapeHtml(latestNote.type || "阅读笔记") : "书签、划线和关键问答会在这里沉淀。"}</p>
      </button>
    </div>
  `;
}

function renderSprintPanel(book) {
  const plan = getSprintPlan(book);
  const snapshot = getSprintSnapshot(book);
  const sprint = snapshot.sprint;
  const status = sprint?.status || "idle";
  const active = status === "running" || status === "paused";
  const completed = status === "completed";
  const statusLabel =
    status === "running" ? "进行中" : status === "paused" ? "已暂停" : completed ? "已完成" : "未开始";
  const primaryAction =
    status === "running"
      ? `<button type="button" data-sprint-action="pause">暂停</button>`
      : status === "paused"
        ? `<button type="button" data-sprint-action="resume">继续</button>`
        : `<button type="button" data-sprint-action="start">${completed ? "重新开始" : "开始冲刺"}</button>`;
  const stepAction =
    active && snapshot.currentStepIndex < plan.length
      ? `<button type="button" data-sprint-action="advance">完成本阶段</button>`
      : "";
  const finishAction = active ? `<button type="button" data-sprint-action="complete">结束并记录</button>` : "";
  const resetAction = sprint ? `<button type="button" data-sprint-action="reset">清除</button>` : "";

  return `
    <div class="guide-card sprint-card" data-sprint-status="${status}">
      <div class="sprint-card-head">
        <div>
          <h3>30 分钟阅读冲刺</h3>
          <p>${active ? `剩余 ${formatSprintTime(snapshot.remainingSeconds)}` : completed ? "已沉淀到笔记，可从记录回到原文。" : "用半小时完成一次可复盘的阅读。"}</p>
        </div>
        <span>${statusLabel}</span>
      </div>
      <div class="sprint-progress" aria-label="阅读冲刺进度">
        <i style="width:${Math.round(snapshot.progress * 100)}%"></i>
      </div>
      <ol class="guide-plan sprint-plan">
        ${plan
          .map((item, index) => {
            const isDone = completed || (sprint && snapshot.elapsedSeconds >= getSprintStepEndSeconds(index));
            const isCurrent = active && index === snapshot.currentStepIndex;
            return `
              <li class="${isDone ? "is-done" : ""} ${isCurrent ? "is-current" : ""}">
                <span>${item.minutes} 分钟</span>
                <p>${escapeHtml(item.label)}</p>
              </li>
            `;
          })
          .join("")}
      </ol>
      <div class="sprint-actions">
        ${primaryAction}
        ${stepAction}
        ${finishAction}
        ${resetAction}
      </div>
    </div>
  `;
}

function renderToc() {
  const book = getActiveBook();
  const chapters = getBookChapters(book);
  if (!chapters.length || (chapters.length === 1 && chapters[0].id === "full-text")) {
    els.toc.innerHTML = `<div class="empty">这本书还没有可用目录。</div>`;
    return;
  }

  const currentIndex = getCurrentChapterIndex(book);
  els.toc.innerHTML = chapters
    .map(
      (chapter, index) => `
        <button class="toc-item ${index === currentIndex ? "is-active" : ""}" type="button" data-chapter-index="${index}">
          <span>${index + 1}</span>
          <strong>${escapeHtml(chapter.title || `第 ${index + 1} 章`)}</strong>
        </button>
      `
    )
    .join("");
}

function getAssistModeMeta(mode) {
  return (
    {
      explain: {
        title: "拆解原文",
        action: "把这段拆开讲清楚"
      },
      plain: {
        title: "大白话翻译",
        action: "把这段翻成更容易懂的话"
      },
      example: {
        title: "举个例子",
        action: "用生活化例子理解这段"
      },
      extract: {
        title: "提炼观点",
        action: "提炼这段真正有用的观点"
      },
      question: {
        title: "反问我一个问题",
        action: "给读者一个能继续思考的问题"
      },
      note: {
        title: "读书笔记",
        action: "整理成一条可保存的读书笔记"
      },
      custom: {
        title: "针对你的问题",
        action: "回答读者的问题，并回到原文"
      }
    }[mode] || {
      title: "陪读卡片",
      action: "帮助读者理解原文"
    }
  );
}

function buildEvidenceChain(text = "", context = {}) {
  const evidence = [];
  const excerpt = clipText(plainText(text || context.excerpt || ""), 220);
  const nearby = clipText(plainText(context.nearbyText || ""), 260);
  const currentChapterTitle = context.currentChapterTitle || getCurrentChapter(getActiveBook())?.title || getActiveBook()?.title || "当前位置";

  if (excerpt) {
    evidence.push({
      label: "选中原文",
      source: currentChapterTitle,
      content: excerpt
    });
  }

  if (nearby && nearby !== excerpt) {
    evidence.push({
      label: "上下文线索",
      source: currentChapterTitle,
      content: nearby
    });
  }

  const related = Array.isArray(context.relatedChapters) ? context.relatedChapters : [];
  related.slice(0, 2).forEach((chapter) => {
    if (!chapter?.snippet) return;
    evidence.push({
      label: `第 ${Number(chapter.index || 0) + 1} 章`,
      source: chapter.title || "相关章节",
      content: clipText(plainText(chapter.snippet), 220)
    });
  });

  if (!evidence.length) {
    evidence.push({
      label: "阅读位置",
      source: currentChapterTitle,
      content: "当前回答基于你正在阅读的章节和问题生成，证据不足时只能作为初步判断。"
    });
  }

  return evidence.slice(0, 4);
}

function normalizeAnswerSections(sections = [], fallbackSections = []) {
  const source = Array.isArray(sections) && sections.length ? sections : fallbackSections;
  const normalized = source
    .map((section) => ({
      label: String(section.label || "陪读提示").trim(),
      content: String(section.content || section.text || "").trim()
    }))
    .filter((section) => section.content)
    .slice(0, 6);
  const hasMisread = normalized.some((section) => /误读|小心|边界/.test(section.label));
  if (!hasMisread) {
    normalized.splice(Math.min(3, normalized.length), 0, {
      label: "可能误读",
      content: "不要把这段直接当成最终结论，先看它前后的问题、例子和限制条件。"
    });
  }
  return normalized.slice(0, 6);
}

function findSectionContent(sections = [], patterns = []) {
  return (
    sections.find((section) => patterns.some((pattern) => pattern.test(section.label || "")))?.content ||
    sections.find((section) => patterns.some((pattern) => pattern.test(section.content || "")))?.content ||
    ""
  );
}

function buildCompactAnswerRows(answer, sections = [], evidence = []) {
  const direct =
    findSectionContent(sections, [/直接答案/, /核心/, /观点/, /原文抓手/, /这段在说什么/, /大白话/]) ||
    answer.body?.find(Boolean) ||
    answer.excerpt ||
    "";
  const source =
    findSectionContent(sections, [/原文证据/, /依据/, /证据/]) ||
    evidence[0]?.content ||
    answer.excerpt ||
    "证据来自当前阅读位置。";
  const next =
    findSectionContent(sections, [/下一步/, /回到原文/, /继续读/, /怎么用/, /反问/]) ||
    "回到原文，把这句话前后各读一段。";

  return [
    { label: "一句话答案", content: clipText(plainText(direct), 150) },
    { label: "原文依据", content: clipText(plainText(source), 130) },
    { label: "下一步", content: clipText(plainText(next), 120) }
  ].filter((row) => row.content);
}

function getDetailSections(sections = []) {
  const compactLabels = /^(直接答案|原文证据|下一步读法)$/;
  const detailSections = sections.filter((section) => !compactLabels.test(section.label || ""));
  return detailSections.length ? detailSections : sections.slice(3);
}

function getAnswerKeywords(answer, sections = []) {
  const text = [answer.question, answer.excerpt, ...sections.map((section) => `${section.label} ${section.content}`)].join(" ");
  const candidates = ["阅读", "理解", "原文", "问题", "章节", "证据", "判断", "背景", "概念", "方法", "笔记", "例子", "摘要"];
  const found = candidates.filter((keyword) => text.includes(keyword)).slice(0, 3);
  return found.length ? found.join("、") : getAssistModeMeta(answer.mode).title;
}

function getLocationLabel(book, location = getReaderLocation(book)) {
  const chapters = getBookChapters(book);
  const chapterIndex = Math.min(chapters.length - 1, Math.max(0, Number(location?.chapterIndex || 0)));
  const chapter = chapters[chapterIndex];
  const progress = Math.round(Number(location?.progress || 0) * 100);
  return `${chapter?.title || book.title} · 约 ${progress}%`;
}

function answerFor(text, mode = "explain", question = "", context = {}) {
  const excerpt = text.trim().slice(0, 180);
  const meta = getAssistModeMeta(mode);
  const relatedChapters = Array.isArray(context.relatedChapters) ? context.relatedChapters : [];
  const chapterHint = relatedChapters.length
    ? relatedChapters
        .slice(0, 3)
        .map((chapter) => `第 ${chapter.index + 1} 章「${chapter.title}」`)
        .join("、")
    : "";

  const plain = excerpt.replace(/\s+/g, "");
  const mentionsSummary = /摘要|总结|压缩/.test(plain);
  const mentionsQuestion = /问题|提问|为什么/.test(plain);
  const mentionsHard = /读不下去|困难|挫败|读懂|复杂/.test(plain);

  let bigIdea = "这段的重点不是给出一个结论，而是在提醒你把文字和自己的理解过程连起来。";
  if (mentionsSummary) bigIdea = "这段在区分“知道大意”和“真正理解”：摘要能让书变短，但不一定让你更会读。";
  if (mentionsQuestion) bigIdea = "这段强调带着问题阅读。问题会给注意力一个方向，让你不只是被动翻页。";
  if (mentionsHard) bigIdea = "这段把阅读困难从“个人不够努力”改写成“理解台阶不够完整”。这会让读者少一点羞耻，多一点方法。";

  const example = "比如你读到一个抽象概念时，不必急着背定义，可以先问：它在反对什么？它想解释哪种生活现象？我身边有没有对应例子？";
  const importance = "它重要在于把阅读从结果导向拉回过程导向。读懂不是一次性获得答案，而是逐步补背景、建连接、形成判断。";
  const plainTalk = "换成大白话：这段不是让你记住一个漂亮说法，而是在告诉你该怎么把书里的句子变成自己的理解。";
  const coreIdea = "可提炼成一句话：好阅读不是被动接收，而是带着问题把原文、背景和自己的经验连起来。";
  const followUp = "读完这段后可以问自己：作者这句话在解决什么问题？我有没有一个真实经历能验证或反驳它？";

  const modeSections = {
    plain: [
      ["直接答案", bigIdea],
      ["原文证据", excerpt || "证据来自你选中的原文和当前章节。"],
      ["大白话", plainTalk],
      ["可能误读", "不要把大白话版本当成替代原文，它只是帮你降低理解门槛。"],
      ["回到原文", "再看原句时，重点找它前后的转折：作者通常先指出困境，再给出阅读方法。"]
    ],
    example: [
      ["直接答案", bigIdea],
      ["原文证据", excerpt || "证据来自你选中的原文和当前章节。"],
      ["例子", example],
      ["可能误读", "例子只是帮助理解，不代表作者只在讨论这个生活场景。"],
      ["怎么用", "下次读到抽象表达时，先别急着划线，试着给它配一个自己的生活例子。"]
    ],
    extract: [
      ["直接答案", coreIdea],
      ["原文证据", excerpt || "证据来自你选中的原文和当前章节。"],
      ["关键词", "问题意识、理解台阶、回到原文、形成判断。"],
      ["可能误读", "提炼会压缩细节，回看原文时要确认作者是否有例外或限定。"],
      ["可保存笔记", `${coreIdea} 读书时要问：它解释了什么，又改变了我的哪个判断？`]
    ],
    question: [
      ["直接答案", bigIdea],
      ["原文证据", excerpt || "证据来自你选中的原文和当前章节。"],
      ["反问你", followUp],
      ["可能误读", "反问不是考试题，它的作用是让你重新贴近原文。"],
      ["继续读", "带着这个问题往后看，注意作者有没有给出证据、例子或反驳。"]
    ],
    custom: [
      ["直接答案", chapterHint ? `可以优先看 ${chapterHint}。这些章节和你的问题关键词最接近。` : question || "你的问题需要先回到当前章节。"],
      ["原文证据", context.nearbyText ? context.nearbyText.slice(0, 160) : excerpt || bigIdea],
      ["上下文", chapterHint ? "我先根据目录、章节标题和正文中的关键词做了粗检索，再挑出最可能相关的章节。" : bigIdea],
      ["可能误读", "如果问题问的是实践方法，别只看结论段，也要看作者前面怎样定义问题。"],
      ["下一步读法", chapterHint ? "先读推荐章节的开头和小标题，确认作者是在分析原因，还是已经进入行动方案。" : "把问题缩小到一个句子或概念上，再继续追问会更有效。"],
      ["一句话笔记", "好的提问不是离开原文找答案，而是带着问题重新定位原文。"]
    ]
  };

  const sections =
    modeSections[mode] ||
    [
      ["直接答案", bigIdea],
      ["原文证据", excerpt || "证据来自你选中的原文和当前章节。"],
      ["大白话", plainTalk],
      ["上下文", importance],
      ["可能误读", "不要只摘出一句话就下判断，先确认它在段落里承担的是问题、证据还是结论。"],
      ["回到原文", "重点看它前后两段：前面通常是在制造问题，后面通常是在展开答案。"]
    ];
  const normalizedSections = normalizeAnswerSections(
    sections.map(([label, content]) => ({ label, content }))
  );

  return {
    id: `answer-${Date.now()}`,
    mode,
    title: meta.title,
    excerpt,
    question,
    evidence: buildEvidenceChain(text, context),
    sections: normalizedSections,
    body: normalizedSections.map((section) => section.content),
    createdAt: new Date().toISOString()
  };
}

function buildAiPrompt(payload) {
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
  const cleaned = String(text || "")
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

async function aiAnswerFor(text, mode = "explain", question = "", context = {}) {
  const book = getActiveBook();
  const fallback = answerFor(text, mode, question, context);
  const payload = {
    mode,
    question,
    excerpt: context.excerpt || text.trim().slice(0, 1200),
    nearbyText: context.nearbyText || "",
    bookTitle: context.bookTitle || book.title,
    bookAuthor: context.bookAuthor || book.author || "",
    currentChapterIndex: context.currentChapterIndex ?? getCurrentChapterIndex(book),
    currentChapterTitle: context.currentChapterTitle || getCurrentChapter(book)?.title || book.title,
    chapterCount: context.chapterCount || getBookChapters(book).length,
    toc: context.toc || [],
    relatedChapters: context.relatedChapters || [],
    bookText: context.nearbyText || text.trim().slice(0, 12000)
  };
  const response = await requestDeepSeek(getSavedApiConfig(), [
    {
      role: "system",
      content: "你是一个克制、清楚、擅长陪读的中文 AI 阅读助手。你不替用户读完书，而是帮助用户理解原文、建立背景、形成自己的判断。"
    },
    {
      role: "user",
      content: buildAiPrompt(payload)
    }
  ]);
  const content = response.choices?.[0]?.message?.content || "";
  const data = parseAiJson(content);
  const rawSections = Array.isArray(data.sections)
    ? data.sections
        .map((item) => ({
          label: String(item.label || "陪读提示").slice(0, 20),
          content: String(item.content || item.text || "").slice(0, 520)
        }))
        .filter((item) => item.content)
        .slice(0, 5)
    : [];
  const sections = normalizeAnswerSections(rawSections, fallback.sections);
  const evidence =
    Array.isArray(data.evidence) && data.evidence.length
      ? data.evidence
      : buildEvidenceChain(text, context);
  return {
    id: `answer-${Date.now()}`,
    mode,
    title: data.title || fallback.title,
    excerpt: data.excerpt || fallback.excerpt,
    question,
    evidence: evidence
      .map((item) => ({
        label: String(item.label || "证据").slice(0, 24),
        source: String(item.source || "").slice(0, 60),
        content: String(item.content || item.text || "").slice(0, 260)
      }))
      .filter((item) => item.content)
      .slice(0, 4),
    sections,
    body: sections.map((section) => section.content),
    createdAt: new Date().toISOString()
  };
}

function renderAnswers() {
  const book = getActiveBook();
  const answers = state.answers[book.id] || [];
  if (!answers.length) {
    els.answers.innerHTML = `<div class="empty">选中文字提问，AI 会把回答整理成读书卡片。</div>`;
    return;
  }

  els.answers.innerHTML = answers
    .slice()
    .reverse()
    .map(
      (answer, index) => {
        const sections =
          Array.isArray(answer.sections) && answer.sections.length
            ? answer.sections
            : (answer.body || []).map((item, index) => ({
                label: ["这段在说什么", "大白话", "回到原文", "继续思考"][index] || "陪读提示",
                content: item
              }));
        const modeLabel = getAssistModeMeta(answer.mode).title;
        const evidence = Array.isArray(answer.evidence) && answer.evidence.length ? answer.evidence : [];
        const compactRows = buildCompactAnswerRows(answer, sections, evidence);
        const detailSections = getDetailSections(sections);
        return `
          <article class="answer-card ${index === 0 ? "is-newest" : ""}" data-answer-tone="${index % 5}" data-answer-id="${escapeHtml(answer.id)}">
            <div class="answer-card-head">
              <div class="answer-badges">
                <span>${escapeHtml(modeLabel)}</span>
                ${index === 0 ? "<em>最新</em>" : ""}
              </div>
              <time>${new Date(answer.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}</time>
            </div>
            <h3>${escapeHtml(answer.title)}</h3>
            ${answer.question ? `<p class="answer-question"><strong>问题：</strong>${escapeHtml(answer.question)}</p>` : ""}
            <div class="answer-compact">
              ${compactRows
                .map(
                  (row) => `
                    <section>
                      <strong>${escapeHtml(row.label)}</strong>
                      <p>${escapeHtml(row.content)}</p>
                    </section>
                  `
                )
                .join("")}
            </div>
            <details class="answer-details">
              <summary>展开证据链与完整解释</summary>
              ${answer.excerpt ? `<blockquote>${escapeHtml(answer.excerpt)}</blockquote>` : ""}
              ${
                evidence.length
                  ? `<div class="evidence-chain" aria-label="原文证据链">
                      <strong>证据链</strong>
                      ${evidence
                        .map(
                          (item) => `
                            <button type="button" data-answer-action="source" data-answer-id="${escapeHtml(answer.id)}">
                              <span>${escapeHtml(item.label || "证据")}</span>
                              ${item.source ? `<em>${escapeHtml(item.source)}</em>` : ""}
                              <p>${escapeHtml(item.content || "")}</p>
                            </button>
                          `
                        )
                        .join("")}
                    </div>`
                  : ""
              }
              <div class="answer-sections">
                ${detailSections
                  .map(
                    (section) => `
                      <section>
                        <strong>${escapeHtml(section.label || "陪读提示")}</strong>
                        <p>${escapeHtml(section.content || section.text || "")}</p>
                      </section>
                    `
                  )
                  .join("")}
              </div>
            </details>
            <div class="answer-next-actions">
              <button type="button" data-answer-action="source" data-answer-id="${escapeHtml(answer.id)}">回到原文</button>
              <button type="button" data-answer-action="follow" data-answer-id="${escapeHtml(answer.id)}">继续追问</button>
              <button type="button" data-answer-action="note" data-answer-id="${escapeHtml(answer.id)}">看笔记</button>
            </div>
          </article>
        `;
      }
    )
    .join("");
}

function renderNotes() {
  const book = getActiveBook();
  const notes = state.notes[book.id] || [];
  const filteredNotes = filterNotes(notes);
  renderNoteFilters(notes);

  if (!notes.length) {
    els.notes.innerHTML = `<div class="empty">书签、划线笔记和关键问答会保存在这里。</div>`;
    return;
  }

  if (!filteredNotes.length) {
    els.notes.innerHTML = `<div class="empty">当前分类下还没有笔记。</div>`;
    return;
  }

  els.notes.innerHTML = filteredNotes
    .slice()
    .reverse()
    .map(
      (note) => `
        <article class="note-card" data-note-kind="${getNoteKind(note)}" data-note-card-id="${escapeHtml(note.id)}">
          <div class="note-card-head">
            <span>${escapeHtml(getNoteKindLabel(getNoteKind(note)))}</span>
            <time>${new Date(note.createdAt).toLocaleString("zh-CN")}</time>
          </div>
          <h3>${escapeHtml(note.type)}</h3>
          <p>${escapeHtml(note.text)}</p>
          ${
            note.location
              ? `<button class="note-jump" type="button" data-note-id="${escapeHtml(note.id)}">回到原文</button>`
              : ""
          }
        </article>
      `
    )
    .join("");
}

function getNoteKind(note) {
  if (note.sourceAnswerId || /^AI 问答笔记/.test(note.type || "")) return "ai";
  if (/书签/.test(note.type || "")) return "bookmark";
  if (/划线/.test(note.type || "")) return "highlight";
  return "highlight";
}

function getNoteKindLabel(kind) {
  return (
    {
      all: "全部",
      highlight: "划线",
      ai: "AI 问答",
      bookmark: "书签"
    }[kind] || "笔记"
  );
}

function filterNotes(notes) {
  if (noteFilter === "all") return notes;
  return notes.filter((note) => getNoteKind(note) === noteFilter);
}

function renderNoteFilters(notes = state.notes[getActiveBook()?.id] || []) {
  document.querySelectorAll("[data-note-filter]").forEach((button) => {
    const filter = button.dataset.noteFilter;
    const count = filter === "all" ? notes.length : notes.filter((note) => getNoteKind(note) === filter).length;
    button.classList.toggle("is-active", filter === noteFilter);
    button.textContent = `${getNoteKindLabel(filter)} ${count}`;
  });
}

function markdownEscape(value) {
  return String(value || "").replace(/\r\n/g, "\n").trim();
}

function safeFileName(value) {
  return String(value || "reading-notes")
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

function buildNotesMarkdown(book, notes) {
  const title = markdownEscape(book.title || "阅读笔记");
  const filterLabel = getNoteKindLabel(noteFilter);
  const lines = [
    `# ${title}`,
    "",
    book.author ? `作者：${markdownEscape(book.author)}` : "",
    `导出范围：${filterLabel}`,
    `导出时间：${new Date().toLocaleString("zh-CN")}`,
    ""
  ].filter(Boolean);

  if (!notes.length) {
    lines.push("当前范围下还没有笔记。");
    return lines.join("\n");
  }

  const groups = [
    ["AI 问答", notes.filter((note) => getNoteKind(note) === "ai")],
    ["划线", notes.filter((note) => getNoteKind(note) === "highlight")],
    ["书签", notes.filter((note) => getNoteKind(note) === "bookmark")]
  ].filter(([, items]) => items.length);

  groups.forEach(([label, items]) => {
    lines.push(`## ${label}`, "");
    items
      .slice()
      .reverse()
      .forEach((note) => {
        lines.push(`### ${markdownEscape(note.type)}`);
        lines.push(`时间：${new Date(note.createdAt).toLocaleString("zh-CN")}`);
        if (note.location) {
          lines.push(`位置：第 ${Number(note.location.chapterIndex || 0) + 1} 章，约 ${Math.round((note.location.progress || 0) * 100)}%`);
        }
        lines.push("");
        lines.push(markdownEscape(note.text));
        lines.push("");
      });
  });

  return lines.join("\n");
}

function buildReadingReportMarkdown(book) {
  const guide = makeGuide(book);
  const chapters = getBookChapters(book);
  const answers = state.answers[book.id] || [];
  const notes = state.notes[book.id] || [];
  const title = markdownEscape(book.title || "阅读报告");
  const lines = [
    `# ${title}｜阅读报告`,
    "",
    book.author ? `作者：${markdownEscape(book.author)}` : "",
    `生成时间：${new Date().toLocaleString("zh-CN")}`,
    `阅读进度：${Math.round(getBookProgress(book) * 100)}%`,
    "",
    "## 导读",
    "",
    `### 这本书/本章在讲什么`,
    markdownEscape(guide.overview),
    "",
    "### 适合谁读",
    ...guide.suitable.map((item) => `- ${markdownEscape(item)}`),
    "",
    "### 带着这些问题读",
    ...guide.questions.map((item) => `- ${markdownEscape(item)}`),
    "",
    "### 推荐读法",
    markdownEscape(guide.method),
    "",
    "### 如果只读 30 分钟",
    ...guide.thirtyMinute.map((item, index) => `${index + 1}. ${markdownEscape(item)}`),
    ""
  ].filter((item) => item !== "");

  if (chapters.length > 1) {
    lines.push("## 目录", "");
    chapters.forEach((chapter, index) => {
      lines.push(`${index + 1}. ${markdownEscape(chapter.title || `第 ${index + 1} 章`)}`);
    });
    lines.push("");
  }

  lines.push("## AI 问答卡片", "");
  if (!answers.length) {
    lines.push("还没有 AI 问答。", "");
  } else {
    answers
      .slice()
      .reverse()
      .forEach((answer) => {
        const sections =
          Array.isArray(answer.sections) && answer.sections.length
            ? answer.sections
            : (answer.body || []).map((item, index) => ({
                label: ["这段在说什么", "大白话", "回到原文", "继续思考"][index] || "陪读提示",
                content: item
              }));
        lines.push(`### ${markdownEscape(answer.title)}`);
        lines.push(`类型：${markdownEscape(getAssistModeMeta(answer.mode).title)}`);
        if (answer.question) lines.push(`问题：${markdownEscape(answer.question)}`);
        if (answer.excerpt) {
          lines.push("");
          lines.push(`> ${markdownEscape(answer.excerpt).replace(/\n/g, "\n> ")}`);
        }
        if (Array.isArray(answer.evidence) && answer.evidence.length) {
          lines.push("");
          lines.push("**证据链**");
          answer.evidence.forEach((item) => {
            const source = item.source ? `｜${markdownEscape(item.source)}` : "";
            lines.push(`- ${markdownEscape(item.label || "证据")}${source}：${markdownEscape(item.content || "")}`);
          });
        }
        sections.forEach((section) => {
          lines.push("");
          lines.push(`**${markdownEscape(section.label || "陪读提示")}**`);
          lines.push(markdownEscape(section.content || section.text || ""));
        });
        lines.push("");
      });
  }

  lines.push("## 笔记与书签", "");
  if (!notes.length) {
    lines.push("还没有笔记。", "");
  } else {
    const noteMarkdown = buildNotesMarkdown(book, notes)
      .split("\n")
      .filter((line, index) => index > 5)
      .join("\n")
      .trim();
    lines.push(noteMarkdown, "");
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

function downloadTextFile(fileName, content) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportNotesMarkdown() {
  const book = getActiveBook();
  const notes = filterNotes(state.notes[book.id] || []);
  const suffix = noteFilter === "all" ? "" : `-${getNoteKindLabel(noteFilter)}`;
  const fileName = `${safeFileName(book.title)}-阅读笔记${suffix}.md`;
  downloadTextFile(fileName, buildNotesMarkdown(book, notes));
}

function exportReadingReportMarkdown() {
  const book = getActiveBook();
  const fileName = `${safeFileName(book.title)}-阅读报告.md`;
  downloadTextFile(fileName, buildReadingReportMarkdown(book));
}

function downloadJsonFile(fileName, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function exportFullBackup() {
  const books = [];
  for (const book of state.books) {
    const fullBook = book.content || book.chapters ? book : await getStoredBook(book.id);
    if (fullBook) books.push(fullBook);
  }

  downloadJsonFile(`阅伴AI-本地备份-${new Date().toISOString().slice(0, 10)}.json`, {
    app: "阅伴 AI",
    version: 1,
    exportedAt: new Date().toISOString(),
    state: {
      ...getPersistableState(),
      books
    }
  });
}

function normalizeBackupBook(book, index) {
  const title = String(book?.title || `导入书籍 ${index + 1}`).slice(0, 120);
  const content = String(book?.content || "");
  const chapters = Array.isArray(book?.chapters)
    ? book.chapters
        .map((chapter, chapterIndex) => ({
          id: String(chapter.id || `chapter-${chapterIndex + 1}`),
          title: String(chapter.title || `第 ${chapterIndex + 1} 章`).slice(0, 120),
          href: chapter.href ? String(chapter.href).slice(0, 260) : undefined,
          content: String(chapter.content || "")
        }))
        .filter((chapter) => chapter.content)
    : deriveChaptersFromContent(content);
  const normalizedContent = content || chapters.map((chapter) => chapter.content).join("\n\n");
  if (!normalizedContent && !chapters.length) return null;
  return {
    id: String(book?.id || `backup-${Date.now()}-${index}`),
    title,
    author: String(book?.author || "备份导入").slice(0, 120),
    importedAt: book?.importedAt || new Date().toISOString(),
    content: normalizedContent,
    chapters: chapters.length > 1 ? chapters : undefined
  };
}

async function importFullBackup(file) {
  const backup = JSON.parse(await file.text());
  const backupState = backup?.state || backup;
  const books = Array.isArray(backupState.books)
    ? backupState.books.map(normalizeBackupBook).filter(Boolean)
    : [];
  if (!books.length) throw new Error("备份文件里没有可恢复的书籍。");

  await clearStoredBooks().catch(() => false);
  state = {
    ...structuredClone(defaultState),
    ...backupState,
    books,
    activeBookId: books.some((book) => book.id === backupState.activeBookId) ? backupState.activeBookId : books[0].id,
    progress: backupState.progress || {},
    currentChapter: backupState.currentChapter || {},
    notes: backupState.notes || {},
    answers: backupState.answers || {},
    readingSprints: backupState.readingSprints || {},
    settings: { ...defaultState.settings, ...(backupState.settings || {}) }
  };

  for (const book of books) {
    await persistBookContent(book);
  }

  saveState();
  renderAll();
  ensureSprintTimer();
}

function renderAll() {
  updateCssSettings();
  renderBookList();
  renderReader();
  renderReadingProgress();
  renderGuide();
  renderToc();
  renderAnswers();
  renderNotes();
  saveState();
}

async function addAnswer(mode, question = "") {
  const book = getActiveBook();
  if (isScrollReadingMode()) syncCurrentChapterFromScroll(book);
  const context = buildReadingQuestionContext(book, mode, question, selectedText);
  const baseText = context.excerpt || selectedText || question || plainText(getCurrentChapter(book).content || getBookContent(book)).slice(0, 180);
  const sourceLocation = getReaderLocation(book);
  const pendingId = `answer-pending-${Date.now()}`;
  const pending = {
    id: pendingId,
    mode,
    title: "AI 正在陪读",
    excerpt: baseText.trim().slice(0, 180),
    question,
    sourceLocation,
    evidence: buildEvidenceChain(baseText, context),
    sections: [{ label: "生成中", content: "正在结合当前章节、附近原文和目录线索生成读书卡片。" }],
    body: ["正在结合当前章节、附近原文和目录线索生成读书卡片。"],
    createdAt: new Date().toISOString()
  };
  state.answers[book.id] = [...(state.answers[book.id] || []), pending];
  renderAnswers();
  saveState();
  switchTab("ask");
  openPanel();

  try {
    const answer = await aiAnswerFor(baseText, mode, question, context);
    answer.sourceLocation = sourceLocation;
    state.answers[book.id] = (state.answers[book.id] || []).map((item) => (item.id === pendingId ? answer : item));
    addAnswerNote(book, answer, sourceLocation);
  } catch (error) {
    const fallback = answerFor(baseText, mode, question, context);
    fallback.sourceLocation = sourceLocation;
    fallback.title = `${fallback.title}（演示）`;
    fallback.sections = normalizeAnswerSections([
      { label: "直接答案", content: "真实 AI 暂时没有返回结果，已先用本地演示引擎生成回答。" },
      { label: "原文证据", content: fallback.evidence?.[0]?.content || fallback.excerpt },
      { label: "上下文", content: error.message },
      ...(fallback.sections || []).slice(0, 3)
    ]);
    fallback.body = fallback.sections.map((section) => section.content);
    state.answers[book.id] = (state.answers[book.id] || []).map((item) => (item.id === pendingId ? fallback : item));
    addAnswerNote(book, fallback, sourceLocation);
  }

  renderAnswers();
  saveState();
}

function addAnswerNote(book, answer, location = getReaderLocation(book)) {
  const sections = Array.isArray(answer.sections) ? answer.sections : [];
  const evidence = Array.isArray(answer.evidence) ? answer.evidence : [];
  const compactRows = buildCompactAnswerRows(answer, sections, evidence);
  const summary =
    compactRows[0]?.content ||
    sections.find((section) => /直接答案|核心|观点|笔记|大白话/.test(section.label || ""))?.content ||
    answer.body?.find(Boolean) ||
    answer.excerpt;
  const noteText = [
    answer.question ? `问题：${clipText(answer.question, 80)}` : "",
    `理解：${clipText(plainText(summary), 150)}`,
    `位置：${getLocationLabel(book, location)}`,
    `关键词：${getAnswerKeywords(answer, sections)}`
  ]
    .filter(Boolean)
    .join("\n");
  const note = {
    id: `note-answer-${answer.id}`,
    type: `AI 问答笔记 · ${getAssistModeMeta(answer.mode).title}`,
    text: noteText,
    sourceAnswerId: answer.id,
    location,
    createdAt: new Date().toISOString()
  };
  const existing = state.notes[book.id] || [];
  if (existing.some((item) => item.sourceAnswerId === answer.id)) return;
  state.notes[book.id] = [...existing, note];
  renderNotes();
}

function addNote(type, text, location = getReaderLocation()) {
  const book = getActiveBook();
  const note = {
    id: `note-${Date.now()}`,
    type,
    text,
    location,
    createdAt: new Date().toISOString()
  };
  state.notes[book.id] = [...(state.notes[book.id] || []), note];
  renderNotes();
  saveState();
}

function findAnswerById(answerId) {
  const book = getActiveBook();
  return (state.answers[book.id] || []).find((answer) => answer.id === answerId);
}

function findNoteByAnswerId(answerId) {
  const book = getActiveBook();
  return (state.notes[book.id] || []).find((note) => note.sourceAnswerId === answerId);
}

function handleAnswerAction(action, answerId) {
  const answer = findAnswerById(answerId);
  if (!answer) return;

  if (action === "source") {
    jumpToReaderLocation(answer.sourceLocation || findNoteByAnswerId(answerId)?.location);
    return;
  }

  if (action === "follow") {
    els.askInput.value = answer.question ? `继续追问：${answer.question}` : `继续追问这段：${answer.excerpt}`;
    els.askInput.focus();
    return;
  }

  if (action === "note") {
    const note = findNoteByAnswerId(answerId);
    noteFilter = "ai";
    switchTab("notes");
    renderNotes();
    openPanel();
    if (note) {
      requestAnimationFrame(() => {
        const card = [...els.notes.querySelectorAll("[data-note-card-id]")].find((item) => item.dataset.noteCardId === note.id);
        card?.scrollIntoView({ behavior: "smooth", block: "center" });
        card?.classList.add("is-focused");
        window.setTimeout(() => card?.classList.remove("is-focused"), 1400);
      });
    }
  }
}

function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.tab === tabName);
  });
  document.querySelectorAll(".panel-section").forEach((panel) => {
    panel.classList.toggle("is-active", panel.id === `tab-${tabName}`);
  });
}

function openPanel() {
  state.settings.panelCollapsed = false;
  els.shell.classList.remove("panel-collapsed");
  els.panel.classList.add("is-open");
  updatePanelButton();
  saveState();
}

function isNarrowLayout() {
  return window.matchMedia("(max-width: 1100px)").matches;
}

function isLibraryDrawerLayout() {
  return window.matchMedia("(max-width: 760px)").matches;
}

function togglePanel() {
  if (isNarrowLayout()) {
    const nextOpen = !els.panel.classList.contains("is-open");
    state.settings.panelCollapsed = !nextOpen;
    els.shell.classList.toggle("panel-collapsed", !nextOpen);
    els.panel.classList.toggle("is-open", nextOpen);
  } else {
    state.settings.panelCollapsed = !state.settings.panelCollapsed;
    els.shell.classList.toggle("panel-collapsed", Boolean(state.settings.panelCollapsed));
    els.panel.classList.toggle("is-open", !state.settings.panelCollapsed);
  }
  updatePanelButton();
  saveState();
}

function toggleLibrary() {
  if (isLibraryDrawerLayout()) {
    const nextOpen = !els.library.classList.contains("is-open");
    state.settings.libraryCollapsed = !nextOpen;
    els.shell.classList.toggle("library-collapsed", !nextOpen);
    els.library.classList.toggle("is-open", nextOpen);
    updateLibraryButton();
    saveState();
  } else {
    state.settings.libraryCollapsed = !state.settings.libraryCollapsed;
    els.library.classList.toggle("is-open", !state.settings.libraryCollapsed);
    updateCssSettings();
    updateLibraryButton();
    saveState();
  }
}

function updatePanelButton() {
  const collapsed = els.shell.classList.contains("panel-collapsed");
  const open = els.panel.classList.contains("is-open");
  const visible = isNarrowLayout() ? open : !collapsed;
  els.togglePanel.textContent = visible ? "×" : "伴";
  els.togglePanel.title = visible ? "收起陪读" : "打开陪读";
}

function updateLibraryButton() {
  const hidden = isLibraryDrawerLayout() ? !els.library.classList.contains("is-open") : Boolean(state.settings.libraryCollapsed);
  document.querySelector("#toggle-library").textContent = hidden ? "☰" : "‹";
  document.querySelector("#toggle-library").title = hidden ? "打开书库" : "收起书库";
}

function closeFloatingUi() {
  els.popover.hidden = true;
}

function updateProgress() {
  const book = getActiveBook();
  const scroller = els.reader.parentElement;
  const max = scroller.scrollHeight - scroller.clientHeight;
  state.progress[getProgressKey(book)] = max > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / max)) : 0;
  const previousChapter = getCurrentChapterIndex(book);
  if (isScrollReadingMode()) syncCurrentChapterFromScroll(book);
  const chapterChanged = previousChapter !== getCurrentChapterIndex(book);
  updateReaderMeta(book);
  renderReadingProgress();
  if (chapterChanged) {
    renderGuide();
    renderToc();
  }
  renderBookList();
  saveState();
}

function getReaderLocation(book = getActiveBook()) {
  const scroller = els.reader.parentElement;
  const max = scroller.scrollHeight - scroller.clientHeight;
  return {
    bookId: book.id,
    chapterIndex: getCurrentChapterIndex(book),
    progress: max > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / max)) : 0,
    readingMode: state.settings.readingMode
  };
}

function getProgressKey(book = getActiveBook()) {
  const chapterIndex = getCurrentChapterIndex(book);
  if (isScrollReadingMode() && getBookChapters(book).length > 1) return getScrollProgressKey(book);
  return getBookChapters(book).length > 1 ? `${book.id}:chapter:${chapterIndex}` : book.id;
}

function syncCurrentChapterFromScroll(book = getActiveBook()) {
  if (!book || !isScrollReadingMode()) return;
  const chapterNodes = [...els.reader.querySelectorAll("[data-reader-chapter-index]")];
  if (!chapterNodes.length) return;

  const scroller = els.reader.parentElement;
  const firstChapterLimit = chapterNodes[1] ? chapterNodes[1].offsetTop - 90 : 8;
  const anchor = scroller.scrollTop <= Math.max(8, firstChapterLimit) ? 0 : scroller.scrollTop + Math.min(scroller.clientHeight * 0.25, 160);
  let current = 0;

  chapterNodes.forEach((node) => {
    if (node.offsetTop <= anchor) current = Number(node.dataset.readerChapterIndex);
  });

  state.currentChapter[book.id] = Math.min(chapterNodes.length - 1, Math.max(0, current));
}

function scrollToChapter(index, position = "start") {
  const scroller = els.reader.parentElement;
  const target = els.reader.querySelector(`[data-reader-chapter-index="${index}"]`);
  if (!target) return;
  if (target.dataset.rendered === "false") {
    const chapter = getBookChapters(getActiveBook())[index];
    if (chapter) fillScrollChapter(chapter, index);
  }

  const top =
    index === 0
      ? 0
      : position === "end"
        ? target.offsetTop + target.scrollHeight - scroller.clientHeight
        : target.offsetTop - 24;
  scroller.scrollTo({
    top: Math.max(0, top),
    behavior: "smooth"
  });
}

function setChapter(index, position = "start") {
  const book = getActiveBook();
  const chapters = getBookChapters(book);
  if (chapters.length <= 1) return;
  const targetIndex = Math.min(chapters.length - 1, Math.max(0, index));
  state.currentChapter[book.id] = targetIndex;
  selectedText = "";
  closeFloatingUi();
  renderAll();
  requestAnimationFrame(() => {
    const scroller = els.reader.parentElement;
    if (isScrollReadingMode()) {
      scrollToChapter(targetIndex, position);
    } else {
      scroller.scrollTop = position === "end" ? Math.max(0, scroller.scrollHeight - scroller.clientHeight) : 0;
    }
    updateProgress();
  });
  saveState();
}

function jumpToReaderLocation(location) {
  if (!location) return;
  const currentBook = getActiveBook();
  if (location.bookId && location.bookId !== currentBook.id) {
    state.activeBookId = location.bookId;
  }
  const targetBook = getActiveBook();
  const targetChapter = Math.min(getBookChapters(targetBook).length - 1, Math.max(0, location.chapterIndex || 0));
  state.currentChapter[targetBook.id] = targetChapter;
  selectedText = "";
  closeFloatingUi();
  renderAll();

  requestAnimationFrame(() => {
    const scroller = els.reader.parentElement;
    const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    scroller.scrollTo({
      top: max * Math.min(1, Math.max(0, location.progress || 0)),
      behavior: "smooth"
    });
    updateProgress();
  });

  if (isNarrowLayout()) {
    els.panel.classList.remove("is-open");
    updatePanelButton();
  }
  saveState();
}

function jumpToNote(noteId) {
  const book = getActiveBook();
  const note = (state.notes[book.id] || []).find((item) => item.id === noteId);
  if (!note?.location) return;
  jumpToReaderLocation(note.location);
}

function turnReaderPage(direction) {
  const book = getActiveBook();
  const chapters = getBookChapters(book);
  const scroller = els.reader.parentElement;
  const maxTop = scroller.scrollHeight - scroller.clientHeight;
  const atStart = scroller.scrollTop <= 4;
  const atEnd = scroller.scrollTop >= maxTop - 4;

  if (chapters.length > 1 && direction < 0 && atStart && getCurrentChapterIndex(book) > 0) {
    setChapter(getCurrentChapterIndex(book) - 1, "end");
    return;
  }

  if (chapters.length > 1 && direction > 0 && atEnd && getCurrentChapterIndex(book) < chapters.length - 1) {
    setChapter(getCurrentChapterIndex(book) + 1, "start");
    return;
  }

  const pageSize = Math.max(240, scroller.clientHeight * 0.9);
  scroller.scrollBy({
    top: direction * pageSize,
    behavior: "smooth"
  });
}

function handleReaderWheel(event) {
  const delta = event.deltaY;
  if (Math.abs(delta) < 8) return;
  if (isScrollReadingMode()) return;

  const wantsNext = delta > 0;

  event.preventDefault();
  if (pageTurnLock) return;
  pageTurnLock = true;
  turnReaderPage(wantsNext ? 1 : -1);
  window.setTimeout(() => {
    pageTurnLock = false;
  }, 420);
}

function updateSelectionPopover(text, rect) {
  const compactText = text.replace(/\s+/g, " ").trim();
  if (els.selectionCount) {
    els.selectionCount.textContent = `已选 ${compactText.length} 字`;
  }
  if (els.selectionPreview) {
    els.selectionPreview.textContent = compactText.length > 96 ? `${compactText.slice(0, 96)}...` : compactText;
  }
  els.popover.style.left = `${rect.left + rect.width / 2}px`;
  els.popover.style.top = `${Math.max(54, rect.top - 10)}px`;
  els.popover.hidden = false;
}

els.bookList.addEventListener("click", (event) => {
  const item = event.target.closest("[data-book-id]");
  if (!item) return;
  state.activeBookId = item.dataset.bookId;
  selectedText = "";
  closeFloatingUi();
  renderAll();
  ensureSprintTimer();
  els.library.classList.remove("is-open");
  updateLibraryButton();
});

els.toc.addEventListener("click", (event) => {
  const item = event.target.closest("[data-chapter-index]");
  if (!item) return;
  setChapter(Number(item.dataset.chapterIndex));
});

els.guide.addEventListener("click", (event) => {
  const workbenchButton = event.target.closest("[data-workbench-tab]");
  if (workbenchButton) {
    switchTab(workbenchButton.dataset.workbenchTab);
    openPanel();
    return;
  }
  const button = event.target.closest("[data-sprint-action]");
  if (!button) return;
  const action = button.dataset.sprintAction;
  if (action === "start") startSprint();
  if (action === "pause") pauseSprint();
  if (action === "resume") resumeSprint();
  if (action === "advance") advanceSprintStep();
  if (action === "complete") completeSprint();
  if (action === "reset") resetSprint();
});

els.prevChapter.addEventListener("click", () => {
  turnReaderPage(-1);
});

els.nextChapter.addEventListener("click", () => {
  turnReaderPage(1);
});

els.upload.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const isEpub = /\.epub$/i.test(file.name);
    setImportStatus(isEpub ? "正在解析 EPUB..." : "正在导入文本...");
    const book = isEpub
      ? await parseEpubFile(file)
      : await (async () => {
          const content = await file.text();
          const title = file.name.replace(/\.(txt|md|markdown|text)$/i, "");
          const trimmedContent = content.trim();
          const chapters = deriveChaptersFromContent(trimmedContent);
          const normalizedContent = chapters.length > 1 || trimmedContent.startsWith("#") ? trimmedContent : `# ${title}\n\n${trimmedContent}`;
          return {
            id: `local-${Date.now()}`,
            title,
            author: "本地导入",
            content: normalizedContent,
            chapters: chapters.length > 1 ? chapters : undefined
          };
        })();

    state.books = [book, ...state.books];
    state.activeBookId = book.id;
    await persistBookContent(book);
    event.target.value = "";
    renderAll();
    setImportStatus(`已导入：${book.title}${Array.isArray(book.chapters) ? ` · 识别 ${book.chapters.length} 章` : ""}`, "success");
    window.setTimeout(() => setImportStatus(""), 2200);
  } catch (error) {
    event.target.value = "";
    setImportStatus(`导入失败：${error.message}`, "error");
  }
});

els.reader.parentElement.addEventListener("scroll", () => {
  window.clearTimeout(updateProgress.timer);
  updateProgress.timer = window.setTimeout(updateProgress, 120);
});

els.reader.parentElement.addEventListener(
  "wheel",
  handleReaderWheel,
  { passive: false }
);

document.addEventListener("keydown", (event) => {
  const active = document.activeElement;
  const isTyping =
    active &&
    (active.tagName === "INPUT" ||
      active.tagName === "TEXTAREA" ||
      active.tagName === "SELECT" ||
      active.isContentEditable);

  if (isTyping || event.ctrlKey || event.metaKey || event.altKey) return;

  const nextKeys = state.settings.readingMode === "page" ? ["ArrowRight", "ArrowDown", "PageDown", " "] : ["ArrowRight", "PageDown", " "];
  const prevKeys = state.settings.readingMode === "page" ? ["ArrowLeft", "ArrowUp", "PageUp"] : ["ArrowLeft", "PageUp"];

  if (nextKeys.includes(event.key)) {
    event.preventDefault();
    turnReaderPage(1);
  }

  if (prevKeys.includes(event.key)) {
    event.preventDefault();
    turnReaderPage(-1);
  }
});

document.addEventListener("selectionchange", () => {
  const selection = window.getSelection();
  const text = selection.toString().trim();
  if (!text || !els.reader.contains(selection.anchorNode)) {
    closeFloatingUi();
    return;
  }

  selectedText = text;
  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  updateSelectionPopover(text, rect);
});

els.popover.addEventListener("click", (event) => {
  const actionButton = event.target.closest("[data-action]");
  const action = actionButton?.dataset.action;
  if (!action) return;
  if (action === "save-note") {
    addNote("划线笔记", selectedText);
    switchTab("notes");
    openPanel();
  } else {
    addAnswer(action);
  }
  closeFloatingUi();
});

els.askForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = els.askInput.value.trim();
  if (!question) return;
  addAnswer("custom", question);
  els.askInput.value = "";
});

els.answers.addEventListener("click", (event) => {
  const button = event.target.closest("[data-answer-action]");
  if (!button) return;
  handleAnswerAction(button.dataset.answerAction, button.dataset.answerId);
});

els.notes.addEventListener("click", (event) => {
  const button = event.target.closest("[data-note-id]");
  if (!button) return;
  jumpToNote(button.dataset.noteId);
});

document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => switchTab(tab.dataset.tab));
});

els.togglePanel.addEventListener("click", togglePanel);

window.addEventListener("resize", updatePanelButton);
window.addEventListener("resize", updateLibraryButton);

document.querySelector("#toggle-library").addEventListener("click", toggleLibrary);

document.querySelector("#open-settings").addEventListener("click", () => {
  switchTab("settings");
  openPanel();
});

document.querySelector("#add-bookmark").addEventListener("click", () => {
  const percent = Math.round((state.progress[getProgressKey()] || 0) * 100);
  addNote("阅读书签", `当前位置约 ${percent}%。`);
});

els.exportNotes.addEventListener("click", exportNotesMarkdown);
els.exportReport.addEventListener("click", exportReadingReportMarkdown);
els.exportBackup.addEventListener("click", () => {
  exportFullBackup().catch((error) => setImportStatus(`备份失败：${error.message}`, "error"));
});

els.backupUpload.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    setImportStatus("正在导入备份...");
    await importFullBackup(file);
    event.target.value = "";
    setImportStatus("备份已导入，当前浏览器数据已恢复。", "success");
    window.setTimeout(() => setImportStatus(""), 2400);
  } catch (error) {
    event.target.value = "";
    setImportStatus(`备份导入失败：${error.message}`, "error");
  }
});

document.querySelectorAll("[data-note-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    noteFilter = button.dataset.noteFilter;
    renderNotes();
  });
});

document.querySelector("#clear-notes").addEventListener("click", () => {
  const book = getActiveBook();
  state.notes[book.id] = [];
  state.answers[book.id] = [];
  renderNotes();
  renderAnswers();
  saveState();
});

document.querySelector("#reset-demo").addEventListener("click", async () => {
  await clearStoredBooks().catch(() => false);
  bookStorageAvailable = "indexedDB" in window;
  state = structuredClone(defaultState);
  await hydrateBooksFromStorage();
  renderAll();
  ensureSprintTimer();
});

els.fontSlider.addEventListener("input", (event) => {
  state.settings.font = Number(event.target.value);
  updateCssSettings();
  saveState();
});

els.widthSlider.addEventListener("input", (event) => {
  state.settings.width = Number(event.target.value);
  updateCssSettings();
  saveState();
});

els.lineSlider.addEventListener("input", (event) => {
  state.settings.line = Number(event.target.value);
  updateCssSettings();
  saveState();
});

els.paragraphSlider.addEventListener("input", (event) => {
  state.settings.paragraph = Number(event.target.value);
  updateCssSettings();
  saveState();
});

els.curtainSlider.addEventListener("input", (event) => {
  state.settings.curtain = Number(event.target.value);
  updateCssSettings();
  saveState();
});

document.querySelectorAll("[data-font-family]").forEach((button) => {
  button.addEventListener("click", () => {
    state.settings.fontFamily = button.dataset.fontFamily;
    updateCssSettings();
    saveState();
  });
});

document.querySelectorAll("[data-theme]").forEach((button) => {
  button.addEventListener("click", () => {
    state.settings.theme = button.dataset.theme;
    updateCssSettings();
    saveState();
  });
});

document.querySelectorAll("[data-reader-bg]").forEach((button) => {
  button.addEventListener("click", () => {
    state.settings.backgroundTone = button.dataset.readerBg;
    if (button.dataset.readerBg === "night" && state.settings.textTone !== "night") {
      state.settings.textTone = "night";
    }
    if (button.dataset.readerBg !== "night" && state.settings.textTone === "night") {
      state.settings.textTone = "soft";
    }
    updateCssSettings();
    saveState();
  });
});

document.querySelectorAll("[data-reader-ink]").forEach((button) => {
  button.addEventListener("click", () => {
    state.settings.textTone = button.dataset.readerInk;
    if (button.dataset.readerInk === "night" && state.settings.backgroundTone !== "night") {
      state.settings.backgroundTone = "night";
    }
    updateCssSettings();
    saveState();
  });
});

els.resetAppearance.addEventListener("click", resetAppearanceSettings);

if (els.apiConfigForm) {
  els.apiConfigForm.addEventListener("submit", saveApiConfig);
}

if (els.testApiConfig) {
  els.testApiConfig.addEventListener("click", testApiConfig);
}

document.querySelectorAll("[data-api-preset]").forEach((button) => {
  button.addEventListener("click", () => applyApiPreset(button.dataset.apiPreset));
});

[els.apiBaseUrl, els.apiModel].forEach((input) => {
  input?.addEventListener("input", () => updateApiPresetButtons(getMatchedApiPreset(els.apiBaseUrl.value)));
});

document.querySelectorAll("[data-reading-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    state.settings.readingMode = button.dataset.readingMode;
    renderAll();
    saveState();
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".selection-popover") && !event.target.closest(".reader")) {
    closeFloatingUi();
  }
});

async function initializeApp() {
  updateCssSettings();
  renderBookList();
  els.reader.innerHTML = `<div class="empty">正在读取本地书库...</div>`;
  renderAiConfigStatus();
  updatePanelButton();
  updateLibraryButton();

  try {
    await hydrateBooksFromStorage();
  } catch (error) {
    bookStorageAvailable = false;
    setImportStatus(`IndexedDB 初始化失败，已退回浏览器本地存储：${error.message || "未知错误"}`, "error");
  }

  renderAll();
  ensureSprintTimer();
}

initializeApp();

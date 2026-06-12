# 阅伴 AI

把 AI 回答变成可核对的读书卡片。

阅伴 AI 是一个本地优先的网页阅读器：导入 EPUB / TXT / Markdown，使用自己的 DeepSeek Key，边读边问。AI 回答不是泛泛总结，而是尽量回到原文，给出一句话答案、原文依据、可能误读和下一步读法。

[在线体验](https://okokiiy.github.io/13/)

![阅伴 AI 截图](./assets/screenshot.png)

## 适合谁

- 读理论书、社科书、课程材料和长文时容易卡住的人
- 想让 AI 解释一句话，但不想离开原文的人
- 想把划线、问答和书签沉淀成读书笔记的人
- 想要一个不上传书籍、可自己带 Key 的阅读工具的人

## 3 步开始

1. 打开 [在线体验](https://okokiiy.github.io/13/)。
2. 点右上角 `Aa`，填入自己的 DeepSeek API Key，点 `测试连接`。
3. 导入 EPUB / TXT / Markdown，选中文字或直接提问。

建议先使用模型 `deepseek-chat`。如果需要更强推理，可以尝试 `deepseek-reasoner`。

## 它会怎样回答

AI 卡片默认包含：

- 一句话答案
- 原文依据
- 可能误读
- 下一步读法

设计目标不是替你读完书，而是帮你回到原文继续读。

## 隐私与数据

- 书籍正文保存在浏览器 IndexedDB。
- 阅读设置、进度、笔记索引保存在 localStorage。
- DeepSeek API Key 只保存在当前浏览器 localStorage。
- 备份文件包含书籍、笔记、问答、进度和阅读设置，不包含 API Key。

换设备、清缓存或使用隐私模式前，请在“笔记”页点击 `导出备份`。

## 已实现

- GitHub Pages 静态部署
- DeepSeek-only 用户自带 Key
- 本地 EPUB / TXT / Markdown 导入
- EPUB 分章阅读和目录侧栏
- 阅读进度保存
- 书签、划线笔记、本书问答记录
- 选中文字生成 AI 陪读卡片
- 证据链式 AI 回答
- 30 分钟阅读冲刺
- 字号、页宽、行距、字体、主题调节
- 笔记 Markdown 导出
- 完整本地备份导出 / 导入

## 常见问题

**AI 提示 Key 不对**

检查 DeepSeek Key 是否复制完整，或额度/权限是否正常。

**模型不可用**

先用 `deepseek-chat`，再尝试 `deepseek-reasoner`。

**EPUB 导入失败**

暂不支持加密 EPUB、图片扫描版 EPUB。可以先转成 TXT 或 Markdown。

**书不见了**

可能是浏览器清理了本地数据。用 `导入备份` 恢复。

## 本地开发

```powershell
npm install
npm start
```

打开：

```text
http://127.0.0.1:4173
```

运行检查：

```powershell
npm test
npm run test:e2e
npm run test:all
```

## 部署到 GitHub Pages

1. 把项目推到 GitHub 仓库。
2. 在仓库 `Settings -> Pages` 里选择 `Deploy from a branch`。
3. 分支选 `main`，目录选 `/root`。
4. 等 GitHub Pages 构建完成后，打开页面地址。

部署前确认：

- 不要提交 `.env`。
- 不要在代码里写死自己的 DeepSeek Key。
- 确认 `assets/jszip.min.js` 和 `assets/screenshot.png` 可以访问。

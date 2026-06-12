# 阅伴 AI

一个可以部署到 GitHub Pages 的本地优先 AI 阅读器。第一版只支持 DeepSeek：用户填写自己的 DeepSeek API Key，书籍、笔记、阅读进度和 Key 都只保存在当前浏览器。

## 部署到 GitHub Pages

1. 把项目推到 GitHub 仓库。
2. 在仓库 `Settings -> Pages` 里选择 `Deploy from a branch`。
3. 分支选 `main`，目录选 `/root`。
4. 等 GitHub Pages 构建完成后，打开页面地址。

发布时只需要这些运行文件：

- `index.html`
- `styles.css`
- `app.js`
- `assets/jszip.min.js`

`server.js` 只用于本地开发测试，不是 GitHub Pages 运行所必需。

## 用户使用

1. 打开网页。
2. 点右上角 `Aa` 进入设置。
3. 填入 DeepSeek API Key，可保留模型为 `deepseek-chat`。
4. 点 `测试连接`，成功后点 `保存 API`。
5. 导入 EPUB / TXT / Markdown 开始阅读。

## 数据保存

- 书籍正文保存在浏览器 IndexedDB。
- 阅读设置、进度、笔记索引保存在 localStorage。
- DeepSeek API Key 只保存在当前浏览器 localStorage。
- 换设备、清缓存、隐私模式退出后，数据可能丢失。

建议用户定期在“笔记”页点击 `导出备份`。备份文件包含书籍、笔记、问答、进度和阅读设置，不包含 API Key。

## 常见问题

- AI 提示 Key 不对：检查 DeepSeek Key 是否复制完整，或额度/权限是否正常。
- 模型不可用：先用 `deepseek-chat`，再尝试 `deepseek-reasoner`。
- EPUB 导入失败：暂不支持加密 EPUB、图片扫描版 EPUB，建议先转成 TXT 或 Markdown。
- 书不见了：可能是浏览器清理了本地数据，用 `导入备份` 恢复。
- 朋友打不开 AI：确认网页是 `https://`，并让朋友自己填写 DeepSeek Key。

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

## 已实现

- GitHub Pages 静态部署形态
- DeepSeek-only 用户自带 Key
- 本地 EPUB / TXT / Markdown 导入
- EPUB 分章阅读和目录侧栏
- 阅读进度保存
- 书籍正文存 IndexedDB
- 书签、划线笔记、本书问答记录
- 选中文字生成 AI 陪读卡片
- 证据链式 AI 回答
- 30 分钟阅读冲刺
- 字号、页宽、行距、字体、主题调节
- 笔记 Markdown 导出
- 完整本地备份导出 / 导入

## 部署前审查清单

- 不要把 `.env` 上传到公开仓库。
- 不要在代码里写死自己的 DeepSeek Key。
- 确认 GitHub Pages 能访问 `assets/jszip.min.js`。
- 用无痕窗口测试一次首次打开、填写 Key、导入书籍、AI 提问、导出备份。
- 告诉测试用户：书籍和 Key 只在他们自己的浏览器里，不会同步到云端。

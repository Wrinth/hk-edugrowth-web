# hk-edugrowth-web

香港家長升學資訊與成長規劃前端（Cloudflare Pages 靜態託管）。

- 學校數據：即時讀取後端 `/api/v1/public/schools`（教育局／家校會官方公開數據，全港約 3,468 間）。
- AI 履歷：調用後端 `/api/v1/ai/portfolio` 無狀態網關；未連線或降級時自動退回本地模板引擎。
- 後端地址統一在 `config.js` 的 `API_BASE_URL` 設定，一處修改全域生效。
- 孩子成長檔案只存瀏覽器本地（IndexedDB），真名與照片只在本地合成 PDF，永不上傳。
- 補習與大學課程暫為標示樣本的結構數據，待合法公開來源對接。

## 分支與發布
- `develop`：日常開發（預設分支），推送只跑 CI 檢查。
- `main`：生產分支，合併後 GitHub Actions 自動發布到 Cloudflare Pages。
- Secrets：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`。

## v1.4 AI 履歷入口整合（2026-12-18）
- 移除獨立「履歷」導航，保留首頁/算分/學校/補習/對比/我的 6 入口；AI 履歷收進「我的」儀表板，自動帶入當前孩子。
- URL 灰度開關 `?enableAIResume=true`：預設鎖定提示卡，不可呼叫 API，嚴控 Grok 成本；帶參數才解鎖生成。
- 生成按鈕 Loading 狀態機：禁用+旋轉動畫+骨架屏，成功/失敗後恢復並平滑滾動預覽區。
- 清理內部開發文案，徽章 v1.4。

## v1.5 減法升級（2026-12-18）
- 主導航只保留首頁/算分器/學校/補習/我的 5 入口；對比改為學校/補習各自懸浮膠囊（⚖️ X/3）+ 抽屜式並排對比彈窗，可在抽屜內移除，關閉不丟失列表位置。
- 履歷文案去 AI 化（升學履歷 Portfolio／升學策略與補強建議／智能排版生成）；「我的」預設隱藏履歷區塊，右下角懸浮 📄 按鈕觸發彈窗工作台，保留 ?enableAIResume=true 灰度與 Loading 動畫。

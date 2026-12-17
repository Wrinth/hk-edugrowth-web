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

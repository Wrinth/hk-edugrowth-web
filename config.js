// 統一後端地址設定：一處修改，全域生效。
// 後端部署完成後改為 Lightsail 服務網址（例如 https://hk-education-backend.xxx.amazonaws.com），
// 之後綁定自有域名再改為 https://api.你的域名。
window.APP_CONFIG = {
  API_BASE_URL: "https://hk-education-backend.a1yh3wkcz9kb6.ap-southeast-1.cs.amazonlightsail.com"
};

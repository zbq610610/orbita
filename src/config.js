// 可选：接入 OpenAI 兼容的大模型接口（如自建代理转发到混元 / DeepSeek / 通义等）。
// 留空则使用本地生成器，游戏完全离线可玩。
// 注意：不要把密钥直接写在前端，请使用自己的服务端代理，并在代理侧做鉴权与限流。
export const LLM = {
  endpoint: '',      // 例：'https://your-proxy.example.com/v1/chat/completions'
  model: '',         // 例：'hunyuan-lite'
  timeoutMs: 5000
};
// 激励视频 SDK 接入点（微信 / 抖音小游戏），见 docs/wechat-port.md
export const AD = { provider: 'demo' };

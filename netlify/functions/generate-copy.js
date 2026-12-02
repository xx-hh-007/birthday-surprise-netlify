exports.handler = async function (event) {
  // 只允许 POST 请求
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "仅支持 POST 请求" }),
    };
  }

  try {
    const { keywords } = JSON.parse(event.body || "{}");

    if (!keywords || !String(keywords).trim()) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ error: "请输入几个关键词" }),
      };
    }

    const apiKey = process.env.LLM_API_KEY;
    // 默认使用 DeepSeek 接口地址，也可在 Netlify 环境变量中改成其他兼容地址
    const rawBaseUrl = (process.env.LLM_BASE_URL || "https://dashscope.aliyuncs.com/compatible-mode/v1").replace(/[\[\]()]/g, "").trim();
    const baseUrl = rawBaseUrl.replace(/\/+$/, "");
    const model = process.env.LLM_MODEL || "deepseek-chat";

    if (!apiKey) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ error: "服务端未配置 LLM_API_KEY 环境变量" }),
      };
    }

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.85,
        messages: [
          {
            role: "system",
            content:
              "你是一位温柔、细腻、有画面感的文案创作者。请根据用户提供的关键词，写一段真诚、自然、有温度的专属文案，控制在 80～160 字之间，不要使用生硬的营销话术。",
          },
          {
            role: "user",
            content: `关键词：${String(keywords).trim()}\n请为我生成一段专属文案。`,
          },
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          error: data?.error?.message || "大模型接口调用失败",
        }),
      };
    }

    const copyText = data?.choices?.[0]?.message?.content?.trim() || "";

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ text: copyText }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: err.message || "服务器内部错误" }),
    };
  }
};
exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "Method Not Allowed" }),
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

    const apiKey = (process.env.LLM_API_KEY || "").trim();
    if (!apiKey) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ error: "服务端未配置 LLM_API_KEY 环境变量" }),
      };
    }

    const rawBaseUrl = (
      process.env.LLM_BASE_URL ||
      "https://dashscope.aliyuncs.com/compatible-mode/v1"
    )
      .replace(/[\[\]()]/g, "")
      .trim();
    const baseUrl = rawBaseUrl.replace(/\/+$/, "");
    const model = (process.env.LLM_MODEL || "deepseek-v3").trim();

    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "你是一个温柔、真诚、有画面感的中文文案助手，请根据用户输入的关键词写一段生日祝福或氛围文案，语言自然动人，不要太长。",
          },
          {
            role: "user",
            content: `关键词：${String(keywords).trim()}`,
          },
        ],
        temperature: 0.8,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          error: data.error?.message || data.message || "模型接口请求失败",
        }),
      };
    }

    const text = data.choices?.[0]?.message?.content?.trim() || "未生成文案";
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ text }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: err.message || "服务器内部错误" }),
    };
  }
};

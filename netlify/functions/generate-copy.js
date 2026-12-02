exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "Method Not Allowed" }),
    };
  }

  let keywords = "";
  try {
    const parsedBody = event.body ? JSON.parse(event.body) : {};
    keywords = String(parsedBody.keywords || "").trim();
  } catch (e) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "请求参数格式不正确" }),
    };
  }

  if (!keywords) {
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

  try {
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
            content: `关键词：${keywords}`,
          },
        ],
        temperature: 0.8,
      }),
    });

    const rawText = await response.text();
    let data = {};
    if (rawText) {
      try {
        data = JSON.parse(rawText);
      } catch (parseErr) {
        return {
          statusCode: 502,
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({
            error: `接口返回非 JSON 内容：${rawText.slice(0, 120)}`,
          }),
        };
      }
    }

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          error:
            data.error?.message ||
            data.message ||
            `请求失败（状态码 ${response.status}）`,
        }),
      };
    }

    const text =
      data.choices?.[0]?.message?.content?.trim() ||
      `愿带着「${keywords}」的微光，陪你走过每一个闪闪发光的日子。`;

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ text }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        error: `网络或请求异常：${err.message || "未知错误"}`,
      }),
    };
  }
};

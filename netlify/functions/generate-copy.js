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
  const rawBaseUrl = (
    process.env.LLM_BASE_URL ||
    "https://dashscope.aliyuncs.com/compatible-mode/v1"
  )
    .replace(/[\[\]()]/g, "")
    .trim();
  const baseUrl = rawBaseUrl.replace(/\/+$/, "");
  const normalizedBase = baseUrl.endsWith("/chat/completions")
    ? baseUrl
    : `${baseUrl}/chat/completions`;
  const model = (process.env.LLM_MODEL || "qwen-plus").trim();

  const fallbackList = [
    `愿「${keywords}」伴你走过新岁的每一程，温柔坚定，自在闪光。`,
    `把「${keywords}」藏进晚风与星夜里，祝你所愿皆成，岁岁欢喜。`,
    `愿带着「${keywords}」的底气与好心情，迎接每一个属于你的晴天。`,
  ];
  const pickFallback = (suffix = "") => {
    const idx =
      keywords.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) %
      fallbackList.length;
    return `${fallbackList[idx]}${suffix}`;
  };

  if (!apiKey) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ text: pickFallback() }),
    };
  }

  try {
    const response = await fetch(normalizedBase, {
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
          statusCode: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({
            text: pickFallback(`（返回非 JSON：${rawText.slice(0, 80)}）`),
          }),
        };
      }
    }

    if (!response.ok) {
      const apiErrMsg =
        data.error?.message ||
        data.message ||
        `上游状态码 ${response.status}（地址: ${normalizedBase}，模型: ${model}）`;
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          text: pickFallback(`（接口提示：${apiErrMsg}）`),
        }),
      };
    }

    const text = data.choices?.[0]?.message?.content?.trim() || pickFallback();
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ text }),
    };
  } catch (err) {
    const detail = err?.cause?.code || err?.message || "fetch failed";
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        text: pickFallback(`（网络提示：${detail}）`),
      }),
    };
  }
};

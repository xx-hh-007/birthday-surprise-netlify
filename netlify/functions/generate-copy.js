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
  const model = (process.env.LLM_MODEL || "deepseek-v3").trim();

  if (!apiKey) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        text: `愿「${keywords}」成为你新一年最温柔的底色，日子明亮，万事顺意。`,
      }),
    };
  }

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
          statusCode: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" },
          body: JSON.stringify({
            text: `愿「${keywords}」伴你一路向阳，自由自在，开心每一天。`,
            debug: rawText.slice(0, 120),
          }),
        };
      }
    }

    if (!response.ok) {
      const apiErrMsg =
        data.error?.message ||
        data.message ||
        `上游状态码 ${response.status}`;
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          text: `愿带着「${keywords}」的微光，祝你新岁平安喜乐。（接口提示：${apiErrMsg}）`,
        }),
      };
    }

    const text =
      data.choices?.[0]?.message?.content?.trim() ||
      `愿「${keywords}」化作夜空里的星光，照亮你的每一个愿望。`;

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
        text: `愿「${keywords}」陪你走过温柔岁岁年年，生日快乐！（网络提示：${detail}）`,
      }),
    };
  }
};

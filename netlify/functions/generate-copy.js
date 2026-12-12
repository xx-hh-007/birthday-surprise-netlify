exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "Method Not Allowed" }),
    };
  }

  let keywords = "";
  let recipient = "你";
  let style = "温柔、真诚、有画面感";

  try {
    const body = event.body ? JSON.parse(event.body) : {};
    keywords = String(body.keywords || "").trim();
    if (body.recipient) recipient = String(body.recipient).trim();
    if (body.style) style = String(body.style).trim();
  } catch (e) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "请求格式错误" }),
    };
  }

  if (!keywords) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ error: "请先输入几个关键词哦" }),
    };
  }

  // 多样化本地兜底文案库（防止网络波动或 Key 未配置时冷场）
  const fallbacks = [
    `致${recipient}：愿「${keywords}」化作你新岁里最温柔的光，所行皆坦途，所愿皆成真。`,
    `祝${recipient}生日快乐！把「${keywords}」写进今天的晚风与星光里，愿你永远自由、明亮、被爱包围。`,
    `新的一岁，愿${recipient}带着「${keywords}」的底气与欢喜，奔赴下一场山海，岁岁常欢愉。`,
  ];
  const pickFallback = () => {
    const idx =
      (keywords.length + recipient.length) % fallbacks.length;
    return fallbacks[idx];
  };

  const apiKey = (process.env.LLM_API_KEY || "").trim();
  if (!apiKey) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ text: pickFallback() }),
    };
  }

  const baseUrl = (
    process.env.LLM_BASE_URL ||
    "https://dashscope.aliyuncs.com/compatible-mode/v1"
  )
    .replace(/[\[\]()]/g, "")
    .trim()
    .replace(/\/+$/, "");

  const model = (process.env.LLM_MODEL || "qwen-plus").trim();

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
            content: `你是一个定制生日贺卡的专属文案师。请为寿星「${recipient}」写一段生日祝福，整体风格要求：${style}。字数控制在 40 到 80 字之间，不要加引号或多余解释，直接输出祝福正文。`,
          },
          {
            role: "user",
            content: `请融入这些关键词：${keywords}`,
          },
        ],
        temperature: 0.85,
      }),
    });

    const rawText = await response.text();
    if (!response.ok || !rawText) {
      return {
        statusCode: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ text: pickFallback() }),
      };
    }

    const data = JSON.parse(rawText);
    const text = data.choices?.[0]?.message?.content?.trim() || pickFallback();

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ text }),
    };
  } catch (err) {
    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ text: pickFallback() }),
    };
  }
};
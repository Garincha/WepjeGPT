import openai from "./chatgpt";

const query = async (prompt: string, chatId: string, model: string) => {
  try {
    const response = await openai.chat.completions.create({
      model: model || "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are a helpful AI assistant." },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 512,
    });

    return response.choices?.[0]?.message?.content ?? "";
  } catch (err: any) {
    return `WepjeGPT was unable to answer your question. Please try again later. (Error: ${err.message})`;
  }
};

export default query;

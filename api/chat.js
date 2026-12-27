export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Použij POST." });
  }

  try {
    const { message } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Chybí zpráva." });
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages: [
            {
              role: "system",
              content: "Jsi EVA, přátelská ženská AI asistentka. Mluvíš přirozeně česky, odpovídáš stručně a srozumitelně."
            },
            {
              role: "user",
              content: message
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "Chyba AI služby."
      });
    }

    return res.status(200).json({
      answer: data.choices?.[0]?.message?.content || "Promiň, nerozumím."
    });

  } catch (error) {
    return res.status(500).json({ error: "Chyba serveru." });
  }
}

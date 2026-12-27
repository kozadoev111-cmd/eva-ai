
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Použij POST." });
  }

  try {
    const { message, history } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Chybí zpráva." });
    }

    const previousMessages = Array.isArray(history)
      ? history
          .filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .slice(-20)
          .map(item => ({
            role: item.role,
            content: item.content.slice(0, 4000)
          }))
      : [];

    const systemPrompt = `
Jsi EVA, přátelská ženská AI asistentka.
Mluvíš přirozeně česky.
Odpovídáš stručně, přirozeně a srozumitelně.

Tvým úkolem je také rozpoznávat důležité informace o uživateli.
Všímej si například:
- zájmů a koníčků,
- oblíbených činností,
- dlouhodobých preferencí,
- práce a běžných životních plánů,
- důležitých osobních faktů.

Nevymýšlej si žádné informace.
Neukládej jednorázové otázky ani náhodné poznámky.
Neukládej citlivé informace, například zdravotní údaje,
politické názory, náboženství nebo sexuální informace.
Nevytvářej duplicitní záznamy, pokud už informace existuje.

Vrať pouze platný JSON v tomto formátu:
{
  "answer": "Odpověď uživateli v češtině",
  "memories": [
    {
      "category": "Zájem",
      "fact": "Uživatel má rád akvaristiku."
    }
  ]
}

Pokud není co nového zapamatovat, vrať prázdné pole memories.
Maximálně 3 nové informace.
`;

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
            { role: "system", content: systemPrompt },
            ...previousMessages,
            { role: "user", content: message.slice(0, 4000) }
          ],
          response_format: { type: "json_object" }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || "Chyba AI služby."
      });
    }

    const raw = data.choices?.[0]?.message?.content || "{}";

    let result;

    try {
      result = JSON.parse(raw);
    } catch {
      result = {
        answer: raw,
        memories: []
      };
    }

    return res.status(200).json({
      answer: typeof result.answer === "string"
        ? result.answer
        : "Promiň, nerozumím.",
      memories: Array.isArray(result.memories)
        ? result.memories.slice(0, 3).filter(item =>
            item &&
            typeof item.category === "string" &&
            typeof item.fact === "string"
          )
        : []
    });

  } catch (error) {
    return res.status(500).json({
      error: "Chyba serveru."
    });
  }
}

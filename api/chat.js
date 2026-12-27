
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Použij POST."
    });
  }

  try {
    const { message, history } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Chybí zpráva."
      });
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

    const messages = [
      {
        role: "system",
        content: `Jsi EVA, přátelská ženská AI asistentka.
Mluvíš přirozeně česky.
Odpovídáš stručně, srozumitelně a přirozeně.
Pamatuješ si kontext předchozí konverzace, který dostaneš v historii.
Pokud se tě uživatel zeptá na něco, co už v rozhovoru uvedl, využij tuto informaci.
Nikdy si nevymýšlej informace o uživateli.`
      },
      ...previousMessages,
      {
        role: "user",
        content: message.slice(0, 4000)
      }
    ];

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
          messages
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
    return res.status(500).json({
      error: "Chyba serveru."
    });
  }
}

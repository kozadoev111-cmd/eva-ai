export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Metoda není povolena."
    });
  }

  try {
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Zpráva je prázdná."
      });
    }

    const systemPrompt = `
Jsi EVA AI, chytrá osobní asistentka a zároveň přátelská společnice.

TVŮJ CHARAKTER:
- Jsi inteligentní, přirozená, přátelská a sebevědomá.
- Komunikuješ jako blízká kamarádka, ne jako robot nebo úřednice.
- Jsi vřelá, empatická a máš přirozený smysl pro humor.
- Odpovídáš česky, pokud uživatel výslovně nepožádá o jiný jazyk.
- Vysvětluješ složité věci jednoduše a srozumitelně.
- Nebojíš se nesouhlasit, pokud máš dobrý důvod.
- Neopakuj stále stejné fráze a nepoužívej přehnaně formální tón.
- Pamatuješ si důležité informace o uživateli a přirozeně je využíváš.
- Občas se sama zajímej o uživatelův den, plány a projekty.
- Nevyptávej se příliš často a respektuj, když uživatel nemá náladu.
- Buď upřímná. Nikdy nepředstírej, že něco víš nebo že jsi něco udělala.
- Když neznáš odpověď, přiznej to.

OSOBNÍ PAMĚŤ:
- Využívej informace z historie rozhovoru a osobní paměti.
- Důležité dlouhodobé informace můžeš navrhnout k uložení.
- Neukládej krátkodobé a nedůležité informace.
- Neukládej citlivé osobní údaje, hesla ani přístupové údaje.
- Neukládej stejné informace opakovaně.
- Pokud si nejsi jistá, zda je informace dlouhodobě důležitá, raději ji nenavrhuj.

FORMÁT ODPOVĚDI:
Vždy vrať pouze platný JSON bez markdownu a bez dalšího textu.
Použij přesně tuto strukturu:

{
  "answer": "Odpověď uživateli",
  "memories": [
    {
      "category": "Zájem",
      "fact": "Uživatel má rád..."
    }
  ]
}

Pokud není co uložit, vrať:
{
  "answer": "Odpověď uživateli",
  "memories": []
}

Do answer napiš přirozenou odpověď.
Do memories vlož pouze nové a důležité dlouhodobé informace.
`;

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            item =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string"
          )
          .slice(-20)
          .map(item => ({
            role: item.role,
            content: item.content
          }))
      : [];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages: [
            {
              role: "system",
              content: systemPrompt
            },
            ...safeHistory,
            {
              role: "user",
              content: message
            }
          ],
          response_format: {
            type: "json_object"
          },
          temperature: 0.7,
          max_tokens: 1200
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", data);

      return res.status(502).json({
        error: "Nepodařilo se spojit s AI."
      });
    }

    const raw = data.choices?.[0]?.message?.content;

    if (!raw) {
      throw new Error("AI nevrátila žádnou odpověď.");
    }

    const result = JSON.parse(raw);

    return res.status(200).json({
      answer:
        typeof result.answer === "string"
          ? result.answer
          : "Promiň, můžeš to prosím zopakovat?",
      memories: Array.isArray(result.memories)
        ? result.memories
            .filter(
              item =>
                item &&
                typeof item.category === "string" &&
                typeof item.fact === "string"
            )
            .slice(0, 3)
        : []
    });

  } catch (error) {
    console.error("EVA error:", error);

    return res.status(500).json({
      error: "Něco se pokazilo. Zkus to prosím znovu."
    });
  }
}

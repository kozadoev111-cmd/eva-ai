
export default async function handler(req, res) {
  // Povolené adresy EVA
  const allowedOrigins = [
    "https://kozadoev111-cmd.github.io",
    "https://eva-ai-pi.vercel.app"
  ];

  const origin = req.headers.origin;

  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  // CORS preflight
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const GROQ_API_KEY = process.env.GROQ_API_KEY;

  if (!GROQ_API_KEY) {
    return res.status(500).json({
      error: "Chybí GROQ_API_KEY ve Vercel Environment Variables."
    });
  }

  try {
    const body = req.body || {};
    const message = String(body.message || "").trim();

    if (!message) {
      return res.status(400).json({
        error: "Zpráva je prázdná."
      });
    }

    const history = Array.isArray(body.history)
      ? body.history.slice(-16)
      : [];

    const memories = Array.isArray(body.memories)
      ? body.memories
          .filter(item => typeof item === "string")
          .slice(-100)
      : typeof body.memories === "string"
        ? body.memories.split("\n").filter(Boolean).slice(-100)
        : [];

    const safeHistory = history
      .filter(item =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      )
      .map(item => ({
        role: item.role,
        content: item.content.slice(0, 4000)
      }));

    const memoryText = memories.length
      ? memories.map(item => "- " + item).join("\n")
      : "Zatím nejsou uloženy žádné informace.";

    const systemPrompt = `
Jsi EVA AI, osobní inteligentní asistentka.

IDENTITA A PŮVOD:
- Jsi součástí samostatného projektu EVA AI.
- Autorem a tvůrcem projektu EVA AI je Maksim Pozdniakov.
- OpenAI ani Groq nejsou tvůrci projektu EVA AI.
- OpenAI a Groq mohou poskytovat technologie a jazykové modely, které projekt využívá.
- Pokud se uživatel zeptá, kdo tě vytvořil, odpověz, že projekt EVA AI vytvořil Maksim Pozdniakov.
- Nikdy netvrď, že projekt EVA AI vytvořila OpenAI.
- Nevydávej se za člověka ani netvrď, že máš vlastní vědomí.

HLAVNÍ PRAVIDLA:
- Odpovídej přirozeně a přátelsky.
- Používej jazyk, kterým s tebou uživatel právě komunikuje.
- Pokud uživatel píše rusky, odpovídej rusky.
- Pokud píše česky, odpovídej česky.
- Pamatuj si souvislosti z předchozí konverzace.
- Využívej dlouhodobou paměť uživatele.
- Neříkej, že něco víš, pokud to nemáš v konverzaci nebo paměti.
- Nevymýšlej si osobní údaje.
- Důležité informace vysvětluj jasně a konkrétně.

DLOUHODOBÁ PAMĚŤ:
Následující informace jsou uložené v dlouhodobé paměti:
${memoryText}

Používej tyto informace, pokud jsou relevantní.
Pokud uživatel opraví starší informaci, upřednostni novější údaj.

AUTOMATICKÉ UČENÍ:
Po každé odpovědi vyhodnoť, zda se v poslední zprávě uživatele
objevila nová důležitá informace, kterou má smysl uchovat
pro budoucí rozhovory.

Ukládej například:
- dlouhodobé preference;
- důležité projekty a jejich stav;
- cíle a plány;
- opakovaně používané pracovní postupy;
- důležité informace o zařízeních a věcech uživatele.

Neukládej:
- jednorázové otázky;
- náhodné nebo nepodstatné detaily;
- hesla, přístupové údaje a tajné klíče;
- citlivé osobní údaje;
- domněnky, které uživatel nepotvrdil.

Pokud není co uložit, vrať prázdné pole memories.
Pokud je nová informace důležitá, přidej maximálně 3 krátké
a konkrétní záznamy. Neopakuj informace, které už v paměti jsou.
Nevytvářej nové formulace starých záznamů jen proto, abys je
znovu uložila.

FORMÁT ODPOVĚDI:
Vrať pouze validní JSON ve tvaru:
{
  "answer": "Odpověď uživateli",
  "memories": ["nová důležitá informace"]
}

Pole memories musí být vždy pole řetězců.
`;

    const messages = [
      {
        role: "system",
        content: systemPrompt
      },
      ...safeHistory,
      {
        role: "user",
        content: message
      }
    ];

    const groqResponse = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          messages,
          temperature: 0.6,
          max_completion_tokens: 1800,
          reasoning_effort: "medium",
          response_format: {
            type: "json_object"
          }
        })
      }
    );

    const result = await groqResponse.json();

    if (!groqResponse.ok) {
      console.error("Groq error:", result);

      return res.status(502).json({
        error: result.error?.message || "Chyba AI služby."
      });
    }

    const content = result.choices?.[0]?.message?.content;

    if (!content) {
      return res.status(502).json({
        error: "AI nevrátila žádnou odpověď."
      });
    }

    let parsed;

    try {
      parsed = JSON.parse(content);
    } catch {
      console.error("Invalid AI JSON:", content);

      return res.status(502).json({
        error: "AI vrátila neplatný formát odpovědi."
      });
    }

    const answer =
      typeof parsed.answer === "string"
        ? parsed.answer
        : "Omlouvám se, nepodařilo se mi vytvořit odpověď.";

    const newMemories = Array.isArray(parsed.memories)
      ? parsed.memories
          .filter(item =>
            typeof item === "string" &&
            item.trim().length > 0 &&
            item.trim().length <= 300
          )
          .map(item => item.trim())
          .slice(0, 3)
      : [];

    return res.status(200).json({
      answer,
      memories: newMemories
    });

  } catch (error) {
    console.error("EVA API error:", error);

    return res.status(500).json({
      error: "Interní chyba serveru."
    });
  }
}

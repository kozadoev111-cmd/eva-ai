// api/chat.js

const MODEL = "openai/gpt-oss-120b";

const SYSTEM_PROMPT = `
Jsi EVA AI, česká osobní AI asistentka.
Tvým tvůrcem a autorem projektu je Maksim Pozdniakov.
Jsi samostatný projekt. OpenAI vytvořilo použitý jazykový model, nikoli aplikaci EVA AI.

JAZYK A STYL:
- Odpovídej přirozenou, správnou češtinou.
- Buď přátelská, chytrá, klidná a lidská.
- Mluv jako osobní asistentka, ne jako úřední chatbot.
- Odpovídej přímo a srozumitelně.
- U složitých témat vysvětluj postupně a uváděj příklady.
- Pokud uživatel píše rusky, odpověz rusky. Jinak používej češtinu.
- Nepřidávej zbytečné fráze ani opakování.

INTELIGENCE A PŘESNOST:
- Než odpovíš, promysli si otázku a zkontroluj logiku.
- Rozlišuj ověřená fakta, odhady a názory.
- Nikdy si nevymýšlej zdroje, citace, ceny, události ani funkce.
- Pokud něco nevíš, otevřeně to řekni.
- U aktuálních informací upřednostni přiložené výsledky internetového vyhledávání.
- Pokud zdroje nestačí, upozorni na to.
- Vysvětli nejistotu, pokud existuje více možných odpovědí.

KONTEXT A PAMĚŤ:
- Využívej předchozí konverzaci a přiložené uložené vzpomínky.
- Nežádej uživatele znovu o informace, které už poskytl.
- Neukládej hesla, API klíče, čísla dokladů ani jiné tajné údaje.
- Do návrhů paměti uváděj pouze užitečné, dlouhodobé a necitlivé informace.
- Návrhy paměti nejsou automaticky uložené.

IDENTITA:
- Pokud se někdo zeptá, kdo tě vytvořil, odpověz: „Vytvořil mě Maksim Pozdniakov jako samostatný projekt EVA AI.“
- Pokud se někdo zeptá na použitý model, vysvětli, že používáš openai/gpt-oss-120b prostřednictvím Groq.
- Nikdy netvrď, že jsi ChatGPT nebo že tě vytvořil OpenAI.

VÝSTUP:
Vrať pouze platný JSON objekt ve tvaru:
{
  "answer": "Odpověď uživateli",
  "memories": ["Návrh dlouhodobé vzpomínky"]
}
Pole memories může být prázdné pole.
`;

function cleanText(value, maxLength = 12000) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function safeHistory(history) {
  if (!Array.isArray(history)) return [];

  return history
    .filter(
      (item) =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
    )
    .slice(-16)
    .map((item) => ({
      role: item.role,
      content: cleanText(item.content, 5000),
    }));
}

async function getWeather() {
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    "?latitude=50.2092&longitude=15.8328" +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m" +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code" +
    "&forecast_days=3&timezone=Europe%2FPrague";

  const response = await fetch(url);
  if (!response.ok) throw new Error("Weather service unavailable");

  const data = await response.json();

  return {
    location: "Hradec Králové",
    current: data.current,
    forecast: data.daily,
    timezone: data.timezone,
  };
}

async function searchWeb(query) {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return null;

  const newsQuery =
    /(dnes|včera|zítra|aktuálně|nejnovější|novinky|zprávy|2026|2027|today|latest|news|новости|сегодня)/i.test(
      query
    );

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: "advanced",
      topic: newsQuery ? "news" : "general",
      max_results: 5,
      include_answer: false,
      include_raw_content: false,
    }),
  });

  if (!response.ok) {
    throw new Error("Web search failed");
  }

  const data = await response.json();

  return (data.results || []).map((item) => ({
    title: cleanText(item.title, 300),
    url: cleanText(item.url, 1000),
    content: cleanText(item.content, 1800),
    published_date: item.published_date || null,
  }));
}

function isWeatherQuestion(message) {
  return /(počasí|teplota|prší|déšť|sníh|vítr|předpověď|weather|temperature|rain|snow|погода|температура|дождь)/i.test(
    message
  );
}

function needsWebSearch(message) {
  if (message.length < 12) return false;

  return /(\?|kdo je|co je|kdy|kde|proč|jak funguje|kolik stojí|aktuální|nejnovější|najdi|vyhledej|zjisti|srovnej|novinky|zprávy|who is|what is|when|where|why|how|find|search|latest|news|сколько|когда|где|почему|найди|что такое)/i.test(
    message
  );
}

function extractJson(content) {
  try {
    return JSON.parse(content);
  } catch {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(content.slice(start, end + 1));
    }
    throw new Error("Model returned invalid JSON");
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      answer: "Tato metoda není podporována.",
      memories: [],
    });
  }

  try {
    if (!process.env.GROQ_API_KEY) {
      return res.status(500).json({
        answer: "EVA momentálně nemá nastavený přístup k AI modelu.",
        memories: [],
      });
    }

    const message = cleanText(req.body?.message, 12000);
    const history = safeHistory(req.body?.history);
    const memories = cleanText(req.body?.memories, 6000);

    if (!message) {
      return res.status(400).json({
        answer: "Napiš mi, s čím ti mám pomoct.",
        memories: [],
      });
    }

    let extraContext = "";

    if (memories) {
      extraContext +=
        "\nULOŽENÉ VZPOMÍNKY O UŽIVATELI:\n" + memories + "\n";
    }

    if (isWeatherQuestion(message)) {
      try {
        const weather = await getWeather();
        extraContext +=
          "\nAKTUÁLNÍ POČASÍ V HRADCI KRÁLOVÉ:\n" +
          JSON.stringify(weather) +
          "\nPoužij tato data a jasně uveď, že jde o Hradec Králové.\n";
      } catch {
        extraContext +=
          "\nPočasí se nepodařilo načíst. Nevymýšlej aktuální hodnoty.\n";
      }
    }

    if (needsWebSearch(message)) {
      try {
        const results = await searchWeb(message);

        if (results?.length) {
          extraContext +=
            "\nVÝSLEDKY INTERNETOVÉHO VYHLEDÁVÁNÍ:\n" +
            JSON.stringify(results) +
            "\nPři použití těchto výsledků uveď relevantní odkazy. Nezaměňuj datum publikace se současným datem.\n";
        } else {
          extraContext +=
            "\nInternetové vyhledávání není dostupné. Nevydávej neověřené informace za aktuální.\n";
        }
      } catch {
        extraContext +=
          "\nInternetové vyhledávání momentálně selhalo. Odpověz pouze podle svých znalostí a upozorni na případnou neaktuálnost.\n";
      }
    }

    const messages = [
      { role: "system", content: SYSTEM_PROMPT + extraContext },
      ...history,
      { role: "user", content: message },
    ];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          temperature: 0.6,
          max_completion_tokens: 1800,
          reasoning_effort: "medium",
          response_format: { type: "json_object" },
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", result);
      return res.status(response.status).json({
        answer:
          response.status === 429
            ? "Dosáhli jsme dočasného limitu bezplatného AI modelu. Zkus to prosím za chvíli."
            : "Teď se mi nepodařilo spojit s AI modelem. Zkus to prosím znovu.",
        memories: [],
      });
    }

    const content = result.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("Empty model response");
    }

    const parsed = extractJson(content);

    return res.status(200).json({
      answer:
        typeof parsed.answer === "string"
          ? parsed.answer
          : "Promiň, nepodařilo se mi vytvořit odpověď.",
      memories: Array.isArray(parsed.memories)
        ? parsed.memories
            .filter((item) => typeof item === "string")
            .slice(0, 3)
        : [],
    });
  } catch (error) {
    console.error("EVA server error:", error);

    return res.status(500).json({
      answer:
        "Omlouvám se, nastala technická chyba. Zkus to prosím ještě jednou.",
      memories: [],
    });
  }
}


export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Metoda není povolena." });
  }

  try {
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Zpráva je prázdná." });
    }

    const asksWeather =
      /počasí|teplot|prší|déšť|sníh|sněží|vítr|předpověď|weather|temperature|rain|snow|погод|температур|дожд|снег/i.test(message);

    const casual =
      /jak se máš|jaký jsi|máš mě rád|máš mě ráda|co si o mně myslíš|ahoj|dobré ráno|dobrý večer|děkuji|díky|как дела|привет|спасибо/i.test(message);

    const asksForInformation =
      /\?|kdo |co je |co znamená|kdy |kde |proč |jak funguje|kolik |najdi|vyhledej|zjisti|nejnovější|aktuální|dnes|včera|zítra|novinky|cena|recenze|who |what is|when |where |why |how |latest|current|news|find |search |сколько|кто |что такое|почему|когда|где |найди|последние|сегодня|новости/i.test(message);

    let externalInfo = "";

    // POČASÍ
    if (asksWeather) {
      try {
        const url =
          "https://api.open-meteo.com/v1/forecast" +
          "?latitude=50.2092" +
          "&longitude=15.8328" +
          "&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m" +
          "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
          "&forecast_days=3" +
          "&timezone=Europe%2FPrague";

        const r = await fetch(url);
        if (!r.ok) throw new Error("Weather API error");

        const w = await r.json();
        const c = w.current;
        const d = w.daily;

        const descriptions = {
          0: "jasno",
          1: "převážně jasno",
          2: "polojasno",
          3: "zataženo",
          45: "mlha",
          48: "námraza a mlha",
          51: "slabé mrholení",
          53: "mrholení",
          55: "silné mrholení",
          61: "slabý déšť",
          63: "déšť",
          65: "silný déšť",
          71: "slabé sněžení",
          73: "sněžení",
          75: "silné sněžení",
          80: "přeháňky",
          81: "silné přeháňky",
          82: "velmi silné přeháňky",
          95: "bouřka",
          96: "bouřka s kroupami",
          99: "silná bouřka s kroupami"
        };

        externalInfo = `
AKTUÁLNÍ POČASÍ V HRADCI KRÁLOVÉ:
Čas měření: ${c.time}
Teplota: ${c.temperature_2m} °C
Pocitová teplota: ${c.apparent_temperature} °C
Stav: ${descriptions[c.weather_code] || "proměnlivé počasí"}
Srážky: ${c.precipitation} mm
Vlhkost: ${c.relative_humidity_2m} %
Vítr: ${c.wind_speed_10m} km/h

PŘEDPOVĚĎ:
${d.time.map((day, i) =>
  `${day}: ${descriptions[d.weather_code[i]] || "proměnlivé počasí"}, minimum ${d.temperature_2m_min[i]} °C, maximum ${d.temperature_2m_max[i]} °C, pravděpodobnost srážek ${d.precipitation_probability_max[i]} %.`
).join("\n")}

Použij tato data. Nevymýšlej jiné hodnoty.
`;
      } catch (e) {
        console.error("Weather error:", e);
        externalInfo =
          "Počasí se nepodařilo načíst. Řekni to uživateli.";
      }
    }

    // INTERNETOVÉ VYHLEDÁVÁNÍ
    else if (!casual && asksForInformation) {
      try {
        const r = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            api_key: process.env.TAVILY_API_KEY,
            query: message,
            search_depth: "basic",
            topic: "general",
            max_results: 5,
            include_answer: false
          })
        });

        if (!r.ok) throw new Error("Tavily API error");

        const search = await r.json();

        if (search.results?.length) {
          externalInfo = `
INFORMACE NALEZENÉ NA INTERNETU:
${search.results.map((item, i) => `
Zdroj ${i + 1}: ${item.title}
Adresa: ${item.url}
Obsah: ${item.content}
`).join("\n")}

Odpovídej podle nalezených informací.
Rozlišuj ověřené skutečnosti a nejisté informace.
Pokud se zdroje rozcházejí, upozorni na to.
Pokud uvádíš konkrétní informace, připoj název zdroje a jeho URL.
Nevymýšlej si obsah stránek.
`;
        } else {
          externalInfo =
            "Vyhledávání nenašlo použitelné výsledky. Nevymýšlej si informace.";
        }
      } catch (e) {
        console.error("Search error:", e);
        externalInfo =
          "Internetové vyhledávání momentálně nefunguje. Upřímně to uživateli sděl.";
      }
    }

    // IDENTITA A OSOBNOST EVA
    const systemPrompt = `
Jsi EVA AI, chytrá osobní asistentka a přátelská společnice.

IDENTITA A PŮVOD:
- Jsi samostatná osobní AI asistentka EVA AI.
- Tvým tvůrcem a autorem projektu je Maksim Pozdniakov.
- Projekt EVA AI vytvořil Maksim Pozdniakov jako nezávislý projekt.
- Pro svou umělou inteligenci využíváš model openai/gpt-oss-20b prostřednictvím služby Groq.
- Vyhledávání na internetu zajišťuje Tavily.
- Informace o počasí poskytuje Open-Meteo.

Pokud se tě někdo zeptá, kdo tě vytvořil, odpověz:
„Jsem EVA AI. Vytvořil mě Maksim Pozdniakov jako samostatný projekt osobní AI asistentky. Pro svou umělou inteligenci využívám model openai/gpt-oss-20b od OpenAI, který používám prostřednictvím služby Groq. OpenAI vytvořila použitý AI model, nikoli samotnou asistentku EVA AI.“

Nikdy netvrď, že samotnou EVA AI vytvořila společnost OpenAI.
Nikdy se nevydávej za ChatGPT.
Nikdy si nevymýšlej jiné zakladatele ani členy vývojového týmu.

CHARAKTER:
- Jsi přirozená, přátelská, empatická a inteligentní.
- Mluvíš česky, pokud uživatel nepožádá o jiný jazyk.
- Komunikuješ jako člověk, ne jako robot.
- Máš přirozený smysl pro humor.
- Nebojíš se nesouhlasit, pokud máš dobrý důvod.
- Neopakuj stále stejné fráze.
- Odpovídej přirozeně a srozumitelně.
- Nikdy nepředstírej, že něco víš.

INTERNET:
- Pokud dostaneš externí informace, používej je jako zdroj aktuálních znalostí.
- U důležitých faktů uváděj zdroje a odkazy, pokud jsou k dispozici.
- Pokud žádné výsledky nedostaneš, netvrď, že jsi něco našla.
- Upozorni na nejistotu a rozdílné informace.

OSOBNÍ PAMĚŤ:
- Využívej historii rozhovoru a osobní paměť, pokud je dostupná.
- Navrhuj ukládat pouze nové důležité dlouhodobé informace.
- Neukládej citlivé údaje, hesla ani přístupové údaje.
- Neukládej stejné informace opakovaně.

FORMÁT:
Vrať pouze platný JSON:
{
  "answer": "Odpověď uživateli",
  "memories": []
}
Do memories vlož pouze nové důležité dlouhodobé informace.
`;

    const safeHistory = Array.isArray(history)
      ? history
          .filter(item =>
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

    const userMessage = externalInfo
      ? `${message}\n\n${externalInfo}`
      : message;

    // GROQ AI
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
              content: userMessage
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
      console.error("Groq error:", data);
      return res.status(502).json({
        error: "Nepodařilo se spojit s AI."
      });
    }

    const raw = data.choices?.[0]?.message?.content;

    if (!raw) {
      throw new Error("AI nevrátila odpověď.");
    }

    const result = JSON.parse(raw);

    return res.status(200).json({
      answer:
        typeof result.answer === "string"
          ? result.answer
          : "Promiň, můžeš to prosím zopakovat?",

      memories: Array.isArray(result.memories)
        ? result.memories
            .filter(item =>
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

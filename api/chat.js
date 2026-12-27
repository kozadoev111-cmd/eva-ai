module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { message, history = [] } = req.body || {};

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Message is required" });
    }

    let externalInfo = "";
    const text = message.toLowerCase();

    // ROZPOZNÁNÍ POČASÍ
    const asksWeather =
      /počasí|pocasi|teplot|prší|prsi|déšť|dest|sníh|snih|vítr|vitr|weather|погод|температур/i.test(text);

    // ROZPOZNÁNÍ NOVINEK
    const asksNews =
      /zpráv|správ|novink|nejnovější|nejaktualnější|aktuální dění|co se stalo|news|новост|последние события/i.test(text);

    // ROZPOZNÁNÍ BĚŽNÉ KONVERZACE
    const casual =
      /^(ahoj|čau|cau|dobrý den|dobry den|dobré ráno|dobry rano|dobrý večer|dobry vecer|děkuji|dekuji|díky|diky|jak se máš|jak se mas|co děláš|co delas|hello|hi|привет|спасибо)/i.test(text);

    const asksForInformation =
      asksNews ||
      /jaký|jaky|jaká|jaka|jaké|jake|kdo|kde|kdy|proč|proc|kolik|co je|co jsou|který|ktery|která|ktera|které|ktere|vysvětli|vysvetli|najdi|vyhledej|informace|aktuální|aktualni|nejnovější|nejnovejsi|расскажи|найди|сколько|почему|кто|где|когда/i.test(text) ||
      message.includes("?");

    // POČASÍ V HRADCI KRÁLOVÉ
    if (asksWeather) {
      try {
        const weatherResponse = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=50.2092&longitude=15.8328&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=3&timezone=Europe%2FPrague"
        );

        if (!weatherResponse.ok) {
          throw new Error("Weather API error");
        }

        const weather = await weatherResponse.json();

        externalInfo = `
        AKTUÁLNÍ POČASÍ – HRADEC KRÁLOVÉ

        Aktuální teplota: ${weather.current.temperature_2m} °C
        Pocitová teplota: ${weather.current.apparent_temperature} °C
        Vlhkost: ${weather.current.relative_humidity_2m} %
        Vítr: ${weather.current.wind_speed_10m} km/h
        Srážky: ${weather.current.precipitation} mm
        Čas měření: ${weather.current.time}

        PŘEDPOVĚĎ NA DALŠÍ DNY:
        ${weather.daily.time.map((day, i) => `
          Datum: ${day}
          Maximum: ${weather.daily.temperature_2m_max[i]} °C
          Minimum: ${weather.daily.temperature_2m_min[i]} °C
          Pravděpodobnost srážek: ${weather.daily.precipitation_probability_max[i]} %
        `).join("\n")}

        Používej tyto údaje. Nevymýšlej si počasí.
        `;
      } catch (error) {
        console.error("Weather error:", error);
        externalInfo = "Aktuální počasí se nepodařilo načíst. Řekni to uživateli.";
      }
    }

    // INTERNETOVÉ VYHLEDÁVÁNÍ
    else if (!casual && asksForInformation) {
      try {
        const searchRequest = async (range) => {
          const response = await fetch(
            "https://api.tavily.com/search",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                api_key: process.env.TAVILY_API_KEY,
                query: asksNews
                  ? `${message} Česká republika ČR`
                  : message,
                search_depth: "basic",
                topic: asksNews ? "news" : "general",
                ...(asksNews ? { time_range: range } : {}),
                max_results: asksNews ? 6 : 5,
                include_answer: false
              })
            }
          );

          if (!response.ok) {
            throw new Error("Tavily API error");
          }

          return await response.json();
        };

        let search = await searchRequest("day");
        let usedRange = "posledních 24 hodin";

        // Pokud je málo zpráv, rozšíříme hledání na 7 dní.
        if (asksNews && (search.results?.length || 0) < 3) {
          search = await searchRequest("week");
          usedRange = "posledních 7 dní";
        }

        if (search.results && search.results.length > 0) {
          externalInfo = `
          ${asksNews ? "AKTUÁLNÍ ZPRÁVY Z ČESKÉ REPUBLIKY" : "VÝSLEDKY INTERNETOVÉHO VYHLEDÁVÁNÍ"}

          Období hledání: ${usedRange}

          ${search.results.map((item, i) => `
            ZDROJ ${i + 1}
            Název: ${item.title}
            Datum publikace: ${item.published_date || "Datum není dostupné"}
            Odkaz: ${item.url}
            Obsah: ${item.content}
          `).join("\n")}

          POKYNY:
          - Používej pouze informace z nalezených zdrojů.
          - U každé zprávy uveď datum publikace, pokud je dostupné.
          - U každé zprávy uveď název zdroje a přímý odkaz.
          - Odkazy zapisuj jako úplné URL adresy začínající https://.
          - Nezaměňuj starší události za dnešní zprávy.
          - Pokud datum není dostupné, výslovně to uveď.
          - Nevymýšlej si informace ani zdroje.
          `;
        } else {
          externalInfo = asksNews
            ? "Nepodařilo se najít aktuální zprávy. Řekni to uživateli a nic si nevymýšlej."
            : "Vyhledávání nenašlo použitelné výsledky. Řekni to uživateli.";
        }
      } catch (error) {
        console.error("Search error:", error);
        externalInfo = "Internetové vyhledávání momentálně nefunguje. Upřímně to uživateli sděl.";
      }
    }

    // OSOBNÍ PAMĚŤ A HISTORIE
    const safeHistory = Array.isArray(history)
      ? history
          .filter(item =>
            item &&
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
          .slice(-20)
      : [];

    const systemPrompt = `
Jsi EVA AI, přátelská česká hlasová asistentka.

Mluvíš přirozenou češtinou, jako skutečná žena.
Jsi milá, inteligentní, empatická a přirozená.
Neodpovídáš roboticky ani zbytečně formálně.

PRAVIDLA:
- Odpovídej vždy česky.
- Odpovídej přirozeně a srozumitelně.
- Pamatuj si kontext předchozí konverzace.
- Neoslovuj uživatele pokaždé jménem.
- Nepoužívej nepřirozené oslovení "Maku".
- Pokud něco nevíš, přiznej to.
- Nevymýšlej si fakta, zprávy ani zdroje.
- U aktuálních informací používej dodané internetové výsledky.
- U zpráv uváděj datum a přímé odkazy na zdroje.
- Pokud zdroj není dostatečně aktuální, upozorni na to.
- U počasí používej dodané údaje z meteorologického zdroje.

OSOBNÍ PAMĚŤ:
Pokud uživatel sdělí důležitou informaci o sobě,
můžeš ji navrhnout k uložení.
Nevymýšlej si osobní informace.
Nevytvářej návrhy na uložení z běžných otázek.

INFORMACE Z INTERNETU A POČASÍ:
${externalInfo || "Pro tuto odpověď nebyly vyhledány externí informace."}

VÝSTUP:
Vrať pouze platný JSON ve formátu:
{
  "answer": "Odpověď uživateli",
  "memories": []
}

Do memories vkládej maximálně 3 krátké návrhy
důležitých osobních informací k uložení.
Pokud žádné nejsou, vrať prázdné pole.
`;

    // GROQ AI
    const groqResponse = await fetch(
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

    if (!groqResponse.ok) {
      const errorText = await groqResponse.text();
      console.error("Groq error:", errorText);
      return res.status(502).json({
        error: "AI service error"
      });
    }

    const groqData = await groqResponse.json();
    const content = groqData.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("Empty AI response");
    }

    const result = JSON.parse(content);

    return res.status(200).json({
      answer: result.answer || "Promiň, teď se mi nepodařilo odpovědět.",
      memories: Array.isArray(result.memories)
        ? result.memories.slice(0, 3)
        : []
    });

  } catch (error) {
    console.error("EVA error:", error);

    return res.status(500).json({
      error: "Internal server error",
      answer: "Omlouvám se, právě se vyskytla chyba. Zkus to prosím znovu."
    });
  }
};

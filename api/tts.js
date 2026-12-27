export default async function handler(req, res) {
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

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  const API_KEY = process.env.ELEVENLABS_API_KEY;
  const VOICE_ID = process.env.ELEVENLABS_VOICE_ID;

  if (!API_KEY || !VOICE_ID) {
    return res.status(500).json({
      error: "Chybí nastavení ElevenLabs ve Vercel."
    });
  }

  try {
    const body = typeof req.body === "string"
      ? JSON.parse(req.body)
      : req.body || {};

    const text = String(body.text || "").trim();

    if (!text) {
      return res.status(400).json({
        error: "Text je prázdný."
      });
    }

    if (text.length > 5000) {
      return res.status(400).json({
        error: "Text je příliš dlouhý."
      });
    }

    const elevenResponse = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.48,
            similarity_boost: 0.78,
            style: 0.18,
            use_speaker_boost: true
          }
        })
      }
    );

    if (!elevenResponse.ok) {
      const errorText = await elevenResponse.text();
      console.error("ElevenLabs error:", errorText);

      return res.status(502).json({
        error: "ElevenLabs nedokázal vytvořit hlas."
      });
    }

    const audio = Buffer.from(
      await elevenResponse.arrayBuffer()
    );

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");

    return res.status(200).send(audio);

  } catch (error) {
    console.error("EVA TTS error:", error);

    return res.status(500).json({
      error: "Chyba při generování hlasu."
    });
  }
}

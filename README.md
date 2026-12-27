
<!DOCTYPE html>
<html lang="cs">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>EVA AI</title>

  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      min-height: 100vh;
      background: #070d1c;
      color: white;
      font-family: Arial, sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 15px;
    }

    .app {
      width: 100%;
      max-width: 500px;
      height: 90vh;
      max-height: 850px;
      background: #101a30;
      border: 1px solid #263b60;
      border-radius: 25px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 0 35px #0066ff25;
    }

    header {
      text-align: center;
      padding: 25px 15px 15px;
    }

    .orb {
      width: 85px;
      height: 85px;
      margin: 0 auto 12px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #a9eaff, #168bff 45%, #092d83);
      box-shadow: 0 0 25px #168bff, 0 0 60px #0066ff55;
      animation: pulse 3s infinite ease-in-out;
    }

    @keyframes pulse {
      50% {
        transform: scale(1.07);
        box-shadow: 0 0 40px #168bff, 0 0 80px #0066ff88;
      }
    }

    h1 {
      margin: 5px 0;
      font-size: 30px;
      letter-spacing: 5px;
    }

    .subtitle {
      color: #8ca9d4;
      font-size: 13px;
    }

    #status {
      color: #55b8ff;
      font-size: 12px;
      margin-top: 12px;
    }

    #chat {
      flex: 1;
      overflow-y: auto;
      padding: 15px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .message {
      max-width: 85%;
      padding: 12px 15px;
      border-radius: 16px;
      line-height: 1.5;
      font-size: 15px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }

    .user {
      align-self: flex-end;
      background: #1768c5;
      border-bottom-right-radius: 4px;
    }

    .eva {
      align-self: flex-start;
      background: #1c2b47;
      border: 1px solid #30476c;
      border-bottom-left-radius: 4px;
    }

    form {
      display: flex;
      gap: 8px;
      padding: 12px;
      background: #0b1427;
      border-top: 1px solid #263b60;
    }

    input {
      flex: 1;
      min-width: 0;
      padding: 14px;
      border: 1px solid #344d75;
      border-radius: 14px;
      background: #17243b;
      color: white;
      outline: none;
      font-size: 15px;
    }

    button {
      border: none;
      border-radius: 14px;
      padding: 0 16px;
      background: #1678e8;
      color: white;
      font-size: 18px;
      cursor: pointer;
    }

    button:disabled {
      opacity: 0.5;
    }

    #mic {
      background: #263b60;
    }
  </style>
</head>

<body>

  <main class="app">

    <header>
      <div class="orb"></div>
      <h1>EVA AI</h1>
      <div class="subtitle">Vaše osobní inteligentní asistentka</div>
      <div id="status">● Připravena</div>
    </header>

    <div id="chat">
      <div class="message eva">
        Ahoj! Jsem EVA. Jak ti dnes mohu pomoci?
      </div>
    </div>

    <form id="form">
      <input
        id="input"
        type="text"
        placeholder="Napiš mi zprávu..."
        autocomplete="off"
      >
      <button id="mic" type="button" title="Mikrofon">🎤</button>
      <button id="send" type="submit" title="Odeslat">➤</button>
    </form>

  </main>

  <script>
    const form = document.getElementById("form");
    const input = document.getElementById("input");
    const chat = document.getElementById("chat");
    const status = document.getElementById("status");
    const mic = document.getElementById("mic");
    const send = document.getElementById("send");

    let conversation = [];

    function addMessage(text, kind) {
      const message = document.createElement("div");
      message.className = "message " + kind;
      message.textContent = text;
      chat.appendChild(message);
      chat.scrollTop = chat.scrollHeight;
    }

    function speak(text) {
      if (!("speechSynthesis" in window)) return;

      window.speechSynthesis.cancel();

      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = "cs-CZ";
      speech.rate = 0.95;
      speech.pitch = 1.05;

      window.speechSynthesis.speak(speech);
    }

    async function answer(text) {
      status.textContent = "● Přemýšlím...";
      send.disabled = true;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            message: text,
            history: conversation
          })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Chyba AI služby.");
        }

        const reply = data.answer || "Promiň, nerozumím.";

        conversation.push(
          { role: "user", content: text },
          { role: "assistant", content: reply }
        );

        if (conversation.length > 20) {
          conversation = conversation.slice(-20);
        }

        addMessage(reply, "eva");
        speak(reply);
        status.textContent = "● Připravena";

      } catch (error) {
        console.error(error);
        addMessage(
          "Promiň, nepodařilo se mi připojit k AI. Zkus to prosím znovu.",
          "eva"
        );
        status.textContent = "● Chyba připojení";
      } finally {
        send.disabled = false;
        input.focus();
      }
    }

    form.addEventListener("submit", function(e) {
      e.preventDefault();

      const text = input.value.trim();
      if (!text || send.disabled) return;

      addMessage(text, "user");
      input.value = "";
      answer(text);
    });

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();

      recognition.lang = "cs-CZ";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        status.textContent = "● Poslouchám...";
        mic.disabled = true;
      };

      recognition.onresult = (event) => {
        input.value = event.results[0][0].transcript;
        status.textContent = "● Rozpoznáno";
        form.requestSubmit();
      };

      recognition.onerror = () => {
        status.textContent = "● Mikrofon není dostupný";
      };

      recognition.onend = () => {
        mic.disabled = false;

        if (status.textContent === "● Poslouchám...") {
          status.textContent = "● Připravena";
        }
      };

      mic.addEventListener("click", () => {
        recognition.start();
      });

    } else {
      mic.addEventListener("click", () => {
        status.textContent = "Hlasový vstup není podporován";
      });
    }
  </script>

</body>
</html>

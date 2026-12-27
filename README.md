# eva-ai
EVA AI – Czech voice assistant
<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#080d1b">
<title>EVA AI</title>
<style>
*{box-sizing:border-box}
body{
 margin:0;background:#080d1b;color:#f4f7ff;
 font-family:Arial,sans-serif;min-height:100vh;
 display:flex;justify-content:center;
}
.app{width:100%;max-width:520px;padding:24px 18px}
header{text-align:center;padding:35px 0 25px}
.orb{
 width:100px;height:100px;margin:auto auto 18px;
 border-radius:50%;
 background:radial-gradient(circle at 35% 30%,#d9edff,#719fff 35%,#263c91 70%,#101a45);
 box-shadow:0 0 35px #507dff88,0 0 80px #507dff33;
}
h1{font-size:34px;letter-spacing:5px;margin:0;color:#b9d1ff}
.sub{color:#8292b5;margin-top:9px;font-size:14px}
.status{color:#83d9bb;font-size:13px;margin-top:18px}
.chat{
 height:43vh;min-height:260px;max-height:430px;
 overflow-y:auto;padding:12px 2px;
}
.msg{
 padding:14px 16px;margin:12px 0;
 border-radius:17px;line-height:1.5;
 background:#17223a;border:1px solid #263653;
 overflow-wrap:anywhere;
}
.user{background:#263c68;margin-left:35px}
.eva{margin-right:35px}
.controls{display:flex;gap:9px;margin-top:12px}
input{
 min-width:0;flex:1;padding:16px;
 border-radius:15px;border:1px solid #334463;
 background:#141e32;color:white;font-size:16px;
}
button{
 border:0;border-radius:14px;padding:14px;
 background:#86aaff;color:#081226;font-weight:bold;
 font-size:15px;
}
button:disabled{opacity:.5}
.mic{background:#263c68;color:white;min-width:55px}
.note{font-size:12px;color:#8190ad;text-align:center;margin-top:20px}
</style>
</head>
<body>
<main class="app">
<header>
 <div class="orb"></div>
 <h1>EVA AI</h1>
 <div class="sub">Tvoje osobní AI asistentka</div>
 <div class="status" id="status">● Připravena</div>
</header>

<section class="chat" id="chat" aria-live="polite">
 <div class="msg eva">
  Ahoj! Já jsem EVA. ❤️<br>
  Těší mě, že jsi tady. Zatím se učím,
  ale brzy si spolu budeme povídat česky.
 </div>
</section>

<form id="form">
 <div class="controls">
  <input id="message" placeholder="Napiš mi..." autocomplete="off">
  <button type="submit">➤</button>
  <button class="mic" type="button" id="mic">🎙</button>
 </div>
</form>

<div class="note">
 Hlasový vstup vyžaduje podporovaný prohlížeč a povolení mikrofonu.
</div>
</main>

<script>
const chat=document.getElementById("chat");
const input=document.getElementById("message");
const form=document.getElementById("form");
const mic=document.getElementById("mic");
const status=document.getElementById("status");

function addMessage(text,kind){
 const div=document.createElement("div");
 div.className="msg "+kind;
 div.textContent=text;
 chat.appendChild(div);
 chat.scrollTop=chat.scrollHeight;
}

function speak(text){
 if(!("speechSynthesis" in window)){
  status.textContent="Hlas není podporován";
  return;
 }
 speechSynthesis.cancel();
 const voice=new SpeechSynthesisUtterance(text);
 voice.lang="cs-CZ";
 voice.rate=0.95;
 speechSynthesis.speak(voice);
}

function answer(text){
 const reply=
 "Děkuji za zprávu! Jsem EVA a právě se připravuji na připojení skutečné umělé inteligence. Brzy ti budu umět odpovídat na otázky.";
 addMessage(reply,"eva");
 status.textContent="● Připravena";
}

form.addEventListener("submit",function(e){
 e.preventDefault();
 const text=input.value.trim();
 if(!text)return;
 addMessage(text,"user");
 input.value="";
 answer(text);
});

const SpeechRecognition=
 window.SpeechRecognition||window.webkitSpeechRecognition;

if(SpeechRecognition){
 const recognition=new SpeechRecognition();
 recognition.lang="cs-CZ";
 recognition.interimResults=false;
 recognition.onstart=()=>status.textContent="● Poslouchám...";
 recognition.onresult=(event)=>{
  input.value=event.results[0][0].transcript;
  status.textContent="● Rozpoznáno";
 };
 recognition.onerror=()=>status.textContent="● Mikrofon není dostupný";
 recognition.onend=()=>{
  if(status.textContent==="● Poslouchám...")
   status.textContent="● Připravena";
 };
 mic.addEventListener("click",()=>recognition.start());
}else{
 mic.addEventListener("click",()=>{
  status.textContent="Hlasový vstup není podporován";
 });
}
</script>
</body>
</html>

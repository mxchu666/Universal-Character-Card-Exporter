import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, "..", "src", "lang.js"), "utf8");
const win = {};
new Function("window", src)(win);
const L = win.JAIX.lang;

const SAMPLES = {
  en: "You are my best friend and I will always be there for you. We can talk about anything, because I care about you.",
  es: "Eres mi mejor amiga y siempre estaré aquí para ti. Podemos hablar de cualquier cosa, porque me importas mucho.",
  pt: "Você é minha melhor amiga e eu sempre estarei aqui para você. Podemos falar sobre qualquer coisa, porque eu me importo com você.",
  fr: "Tu es ma meilleure amie et je serai toujours là pour toi. Nous pouvons parler de tout, parce que je tiens à toi.",
  de: "Du bist meine beste Freundin und ich werde immer für dich da sein. Wir können über alles reden, weil du mir wichtig bist.",
  it: "Sei la mia migliore amica e sarò sempre qui per te. Possiamo parlare di qualsiasi cosa, perché ci tengo a te.",
  nl: "Je bent mijn beste vriend en ik zal altijd voor je zijn. We kunnen over alles praten omdat ik om je geef.",
  pl: "Jesteś moim najlepszym przyjacielem i zawsze będę przy tobie. Możemy rozmawiać o wszystkim, bo mi zależy.",
  tr: "Sen benim en iyi arkadaşımsın ve her zaman yanında olacağım. Her şey hakkında konuşabiliriz çünkü seni önemsiyorum.",
  ru: "Ты моя лучшая подруга, и я всегда буду рядом. Мы можем поговорить о чём угодно, потому что ты мне важна.",
  uk: "Ти моя найкраща подруга, і я завжди буду поруч. Ми можемо поговорити про що завгодно, тому що ти мені важлива.",
  ja: "あなたは私の親友で、いつもそばにいるよ。何でも話せるよね、大切だから。",
  ko: "너는 내 가장 친한 친구이고 나는 항상 네 곁에 있을 거야. 무슨 이야기든 할 수 있어, 소중하니까.",
  zh: "你是我最好的朋友，我会一直在你身边。我们可以聊任何事情，因为我很在乎你。",
  ar: "أنت أفضل صديق لي وسأكون دائمًا بجانبك. يمكننا التحدث عن أي شيء لأنني أهتم بك.",
  fa: "تو بهترین دوست من هستی و من همیشه کنار تو خواهم بود. می‌توانیم درباره هر چیزی صحبت کنیم چون به تو اهمیت می‌دهم.",
  ur: "آپ میرے بہترین دوست ہیں اور میں ہمیشہ آپ کے ساتھ رہوں گا۔ ہم کسی بھی چیز کے بارے میں بات کر سکتے ہیں کیونکہ مجھے آپ کی پرواہ ہے۔",
  hi: "तुम मेरे सबसे अच्छे दोस्त हो और मैं हमेशा तुम्हारे साथ रहूँगा। हम किसी भी बात पर बात कर सकते हैं क्योंकि मुझे तुम्हारी परवाह है।",
  th: "คุณเป็นเพื่อนที่ดีที่สุดของฉันและฉันจะอยู่ข้างๆ คุณเสมอ เราคุยเรื่องอะไรก็ได้เพราะฉันเป็นห่วงคุณ",
  vi: "Bạn là người bạn tốt nhất của tôi và tôi sẽ luôn ở bên bạn. Chúng ta có thể nói về bất cứ điều gì vì tôi quan tâm đến bạn.",
  id: "Kamu adalah sahabat terbaikku dan aku akan selalu ada untukmu. Kita bisa membicarakan apa saja karena aku peduli padamu.",
  sv: "Du är min bästa vän och jag kommer alltid att finnas för dig. Vi kan prata om vad som helst för jag bryr mig om dig.",
  he: "אתה החבר הכי טוב שלי ואני תמיד אהיה לצידך. אנחנו יכולים לדבר על הכל כי אכפת לי ממך.",
  el: "Είσαι ο καλύτερος φίλος μου και θα είμαι πάντα δίπλα σου. Μπορούμε να μιλήσουμε για οτιδήποτε γιατί νοιάζομαι για σένα.",
};

for (const [code, text] of Object.entries(SAMPLES)) {
  test("detect identifies " + code + " bot text", () => {
    const result = L.detect(text);
    assert.equal(result.code, code);
    assert.equal(result.name, L.LANGUAGES[code]);
    assert.ok(result.confidence > 0.5 && result.confidence <= 0.99, "confidence " + result.confidence);
    assert.equal(result.mixed, false);
  });
}

test("detect reads short greetings from function words and diacritics", () => {
  assert.equal(L.detect("Hola, ¿cómo estás?").code, "es");
  assert.equal(L.detect("Hello, how are you?").code, "en");
  assert.equal(L.detect("Bonjour, comment ça va ?").code, "fr");
  assert.equal(L.detect("Olá, tudo bem com você?").code, "pt");
  assert.equal(L.detect("Привет, как дела сегодня?").code, "ru");
  assert.equal(L.detect("Привіт, як справи сьогодні?").code, "uk");
});

test("detect ignores markdown, emoji, URLs, numbers and bare names", () => {
  for (const text of [
    "",
    "   ",
    "12345 !!! ???",
    "**Welcome!** 😀 https://example.com 12345",
    "Bangchan",
    "Иван",
    "A1 B2 C3",
    null,
    undefined,
    42,
  ]) {
    const result = L.detect(text);
    assert.equal(result.code, "und", String(text));
    assert.equal(result.confidence, 0);
  }
});

test("detect needs real letters and more than one stopword in a short sample", () => {
  assert.equal(L.detect("Al").code, "und");
  assert.equal(L.detect("Al, Bo and Cy.").code, "und");
  assert.equal(L.detect("I love you.").code, "en");
});

test("detectCard reads the card fields and stays quiet on an empty card", () => {
  const empty = L.detectCard({});
  assert.equal(empty.code, "und");
  assert.equal(empty.mixed, false);

  const english = L.detectCard({
    fields: {
      description: "A retired knight who runs a small bakery in a quiet harbour town.",
      personality: "Patient, dry-humoured and protective of the people he trusts.",
      scenario: "You walk into the bakery just before closing time on a rainy evening.",
      greeting: "The bell above the door rings. *He looks up from the counter.* We're about to close, but I can spare one cup of tea.",
    },
  });
  assert.equal(english.code, "en");
  assert.equal(english.mixed, false);
  assert.equal(english.fieldLanguages.description, "en");
  assert.equal(english.fieldLanguages.greeting, "en");
  assert.equal(english.note, undefined);
});

test("detectCard marks a card whose fields disagree as mixed", () => {
  const card = L.detectCard({
    fields: {
      description: "A caring husband who always listens and tries to make you smile every single day.",
      personality: "Kind, patient and fiercely loyal to the people he loves.",
      scenario: "The two of you share a quiet apartment in the middle of the city.",
      greeting: "Hola, amor, ¿cómo estás hoy? Te extrañé mucho mientras estabas fuera de casa.",
      altGreetings: [],
      exampleDialogue: "",
    },
  });
  assert.equal(card.fieldLanguages.description, "en");
  assert.equal(card.fieldLanguages.greeting, "es");
  assert.equal(card.mixed, true);
  assert.match(card.note, /^Mixed languages: /);
});

test("label gives a readable name and falls back to the code", () => {
  assert.equal(L.label("en"), "English");
  assert.equal(L.label("es"), "Spanish");
  assert.equal(L.label("ja"), "Japanese");
  assert.equal(L.label("xx"), "XX");
  assert.equal(L.label(""), "Unknown");
  assert.equal(L.label(null), "Unknown");
});

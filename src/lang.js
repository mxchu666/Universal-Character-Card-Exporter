// Language detection for a character card.
//
// The detector is deliberately dependency-free: a browser extension that asks
// for no build step cannot ship a statistical model, and it must not send a
// card to a translation service. This file combines two cheap, reliable
// signals:
//
//   1. Script. Kana, Hangul, Han, Cyrillic, Arabic, Devanagari, Thai, Hebrew
//      and Greek identify a family without reading a word.
//   2. Function words. In Latin and Cyrillic text, the small words that every
//      sentence repeats ("the", "de", "que", "и", "не") are a stronger signal
//      than character frequencies and survive names, markdown and emoji.
//
// The result is a language code, an English label and a confidence value. It is
// metadata for the panel and for the card JSON; it never changes the text.
(function () {
  "use strict";

  const NS = (window.JAIX = window.JAIX || {});

  const LANGUAGES = {
    en: "English",
    es: "Spanish",
    pt: "Portuguese",
    fr: "French",
    de: "German",
    it: "Italian",
    nl: "Dutch",
    pl: "Polish",
    tr: "Turkish",
    ru: "Russian",
    uk: "Ukrainian",
    ja: "Japanese",
    ko: "Korean",
    zh: "Chinese",
    ar: "Arabic",
    fa: "Persian",
    ur: "Urdu",
    hi: "Hindi",
    th: "Thai",
    vi: "Vietnamese",
    id: "Indonesian",
    sv: "Swedish",
    da: "Danish",
    no: "Norwegian",
    fi: "Finnish",
    cs: "Czech",
    ro: "Romanian",
    hu: "Hungarian",
    el: "Greek",
    he: "Hebrew",
    und: "Unknown",
  };

  // Function words, lower case and unaccented. Lists are intentionally made of
  // words a sentence repeats, not of topic vocabulary, so a card about a
  // spaceship and a card about a bakery score the same language.
  const LATIN = {
    en: "the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us hello hi hey thanks thank please yes welcome goodbye bye morning night".split(" "),
    es: "el la los las un una unos unas de del al a en y o que se su sus por para con sin sobre entre hasta desde cuando donde como que quien cual cuanto muy mas menos tambien siempre nunca ahora despues antes aqui alli esto eso esta este estos estas esos esas aquel aquella mi mis tu tus nuestro nuestra vuestro yo tu el ella nosotros vosotros ellos ellas me te nos os le les lo es son esta estan estoy estas estamos eres soy fue era ser tener tiene tienes tengo hay pero porque si no hola gracias favor buenos buenas dias noches adios claro saludos".split(" "),
    pt: "o a os as um uma uns umas de do da dos das em no na nos nas por pelo pela para com sem sobre entre ate desde quando onde como que quem qual se nao sim mais menos muito muita muitos muitas tambem sempre nunca agora depois antes aqui ali este esta estes estas esse essa esses essas aquele aquela meu minha meus minhas teu tua seu sua nosso nossa eu tu ele ela nos vos eles elas me te se nos lhe lhes e sao foi era ser estar esta estao estou tem tem ter ha haver posso pode voce voces ola obrigado obrigada bom boa dia noite tchau favor".split(" "),
    fr: "le la les un une des du de dans en sur sous avec sans pour par entre vers chez depuis jusqu pendant apres avant comme que qui quoi dont ou quand pourquoi comment est sont etait etaient etre avoir ai as a avons avez ont je tu il elle on nous vous ils elles me te se lui leur mon ma mes ton ta tes son sa ses notre nos votre vos ce cet cette ces ne pas plus moins tres toujours jamais maintenant ici la aussi mais ou et donc car si oui non bonjour salut merci bienvenue bonne bonsoir nuit ca".split(" "),
    it: "il lo la i gli le un uno una di del della dei degli delle a al alla ai agli alle da dal dalla dai dagli dalle in nel nella nei negli nelle con su sul sulla sui sugli sulle per tra fra come che chi cui quando dove perche e sono era erano essere avere ho hai ha abbiamo avete hanno io tu lui lei noi voi loro mi ti si ci vi lo la li le mio mia miei mie tuo tua tuoi tue suo sua suoi sue nostro nostra vostro vostra questo questa questi queste quello quella non piu meno molto sempre mai ora qui qua anche ma o e quindi se si ciao grazie prego buongiorno buonasera salve buonanotte".split(" "),
    de: "der die das den dem des ein eine einen einem einer eines und oder aber sondern doch nicht kein keine ist sind war waren sein haben hat habe hast hatte hatten ich du er sie es wir ihr mein meine meinen meinem meiner dein deine sein seine ihre unser unsere euer eure mit ohne fur von zu zum zur in im am an auf unter uber vor nach bei aus durch gegen um bis seit wahrend wegen trotz wie als wenn weil dass ob wo wann warum wer was hier dort jetzt immer nie mehr weniger sehr auch nur noch schon mal so ja nein hallo danke bitte guten tag morgen abend tschuss willkommen".split(" "),
    nl: "de het een en of maar niet geen is zijn was waren ben bent heeft hebben had ik jij je hij zij ze wij we jullie mijn jouw haar ons onze hun met zonder voor van naar in op onder over aan bij uit door tegen om tot sinds tijdens hoe als wanneer waarom wie wat waar hier daar nu altijd nooit meer minder heel ook alleen nog al zo ja nee hallo dank bedankt alsjeblieft goedemorgen goedemiddag goedenavond welkom".split(" "),
    pl: "i w nie na z do to ze sie jest sa byc bym bys byl byla bylo byli byly jestem jestes jestesmy jestescie mam masz ma mamy macie maja miec ja ty on ona my wy oni one mnie ciebie jego jej nas was ich moj moja moje moim twoj twoja twoje nasz nasza nasze wasz wasza wasze ten ta to te tamten tamta tamto ale lub oraz bo wiec gdy kiedy gdzie jak dlaczego kto co ktory ktora ktore bardzo tylko jeszcze juz zawsze nigdy teraz tutaj tam tak przy przez dla bez pod nad miedzy bede bedziesz bedzie bedziemy bedziecie beda mozemy mozecie moga moge mozesz moze chce chcesz chcemy chca wszystko wszyscy wszystkie wszystkim nic nikt poniewaz chociaz jednak zatem takze tez potem przed po podczas oprocz wedlug wobec dzieki czesc dziekuje prosze dobry dzien dobranoc witaj".split(" "),
    tr: "ve bir bu su o ben sen biz siz onlar da de ile icin gibi ama fakat veya ve ya cok daha az en her hic bir sey sey var yok olan olarak diye mi mu mi miyim misin degil ne nasil neden nerede zaman simdi sonra once burada orada benim senin onun bizim sizin onlarin merhaba tesekkur lutfen gunaydin aksamlar iyi geceler hos".split(" "),
    id: "yang dan di ke dari untuk dengan pada ini itu adalah ada tidak bukan saya aku kamu anda dia kami kita mereka nya juga akan sudah telah sedang masih bisa dapat harus mau ingin karena kalau jika ketika saat setelah sebelum sekarang nanti di sini sana apa siapa mengapa bagaimana berapa banyak semua setiap atau tetapi namun halo terima kasih selamat pagi malam maaf".split(" "),
    vi: "va cua la co khong mot nhung nhung toi ban anh chi em chung ta ho minh no ho da se dang bi cho voi tu trong ngoai tren duoi truoc sau khi nhu the nao vi sao gi ai nay do kia rat qua hon nua cung nhung ma vi nen neu thi de den tu ve chao cam on xin nhe".split(" "),
    sv: "och i att det som en ett pa ar av for med till den har de inte om var jag du han hon vi ni de mig dig sig oss er dem min mitt mina din ditt dina hans hennes deras var vara varit blir blev kan ska vill maste bara mycket mer mindre nu da har dar hur varfor vem vad nar hej tack snalla god morgon kvall valkommen".split(" "),
    da: "og i at det som en et pa er af for med til den har de ikke om var jeg du han hun vi I mig dig sig os jer dem min mit mine din dit dine hans hendes deres vor vores blev bliver kan skal vil ma bare meget mere mindre nu sa her der hvordan hvorfor hvem hvad nar hej tak venligst god morgen aften velkommen".split(" "),
    no: "og i at det som en et pa er av for med til den har de ikke om var jeg du han hun vi dere meg deg seg oss dem min mitt mine din ditt dine hans hennes deres var vart varer ble blir kan skal vil ma bare mye mer mindre na da her der hvordan hvorfor hvem hva nar hei tak vennligst god morgen kveld velkommen".split(" "),
    fi: "ja on ei se etta tama ne nuo mina sina han han me te he minun sinun hanen meidan teidan heidan mita kuka missa milloin miksi miten kuin mutta tai jos koska etta kun nyt sitten viela jo vain aina koskaan paljon enemman vahemman hyvin hei kiitos ole hyva huomenta iltaa tervetuloa".split(" "),
    cs: "a v na se je jsou byl byla bylo byli byt mam mas ma mame mate maji mit ja ty on ona my vy oni me te ho ji nas vas je muj moje tvuj tvoje jeho jeji nas nase vas vase ten ta to ty tamten ale nebo protoze kdyz kde jak proc kdo co ktery ktera ktere velmi jen jeste uz vzdy nikdy ted tady tam tak ne ahoj diky prosim dobry den vecer".split(" "),
    ro: "si in la de cu pe un o una niste sa este sunt era erau fi avea am ai are avem aveti au eu tu el ea noi voi ei ele ma te se ne va le il ei meu mea mei mele tau ta tai tale sau ei noastre vostru voastra acest aceasta acesti aceste acel acea nu mai putin mult foarte mereu niciodata acum aici acolo asa dar sau si pentru ca daca cand unde cum de ce cine ce care buna salut multumesc rog ziua seara bun venit".split(" "),
    hu: "a az egy es vagy de hanem nem sem van vannak volt voltak lesz lenni nekem neked neki nekunk nektek nekik en te o mi ti ok engem teged ot minket titeket oket ez az ezek azok itt ott most mindig soha tobb kevesebb nagyon csak meg mar akkor amikor ahol hogy miert ki mi melyik mert ha szia koszonom kerem jo napot estet".split(" "),
  };

  const CYRILLIC = {
    ru: "и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него до вас нибудь опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее сейчас были куда зачем сказать всех никогда сегодня можно при наконец два об другой хоть после над больше тот через эти нас про всего них какая много разве три эту моя впрочем хорошо свою этой перед иногда лучше чуть том нельзя такой им более всегда конечно всю между".split(" "),
    uk: "і в у не що він вона на я з із як а то всі вона так його але да ти до же ви за б по тільки її мені було ось від мене ще ні про з йому тепер коли навіть ну раптом чи якщо вже або ні бути був нього до вас опять вже вам адже там потім себе нічого їй може вони тут де є треба ній для ми тебе їх чим була сам щоб без ніби чого раз теж собі під буде ж тоді хто цей того тому цього який зовсім ним тут цьому один майже мій тим щоб неї зараз були куди навіщо сказати всіх ніколи сьогодні можна при нарешті два про інший хоч після над більше той через ці нас про всього них яка багато хіба три цю моя до речі добре свою цієї перед іноді краще трохи тому не можна такий їм більш завжди звичайно всю між".split(" "),
  };

  const LATIN_STOPWORDS = new Map();
  const CYRILLIC_STOPWORDS = new Map();
  const WORD_WEIGHT = new Map();

  function buildIndex(source, target) {
    for (const code of Object.keys(source)) {
      const set = new Set(source[code]);
      target.set(code, set);
      for (const word of set) WORD_WEIGHT.set(word, (WORD_WEIGHT.get(word) || 0) + 1);
    }
    for (const [word, count] of WORD_WEIGHT) WORD_WEIGHT.set(word, 1 / (1 + count));
  }

  buildIndex(LATIN, LATIN_STOPWORDS);
  buildIndex(CYRILLIC, CYRILLIC_STOPWORDS);

  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const s = (v) => (typeof v === "string" ? v : "");

  function clean(text) {
    return s(text)
      .replace(/\{\{[^}]*\}\}/g, " ")
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/[*_#>`~|]/g, " ");
  }

  // Count scripts before stripping anything: a kana character is the strongest
  // Japanese signal, and a single Ukrainian letter is stronger than any word.
  function scriptCounts(text) {
    const counts = {
      latin: 0,
      cyrillic: 0,
      han: 0,
      kana: 0,
      hangul: 0,
      arabic: 0,
      devanagari: 0,
      thai: 0,
      hebrew: 0,
      greek: 0,
    };
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (
        (cp >= 0x41 && cp <= 0x5a) ||
        (cp >= 0x61 && cp <= 0x7a) ||
        (cp >= 0xc0 && cp <= 0x24f) ||
        (cp >= 0x1e00 && cp <= 0x1eff)
      ) {
        counts.latin++;
      } else if (cp >= 0x400 && cp <= 0x4ff) {
        counts.cyrillic++;
      } else if (cp >= 0x4e00 && cp <= 0x9fff) {
        counts.han++;
      } else if ((cp >= 0x3040 && cp <= 0x30ff) || (cp >= 0x31f0 && cp <= 0x31ff)) {
        counts.kana++;
      } else if (cp >= 0xac00 && cp <= 0xd7af) {
        counts.hangul++;
      } else if (cp >= 0x600 && cp <= 0x6ff) {
        counts.arabic++;
      } else if (cp >= 0x900 && cp <= 0x97f) {
        counts.devanagari++;
      } else if (cp >= 0xe00 && cp <= 0xe7f) {
        counts.thai++;
      } else if (cp >= 0x590 && cp <= 0x5ff) {
        counts.hebrew++;
      } else if (cp >= 0x370 && cp <= 0x3ff) {
        counts.greek++;
      }
    }
    return counts;
  }

  function letters(text) {
    return (s(text).match(/\p{L}/gu) || []).length;
  }

  function latinTokens(text) {
    return clean(text)
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .match(/[a-z]+/g) || [];
  }

  function cyrillicTokens(text) {
    return clean(text)
      .toLowerCase()
      .replace(/[^а-яіїєґё]/gi, " ")
      .split(/\s+/)
      .filter(Boolean);
  }

  function scoreTokens(tokens, stopwords) {
    const unique = new Set(tokens);
    let score = 0;
    let hits = 0;
    for (const token of unique) {
      if (!stopwords.has(token)) continue;
      score += WORD_WEIGHT.get(token) || 0.5;
      hits++;
    }
    return { score, hits, unique: unique.size };
  }

  // A few letters are worth more than a hundred words. `ñ` and `¿` are Spanish
  // even in a one-line greeting; `ß` is German; `ř` is Czech.
  function diacriticBonus(text, code) {
    const marks = {
      es: /[ñ¿¡]/gi,
      pt: /[ãõ]/gi,
      fr: /[œ«»]/gi,
      de: /[ß]/gi,
      pl: /[ąćęłńśźż]/gi,
      tr: /[ğış]/gi,
      vi: /[đơư]/gi,
      ro: /[ășț]/gi,
      cs: /[řěů]/gi,
      hu: /[őű]/gi,
      sv: /[å]/gi,
      da: /[æø]/gi,
      no: /[æø]/gi,
    };
    const re = marks[code];
    return re ? (s(text).match(re) || []).length * 2 : 0;
  }

  function pickLatin(text) {
    const tokens = latinTokens(text);
    if (!tokens.length) return null;
    const ranked = [];
    for (const code of LATIN_STOPWORDS.keys()) {
      const result = scoreTokens(tokens, LATIN_STOPWORDS.get(code));
      const score = result.score + diacriticBonus(text, code);
      ranked.push({ code, score, hits: result.hits, unique: result.unique });
    }
    ranked.sort((a, b) => b.score - a.score);
    const top = ranked[0];
    const second = ranked[1] || { score: 0, hits: 0 };
    if (top.score <= 0.2) return null;
    // One common word is not enough evidence in a three-word sample: stray
    // stopwords and names would otherwise decide the language.
    if (top.hits < 2 && tokens.length < 8) return null;
    const margin = (top.score - second.score) / Math.max(0.001, top.score);
    const lengthBoost = clamp(top.unique / 28, 0, 1);
    const confidence = clamp(0.34 + 0.46 * margin + 0.2 * lengthBoost, 0.34, 0.99);
    return {
      code: top.code,
      name: LANGUAGES[top.code],
      confidence,
      mixed: second.hits >= 2 && top.hits >= 2 && margin < 0.3,
      scores: ranked.slice(0, 3).map((entry) => ({
        code: entry.code,
        name: LANGUAGES[entry.code],
        score: Math.round(entry.score * 100) / 100,
      })),
      script: "latin",
    };
  }

  function pickCyrillic(text) {
    const tokens = cyrillicTokens(text);
    if (!tokens.length) return null;
    const lower = s(text).toLowerCase();
    const ukMark = /[іїєґ]/.test(lower);
    const ranked = [];
    for (const code of CYRILLIC_STOPWORDS.keys()) {
      const result = scoreTokens(tokens, CYRILLIC_STOPWORDS.get(code));
      let score = result.score;
      if (code === "uk" && ukMark) score += 3;
      if (code === "ru" && /[ыэёъ]/.test(lower)) score += 1.5;
      ranked.push({ code, score, hits: result.hits });
    }
    ranked.sort((a, b) => b.score - a.score);
    const top = ranked[0];
    const second = ranked[1] || { score: 0, hits: 0 };
    if (top.score <= 0.2 && !ukMark) return null;
    if (top.hits < 2 && tokens.length < 8 && !ukMark) return null;
    const margin = (top.score - second.score) / Math.max(0.001, top.score);
    const confidence = clamp(0.4 + 0.5 * margin + (ukMark ? 0.15 : 0), 0.4, 0.99);
    return {
      code: top.code,
      name: LANGUAGES[top.code],
      confidence,
      mixed: false,
      scores: ranked.map((entry) => ({
        code: entry.code,
        name: LANGUAGES[entry.code],
        score: Math.round(entry.score * 100) / 100,
      })),
      script: "cyrillic",
    };
  }

  function detect(text) {
    const source = clean(text);
    if (letters(source) < 3) {
      return { code: "und", name: LANGUAGES.und, confidence: 0, mixed: false, script: "none", scores: [] };
    }
    const counts = scriptCounts(source);

    if (counts.kana > 0 && counts.kana + counts.han > 0) {
      return { code: "ja", name: LANGUAGES.ja, confidence: 0.99, mixed: false, script: "japanese", scores: [] };
    }
    if (counts.hangul > 0) {
      return { code: "ko", name: LANGUAGES.ko, confidence: 0.99, mixed: false, script: "hangul", scores: [] };
    }
    if (counts.han > 0) {
      return { code: "zh", name: LANGUAGES.zh, confidence: counts.han > 4 ? 0.96 : 0.82, mixed: false, script: "han", scores: [] };
    }
    if (counts.arabic > 0) {
      const lower = source.toLowerCase();
      if (/[ٹڈڑںھے]/.test(lower)) {
        return { code: "ur", name: LANGUAGES.ur, confidence: 0.95, mixed: false, script: "arabic", scores: [] };
      }
      if (/[پچژگکی]/.test(lower)) {
        return { code: "fa", name: LANGUAGES.fa, confidence: 0.92, mixed: false, script: "arabic", scores: [] };
      }
      return { code: "ar", name: LANGUAGES.ar, confidence: 0.97, mixed: false, script: "arabic", scores: [] };
    }
    if (counts.devanagari > 0) {
      return { code: "hi", name: LANGUAGES.hi, confidence: 0.97, mixed: false, script: "devanagari", scores: [] };
    }
    if (counts.thai > 0) {
      return { code: "th", name: LANGUAGES.th, confidence: 0.99, mixed: false, script: "thai", scores: [] };
    }
    if (counts.hebrew > 0) {
      return { code: "he", name: LANGUAGES.he, confidence: 0.99, mixed: false, script: "hebrew", scores: [] };
    }
    if (counts.greek > 0) {
      return { code: "el", name: LANGUAGES.el, confidence: 0.99, mixed: false, script: "greek", scores: [] };
    }
    if (counts.cyrillic > 0) {
      const result = pickCyrillic(source);
      if (result) return result;
    }
    if (counts.latin > 0) {
      const result = pickLatin(source);
      if (result) return result;
    }
    return { code: "und", name: LANGUAGES.und, confidence: 0, mixed: false, script: "none", scores: [] };
  }

  function cardSample(card) {
    const fields = card && card.fields && typeof card.fields === "object" ? card.fields : {};
    const parts = [
      fields.description,
      fields.personality,
      fields.scenario,
      fields.greeting,
      Array.isArray(fields.altGreetings) ? fields.altGreetings.join("\n\n") : "",
      fields.exampleDialogue,
      card && card.creatorNotes,
    ];
    return parts.map(s).filter(Boolean).join("\n\n");
  }

  function detectCard(card) {
    const sample = cardSample(card);
    const result = detect(sample);
    if (result.code === "und") return result;

    const fields = card && card.fields && typeof card.fields === "object" ? card.fields : {};
    const fieldLanguages = {};
    for (const key of ["description", "personality", "scenario", "greeting", "exampleDialogue"]) {
      const text = s(fields[key]);
      if (letters(text) < 25) continue;
      const one = detect(text);
      if (one.code !== "und") fieldLanguages[key] = one.code;
    }
    const distinct = [...new Set(Object.values(fieldLanguages))];
    const mixed = result.mixed || distinct.length > 1;
    const names = [...new Set([result.code, ...distinct])].map((code) => LANGUAGES[code] || code);
    return {
      ...result,
      mixed,
      fieldLanguages,
      note:
        mixed && names.length > 1
          ? "Mixed languages: " + names.join(", ") + "."
          : undefined,
    };
  }

  function label(code) {
    return LANGUAGES[String(code || "").toLowerCase()] || String(code || "").toUpperCase() || LANGUAGES.und;
  }

  NS.lang = {
    detect,
    detectCard,
    label,
    LANGUAGES,
  };
})();

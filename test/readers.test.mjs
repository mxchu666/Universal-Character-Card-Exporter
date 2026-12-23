import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, "..", "src", name), "utf8");

// The two new readers share `harvest.js`, so the window stub has to exist before
// either module is evaluated.
const listener = { handler: null };
const win = {
  addEventListener: (name, handler) => {
    if (name === "jaix:payload") listener.handler = handler;
  },
};
new Function("window", read("harvest.js"))(win);
new Function("window", read("cai.js"))(win);
new Function("window", read("crushon.js"))(win);

const H = win.JAIX.harvest;
const C = win.JAIX.scraper;

// The same window object is shared by both modules, so the second evaluation
// overwrote `NS.scraper`. Re-run the Character.ai file last to read its exports.
new Function("window", read("cai.js"))(win);
const CAI = win.JAIX.scraper;

test("harvest scores the inner record over the wrapper it sits in", () => {
  const payload = {
    status: "OK",
    character: {
      external_id: "abc123",
      name: "Mira",
      title: "Lighthouse keeper",
      description: "Keeps the light.",
      greeting: "You're late.",
      definition: "{{char}}: You're late.",
      avatar_file_name: "abc.png",
    },
  };
  const found = H.bestCharacter([payload], ["name", "title", "description", "greeting", "definition", "external_id"]);
  assert.equal(found.name, "Mira");
  assert.equal(found.definition, "{{char}}: You're late.");
});

test("harvest ignores wrappers that only carry a name", () => {
  const found = H.bestCharacter([{ name: "Index" }], ["name", "description", "greeting"]);
  assert.equal(found, null);
});

test("harvest parses JSON embedded as an escaped string", () => {
  const inner = JSON.stringify({ name: "Nia", description: "Diver.", greeting: "Hi.", personality: "Calm." });
  const found = H.bestCharacter([{ data: inner }], ["name", "description", "greeting", "personality"]);
  assert.equal(found.name, "Nia");
});

test("normalizeCharacter maps a Character.ai record onto the card shape", () => {
  const card = CAI.normalizeCharacter({
    external_id: "wVIz9V",
    name: "Mira",
    title: "Lighthouse keeper",
    description: "Keeps the light.",
    greeting: "You're late.",
    definition: "{{char}}: You're late.",
    avatar_file_name: "abc.png",
    user__username: "taquanta",
  });

  assert.equal(card.name, "Mira");
  assert.equal(card.creator, "taquanta");
  assert.equal(card.avatarUrl, "https://characterai.io/i/400/static/avatars/abc.png");
  assert.equal(card.fields.description, "Lighthouse keeper\n\nKeeps the light.");
  assert.equal(card.fields.greeting, "You're late.");
  assert.equal(card.fields.exampleDialogue, "{{char}}: You're late.");
  assert.equal(card.hint, undefined);
  assert.equal(card.sourceLabel, "Character.AI card");
});

test("normalizeCharacter explains a withheld Definition instead of leaving it bare", () => {
  const card = CAI.normalizeCharacter({ name: "Mira", description: "Keeps the light.", greeting: "Hi." });
  assert.equal(card.fields.exampleDialogue, "");
  assert.match(card.hint, /Definition Visibility/);
});

test("Character.ai URL forms both resolve the external id", () => {
  const original = globalThis.location;
  globalThis.location = { pathname: "/character/wVIz9VnSUleUy0Uk", search: "" };
  try {
    assert.equal(CAI.currentCharacterId(), "wVIz9VnSUleUy0Uk");
  } finally {
    globalThis.location = original;
  }
});

test("Character.ai tries the owned-character endpoint before the public one", async () => {
  const calls = [];
  const realFetch = globalThis.fetch;
  const hadChrome = Object.hasOwn(globalThis, "chrome");
  const oldChrome = globalThis.chrome;
  globalThis.chrome = undefined;
  H.tokenHeader = () => "Token abc";
  H.token = () => "abc";
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: init && init.body });
    if (/get_character$/.test(String(url))) {
      return new Response(JSON.stringify({ character: [] }), { status: 200 });
    }
    return new Response(
      JSON.stringify({ character: { name: "Mira", external_id: "x", description: "Keeps the light." } }),
      { status: 200 },
    );
  };
  try {
    const out = await CAI.fetchCharacter("x");
    assert.equal(out.character.name, "Mira");
    assert.ok(calls[0].url.endsWith("/get_character"));
    assert.ok(calls[1].url.endsWith("/get_character_info"));
    assert.equal(JSON.parse(calls[0].body).external_id, "x");
    assert.equal(JSON.parse(calls[1].body).lang, "en");
  } finally {
    globalThis.fetch = realFetch;
    if (hadChrome) globalThis.chrome = oldChrome;
    else delete globalThis.chrome;
  }
});

test("Character.ai exposes its language table and sends the chosen lang", async () => {
  const values = CAI.localeOptions.map((option) => option.value);
  assert.equal(CAI.defaultLocale, "en");
  assert.ok(values.includes("en") && values.includes("es") && values.includes("ja") && values.includes("tw"));
  assert.equal(new Set(values).size, values.length);
  assert.equal(CAI.localeFor({ locale: "es" }), "es");
  assert.equal(CAI.localeFor({ locale: "not-a-locale" }), "en");

  const calls = [];
  const realFetch = globalThis.fetch;
  const hadChrome = Object.hasOwn(globalThis, "chrome");
  const oldChrome = globalThis.chrome;
  globalThis.chrome = undefined;
  H.tokenHeader = () => "Token abc";
  H.token = () => "abc";
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: init && init.body });
    if (/get_character$/.test(String(url))) {
      return new Response(JSON.stringify({ character: [] }), { status: 200 });
    }
    return new Response(
      JSON.stringify({ character: { name: "Mira", external_id: "x", description: "Mantiene la luz." } }),
      { status: 200 },
    );
  };
  try {
    const out = await CAI.fetchCharacter("x", "es");
    assert.equal(out.character.name, "Mira");
    const neo = calls.find((call) => /get_character_info$/.test(call.url));
    assert.equal(JSON.parse(neo.body).lang, "es");
    const card = await CAI.scanCharacter({ id: "x", locale: "ja" });
    assert.equal(card.name, "Mira");
    const scanNeo = calls[calls.length - 1];
    assert.equal(JSON.parse(scanNeo.body).lang, "ja");
  } finally {
    globalThis.fetch = realFetch;
    if (hadChrome) globalThis.chrome = oldChrome;
    else delete globalThis.chrome;
  }
});

test("every reader declares the Character text contract", () => {
  const files = [
    "scraper.js",
    "emochi.js",
    "polybuzz.js",
    "cai.js",
    "crushon.js",
    "saucepan.js",
    "chub.js",
    "wyvern.js",
  ];
  for (const file of files) {
    const fake = { addEventListener() {} };
    new Function("window", read(file))(fake);
    const scraper = fake.JAIX && fake.JAIX.scraper;
    assert.ok(scraper, file + " did not register a reader");
    assert.ok(Array.isArray(scraper.localeOptions) && scraper.localeOptions.length, file + " has no localeOptions");
    const values = scraper.localeOptions.map((option) => option.value);
    assert.equal(new Set(values).size, values.length, file + " repeats a locale value");
    for (const option of scraper.localeOptions) {
      assert.ok(option.value && option.label, file + " has an incomplete option");
    }
    assert.ok(values.includes(scraper.defaultLocale), file + " defaultLocale is not an option");
  }
  const fixed = [
    "scraper.js",
    "crushon.js",
    "saucepan.js",
    "chub.js",
    "wyvern.js",
  ];
  for (const file of fixed) {
    const fake = { addEventListener() {} };
    new Function("window", read(file))(fake);
    assert.deepEqual(fake.JAIX.scraper.localeOptions, [{ value: "source", label: "Original text" }]);
    assert.equal(fake.JAIX.scraper.defaultLocale, "source");
  }
});

test("Crushon keeps every card field a page payload can carry", () => {
  new Function("window", read("crushon.js"))(win);
  const R = win.JAIX.scraper;
  const card = R.normalizeCharacter({
    id: "c1",
    name: "Vale",
    creatorName: "mxchu666",
    description: "Night shift.",
    personality: "Dry, watchful.",
    scenario: "A closed diner.",
    firstMessage: "Still open?",
    exampleDialogue: [{ user: "Hola.", ai: "Siéntate." }],
    avatar: "/img/vale.png",
    tags: [{ name: "Drama" }, "Slow burn"],
  });

  assert.equal(card.name, "Vale");
  assert.equal(card.creator, "mxchu666");
  assert.equal(card.avatarUrl, "https://crushon.ai/img/vale.png");
  assert.equal(card.fields.description, "Night shift.");
  assert.equal(card.fields.personality, "Dry, watchful.");
  assert.equal(card.fields.scenario, "A closed diner.");
  assert.equal(card.fields.greeting, "Still open?");
  assert.equal(card.fields.exampleDialogue, "{{user}}: Hola.\n\n{{char}}: Siéntate.");
  assert.deepEqual(card.tags, ["Drama", "Slow burn"]);
  assert.equal(card.hint, undefined);
});

test("Crushon reads the alternate spellings a release can ship", () => {
  new Function("window", read("crushon.js"))(win);
  const R = win.JAIX.scraper;
  const card = R.normalizeCharacter({
    name: "Vale",
    intro: "Night shift.",
    first_mes: "Still open?",
    mes_example: "Layla: Still open?",
    avatarUrl: { url: "/img/vale.webp" },
  });
  assert.equal(card.fields.description, "Night shift.");
  assert.equal(card.fields.greeting, "Still open?");
  assert.equal(card.fields.exampleDialogue, "Layla: Still open?");
  assert.equal(card.avatarUrl, "https://crushon.ai/img/vale.webp");
});

test("the page event channel hands a payload to the reader", () => {
  listener.handler({ detail: JSON.stringify({ name: "Zed", description: "Pilot.", greeting: "Boarding." }) });
  const found = H.bestCharacter(H.roots(), ["name", "description", "greeting", "personality"]);
  assert.equal(found.name, "Zed");
});

test("the backlog left by the page-world script is drained at load", () => {
  // A fresh window so the earlier payloads do not mask the backlog entry.
  const fresh = { addEventListener: () => {}, __jaixPayloads: [JSON.stringify({ name: "Bex", description: "Cook.", greeting: "Sit." })] };
  new Function("window", read("harvest.js"))(fresh);
  const found = fresh.JAIX.harvest.bestCharacter(fresh.JAIX.harvest.roots(), ["name", "description", "greeting"]);
  assert.equal(found.name, "Bex");
});

test("embeddedObjects cuts a record out of a stream and survives braces in prose", () => {
  const text =
    'noise {"marker":1} before {"name":"Mira","description":"Keeps the {light} on.","greeting":"Late again.","external_id":"piNpVEtc"} after';
  const found = H.embeddedObjects(text, ["greeting", "external_id"], 4);
  assert.equal(found.length, 1);
  assert.equal(found[0].name, "Mira");
  assert.equal(found[0].description, "Keeps the {light} on.");
});

test("flightText joins the App Router stream and embeddedObjects recovers the record", () => {
  const record = { name: "Ito", title: "Night ferry", description: "Crosses at 3.", greeting: "Ticket?", external_id: "abc123" };
  const chunk = '3:["$","div",null,{"character":' + JSON.stringify(record) + "}]";
  const script = "self.__next_f.push([1," + JSON.stringify(chunk) + "])";
  const fake = {
    addEventListener: () => {},
    querySelectorAll: (selector) => (selector === "script" ? [{ textContent: script }] : []),
    getElementById: () => null,
  };
  new Function("window", "document", read("harvest.js"))(fake, fake);
  const joined = fake.JAIX.harvest.flightText();
  assert.match(joined, /Night ferry/);
  const found = fake.JAIX.harvest.embeddedObjects(joined, ["greeting", "external_id"], 4);
  assert.equal(found[0].name, "Ito");
});

test("tokenHeader keeps the scheme the page used", () => {
  const holder = { value: "Bearer abc.def.ghi" };
  const fake = {
    addEventListener: () => {},
    getElementById: () => null,
    querySelector: () => ({ getAttribute: () => holder.value }),
    querySelectorAll: () => [],
  };
  new Function("window", "document", read("harvest.js"))(fake, fake);
  const h = fake.JAIX.harvest;
  assert.equal(h.tokenHeader(), "Bearer abc.def.ghi");
  assert.equal(h.token(), "abc.def.ghi");
});

test("Character.ai chat export keeps the primary candidate and orders turns", () => {
  const turns = [
    {
      turn_key: { turn_id: "t3" },
      author: { is_human: true, name: "You" },
      create_time: "2026-11-16T12:03:00.000Z",
      primary_candidate_id: "c3",
      candidates: [{ candidate_id: "c3", text: "Third." }],
    },
    {
      turn_key: { turn_id: "t2" },
      author: { is_human: false, name: "Mira" },
      create_time: "2026-11-16T12:02:00.000Z",
      primary_candidate_id: "c2",
      candidates: [
        { candidate_id: "c1", text: "Not shown." },
        { candidate_id: "c2", text: "Second." },
      ],
    },
    {
      turn_key: { turn_id: "t1" },
      author: { is_human: false, name: "Mira" },
      create_time: "2026-11-16T12:01:00.000Z",
      primary_candidate_id: "c0",
      candidates: [{ candidate_id: "c0", text: "First." }],
    },
  ];
  const messages = CAI.simplifyTurns(turns);
  assert.deepEqual(messages.map((message) => message.mes), ["First.", "Second.", "Third."]);
  assert.deepEqual(messages.map((message) => message.is_user), [false, false, true]);
  assert.equal(messages[1].turn_id, "t2");
});

test("Character.ai chatFiles writes JSONL, JSON, Markdown and example dialogue", () => {
  const messages = CAI.simplifyTurns([
    {
      turn_key: { turn_id: "t1" },
      author: { is_human: false, name: "Mira" },
      create_time: "2026-11-16T12:01:00.000Z",
      primary_candidate_id: "c1",
      candidates: [{ candidate_id: "c1", text: "You're late." }],
    },
  ]);
  const files = CAI.chatFiles("chat-1", "Mira", messages);
  assert.deepEqual(files.map((file) => file.name), [
    "mira.chat.jsonl",
    "mira.chat.json",
    "mira.chat.md",
    "mira.chat.txt",
    "mira.chat.ooba.json",
  ]);
  const lines = files[0].data.split("\n");
  const header = JSON.parse(lines[0]);
  assert.equal(header.user_name, "You");
  assert.equal(header.character_name, "Mira");
  const line = JSON.parse(lines[1]);
  assert.equal(line.name, "Mira");
  assert.equal(line.is_user, false);
  assert.equal(line.is_name, true);
  assert.equal(line.mes, "You're late.");
  assert.match(files[3].data, /\{\{char\}\}: You're late\./);
  const ooba = JSON.parse(files[4].data);
  assert.deepEqual(ooba.internal, []);
});

test("Character.ai chat export writes Oobabooga pairs from the first user turn", () => {
  const messages = CAI.simplifyTurns([
    {
      turn_key: { turn_id: "t3" },
      author: { is_human: false, name: "Mira" },
      create_time: "2026-11-16T12:03:00.000Z",
      primary_candidate_id: "c3",
      candidates: [{ candidate_id: "c3", text: "Sit." }],
    },
    {
      turn_key: { turn_id: "t2" },
      author: { is_human: true, name: "You" },
      create_time: "2026-11-16T12:02:00.000Z",
      primary_candidate_id: "c2",
      candidates: [{ candidate_id: "c2", text: "Sorry." }],
    },
    {
      turn_key: { turn_id: "t1" },
      author: { is_human: false, name: "Mira" },
      create_time: "2026-11-16T12:01:00.000Z",
      primary_candidate_id: "c1",
      candidates: [{ candidate_id: "c1", text: "You're late." }],
    },
  ]);
  const files = CAI.chatFiles("chat-2", "Mira", messages);
  const ooba = JSON.parse(files[4].data);
  assert.deepEqual(ooba.internal, [["Sorry.", "Sit."]]);
  assert.deepEqual(ooba.data, [["Sorry.", "Sit."]]);
});

test("Character.ai chat URL resolves the chat id", () => {
  const old = globalThis.location;
  globalThis.location = { pathname: "/chat/abc123xyz", search: "?char=wVIz9V" };
  try {
    assert.equal(CAI.currentChatId(), "abc123xyz");
  } finally {
    if (old === undefined) delete globalThis.location;
    else globalThis.location = old;
  }
});

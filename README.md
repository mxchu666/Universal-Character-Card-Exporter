# Universal Character Card Exporter

**English** · [Español](README.es.md) · [日本語](README.ja.md) · [Italiano](README.it.md) · [Deutsch](README.de.md) · [Русский](README.ru.md)

A browser extension that reads a character from **JanitorAI**, **Emochi**, **Polybuzz**, **Character.ai**, **Crushon.ai**, **Saucepan.ai**, **Chub.ai**, **Venus.chub.ai** or **WyvernChat** and saves it as a portable character card, so you can back it up or move it to another frontend. No account, no build step, no server. It runs in your own browser, on your own session.

**New in 0.14.0:** the **Character text** picker now appears on every supported site, not just Polybuzz. Emochi asks its server for any of the 35 locales its own client sends (`x-flow-language`) and prefers the localized greeting the API returns; Character.ai sends the chosen interface language to `get_character_info`; Polybuzz keeps English / Page language; and the five single-version sites (JanitorAI, Crushon.ai, Saucepan.ai, Chub.ai, WyvernChat) show the field as **Original text**, explaining that the site publishes one version and the reader exports it unchanged. Detail in the [changelog](CHANGELOG.md) and in the [devlog](#devlog).

> Free and open source. If you find it useful and want to support the original work, check out [inkwell.rip](https://inkwell.rip). That is what keeps tools like this coming.

---

## Credit where it is due

This project is a **fork** of **[Character Card Extractor / JAI Card Extractor](https://github.com/erpocalypse/jai-card-extractor)** by **[erpocalypse](https://github.com/erpocalypse)**. The original extension, the JanitorAI reader, the panel, the exporter pipeline and the card format work all come from there.

**If you use, fork, redistribute or build on this, you must credit the original creator and link back to [github.com/erpocalypse/jai-card-extractor](https://github.com/erpocalypse/jai-card-extractor).** That is a condition of this fork, not a request.

This fork is maintained by **[mxchu666](https://github.com/mxchu666)**. It adds Emochi and Polybuzz support, the multi-site card pipeline, and the documentation you are reading.

**The Character.ai chat export follows [CAI Tools](https://github.com/irsat000/CAI-Tools)** by **[İrşat (irsat000)](https://github.com/irsat000)**, the extension that established the practical shape of Character.ai chat saving. CAI Tools was used as a feature and endpoint reference; no code was copied. Its replacement chat page, background/font/memory managers, library and character search are deliberately not part of an exporter, so they are not reproduced here.

**How this fork was made.** The code was written with **OpenCode** running **DeepSeek v4.1-flash:free**. Every prompt I supplied to the agent was written in Spanish and I translated all of them into English myself, by hand, before feeding them in. The findings, the probes and the API notes in the developer section are the result of that work, verified against the live sites.

---

## What it exports

| Format | File | Read by |
|---|---|---|
| SillyTavern character card | `.card.json` | SillyTavern, Tavo, Agnai, RisuAI, Inkwell, Chub — V2/V3 readers read `data`, older importers read the flat V1 fields in the same file |
| Character card as PNG | `.png` | SillyTavern, Tavo, Chub, RisuAI, Agnai. The only container that carries the portrait *and* the card in one file |
| Lorebook / World Info | `.lorebook.json` | SillyTavern, Tavo |
| Character.ai chat | `.chat.jsonl`, `.chat.json`, `.chat.md`, `.chat.txt`, `.chat.ooba.json` | SillyTavern (JSONL), text-generation-webui (Ooba), any text reader (Markdown and example dialogue) |
| JanitorAI JSON | `.jai.json` | Closest to the original record |
| Plain text | `.txt` | Anything that reads text — the only route into platforms with no card importer (Character.ai, Crushon, Polybuzz, Emochi) |

The chat files are offered only on a Character.ai chat page, because that is the only site whose chat log this extension reads. **Save chat** downloads all five at once; you do not have to pick a format on the page.

When the target accepts a card at all, send the PNG. A JSON card has no image field in any spec version; a PNG does.

Everything happens locally. Nothing is uploaded, there is no analytics, and no outside code is loaded.

---

## How the tool actually works

The extension is four small pieces with one job each, and a single rule that holds the whole thing together: **every site reader produces the same card object**.

```
site page
   │
   ├─ src/scraper.js    reads JanitorAI
   ├─ src/emochi.js     reads Emochi (character pages and the Lab)
   ├─ src/polybuzz.js   reads Polybuzz
   ├─ src/cai.js        reads Character.ai + exports chats
   ├─ src/crushon.js    reads Crushon.ai
   ├─ src/saucepan.js   reads Saucepan.ai
   ├─ src/chub.js       reads Chub.ai + Venus.chub.ai
   ├─ src/wyvern.js     reads WyvernChat
   │       ▲
   │       └─ src/intercept.js + src/harvest.js
   │          (sites that only hand the record to their own client)
           │
           ▼
     one card object
     { name, creator, avatarUrl, gender, tags,
       fields: { description, personality, scenario,
                 greeting, altGreetings, exampleDialogue },
       creatorNotes, systemPrompt, postHistoryInstructions,
       extensions, lorebooks[], scriptRefs[],
       language: { code, name, confidence, mixed } }
           │
           ├─ src/lang.js       ──▶ detection (script + function words)
           ├─ src/exporters.js  ──▶ .card.json / .png / .lorebook.json / .jai.json / .txt
           └─ src/panel.js      ──▶ the on-page UI: block list, checkboxes, export row
```

1. **Read.** The reader for the site you are on gathers the character. Each one does it differently, because each site exposes a different surface: JanitorAI has an internal JSON API plus a hydration store in the page, Emochi has a Next.js backend with a compiled prompt string, Polybuzz has a server-rendered Nuxt payload plus a REST API, Chub and Wyvern publish Tavern-shaped records from their own APIs, and Character.ai and Crushon.ai only hand the record to their own page — so for those two the extension sniffs what the page already fetched instead of asking for it.
2. **Normalise.** The raw record is flattened into the card object above. This is where field names from the other site get translated: Polybuzz's `sceneBrief` becomes `description`, `speechText` becomes `greeting`, `templateIntro` becomes `scenario`. Nothing is invented. If a field is not published, it stays empty.
3. **Present.** The panel lists every block it found with a checkbox and a preview, so you can drop a jailbreak line or a system prompt that got bundled in. The count at the top (`x/y kept`) tells you exactly what will be written.
4. **Export.** `toBlocks()` turns the ticked blocks into the target format. The exporter is site-agnostic: it has never heard of Emochi or Polybuzz, it only knows the card object. That is why every site gets all five formats for free.
5. **Save.** A Blob is created and clicked through an `<a download>`. Nothing crosses the network.

There is one deliberate guard in `toBlocks()`: if a Personality block ends up character-for-character identical to the Description block, it is dropped silently. That situation is almost always a server echoing one field into another, not a creator writing the same paragraph twice.

### Language detection

Every scan now answers one more question: **what language is this card actually in?** The answer is read from the card's own text, never from the browser's UI locale, because those are not the same thing on a translated site.

- `src/lang.js` is dependency-free and runs entirely in the page. It first counts scripts (kana means Japanese, Hangul means Korean, Han means Chinese, Cyrillic separates Russian from Ukrainian by letters such as `і`, `ї`, `є`, `ґ`, and so on), then scores the small words every sentence repeats (`the`, `de`, `que`, `и`, `не`) with a little extra weight for language-specific letters such as `ñ`, `ß`, `ř` and `ő`.
- It reports a language code, an English name, a confidence value and a `mixed` flag. `detectCard()` also checks the description, personality, scenario, greeting and example dialogue separately, so an English description with a Spanish greeting is called mixed instead of silently averaged.
- The panel prints the result under the card head: `English 84%`, `Spanish 71% · mixed`, plus a sentence naming the fields that disagree when they do.
- The same object rides into the export as `extensions.jaix.language` in the V2/V3 JSON and in both PNG chunks. The JanitorAI JSON gets a `language` string, and the plain-text file gets a `Language:` line. A card with no detection exports exactly as before.

**The Character text picker is on every site, and it tells the truth about each one.** Every reader declares its language contract, so the **Character text** selector sits in the panel on all eight sites:

- **Polybuzz** — English (default) or Page language. The server translates the character by URL locale, so the picker chooses which copy to fetch; a picker change rescans at the same depth.
- **Emochi** — English (default), Page language, or any of the 35 locales Emochi's own client supports (Spanish, Japanese, Korean, Chinese Traditional, Portuguese, German, French, Arabic and the rest). The reader sends `x-flow-language` on every API call and prefers `displayWelcomeMessage` over `welcomeMessage`. Page language is resolved the way Emochi's own client resolves it: URL prefix first, then the `user_language` cookie, then the browser language. Anonymous inline reads that would be preflighted by the custom header fall back to a simple request and say so in the card note; the background worker sends the header normally.
- **Character.ai** — the same 29 languages Character.ai lists in its own site bundle (`en English`, `es Español`, `ja 日本語`, `tw 繁體中文`, `cn 中文`, `ua Українська` …), sent as `lang` on `get_character_info`. Default English, preserving the previous request. When the API is unavailable and the card comes from the page's harvested record, the note says the requested language version could not be requested.
- **JanitorAI, Crushon.ai, Saucepan.ai, Chub.ai/Venus.chub.ai, WyvernChat** — one creator-written version, no server-side language parameter in the API they expose. The picker shows **Original text** with a tooltip stating that the site publishes one version and the text is exported unchanged. Nothing is faked and nothing is translated locally.

The extension still reads the card's own language afterwards (`src/lang.js`), so the language row under the card always reports what the site actually returned — if a chosen language version was not available, the detected language and the note say so.

**Polybuzz is the site that needed this most.** Polybuzz does not store one canonical language per character: its server translates the creator's text into the language of the URL. `/en/character/chat/…` and `/es/character/chat/…` are different strings for the same bot, and a bare URL serves English. The old reader fell back to `/es/` whenever the URL had no locale prefix, which is why an English page could produce a Spanish card. The reader now treats English as the default, reads the current locale from the URL when you ask for it, and fetches the `/en/` variant when the page is in another language. The extension never translates anything itself; it asks Polybuzz for the variant you selected.

### Why a browser extension and not a website

Every site here gates at least part of its data behind a signed-in session. A web app would need your cookies; an extension can borrow the session the browser already has, without ever seeing your password. That is the entire reason the tool lives where it does.

---

## Installing it (about two minutes)

You do not need to know how to code. There is nothing to build or compile.

1. **Download this project.** Click the green **Code** button on the GitHub page, then **Download ZIP**. Unzip it somewhere permanent, like your Desktop.
2. **Open your browser's extensions page.** Chrome: type `chrome://extensions`. Edge: `edge://extensions`.
3. **Turn on Developer mode** (top-right switch).
4. Click **Load unpacked** and pick the folder that contains `manifest.json`.

> If you move or delete that folder, the extension stops working. Keep it somewhere permanent.

---

## Using it

### JanitorAI

1. Open a character on [janitorai.com](https://janitorai.com) while signed in.
2. Click **Extract card** in the bottom-right corner.
3. **Quick scan** reads the character. **Deep scan** also walks every lorebook attached to it — slower, more complete.
4. Untick anything you do not want. **Select all** / **Select none** are there for that.
5. Pick an export format.

If a character has more than one lorebook, a **Separate books** button appears after a deep scan, so a shared world book can be saved as its own reusable file.

### Emochi

1. Open a character on [emochi.com](https://emochi.com) (`emochi.com/character/...`).
2. Pick **Character text**: **English** (default), **Page language**, or one of Emochi's supported locales.
3. **Quick scan** reads the public payload: name, tagline/description, welcome message, tags, avatar, creator.
4. **Deep scan** additionally asks for the creator definition — personality, scenario, example conversations. That route answers only for characters on **your own account**; sign in first.

Emochi's server localizes the greeting (`displayWelcomeMessage`), and the API client on the site itself sends the interface locale as `x-flow-language` on every call. The reader sends the same header; the background worker is the reliable route for it, and a plain inline request that the API's CORS policy refuses has the header dropped with a note in the card.

Some Emochi characters genuinely have no personality or scenario text stored anywhere, because the site drives them from tags and generates the persona at chat time. That is a property of the character, not a failed read.

### Polybuzz

1. Open a character on [polybuzz.ai](https://polybuzz.ai) (`polybuzz.ai/es/character/chat/...`).
2. Click **Extract card** → **Quick scan**.
3. Pick **Character text**: **English** (the default) asks Polybuzz for the `/en/` copy; **Page language** keeps whatever locale the URL is in.
4. Export.

Polybuzz translates the creator's text on the server, so the language of the URL is the language of the text. The old reader defaulted to `/es/` when a URL had no locale prefix, which produced Spanish cards from English pages. The reader now fetches the English variant unless you choose otherwise, and the panel names the language it actually read. It does not translate anything locally; it asks Polybuzz for the variant.

A Polybuzz card comes out with what the site publishes:

| Card field | Polybuzz source |
|---|---|
| Description | `sceneBrief` — the short introduction |
| Greeting | `speechText` — the opening message |
| Scenario | `templateIntro` when the bot is template-based, otherwise the stage direction the creator wrote at the top of the greeting |
| Personality | the creator's own **Personalidad** tags (`Frío`, `Celoso`, `Tsundere`…), plus the dialogue style when published |
| Gender | `sceneGender`, carried as a `Gender: Male/Female/Non-binary` line in the description |
| Tags, avatar, name, creator | the scene record |

### Character.ai

1. Open a character on [character.ai](https://character.ai) while signed in (`character.ai/character/...`).
2. Let the page finish loading, then click **Extract card** → **Quick scan**.
3. Export.

| Card field | Character.ai source |
|---|---|
| Name, creator, avatar | the character record |
| Description | `title` (the tagline) followed by `description` (the About text) |
| Greeting | `greeting` |
| Example dialogue | `definition` — the creator's free-text definition, when it is public |

**About the Definition.** Character.ai hides a character's Definition behind a second creator switch called **Definition Visibility**, separate from Character Visibility. When it is off, the site does not send the text to anyone, so the example dialogue block comes out empty and the panel says so in a footnote. Every other field is there regardless.

The reader works by watching the page's own requests: a small script in the page's own world (`src/intercept.js`) copies the `Authorization` header into a hidden tag and re-broadcasts every JSON response as a DOM event, which the reader picks up. It never changes a request and never sends one of its own with your token.

When the page has not made the call yet — a cold load of a profile URL is rendered server-side, so there is no response to watch — the reader asks, in this order: the page's own context with the captured header and cookies, the same call through the extension's service worker with cookies, the payloads and the page's server-rendered flight data, then the character page fetched as HTML with the record cut out of the stream. The failure message names every endpoint, transport and status that was tried, so a bug report says which stage refused.

**Since 0.11.2** that trail says what each stage actually returned instead of `no answer`. A 200 counts as nothing unless it carried a character record, so the line now reads `200, no character in body (status,error)` or `200, html page instead of json` — the two shapes a Cloudflare interstitial and a moved endpoint produce. A dead extension context reads `runtime: extension reloaded - reload this tab`, which is the one failure that has nothing to do with Character.ai.

**Fixed in 0.9.1.** Two faults made this fail on a real page (`character.ai/character/piNpVEtc`): the reader rebuilt the auth scheme as `Token` after stripping whatever the page used, so a `Bearer` session was rejected; and the worker transport sent no cookies, so Cloudflare answered 403. The header is now carried through untouched and every transport carries cookies. Detail in the [changelog](CHANGELOG.md).

#### Save chat (the CAI Tools export path)

Open a chat (`character.ai/chat/...`), let it load, and click **Save chat**. The button is there only on a chat page. It downloads five files:

| File | What it is | Where it goes |
|---|---|---|
| `<name>.chat.jsonl` | Tavern chat: a metadata line first, then `{name, is_user, is_system, is_name, send_date, mes}` per message | SillyTavern → **Chat history** import |
| `<name>.chat.json` | The same conversation plus `chat_id`, character, source and export time | Archival, or your own scripts |
| `<name>.chat.md` | A readable transcript with one heading per speaker | Reading, sharing, printing |
| `<name>.chat.txt` | `<START>` followed by `{{user}}:` / `{{char}}:` lines | A card's example-dialogue block |
| `<name>.chat.ooba.json` | `{internal, visible, data, data_visible}` pairs, starting at the first user turn | text-generation-webui |

The turns endpoint returns newest first and pages with `meta.next_token`. The reader follows it to the end, takes the reply named by `primary_candidate_id` — the one that was actually on screen — and sorts oldest first. If a chat is long, the status line counts turns as it pages.

**What CAI Tools does that this does not.** CAI Tools also replaces the Character.ai chat UI, manages backgrounds, fonts, memory pins, avatars and a card/library/search system, and renders PDF chat logs with jsPDF. Those are either UI features or depend on bundled libraries, so they are outside an exporter that must stay dependency-free. The export-relevant half — character fields, greetings, avatar, chat download in transferable formats — is ported. Markdown prints to PDF from any browser if a PDF is what you need.

### Crushon.ai

1. Open a character on [crushon.ai](https://crushon.ai) (`crushon.ai/character/...`).
2. Let the page finish loading, then click **Extract card** → **Quick scan**.
3. Export.

Crushon is fully client-rendered, so the reader reads the record the page itself rendered rather than calling an API. Field aliases cover every spelling the site has shipped across releases: `firstMessage` / `first_mes` / `greeting`, `description` / `introduction` / `intro`, `avatar` / `avatarUrl` / `image`, `mes_example` / `exampleDialogue` / `dialogue`. If the page has not fetched the character yet, reload it and scan again.

**Note on field names.** Crushon's own importer maps a Tavern card inverted: card `personality` becomes Crushon's *Introduction*, card `description` becomes Crushon's *Personality*. The reader reports what Crushon publishes, in the field it belongs to on the card, so round-tripping through both tools lands the text back where it started.

### Saucepan.ai

1. Open a companion on [saucepan.ai](https://saucepan.ai) (`saucepan.ai/companion/...`), signed in if you want the definition and the lorebooks.
2. Let the page finish loading, then click **Extract card** → **Quick scan**. **Deep scan** adds the lorebooks.
3. Export.

| Card field | Saucepan.ai source |
|---|---|
| Name, creator, avatar | the companion record; the portrait resolves to `https://saucepan.ai/cdn/{image id}/card` |
| Description | the tagline (`short_description`), then Profile → **Description** |
| Personality | Core → **Information**, plus Advanced → **Advanced Prompt** and **Formatting Instructions** when the creator filled them in |
| Greeting | the first public entry of Messages → **Starting Messages** |
| Alternate greetings | every other public starting message |
| Example dialogue | Messages → **Example Dialogue** |
| Tags | the companion's tags plus its fandoms |
| Lorebooks | each attached lorebook, one entry per chapter |

**Proxies are a field, not a gate.** Saucepan labels each companion with a provider policy — *custom and vetted*, *vetted only*, or *internal only*, the last meaning no external model at all. That policy is shown on the card's note line and nothing else depends on it; a companion exports the same whether its creator allows proxies or not.

**Why the description sometimes looks encrypted.** It is not encryption, it is a shard list. `GET /api/v2/companions/{id}` returns Description as `{mask, version, fragments: [{key, proof, text}]}`, where most shards are decoys carrying random text: `"signal glance window but"`, `"simple quiet maybe almost"`. A shard is real only if its `proof` matches a FNV-1a hash of its own text, seeded by the mask and by `key ^ mask`; the survivors are then sorted by `key ^ mask` and joined. `decodeFragments` in `src/saucepan.js` is that routine, and the tests run it against shards copied out of a live response. Without it you would export filler.

**Public companions, with or without an open definition.** The public record always carries the name, tagline, Description, tags, fandoms, portrait and the provider policy, so a public companion always exports as a character card. The definition — Core, example dialogue, advanced prompt, formatting — is a separate route and a separate creator switch called **Definition Visibility**. When the switch is off, Saucepan does not send the text to anyone, the card comes out with those blocks empty, and the panel says which blocks the creator closed. Starting messages are likewise only served when the scenario itself is public; when none is, the greeting block is empty and the panel says so.

**Companions you own** are read through `GET /api/v1/companion/editable`, which returns the raw editor record: Core text, example dialogue, advanced prompt, formatting instructions and every starting scenario regardless of its access level. Ownership is detected per scan, so your own bots come back complete even with Definition Visibility closed.

### Chub.ai and Venus.chub.ai

1. Open a character on [chub.ai](https://chub.ai) or [venus.chub.ai](https://venus.chub.ai) (`/characters/creator/name`). Signed in is not required for a public card, but it is required for anything private.
2. Click **Extract card** → **Quick scan**. **Deep scan** adds the embedded lorebook and every lorebook linked to the character.
3. Export.

Chub is the easiest site here, because it already stores Tavern cards. The mapping is almost one to one:

| Card field | Chub source |
|---|---|
| Name, creator, avatar, tags | `node.definition.name`, the first segment of `node.fullPath`, `definition.avatar`, `node.topics` |
| Description | `definition.description` — the creator's notes box |
| Personality | `definition.personality`, plus `definition.tavern_personality` when it is not an exact echo |
| Scenario, greeting, alternate greetings | `definition.scenario`, `definition.first_message`, `definition.alternate_greetings` |
| Example dialogue | `definition.example_dialogs` |
| System prompt, post-history instructions | `definition.system_prompt`, `definition.post_history_instructions` |
| Lorebooks | `definition.embedded_lorebook`, then every positive id in `related_lorebooks` |

**Why the worker is used.** `api.chub.ai/api/characters/...` does not send `Access-Control-Allow-Origin`, so a page-context fetch is refused even though the API is public. The extension's service worker is not CORS-bound and holds the `api.chub.ai` host permission, so it performs that one read. The lorebook endpoint does send `*`, so either transport works there.

**Duplicates are dropped by content, not by id.** A character can embed a book and also list the same book as related. Every entry is reduced to `keys + content`; a linked book whose signature is identical to the embedded one is skipped. `-1` is a sentinel in `related_lorebooks`, not a book id.

**Venus is the same site behind another host.** Venus.chub.ai serves the same SPA, the same paths and the same API, so one reader and one set of permissions cover both. The panel names which host it read.

### WyvernChat

1. Open a character on [app.wyvern.chat](https://app.wyvern.chat) (`/profiles/creator/characters/name`).
2. Click **Extract card** → **Quick scan**. **Deep scan** adds every lorebook attached to the character.
3. Export.

| Card field | WyvernChat source |
|---|---|
| Name, creator, avatar, tags | the character record; `creator.vanityUrl`, then `displayName` |
| Description | `description`, then `visual_description` when it is not already repeated |
| Personality, scenario, greeting | `personality`, `scenario`, `first_mes` |
| Alternate greetings | `alternate_greetings`, plus advanced `greetings` that are not the `default` entry |
| Example dialogue | `mes_example` |
| System prompt | `pre_history_instructions` — the editor calls it **System Prompt** |
| Post-history instructions | `post_history_instructions` — the editor calls it **Final Instructions** |
| Character note | `character_note`, carried in `extensions.depth_prompt` at depth 4 |
| Creator notes | `creator_notes` — the **Long Description**; may contain HTML by design |
| Lorebooks | `GET /api/lorebooks/character/{id}` |

**Custom slugs are resolved from the page.** A Wyvern URL may use the internal id (`_Ytaz4tYBerdx7zPzp14VD`) or a creator-chosen name (`eveline`). The API only resolves the id; asking it for the custom name returns 404. For a custom slug the reader parses the server-rendered Next.js flight payload, takes the record's `id`, and then calls the API. The same payload is the fallback record when the API refuses.

**Mapping follows Wyvern's own exporter.** Its bundle contains a V2 card writer. That writer maps `pre_history_instructions` to `system_prompt` and `character_note` to `extensions.depth_prompt.prompt`; this reader does the same. `creator_notes` is exported verbatim, even when a creator has filled it with a complete HTML profile page, because that is what Wyvern's own download does.

---

## Tavo: why a card arrived without its picture

Three faults, closed in 0.11.0 and 0.11.1.

**The PNG was a card, but only in the V2 chunk.** A card PNG carries its JSON in `tEXt` chunks, base64-encoded, under the keyword `chara`. SillyTavern writes two of them: `chara` (spec V2) and `ccv3` (spec V3). This extension wrote `chara` only. Tavo reads `ccv3`, found none, and answered *"No se detectaron metadatos PNG"* on a file that was a perfectly valid card. The export now writes both, and the tests check both chunks and their CRCs against `zlib.crc32`.

**The chunks sit between `IHDR` and `IDAT`, where Chub puts them.** A card has two legal places for the text chunks: before the image data (Chub) or after it, before `IEND` (SillyTavern). A reader that scans the whole file accepts either; a reader that stops at the first `IDAT` only sees the Chub layout, and Chub's download is the route Tavo's own import guide documents. The tests assert `IHDR, tEXt, tEXt, IDAT, IEND` with every CRC verified by zlib.

**The JSON is now two formats in one file.** A V2/V3 reader reads `data`; an older reader — Agnai's import, Pygmalion, the Gradio card loaders — ignores `data` and reads flat `name`, `description`, `personality`, `scenario`, `first_mes`, `mes_example`. Both shapes ship in the same JSON, plus the portrait as a base64 data URI in `avatar`, `data.avatar` and `data.extensions.avatar`. The V2/V3 spec has no image field, so Tavo's own JSON import may still leave the portrait picker empty; the PNG is the route that carries picture and card as one file.

**Which avatar field Tavo reads — answered in 0.12.0.** Tavo's documented character object exposes `avatar` (an image URL or path), and `tavo.character.import(card)` accepts either a complete `{spec:"chara_card_v3",data:{…}}` wrapper or a bare `data` object. The 1.9.0 APK was unpacked and its `libapp.so` searched: it contains `chara_card_v2`, `chara_card_v3`, `ccv3`, `creator_notes`, `mes_example`, `alternate_greetings`, `first_mes`, `character_book` and `extensions.`, but **no `avatar_url`**. So `data.avatar` is the JSON slot Tavo can read; `data.extensions.avatar` and the top-level `avatar` are written for other readers, not because Tavo needs them. The import dialog is still the final authority: if your Tavo build ignores a data URI there, import the PNG, where the picture is the file itself.

### If a reader still says "no PNG metadata"

The panel now tells you what it built. The footer shows the running version, and the status line after a PNG export lists the text chunks in the file:

```
PNG saved - chara + ccv3 - 486 KB - v0.14.0.
```

If that line lists both keywords, the file is right and the reader is looking somewhere else. If it does not, the export itself failed. The size is there so the file on disk can be matched against the file the panel just built; `- initials tile` means the portrait could not be fetched and the gradient tile was drawn instead.

The file in the report that prompted this section was checked byte by byte: one `tEXt` chunk, keyword `chara`, placed before `IDAT`, a valid CRC, and no `avatar` key in its JSON. That is the 0.10.0 signature. The 0.11.x exporter always writes two chunks and an `avatar` field. So before anything else:

1. **Check the footer says `v0.14.0`.** If it says `v0.10.x` through `v0.13.x`, the browser is running an old build.
2. **Re-enable the extension, then reload the tab.** Chrome disables an unpacked extension once when its permissions change, and a tab that was already open keeps the old content script until it is reloaded. Exporting from that tab produces an old file with a new filename, which is exactly what a "still failing" report looks like.
3. **Re-export.** Files already on disk keep their old bytes. Download the PNG again after the reload.

To check a file directly, its first text chunk must decode to a JSON object with `"spec": "chara_card_v2"`, the second to `"chara_card_v3"`, and `data.avatar` must exist.

### The portrait was often the initials tile, not the character

The portrait is the only part of an export that depends on the extension's service worker, so it is the part that fails when the worker is not reachable. Measured with and without an `Origin` header, the portrait hosts behave like this:

| Site | Portrait host | `Access-Control-Allow-Origin` |
|---|---|---|
| Emochi | `image-cdn.flowgpt.com`, `cdn.mokio.ai` | `*` when the request carries `Origin` |
| Polybuzz | `cdn.polyspeak.ai` | `*` |
| Character.ai | `characterai.io` | `*` |
| JanitorAI | `ella.janitorai.com` | `*` |
| Crushon.ai | `cdn.crushon.ai` | absent; 403 without the session cookie |
| Saucepan.ai | `saucepan.ai/cdn/<id>/card` | not needed, same origin |

The 0.11.0 note in this file claimed the Emochi hosts send no CORS header. That probe sent no `Origin`, and these CDNs reflect the header they are given. With a browser in front of them, `image-cdn.flowgpt.com` and `cdn.mokio.ai` answer `Access-Control-Allow-Origin: *`, and a `crossOrigin="anonymous"` image load works — verified in a real Chromium build, not by reading headers.

So the initials tile was never a CORS problem. It was the worker: `chrome.runtime.sendMessage` returns nothing when the extension was reloaded while the tab stayed open, when the host permission was not granted, or when the service worker timed out. The exporter called that a failure and drew the tile, with no way to tell which of the three had happened.

0.11.2 changes three things:

- **A second transport.** The worker is tried first (it is the only route for `cdn.crushon.ai`, which needs the session cookie), then the portrait is loaded as a cross-origin image. Emochi, Polybuzz, Character.ai and JanitorAI now get their picture even with a dead worker.
- **No permanent latch.** A card that failed its portrait is retried on the next export instead of remembering the failure for the life of the tab.
- **A reason on screen.** The status line ends with `- initials tile (<reason>)`: `the extension was reloaded - reload this tab`, `http 403`, `decode failed: …`, or `the record has no portrait URL`. A dead extension context is named as such instead of looking like a broken CDN.

Because the manifest names those portrait hosts, Chrome disables the extension once after the update until you re-enable it on the extensions page.

---

## Polybuzz: the background information cannot be retrieved. Here is why.

Polybuzz's creation guide lists seven things a character is made of: name, gender, short introduction, greeting, tags, **background** and **dialogue style** (plus the sample dialogue that teaches the style). A public page publishes five of them. The other two — `systemRole` (the background, labelled *Antecedentes*) and `conversationExample` (the example dialogues) — are **not sent to anyone except the creator of that character**. This is not a missing endpoint and not something this or any extension can work around, because **the data is assembled server-side and never serialised to a non-owner**.

The evidence, in short:

- The create form itself renders the field as `Antecedentes (Visto en privado)` — *Antecedentes, privately seen*. It is a creator-only note by design.
- Every read-only API route the web client knows was called against public bots with a fresh guest session. The only one that even contains the key is `scene/detailguest`, and it returns `""`.
- The owner route `scene/getscenedetail` answers `210002` for a bot your account does not own. That code is definitive: the server refuses the record.
- Across all 225 lazy-loaded JavaScript chunks of the site, `systemRole` and `conversationExample` appear in **one** file: the create page. No other page ever asks for them, so no other page can render them.
- A controlled test settles it: a bot created with the marker `ZZZ-123` in its Antecedentes, then scanned from a second account, never showed the marker. The value does not leave the creator's session.
- Asking the model to recite its own instructions does not work either. The chat pipeline builds the system prompt server-side and the stream carries only text chunks. The one time a bot was asked for its own life story it confidently invented a childhood it did not have — paraphrased output is not the stored text, and this extension will not pass generation off as retrieval.

**What the extension does instead:** it uses the fields Polybuzz does publish, and it says so in a footnote under the block list. Personality comes from the creator's own tag picks; Scenario comes from the greeting's own opening direction, verbatim; nothing is paraphrased and nothing is invented.

If you own the character, all three signed-in routes are still asked on every scan, and your own bots come back complete.

---

## How this fork was built, start to finish

A short record, because the shape of the process explains why the limits above are trustworthy.

1. **Start with the original tool.** The upstream extension already read JanitorAI. It became the base, and the rule for everything after was: never change the upstream behaviour, only add beside it.
2. **Add a reader, not a special case.** Emochi was added as `src/emochi.js` filling the same card object, so `exporters.js` and `panel.js` needed no changes at all.
3. **Find the real payload.** Emochi is a Next.js app on FlowGPT's backend; the useful data sits in a compiled `initPrompt` string on the public prompt object. That string is parsed back into personality, background, scenario and example dialogue.
4. **Measure, do not assume.** The claim that Emochi publishes a definition for about a third of characters came from sampling three independent live lists (30, 19 and 9 characters) and counting. It is a publish flag (`visibility: true`), not a login gate.
5. **Add Polybuzz the same way.** Nuxt server-renders the character into the page, so the payload is in the DOM as a devalue array. That array is expanded and searched. A content script cannot see `window.__NUXT__`, so the `<script id="__NUXT_DATA__">` tag is used instead.
6. **Enumerate the API, do not guess it.** The site's JavaScript bundle declares 214 request configs. Every read-only one was called against public bots. This is how the "background is unreachable" conclusion was reached — not by failing once, but by exhausting the surface.
7. **Prove the negative with a control.** The `ZZZ-123` experiment, run on two accounts, is what turned "we cannot find it" into "it is not there to be found".
8. **Keep the panel quiet.** A missing creator-private field is the normal case, not an error. The panel shows a footnote, not a banner. Only a genuine failure (signed out, no route answered) gets a message.
9. **Test everything that can be tested.** `node --test` covers the readers, the normaliser, the exporters and the block builder. 176 tests at the time of writing. Every API claim in this README was verified against the live site, and the ones that could not be verified are labelled as such.
10. **Write it down.** The developer section below exists so the next person does not have to re-derive it.
11. **Reuse before writing.** Character.ai and Crushon.ai both only give the record to their own JavaScript, so one mechanism covers both: a page-world sniffer plus a scoring walk over the payloads. One new file each, plus two shared ones, and the exporters were not touched.
12. **Credit the source of an approach.** The interception pattern comes from [taquanta's exporter](https://github.com/taquanta/character-ai-to-crushon-ai-card-exporter), and the credit sits at the top of the file and in this README, not only in a commit message.
13. **Say what is not verified.** Both new sites answer Cloudflare `403` to a machine without a browser, so the contracts are documented and the live read is not. That is written down in three places rather than glossed over.
14. **Read the site's own exporter when it has one.** Wyvern ships a V2 card writer in its bundle. Extracting it settled `pre_history_instructions` → `system_prompt`, `character_note` → `extensions.depth_prompt`, and `creator_notes` as a Long Description. A field mapping copied from the product's own code beats one inferred from the UI.
15. **Do not assume the API is the whole record.** JanitorAI writes the same character into the page as `window.mbxM.push(JSON.parse("…"))`, a JSON string inside a JSON document. The API said the definition was null; the page carried the record. Parsing the hydration script was the difference between a summary and a card.
16. **Port features, not code.** CAI Tools defined the practical chat formats; the reader writes them from its own code, keeps the no-dependency rule, and says which CAI Tools features are UI and therefore out of scope.

**This tool is under active development and will keep receiving updates.** New sites get added, broken readers get fixed, and the API notes get corrected when a site changes. If something breaks, it is usually because a site changed its payload shape, and that is fixable.

---

## Devlog

The record of how each release was actually reached: what was tried, what failed, and what the failure taught. Newest first. The short version is in the [changelog](CHANGELOG.md); this is the long one.

### 0.14.0 — the picker only existed where someone had already looked

**The report was a screenshot: Emochi v0.13.0, language row, no Character text field.** The 0.13.0 picker was real but gated on the reader declaring `localeOptions`, and only Polybuzz did. The field was built for the one site whose locale bug had been chased; everywhere else it was absent, which read as "the feature does not exist here".

**The fix was to look at what each site actually supports instead of assuming all eight were alike.** Three groups emerged:

- **Emochi translates on its server.** Its site bundle has an axios interceptor that stamps every API request with `x-flow-language`, resolved from the URL locale prefix, the `user_language` cookie, or the browser language, against a fixed table of 35 codes. The prompt payload has `welcomeMessage`, `rawWelcomeMessage` and `displayWelcomeMessage`, and the site renders `displayWelcomeMessage || welcomeMessage`. The reader had been sending no header and preferring the unlocalized `welcomeMessage` first. Now it mirrors the site: `x-flow-language` on every call, `displayWelcomeMessage` ahead of the others, Page language resolved the same way the site resolves it. A custom header makes an anonymous fetch non-simple, so the inline path catches the CORS failure and retries without it, noting the drop; the background worker sends it normally.
- **Character.ai takes a `lang`.** The site sends `lang: r` to `POST neo.character.ai/character/v1/get_character_info`; the reader had `lang: "en"` hard-coded in both places. The bundle's own locale table gave the 29 codes and labels (`en` through `ua`, with Character.ai's `cn`, `tw`, `cz`, `gr`, `se` spellings). The chosen value rides on `get_character_info` and its cookie retry; `get_character` (owned characters) still takes `{ external_id }` only, because that endpoint was never shown to accept a language.
- **Five sites publish one version.** JanitorAI, Crushon.ai, Saucepan.ai, Chub.ai/Venus and WyvernChat expose no language parameter in the endpoints their readers call. Those readers now declare a single honest option, **Original text**, with a tooltip saying the site publishes one version and the text is exported unchanged. The field renders everywhere; it does not pretend to translate.

**One panel, one contract.** `panel.js` now renders the field for any reader with a non-empty `localeOptions`, falls back to `defaultLocale` if the saved choice is not in the list, and only rescans on change. Nothing in the exporters or the language detector changed: whichever language the site returns is still what `src/lang.js` detects and what the note describes.

**Verified:** `node --test` 187 passed — new coverage for Emochi's locale list/header/fallback/`displayWelcomeMessage`, Character.ai's `lang` on `get_character_info` vs untouched `get_character` body, and `test/panel.test.mjs` mounting the real panel in Node against all eight readers (picker rendered, option list and default match, single-version tooltip, rescan at the same depth on change). `node --check` clean on all touched files. **Not verified:** a signed-in Emochi API response in a chosen locale (the backend answers Cloudflare 403 to this session), and signed-in Character.ai / JanitorAI / Crushon reads — the site bundle and existing request shapes are the evidence.

### 0.13.0 — the language was in the URL, and the card never said which one

**The report was one sentence: a Polybuzz export came out in Spanish and the user wanted English.** The obvious reading was "translate it", which is the wrong fix twice over: a translation is not the creator's text, and an extension that must stay dependency-free cannot ship a language model or call a translation service.

**Polybuzz had already answered the question; the reader was ignoring the answer.** Fetch the same character under `/en/character/chat/bangchan-bLgrZ` and `/es/character/chat/bangchan-bLgrZ` and the greeting is a different string, because the server translates the creator's text into the URL's locale. Fetch the bare `/character/chat/bangchan-bLgrZ` and it serves English. The scene object itself has no `language`, `locale`, `translation` or source-language field — the only reliable signal is the URL. `chatUrl()` began with `let prefix = "/es";` and replaced it only when the current path matched `^/([^/]+)/character/chat/`. On a bare URL nothing matched, so every export fetched the Spanish copy. The default is now English, the current locale is read only when the user asks for **Page language**, and the `/en/` variant is fetched when the page is in another locale. When the English fetch fails, the reader falls back to the page copy and says so instead of pretending.

**Detection had to be honest without being heavy.** `src/lang.js` is a new dependency-free detector. Script counts settle Japanese (kana), Korean (Hangul), Chinese (Han), Arabic/Persian/Urdu, Devanagari, Thai, Hebrew and Greek in one pass. Latin and Cyrillic text is scored by the function words every sentence repeats — `the`, `de`, `que`, `и`, `не` — weighted down when a word is shared by several languages, with extra weight for letters such as `ñ`, `ß`, `ř`, `ő`, `і`, `ї`, `є`, `ґ`. It returns a code, an English name, a confidence and a `mixed` flag. `detectCard()` checks the description, personality, scenario, greeting, alt greetings and example dialogue separately, so an English description with a Spanish greeting is reported as mixed rather than averaged into a wrong answer. A single stopword in a three-word sample is not enough evidence; names and stray words return `und` instead of a guess.

**The result is metadata, not rewritten text.** The panel prints the language and confidence under the card head. The V2/V3 JSON and both PNG chunks carry `extensions.jaix.language`; the JanitorAI JSON carries a `language` string, and the plain-text export gets a `Language:` line. A card scanned before this release exports byte-for-byte as it did.

**What was verified.** Live probes confirmed that `/en/` and `/es/` serve different greetings for the same bot and that the bare URL serves English. The unit tests cover the locale helpers, the English fetch from a Spanish page, the page-language choice, the failed-fetch fallback and 30 detector cases across 24 languages. The panel was exercised in the in-app browser against a stub reader: the language picker renders, a mixed card shows `English 57% · mixed` and names both languages, and the note is carried into the result. **Not verified:** a signed-in Polybuzz account (the public page is enough for this fix), and the signed-in JanitorAI, Character.ai and Crushon.ai reads that have been unverified since 0.12.0.

### 0.12.0 — three sites, a hydration store, and the export half of CAI Tools

**Chub was the first site that did not need a translator.** Its character API returns a `definition` object whose keys are already Tavern's: `description`, `personality`, `scenario`, `first_message`, `alternate_greetings`, `example_dialogs`, `system_prompt`, `post_history_instructions`, `tavern_personality`, `embedded_lorebook`. The work was not mapping fields; it was finding the transport. The character endpoint sends no `Access-Control-Allow-Origin`, so a page fetch dies even though the API is public. The worker already existed for Emochi and Polybuzz, so the read moved there under an `api.chub.ai` host permission. Lorebooks were the second question: `related_lorebooks` carries ids, `-1` is a sentinel, and a book can be both embedded and linked. Reducing each book to a `keys + content` signature and dropping exact repeats was enough; no id list was trusted.

**Wyvern looked like a custom-slug problem and turned out to be a payload problem.** `/api/characters/{id}` is clean, but the site's URLs use a creator-chosen slug, and `eveline` is not an id. The API 404s on the name. The page, however, server-renders the whole record into a Next.js flight payload. Parsing the payload's `self.__next_f.push` chunks and brace-matching the record gives both the id and a fallback. Then the bundle answered the field-mapping question better than guessing could: Wyvern ships its own V2 writer, and that writer says `system_prompt: e.pre_history_instructions`, `post_history_instructions: e.post_history_instructions`, `creator_notes: e.creator_notes`, and `depth_prompt.prompt: e.character_note`. Two 0.12.0 bugs were caught by reading it: the first reader dropped the 935-character System Prompt because it looked at `system_prompt` instead, and it treated advanced `greetings` objects as strings. Both are fixed, and the tests use the site's own field names.

**JanitorAI's definition was not missing; it was escaped.** The API still answers `personality: null` and `showdefinition: true` to an anonymous caller, which reads like a contradiction until the page is inspected. The Vite app hydrates its stores with `window.mbxM.push(JSON.parse("{\"SJ--a:a-a--characterStore\":{…}}"))` — a JSON string literal that contains a JSON document. The old page reader searched for decoded `{"id":…}` and found nothing. `scriptPayloads()` now parses the literal, then parses the result, and the scoring walk finds the character object inside the store. The same payload will carry the definition for a signed-in reader, because that is the copy the server rendered for that session. The anonymous record is still a summary, and the panel now says so precisely: the creator marked the definition public, but this session did not receive it. That is a different message from "the creator hid it", and the difference matters in a bug report.

**CAI Tools was taken apart, not copied.** Its chat exporter defines five formats: readable, Tavern JSONL, Oobabooga JSON, definition text and PDF. The first four fit the no-dependency rule. The Tavern file needed its metadata header and `is_name`; the Oobabooga file needed pair merging and a start at the first user turn. Both are now produced, alongside a JSON archive, Markdown and the example dialogue. PDF was left out on purpose: CAI Tools' PDF uses jsPDF and avatars, and a faithful Unicode PDF without a bundled font is not possible here. The Markdown file prints to PDF from the browser instead. The rest of CAI Tools — chat page replacement, backgrounds, fonts, memory pins, library, search — is not an exporter and is not reproduced.

**The PNG was tested in the browser, not only in Node.** A live JanitorAI record was read, given a lorebook entry, drawn to a 512×512 tile with its real portrait, and written as a PNG. The file was then parsed back: `IHDR, tEXt (chara), tEXt (ccv3), IDAT…`; both base64 chunks decoded to valid V2/V3 JSON with the book entry; the portrait transport reported `cors`, not the initials fallback. That is the end-to-end proof the unit tests cannot give: canvas, `btoa`, `TextEncoder`, CRCs and chunk placement all in the same browser that will run the extension.

**What is still not verified.** Signed-in JanitorAI, Character.ai and Crushon.ai reads remain out of reach: the hosts answer Cloudflare 403 to the machine this was built on, and the in-app browser has no account session. The contracts are documented; the live signed-in read is not. Chub, Venus's API, Wyvern's id and custom slugs, JanitorAI's anonymous read and the page hydration recovery were all exercised against the live sites.

### 0.11.2 — the portrait that only existed in the panel

**Two cards exported as grey letters, and the file said why.** The two Alana Flores PNGs carried `chara` + `ccv3` in the right place, and `data.avatar` held the correct `image-cdn.flowgpt.com` URL. So the card was fine and the picture had never been fetched: `prepareAvatar()` had run, `requestImage()` had come back empty, and the initials tile was drawn. The panel still showed the photo, because the preview is a plain `<img>` and needs no extension machinery.

**The 0.11.0 explanation for that was wrong, and measuring it again showed why.** That release said `image-cdn.flowgpt.com` and `cdn.mokio.ai` send no `Access-Control-Allow-Origin`. The probe behind that claim sent no `Origin` header. Send one — which every browser does — and both hosts answer `Access-Control-Allow-Origin: *`. So the CDN was never the problem; the worker was. A `<img crossOrigin="anonymous">` load of the portrait works, and 0.11.0 had replaced exactly that with a worker call and no fallback.

**Both branches were then exercised in a real browser, not reasoned about.** The extension was copied to a temp directory, given a content script for a local page, and loaded into headless Chromium over CDP. First run: `avatarSource=worker`, a 99 KB data URI, a 526 KB card PNG. Second run: `https://*.flowgpt.com/*` removed from the manifest so the worker could not reach the CDN — `avatarSource=cors`, same bytes, same portrait. That is the failing state from the report, and it now ships the photo.

**What changed.** The worker is still the first transport, because `cdn.crushon.ai` answers 403 without the session cookie and only the worker carries it. The CORS load is the fallback. The permanent `avatarReady` latch is gone, so a card that failed once is retried on the next export. And the status line names the failure — an export whose picture could not be fetched now reads `- initials tile (worker unreachable: the extension was reloaded - reload this tab)` or `- initials tile (http 403)` instead of looking like a design choice.

**The Character.ai error in the same report was the same missing information.** Its trail ended in `no answer` for every worker step, which is what a lost extension context looks like from inside a content script. That reader now reports the runtime error, and a 200 with nothing usable in the body says which shape it got — `200, no character in body (status,error)` or `200, html page instead of json`.

### 0.11.1 — the file was from the build before the fix

**The report said the new export still failed. The file said otherwise.** A failing PNG was attached, so the first move was to parse it instead of the code. Chunk list: `IHDR`, one `tEXt` (`chara`, 2170 bytes), `IDAT` repeated, `IEND`. CRC against `zlib.crc32`: valid. Base64 payload: the card. Pillow opens it as 512×512 RGBA and exposes the same text chunk. Nothing wrong with the file except that it has one text chunk instead of two and no `avatar` key in its JSON — which is exactly what 0.10.0 wrote. The 0.11.0 exporter writes `chara` + `ccv3` and an `avatar` field. So the browser was still running the old content script: Chrome disables an unpacked extension when its permissions change, and a tab that was already open keeps the old script until it is reloaded. Exporting from that tab produces an old file with a new name, which looks identical to "the fix did not work".

**The reference card was downloaded and taken apart.** Chub publishes its card as `avatars.charhub.io/.../chara_card_v2.png`, and Tavo's own import guide points users at Chub. That file: `IHDR, tEXt (chara), IDAT…, IEND`, a `data.avatar` field, and a full `character_book`. No `ccv3`. This exporter's layout now matches it with `ccv3` added after `chara` — both chunks before `IDAT`, the position a reader that stops at the first image chunk can still see.

**Two changes came out of it that are worth more than the fix itself.** The panel prints what it built: the footer carries the running version, and a PNG export ends with `PNG saved - chara + ccv3 - v0.11.1.` That turns the next report into evidence. And the JSON now writes the V1 flat fields beside `data`, because the readers that predate V2 never look inside `data` at all — Agnai's importer, Pygmalion, the Gradio loaders. One file, both generations.

### 0.11.0 — the card was valid, the reader wanted the other chunk

**Two reports, one file format.** A PNG export refused by Tavo with *"No se detectaron metadatos PNG"*, and a JSON import that loaded the character but left the portrait empty. Both were reproduced against the file the extension actually writes rather than against the site, which is why the first finding is embarrassing in a useful way.

**The PNG was a valid V2 card.** Chunk order, length fields and CRC32s were checked against `zlib.crc32` byte for byte: signature, `IHDR`, a `tEXt` chunk under the keyword `chara` carrying the base64 JSON, then the image data untouched. Nothing was malformed. What was missing was the second chunk. SillyTavern writes `chara` and `ccv3`; Tavo looks for `ccv3` first and reports no metadata instead of falling back. One chunk was the whole difference between a rejected file and an accepted one. The export now writes both, in that order, and the test asserts the full chunk list `IHDR, tEXt, tEXt, IDAT, IEND` with every CRC verified by zlib rather than by our own CRC routine.

**The JSON never had an image slot to fill.** The V2/V3 spec is text only. Tavo's JSON import therefore always creates the character with the portrait picker empty, which is exactly what the screenshot showed. The only way an image fits inside a JSON file is as a data URI, so the export now embeds a 512×512 JPEG (~40 KB) at `avatar`, `data.avatar` and `data.extensions.avatar`. If a frontend reads any of them, the picture arrives without a network call. Tavo itself is documented as taking the image from the PNG or the picker, so the honest answer for that app is: PNG for picture and card together, JSON for text.

**The avatar was failing before it started.** The old code loaded the portrait with `crossOrigin = "anonymous"`, which requires `Access-Control-Allow-Origin` on the image response. Probing the five CDNs answered the question directly:

```
image-cdn.flowgpt.com   200 image/webp   acao: (none)     <- Emochi
cdn.mokio.ai            200 image/jpeg   acao: (none)     <- Emochi
cdn.polyspeak.ai        200 image/png    acao: *          <- Polybuzz
characterai.io          400 text/plain   acao: *          <- Character.ai
ella.janitorai.com      404 text/html    acao: *          <- JanitorAI
cdn.crushon.ai          403 application/xml acao: (none)  <- Crushon
```

For Emochi the CORS-mode load never even retrieved a byte, so the export quietly fell back to the initials tile and looked like it had worked. The portrait now goes through `background.js` under a host permission per CDN, comes back as base64, and is decoded with `createImageBitmap`, which needs no CORS and cannot taint the canvas. A failed fetch still falls back to the initials tile, but now a failure means a failed fetch, not a mode mismatch.

**What that costs the user.** Five new host permissions in the manifest, so Chrome disables the extension once on update until it is re-enabled. That is written at the top of the Tavo section because it is the first thing an updating user will hit.

### 0.10.0 — Saucepan, and the description that arrives in pieces

**The site is not what it looks like from outside.** `api.saucepan.ai` resets the connection for anything without a browser, which usually means Cloudflare and a dead end. It was not a dead end: the app's own base URL is the empty string, so every call goes to `https://saucepan.ai/api/...` and is proxied at the edge. Same origin, no CORS, and a static header the client stamps on every request (`cf-edge-token-8af3`). That one discovery made the whole site readable without a browser.

**Then the field contract, from the bundle rather than from a guess.** The app ships one 9.8 MB bundle with the whole API in it. It declares 666 request paths. The companion editor's validation schema names every field the site stores — `card` (the Core text), `full_description`, `short_description`, `example_dialogue`, `starting_scenarios[]`, `advanced_prompt`, `formatting_instructions`, `hidden_fields`, `external_model_policy` — and the profile component names every field it renders. Two shapes, one product; the difference between them is the story of this release.

**The description is a shard list with decoys in it.** The first live public companion returned this for Description:

```
{"version":1,"mask":18225,"fragments":[
  {"text":"..well.","key":18209,"proof":2268427821},
  {"text":"signal glance window but","key":23164,"proof":1183433097},
  {"text":" of the ","key":18228,"proof":1032121143},
  {"text":"most powe","key":18231,"proof":1661349743}, …]}
```

Fifty-four shards, seven of them real. The decoys are grammatical noise generated from a small word bank — *signal*, *glance*, *window*, *pattern*, *gentle*, *quiet* — so they read like prose at a glance and survive a naive "take the longest strings" heuristic. The disambiguation is in the client: each shard carries a `proof`, and a shard is real only when that proof equals a FNV-1a hash of the shard's own text with a seed derived from the mask and from `key ^ mask`. Real shards are then sorted by `key ^ mask` and joined. Seven shards reassembled to 137 characters of clean copy. The routine is now `decodeFragments`, verified against shards copied out of the live response, and the working output is quoted in the commit that added it.

**Starting messages are described the same way.** `starting_scenarios_fragments[].message` is another shard set. The same decoder runs on it. A scenario the creator kept private is simply absent from the response, and a blank scenario slot is stored as the sentinel `≠≠≠BLANK_SCENARIO≠≠≠`, which the reader drops.

**Proxies were the question, and the answer is `providers_profile`.** The ticket asked whether the reader works when a bot allows proxies and when it does not. The field is `external_model_policy` in the editor and `providers_profile` on the public record: `custom_and_vetted`, `vetted_only`, `internal_only`. It gates which model the chat can call, not what the profile serves, so it is reported on the note line and used for nothing else. Both cases export identically — checked against one companion of each policy.

**Two read paths, because a public companion has two visibility switches.** The public record is anonymous and always carries the Description. The definition is a second call, needs the bearer token the page keeps in `localStorage["hallucination/auth_token"]`, and is refused when the creator set Definition Visibility to closed — the same shape of gate as Character.ai's, and reported the same way: a footnote naming the closed blocks, not an error. A companion you own has a third route, `/api/v1/companion/editable`, which returns the raw editor record and does not care about visibility at all.

**What was not verified.** The definition and editable routes need a session, so their response shapes come from the client code that consumes them (`{sections:[{title, content}]}`, and the editor record) rather than from a signed-in call. The public route, the shard decoder, the provider policy and the scenario fragments were all exercised against live companions. 103 tests, 11 of them new.

### 0.9.0 — two gated sites, one mechanism, and an Emochi parser that had three bugs

**Emochi first, because it was the priority.** Two reports were open: personality and scenario missing on some bots, and `characterExampleConversation` never reaching the card.

The example-conversation bug took ten minutes. The definition route returns `characterExampleConversation` as an **array of turns**, and the reader ran `String(value)` over it. An array coerces to `"[object Object],[object Object]"` in some runtimes and to `""` in the normaliser's own `s()` helper — either way, not dialogue. It is now parsed as turns, and the parser accepts `{role, content}`, `{user, ai}`, `{isUser, text}` and a `{dialogue: [...]}` wrapper, because Emochi's own recorder uses the first shape, the card importers use the second, and the rest appear in records from before a schema change.

The missing-personality bug took longer and turned out to be three separate faults stacked on each other:

1. **The closing instruction was treated as a boundary.** Every compiled prompt ends with `Do not write as {{user}} or assume {{user}}'s reaction or response.` The reader cut the text there — the entire tail was discarded. That is correct for a prompt that ends with the rule, which is what the compiler produces. It is wrong the moment a creator quotes the rule inside their own background or example dialogue, which happens more often than you would think: people paste the rule into their example on purpose, to teach the model. Every section after the quote disappeared. The fix is to remove that sentence where it appears and keep the text around it.
2. **The section grammar accepted one exact wording.** The markers were `'s personality:`, `'s background:`, `scenario of role-play:`. A creator who typed `Personality:` — capital P, no possessive, because they wrote their own prompt instead of using the builder — parsed to nothing, and the whole prompt fell through to the "no markers, treat it as personality" branch. There is now a second marker set that is line-anchored and tolerates the drift, and the pass that recognises more sections wins. A tie keeps the strict grammar, so prompts the compiler produced parse exactly as they did before.
3. **The blank-section note was a guess.** The reader told the user "the creator left personality and example dialogue empty" whenever those fields came out blank — including when the parser had not recognised the layout at all, in which case the fields were blank because of the parser. The note now only fires when the name line was recognised too, which means the layout was actually understood.

All three are covered by tests written from the failing shapes, not from the passing ones.

**Then Polybuzz's sample dialogues.** The ticket had a screenshot of the *Estilo de diálogo* editor: rows with an avatar next to them are `{{user}}`, rows without are `{{char}}`. Reading the create page's bundle confirmed the shape — `dialogueStyleObj` is an array of `{user, ai}` pairs, one entry per exchange, and the detail record echoes it back under `dialogueStyle.dialogue`. Both are now parsed into card lines. The flat `conversationExample` string is the same data as `user;ai` per line, and that form is rewritten too.

One trap: a plain string under `dialogueStyle` is the **style label** (`Descriptivo, frases cortas`), not dialogue. The first version of the parser happily rewrote a style label into `{{char}}: Descriptivo, frases cortas` and dropped it into the example block. The tests caught it. Strings never become dialogue now; only arrays and `user;ai` text do.

**Then Character.ai.** The approach is taken from [taquanta's exporter](https://github.com/taquanta/character-ai-to-crushon-ai-card-exporter), which solved the same problem: the record is only ever fetched by the page's own JavaScript, with an `Authorization: Token <hex>` header the extension cannot mint. The reference implementation runs a script in the page's world (`MAIN`), shadows `fetch` and `XMLHttpRequest`, and stores the header in the DOM. That is the only way to see a header the browser adds outside your context.

Two changes to it. The token goes into a namespaced meta tag rather than an easily-collided one. And every JSON response the page receives is re-broadcast as a DOM event carrying a **string** — objects do not survive the world boundary between a `MAIN` script and an isolated content script, but strings do. That single change turned the sniffer from "capture the token and replay the call" into "capture the token *and* the answer", so the reader still works when the replay is refused.

The Definition is the interesting field. Character.ai gates it behind **Definition Visibility**, a second switch separate from Character Visibility, and when it is off the text is not sent to anyone. So a card with an empty example-dialogue block is a creator setting, not a failed read, and the panel says exactly that instead of showing an error.

**Then Crushon.ai.** Fully client-rendered behind a bot wall. There is no public API to replay and the page's own calls carry session state, so the reader does not call anything: it walks the payloads the page already received and scores every object by how many known field names it carries. The richest match wins. Field aliases cover the spellings the site has shipped across releases, because a miss on one spelling costs the whole field.

The shared part of both readers is `src/harvest.js`: payload collection, token readback, and the scoring walk. Two new readers, two shared files, zero changes to `exporters.js` or `panel.js` — the rule that every site reader fills the same card object is what made that possible, and it is why the next site costs one file.

**What could not be verified.** Both new hosts answer Cloudflare `403` to the machine this was built on, so neither reader has been exercised against a signed-in browser. What *was* verified: the neo endpoint is live and answers `{"status":"NOT_OK","error":"bad request"}` to a synthetic id, which is the route complaining about the body rather than about the caller. The field contracts come from taquanta's working implementation. It is written down as unverified in the changelog, in the to-do list, and here, because a reader that was not exercised is a different claim from one that was.

### 0.8.0 — the fork gets a name and six languages

The repository was still called by its original name while supporting four sites. Renamed to **Universal Character Card Exporter**, which is what it does. Issues were enabled at the same time, because the bug-report section was telling people to use a tab that did not exist.

Documentation went to six languages in one pass. The site-by-site API reference stays in English and says so at the top of the section: it is reference material that goes stale fastest, and six copies of a stale document is six times the maintenance for no gain. The translations link to it.

The Polybuzz section got a rewrite. It had been saying the background "cannot be retrieved" as a conclusion. The evidence now sits underneath it — the private-by-design label in the create form, the exhaustive route sweep, the `210002` on someone else's bot, the `ZZZ-123` control test run on two accounts. A negative result that is asserted is worth nothing; a negative result with its method attached is worth something.

### 0.7.13 — personality from the creator's own tags

Polybuzz publishes no background and no personality field, which left cards with an empty Personality block. The tag tree was already being fetched for the card's tag list, so it was read more carefully: every tag files under one of four parents, and `Personalidad` holds 41 temperament words the creator picks by hand. That is the creator's own characterisation, written by them, published by the site.

The join is honest in a specific way: genre, origin and identity tags stay out of Personality and remain in the tag list, and a real `systemRole` still outranks the tags when one exists. Measured across 10 live bots: 10/10 produced a real Personality block. A tag list is thinner than a written background, but it is the creator's words rather than a guess.

### 0.7.10 – 0.7.12 — an echo is not a field

Three releases, one idea. `getsceneconfig` handed a scene id answers with the intro text compiled as a fallback. Five signed-in scans of bots the account does not own returned a `systemRole` character-for-character identical to `sceneBrief`. That is how the server renders an empty background, not a second field that happens to match. An exact echo is now treated as absence, every route keeps its own answer instead of the first non-empty one, and the panel shows a footnote instead of a banner, because a creator-private field is the normal case.

Scenario came out of the same work: Polybuzz greetings usually open with a stage direction (`*Bangchan es tu esposo*`), which is the creator's own premise. It is promoted verbatim when the record carries no `templateIntro`. Nothing is paraphrased, ever.

---

## Changelog

Full release history with every fix and its reason: **[CHANGELOG.md](CHANGELOG.md)**.

Short version:

| Version | What landed |
|---|---|
| 0.14.0 | **Character text** picker on every site: Emochi sends `x-flow-language` from `en` / `page` / 35 locales; Character.ai sends `lang` on `get_character_info` from 29 locales; Polybuzz keeps English / Page language; JanitorAI, Crushon, Saucepan, Chub/Venus and Wyvern show **Original text** honestly; 187 tests |
| 0.13.0 | Automatic language detection on every site (`src/lang.js`), language shown in the panel and carried as `extensions.jaix.language` in JSON/PNG; Polybuzz exports English by default, and the hard-coded `/es/` fallback is gone; 176 tests |
| 0.12.0 | Chub.ai, Venus.chub.ai and WyvernChat readers; JanitorAI definition recovery from the page hydration store; Character.ai **Save chat** (Tavern JSONL, JSON, Markdown, example dialogue, Oobabooga); full `character_book` entries and card extensions; PNG verified in a real browser; 137 tests |
| 0.11.2 | Portraits survive a dead service worker (worker, then a direct CORS load), failures are named instead of silent, Character.ai trail says what each endpoint returned; 111 tests |
| 0.11.1 | Panel shows the running version and the PNG chunks it wrote, JSON carries the V1 flat fields too; 107 tests |
| 0.11.0 | PNG cards carry `chara` + `ccv3`, portraits fetched through the worker so a CORS-less CDN stops producing initials, JSON embeds the portrait as a data URI; 106 tests |
| 0.10.0 | Saucepan.ai reader: shard decoding, two read paths, lorebooks, provider policy on the note line; 103 tests |
| 0.9.1 | Character.ai: auth scheme preserved, cold-load reading ladder, flight-data fallback; 92 tests |
| 0.9.0 | Character.ai and Crushon.ai readers, Polybuzz sample dialogues, Emochi parser fixes, Emochi Lab, 92 tests |
| 0.8.0 | Renamed, six-language docs, credit section, Polybuzz evidence rewrite, Issues enabled |
| 0.7.13 | Polybuzz Personality from the creator's `Personalidad` tags |
| 0.7.12 | Polybuzz Scenario from the greeting's stage direction |
| 0.7.11 | Per-route prompt candidates, so an echo cannot shadow a real background |
| 0.7.10 | Conversation-aware config chain, quiet panel |
| 0.7.0 – 0.7.9 | Polybuzz support, end to end |
| 0.6.0 – 0.6.1 | Emochi reader and prompt-history deep scan |
| 0.5.0 and before | JanitorAI, inherited from erpocalypse's original extension |

---

## To-do

- [x] **Add Character.ai support.** Done in 0.9.0. Definition still depends on the creator's Definition Visibility switch.
- [x] **Add Crushon.ai support.** Done in 0.9.0, reading what the page renders.
- [x] **Priority — Emochi: some bots do not show personality or scenario.** Fixed in 0.9.0. Three causes, all in the parser: the closing instruction was treated as a cut boundary, the section grammar only accepted one exact wording, and the "creator left it blank" note fired on a layout that had not been recognised. Detail in the [changelog](CHANGELOG.md).
- [x] **Priority — Emochi: example conversations are not being retrieved.** Fixed in 0.9.0. `characterExampleConversation` arrives as an array of turns, and string coercion turned it into `""`. It is now parsed as turns.
- [x] **Emochi Lab support.** Story, Soundstage and LiveRoom URLs are read against the same prompt record, with the trailing path segment taken as the id. The signed-out session never exposed the Lab's own URL shape, so a surface using a different record type reports the failed route instead of returning half a card.
- [x] **Saucepan AI support.** Done in 0.10.0. Public companions export with the Description and any public starting message; the definition and the lorebooks need a signed-in session, and the definition also needs the creator's Definition Visibility switch. The definition and editable routes are documented from the client code that consumes them, not from a signed-in call — if either comes back empty for you, an issue with the panel message is exactly what is needed.
- [x] **Tavo JSON import: confirm which avatar field it reads.** Answered in 0.12.0. Tavo's character object exposes `avatar` (URL or path), its importer takes a full CCv3 wrapper or a bare `data` object, and its 1.9.0 APK contains no `avatar_url` string. The JSON writes the portrait at `avatar`, `data.avatar` and `data.extensions.avatar`; the PNG remains the documented route when the picture must arrive with the card.
- [x] **WyvernChat.com support.** Done in 0.12.0. Id slugs and custom slugs both resolve, lorebooks are read on Deep scan, and field mapping follows Wyvern's own V2 exporter (`pre_history_instructions` → `system_prompt`, `character_note` → `extensions.depth_prompt`).
- [ ] **Verify the Character.ai and Crushon.ai readers against a signed-in session.** Both hosts answer Cloudflare `403` to the machine this release was built on, so the contracts are verified but the live read is not. If either reader fails for you, an issue with the panel message is exactly what is needed.
- [x] **Chub.ai and Venus.chub.ai support.** Done in 0.12.0. The character read goes through the extension worker because the endpoint has no CORS header; Venus serves the same SPA and API. Deep scan reads embedded and linked lorebooks and drops exact duplicates.
- [x] **PNG metadata carrying the full definition for any platform.** Done and re-verified in 0.12.0: `chara` (V2) and `ccv3` (V3) `tEXt` chunks, both immediately after `IHDR` and before `IDAT`, valid CRCs, full card JSON including `character_book`; a real Chromium build produced and parsed back a 1.14 MB card.
- [x] **Port the export features of CAI Tools.** Done in 0.12.0 for the Character.ai path: definition/greetings/categories/avatar mapping and chat export as Tavern JSONL, JSON, Markdown, example dialogue and Oobabooga pairs. CAI Tools' chat-UI replacement, backgrounds, fonts, memory manager, library, search and jsPDF output are UI/dependency features and stay out of scope.
- [x] **Show the Character text picker on every platform.** Done in 0.14.0. Emochi and Character.ai send the selected server language (35 and 29 locales respectively, taken from their own site bundles); Polybuzz keeps English / Page language; the five single-version sites show **Original text** with a tooltip. `test/panel.test.mjs` mounts the real panel against every reader in Node and checks the picker renders and passes the locale into `scanCharacter`.
- [x] **Detect the language of every character automatically.** Done in 0.13.0. `src/lang.js` uses script counts plus function-word scoring, with no model, no network and no dependency. The panel shows the language and confidence, mixed cards name the fields that disagree, and the result rides into the JSON and PNG as `extensions.jaix.language`.
- [x] **Polybuzz exports Spanish when the page is English.** Fixed in 0.13.0. The reader had a hard-coded `/es/` fallback for locale-less URLs; Polybuzz translates the creator's text by URL locale, and the bare URL is English. English is now the default, **Page language** keeps the URL's locale, and the note says which variant was read. The extension asks Polybuzz for the variant; it never translates text itself.

A reader that half-works on a supported site is worse than one more site that works fully, which is why the two Emochi items sat above new site support until they were closed.

---

## Reporting bugs

Use the **[Issues tab](https://github.com/mxchu666/Universal-Character-Card-Exporter/issues)**. It is enabled. Please include:

- The site and the character URL.
- Which version you are on — **hover the footer of the export panel and the version appears in the tooltip**.
- What you expected and what you got. A screenshot of the panel is the most useful single thing you can attach.
- Any message the panel showed. The panel names the route and the response code when a lookup fails, and that text is exactly what a fix needs.

Feature requests are welcome in the same place.

---

## Is this allowed?

This is a personal backup tool. It reads what you can already see while signed in and saves it in an open format. It does not get around a paywall and does not unlock anything you could not otherwise view.

Site terms may still restrict automated access. Use it for your own characters and personal backups, credit creators when you re-share their work, and do not hammer the sites.

## Privacy

- Scanned character data never leaves your browser. No analytics, no outside code.
- Host permissions are limited to the sites in the manifest, their API hosts and their portrait CDNs; there is no `<all_urls>` grant.
- The only network calls it makes are to the site you are already on, that site's own API, and its portrait host.

---

## Developer reference (English only)

The extension is plain JavaScript with no dependencies and no build step. Edit `src/`, reload from the extensions page.

```sh
node --test
```

`src/scraper.js` reads JanitorAI, `src/emochi.js` Emochi, `src/polybuzz.js` Polybuzz, `src/cai.js` Character.ai, `src/crushon.js` Crushon.ai, `src/saucepan.js` Saucepan.ai, `src/chub.js` Chub.ai/Venus.chub.ai and `src/wyvern.js` WyvernChat. All eight fill the same card shape, so exporters and the panel never care which site you are on. `src/lang.js` detects the card's language from the finished text. `src/exporters.js` converts, `src/panel.js` and `src/panel.css` are the on-page panel, `background.js` is the service worker used for requests a content script cannot make (CORS, forbidden headers).

Two files exist only for the sites that never publish their record to an API: `src/intercept.js` runs in the page's own world (`world: "MAIN"`, `document_start`) and copies what the page already knows into the DOM; `src/harvest.js` collects those payloads and scores every object in them against a list of known field names. Adding a third gated site means one file that names its field keys.

The rest of this section is the site-by-site API record. It is kept in English because it is reference material, and it is the part most likely to go stale when a site ships a change.

### JanitorAI API notes

- `GET https://janitorai.com/hampter/characters/{uuid}` is the public record. Live keys include `allow_proxy`, `showdefinition`, `showDefinitionOverride`, `personality`, `scenario`, `example_dialogs`, `first_message`, `first_messages`, `scripts`, `token_counts`, `custom_tags`, `avatar`, `creator_name`. The URL slug after the uuid is ignored; the uuid is the key.
- **Anonymous reads return the summary only.** 34 sampled public bots, 14 with `showdefinition: true`, produced `personality: null`, `scenario: null`, `example_dialogs: null`, `first_message: null`, `scripts: null` and zero token counts. `showdefinition: true` means the creator marked the definition public; it does not mean an unauthenticated request receives it. The reader therefore distinguishes three states: creator hid it (`showdefinition: false`), public but absent from this session (`true` + empty), and present.
- **The page carries a second copy in its hydration store.** JanitorAI's Vite app executes inline scripts shaped like `window.mbxM.push(JSON.parse("{\"SJ--a:a-a--characterStore\":{\"character\":{…}}}"))`. The argument is a JSON string literal containing a JSON document. `scriptPayloads()` parses it twice, then `deepFindCharacter()` scores every nested object for character fields and the requested id. This copy is what the server rendered for the current session, so it is the right fallback when the API summary and the definition disagree.
- The hydration store is consumed by the app: `window.mbxM` is a queue object with a `push` method, not an array of records. Read the scripts, not the global.
- `scripts` is a lorebook reference list. Refs are also collected from `a[href*="/scripts/"]` and from resource timing entries matching `/hampter/script/{id}`. The book itself is `GET /hampter/script/{id}`; the reader accepts `{script}`, `{entries}`, `{entries_list}`, a JSON string or a bare array.
- The reader tries the page first and falls back to the extension worker when the fetch is CORS-refused or the network refuses. An HTTP status (401/403/404) is treated as a real answer and is not retried through the worker.

### Emochi API notes

Emochi is a Next.js app on FlowGPT's backend. The useful bits:

- `GET https://emochi-backend-k8s.flowgpt.com/prompt/<uri-or-id>` — public character. The `uri` is the whole URL slug, e.g. `mrs-morgan-8793148e`, so no lookup step is needed. Answers with `Access-Control-Allow-Origin: *` and needs no cookies, which is why an anonymous read can go straight from the page.
- `GET .../prompt/<id>` returns the character's **compiled system prompt** in `initPrompt` for characters whose `visibility` is `true`. That string is the real definition, and the extension parses it back into personality, background, scenario and example dialogue. Measured on three independent live samples (30, 19 and 9 listed characters): 33%, 32% and 33% carried it, and `initPrompt` was present on exactly the characters with `visibility: true` and absent on every `visibility: false` one. It is a publish flag, not a login gate — a signed-in non-owner gets the same 55-key payload.
- `GET .../prompt/<id>/creator` — the creator view, which is the only place `personality`, `scenario`, `characterExampleConversation` and `characterBackground` live as separate fields. Needs `Authorization: Bearer <token>` **and** answers `401` for characters that are not on the signed-in account.
- `GET .../conversation/prompt-history-v2?promptId=<id>` — asks the server what it would send to the model for this character. The answer is a text payload, not the prompt object, so the extension scans every string in it for the `initPrompt` section grammar and parses the longest match. This is the one route that can still return a definition for a character whose own payload has none, and it needs a conversation to exist first.
- `GET .../user/<uri>/prompts` — public profile listing; answers `{total,prompts}`, no definitions.
- The bearer comes from `GET /api/auth/refresh` on emochi.com (same origin, uses the httpOnly cookie the site sets): `{ authenticated: true, encodedToken: "..." }`. Signed out it answers `{ authenticated: false }`.

Gotcha 1: never send `credentials: "include"` to the API host. The wildcard `Access-Control-Allow-Origin` is rejected on credentialed requests and the fetch fails even though the server answered 200.

Gotcha 2, the important one: the API sends **no `Access-Control-Allow-Headers`**, so any page-context request that carries `Authorization` dies at the CORS preflight before it leaves the browser. Authenticated reads therefore go through `background.js`, which is not subject to CORS and can use `host_permissions` to reach the API directly. That is why the manifest asks for `https://emochi-backend-k8s.flowgpt.com/*`.

### Polybuzz API notes

Polybuzz is a Nuxt 3 app. The character is server-rendered into the chat page, so no request is needed on a cold load:

- The chat page is **server-rendered**, and the character rides in the Nuxt payload as one object carrying `secretSceneId`, `sceneName`, `sceneAvatarUrl`, `sceneBrief`, `speechText`, `sceneGender`, `sceneTags`, `createUserName`, `systemRole` and `templateIntro` (31 keys). It is the richest public view — it has the greeting, gender and tags, which the JSON API does not return.
- **The URL slug is not the scene id.** A page loads as `/es/character/chat/bangchan-bLgrZ` while `secretSceneId` is `bLgrZ`, and `/api/scene/profile?secretSceneID=` takes only the bare id (`bangchan-bLgrZ` answers `"scene not exist"`). Both sides are matched by suffix, and the API call uses the id the payload reports, falling back to the slug's last hyphen segment.
- **The character text is translated server-side by URL locale.** `/en/`, `/es/`, `/pt/`, `/fr/`, `/de/`, `/it/`, `/ru/`, `/ja/`, `/ko/`, `/tr/`, `/vi/`, `/id/`, `/ms/`, `/ph/` and `/zh-tw/` are real prefixes; a bare `/character/chat/…` serves English. The same `bangchan-bLgrZ` greeting differs completely between `/en/` and `/es/`, and the scene object has no `language`, `locale`, `translation` or source-language key. The reader therefore treats the URL as the only locale signal: English is the default export, `locale: "page"` keeps the page's own locale, and a Spanish page asking for English fetches the `/en/` HTML. If that fetch fails, the page copy is used and the note says the English variant could not be fetched. No local translation is ever attempted.
- **Language metadata comes from the finished card, not the URL.** `src/lang.js` detects the language of the text Polybuzz actually served. That matters because Polybuzz translates the greeting but may leave a creator's background or tags in the original language; the card is then reported as mixed and the note names both languages.
- Nuxt ships the payload twice. Live it is `window.__NUXT__`, statically it is the `<script id="__NUXT_DATA__">` tag. **A content script gets its own JS context, so `window.__NUXT__` is invisible to it**; the script tag is DOM, so it is readable. That tag holds the payload as a devalue flat array (containers store indexes into one value list, reactive refs are tagged `["ShallowReactive", 12]`), which the reader expands before searching it.
- Because the app is client-routed, the DOM tag can still hold the previous page's payload, or a stripped listing card, after a soft navigation. Every scene match is verified against the `secretSceneId` in the URL, and the richest match wins. When the tag has no greeting, the reader fetches the character's own page HTML through the service worker and parses the payload out of that instead.
- `GET https://c6-api.polybuzz.ai/api/scene/profile?secretSceneID=<id>` — the JSON fallback for name, avatar, cover, brief, tags, gender and creator. It **requires a `cuid` request header** and answers `{"errNo":310000}` without one, `300000` for a stale value. The live value is the `poly_cuid` cookie, e.g. `tourist_<uuid>_<ms>`. It carries no greeting, so a card built from it alone is flagged as a failed read.
- **Every c6-api call needs a `Referer` on the polybuzz host.** Without one the API answers `{"errNo":5002,"errMsg":"system busy now"}` to every endpoint, `/api/scene/profile` included — it is a bot guard, not a real error. A service worker cannot set `Referer` (forbidden header), which is why the API calls go from the page context, where the browser fills `Origin` and `Referer` in automatically. The worker stays as the fallback and as the transport for the page HTML.
- The API surface is not small: the bundle declares 214 routes. The ones that matter for a card: `scene/profile` (guest, no greeting), `scene/profileguest`, `scene/detailguest`, `scene/search`, `scene/getscenedetail` (account only), `conversation/getsceneconfig`, `conversation/init`.
- There is **no export endpoint**. Polybuzz only imports character cards (`polybuzz.gitbook.io/upload-character`), and the fields it asks for on import are the same seven its creation guide lists.
- `scene/detailguest` (POST JSON `{secretSceneId}`) returns the same 31-key scene as the server render, greeting included, and needs nothing but a fresh `cuid`. It is the cleanest non-DOM read of a public bot.
- **Background and dialogue examples are never published.** The three field names only exist in the create/edit bundle: `systemRole` (background), `conversationExample` (the dialogue examples) and `dialogueStyle` (the style label). 60 public bots sampled from the landing feed (fresh cuid every 12 calls, zero errors): `systemRole` non-empty **0/60**, `conversationExample` **absent from the response entirely**, `chatSceneInformation` `null` on all 60. `templateIntro` is the exception — template-based bots publish it, and the reader maps it to `scenario`.
- **The editor says it out loud.** In the create form the label is `character_background` and it renders with `character_background_privately_seen` in brackets — "Visto en privado", "Privately seen". The field is a creator-only note by design, not a field the serialiser forgot.
- **Every route the web client knows was enumerated.** `Bus_Kiy7.js` declares 214 `smApi*RequestConfig` objects (217 path strings). All 70 read-only ones were called against a public bot with a fresh `cuid` and a polybuzz `Referer`. Not one returned `systemRole` or `conversationExample`, non-empty or empty. `sovpreview` answers `120001 param error` for every body shape and is not referenced by any UI chunk, so it is a dead app route, not a hidden prompt preview.
- The account route is `POST /api/scene/getscenedetail` with JSON `{secretSceneId}`, which is what the edit page calls to fill its form. It answers `120018` without a session, and the site authenticates with cookies, not an `Authorization` header, so the reader sends it from the page context with `credentials: "include"`. **It is owner-only:** for anyone else's bot it answers `210002`, and the site's own edit page responds by printing the server string and returning to the character list. Reaching `210002` is definitive proof that Polybuzz does not serve the background or the dialogue examples to a non-owner.
- Two conversation routes are asked after it, because neither is owner-scoped: `POST /api/conversation/getsceneconfig` and `POST /api/conversation/init`, both form-encoded. **Live result: the background slot comes back filled with the intro text.** Five signed-in scans of bots the account does not own all produced a `systemRole` character-for-character equal to `sceneBrief` — that is how an empty background is rendered by the server, not a second field that happens to match.
- `getsceneconfig` is named for a conversation, not a scene, so handing it a scene id can return defaults compiled from the short intro. The reader therefore chains: `init` first, dig any `conversationId` / `chatId` / `sessionId` out of its answer, then call `getsceneconfig` again with that id. Four calls at worst, and the trace names each one.
- Every route keeps its own answer instead of the first non-empty one. A compiled fallback that repeats the intro would otherwise shadow the creator's real text from a later route; the first candidate that differs from the description wins.
- **The web client never reads the background.** Across all 225 lazy chunks, `systemRole` appears in exactly one file — `_W0Z7Q0K.js`, the create page — and `conversationExample` in the same one. `chatSceneInformation` appears in none.
- **Surfaces probed for a way around it, all negative:** all 18 read-only `/api/scene/*` routes, the second API shard named in the site config (`api.polybuzz.ai`), Android/iOS `User-Agent` plus `app-version` / `platform` / `device-id` headers, `/profile/<suid>` (82 KB, 265 key names), `scene/getListBySuid` with the real creator suid, `user/detailBySuid`, `comic/*`, and `audit/textcheck` (a write-only moderation call). None carried the fields.
- **Personality comes from the creator's own tag choices.** Polybuzz files every tag under one of four parents — `Historia`, `Origen del personaje`, `Identidad`, `Personalidad` — and the last one is 41 temperament words the creator picked. `POST /api/scene/getTagByParam` publishes that tree to a guest, so the reader fetches it once per page (cached), joins the scene's tags against the `Personalidad` branch, and writes the matches into Personality. Genre, origin and identity tags stay in the card's tag list. 10/10 live bots produced a real Personality block.
- **Scenario from the greeting.** The greeting usually opens with a stage direction (`*Bangchan es tu esposo*`). That block is the creator's premise and is promoted to Scenario verbatim when the record carries no `templateIntro`. Nothing is paraphrased.
- **The model cannot be used as a source either.** Asked to repeat its own opening message word for word — a 1515-character greeting it certainly has in context — the bot produced a new, invented scene instead. Asked for its life story, a Korean idol bot answered as "Dafne, born in a small town in interior Mexico, daughter of farmers". The prompt fields are not reachable by asking.
- The chat pipeline builds the system prompt **server-side**. A full guest stream (`msgbystreamasguestdelivery`, NDJSON) carries exactly two line shapes — `{i,c}` text chunks and one metadata tail with no prompt, no scene fields and no echo.

### Character.ai API notes

Character.ai publishes nothing without a session, and the record is only ever fetched by the page's own JavaScript. The extension therefore does not ask for it first — it listens.

- `POST https://neo.character.ai/character/v1/get_character` with `{"external_id": "<id>"}` and the session header is the **owner-scoped** endpoint: it includes the Definition. For a bot the account does not own it answers with an empty `character`; the reader then falls through to `get_character_info`. This is the endpoint to try when you want your own character's definition.
- `POST https://neo.character.ai/character/v1/get_character_info` with `{"external_id": "<id>", "lang": "en"}` answers `{"character": {...}, "status": "OK"}` for any public character but **strips the Definition**. Anonymous, it answers `{"character": [], "status": "NOT_OK", "error": "bad request"}` — the route is alive and refuses the body, not the caller. The header is `Authorization: Token <hex>`, **not** `Bearer`; the extension sends whatever scheme the page itself used, because the site has shipped both and a rebuilt scheme is a 401.
- **A cold profile load is server-rendered.** Next's App Router streams the record as `self.__next_f.push([1,"…"])` chunks, so `intercept.js` has no JSON response to re-broadcast and the API is the only live source. `harvest.flightText()` joins the flight chunks and `embeddedObjects()` cuts records out of them, which also gives Crushon a read path that needs no capture at all.
- `POST https://plus.character.ai/chat/character/info/` and `https://plus.character.ai/chat/character/` are the older endpoints and take the same body. Both answer `403` to an unauthenticated caller. The reader tries all three and takes the first that answers.
- The record carries `name`, `title`, `description`, `greeting`, `definition`, `avatar_file_name`, `external_id`, `user__username` and `has_definition`. `title` is the tagline and `description` is the About text; the card joins them, tagline first.
- Avatar: `https://characterai.io/i/400/static/avatars/<avatar_file_name>`. The `character.ai` host also serves it, but `characterai.io` is what the app itself uses.
- **`has_definition` is the flag to trust.** Definition Visibility is a second creator switch, separate from Character Visibility. When it is off the text is not serialised to anyone, and an empty example-dialogue block is the correct output.
- The `definition` field is free text written for the model, not structured dialogue. It goes into the example-dialogue block because that is the only block it can honestly occupy; nothing is invented to fill personality or scenario.
- A `MAIN`-world script is required: an isolated content script sees a different `window`, so shadowing `fetch` there observes nothing. The captured header goes into `<meta jaix_token>` and each JSON response is re-dispatched as a `CustomEvent("jaix:payload")` with the body as a **string**, because only primitives cross the world boundary.
- Replays run through `background.js`, which is not subject to CORS, so the request does not need the site's own origin.
- **Chat export.** `GET https://neo.character.ai/turns/{chatId}/` answers `{turns: [...], meta: {next_token}}`; pass `?next_token=` for the next page. Turns arrive **newest first**. Each turn carries `candidates[]`, and the reply that was on screen is the candidate whose `candidate_id` equals `turn.primary_candidate_id`. `author.is_human` separates the two speakers. The reader caps at 60 pages / 5,000 turns so a looping token cannot hang the tab.
- The five exported files follow CAI Tools' formats: Tavern JSONL (a metadata line, then `{name, is_user, is_system, is_name, send_date, mes, extra}`), the full JSON archive, Markdown, `<START>` + `{{user}}`/`{{char}}` example dialogue, and text-generation-webui's `{internal, visible, data, data_visible}` pair object. CAI Tools' PDF format is not ported because it depends on jsPDF; Markdown can be printed to PDF by the browser.

### Crushon.ai API notes

Crushon is client-rendered and sits behind Cloudflare, so there is nothing worth replaying and no public read endpoint to replay it against.

- The character arrives as part of the page's own data: either a Next.js `__NEXT_DATA__` blob or one of the JSON responses the app fetches after hydration. Both are captured.
- There is no stable field contract across releases, so the reader accepts aliases rather than one shape: `firstMessage` / `first_mes` / `greeting` / `firstMessageText` / `openingMessage`, `description` / `introduction` / `intro` / `profile` / `tagline`, `exampleDialogue` / `exampleDialogs` / `exampleConversation` / `mes_example` / `dialogues`, `avatar` / `avatarUrl` / `avatarURL` / `avatar_url` / `image` / `imageUrl` / `coverUrl`.
- Relative avatar paths are resolved against `https://crushon.ai`.
- **The field names are inverted relative to a Tavern card.** Crushon's importer maps card `personality` → Crushon *Introduction* and card `description` → Crushon *Personality*. The reader writes what the site publishes into the card field that means the same thing, so a round trip is stable.
- Same capture mechanism as Character.ai: `src/intercept.js` in the page world, `src/harvest.js` scoring the collected payloads by how many known keys an object carries. No token is needed because nothing is replayed.

### Saucepan.ai API notes

Saucepan is a single-page app whose API is same-origin and proxied at the edge, so everything is readable from the page's own session without CORS and without a `MAIN`-world script.

- The client's base URL is `""`, so requests go to `https://saucepan.ai/api/...`, not to `api.saucepan.ai` — that host resets the connection for anything that is not the edge. Every request carries the static header `cf-edge-token-8af3: e3b0c44298fc1c14`. Without it the edge closes the socket.
- Auth is `Authorization: Bearer <jwt>`, read from `localStorage["hallucination/auth_token"]` (refresh token in `hallucination/refresh_token`). A content script shares `localStorage` with the page, so no interception is needed.
- `GET /api/v2/companions/{id}` is anonymous and answers `{companion: {...}, is_favorited, has_shares, playbook, companion_banner, author_suggested_companions_position}`. A missing id answers `{"error":{"code":"request.not_found","message":"Companion not found."}}`.
- The companion object: `id`, `author_id`, `author_handle`, `name`, `display_name`, `short_description`, `tags[]`, `fandom_tags[{id, display_name}]`, `image{id}`, `sus`, `very_sus`, `access_level` (`public` | `unlisted` | `private` | `development`), `providers_profile`, `hidden_fields`, `open_definition`, `locked_starting_message`, `has_playbook`, `unlocked_portraits`, the `*_token_count` stats and `full_description_fragments`.
- **Portraits live on the CDN, not the API.** `image` carries only an id, and `GET /api/v1/image` needs a bearer. The public URL is `https://saucepan.ai/cdn/{image id}/card` — webp, no token, no cookies — which is what the page's own `og:image` points at. `/thumbnail` exists too; `/portrait` is 404.
- **Description is a shard set.** `{version, mask, fragments: [{key, proof, text}]}`. Keep a fragment when `fnv1a(seed = 0x811c9dc5 ^ rotl(mask,7) ^ rotl(key ^ mask,13), text)` equals `proof`, then sort the survivors by `key ^ mask` and concatenate. Decoys outnumber real shards roughly seven to one and are generated from a fixed word bank. `starting_scenarios_fragments[].message` uses the same structure, one set per scenario, alongside `access_level`, `is_locked`, `id` and `title`.
- `≠≠≠BLANK_SCENARIO≠≠≠` is the sentinel for an empty scenario slot in the editor record.
- `GET /api/v1/companion/definition?companion_id=<id>` (bearer) answers `{sections: [{title, content}]}`. The four titles are `Companion Core`, `Example Dialogue`, `Advanced Prompt`, `Response Formatting Instructions`. `hidden_fields` is a bitfield over exactly those four — `16` core, `8` example, `4` advanced, `2` formatting, all four set means fully closed.
- `GET /api/v1/companion/editable?id=<id>` (bearer) returns the raw editor record for a companion you own or co-own: `card`, `full_description`, `short_description`, `example_dialogue`, `advanced_prompt`, `formatting_instructions`, `starting_scenarios[]`, `portraits[]`, `multiple_scenarios`, `external_model_policy`. Someone else's companion answers `403`.
- `providers_profile` / `external_model_policy` is `custom_and_vetted` | `vetted_only` | `internal_only`. It gates the chat's model choice, not profile reads.
- `GET /api/v2/companions/{id}/lorebooks` (bearer) answers `{lorebooks: [...]}`. `GET /api/v2/lorebooks/{id}/chapters` answers `{chapters: [{id, title, text, ...}]}` — the body field is `text`, not `content`. A chapter carries no trigger list, so the reader uses its title as the key and leaves untitled chapters constant.
- Companion search (`POST /api/v1/search`) refuses an anonymous caller with `403 auth.permission_denied`; post and collection search do not, which is how a companion id can still be found without a session.

### Chub.ai and Venus.chub.ai API notes

- `GET https://api.chub.ai/api/characters/{fullPath|id}?full=true` answers `{node: {...}, permissions}`. `fullPath` is `creator/slug`; the numeric id works too (`/api/characters/161246?full=true`). The character endpoint sends **no** `Access-Control-Allow-Origin`, so the extension worker performs the read under its host permission. A page-context fetch fails with `TypeError: Failed to fetch` even though the API is public.
- `node.definition` is already Tavern-shaped: `name`, `description`, `personality`, `tavern_personality`, `scenario`, `first_message`, `alternate_greetings`, `example_dialogs`, `system_prompt`, `post_history_instructions`, `avatar`, `embedded_lorebook`, `extensions`. `node.topics` is the tag list; `node.fullPath`'s first segment is the creator; `node.avatar_url` duplicates `definition.avatar`.
- `tavern_personality` is a short summary beside the long `personality`. It is appended only when it is not already contained in the long text; an exact echo is dropped.
- `node.related_lorebooks` and `definition.extensions.chub.related_lorebooks` carry lorebook ids. `-1` is a sentinel and is filtered. A linked book can be the same book that is embedded; dedupe is by `keys + content` signature.
- `GET https://api.chub.ai/api/lorebooks/{id}?full=true` answers `{node: {...}}`; the entries live at `node.definition.embedded_lorebook.entries`. This endpoint **does** send `Access-Control-Allow-Origin: *`, so either transport works. Entries use `keys`, `secondary_keys`, `content`, `comment`/`name`, `enabled`, `constant`, `selective`, `position`, `priority`, `insertion_order`, `case_sensitive`, `extensions`.
- **Venus.chub.ai** serves the same SPA, asset bundle, paths and API as chub.ai. One reader covers both; the panel labels the source by hostname.

### WyvernChat API notes

- The app host is `https://app.wyvern.chat`. Character URLs are `/profiles/{creator}/characters/{slug}`; the slug can be the internal id (`_Ytaz4tYBerdx7zPzp14VD`) or a creator-chosen name (`eveline`).
- `GET https://app.wyvern.chat/api/characters/{id}` answers the public character record (no wrapper). It resolves **only the id**; `/api/characters/eveline` answers 404.
- A custom slug is resolved from the server-rendered page. Next.js streams `self.__next_f.push([1,"…"])` chunks; the character record is an escaped JSON string inside them. Parsing the push argument as JSON, joining the chunks, and brace-matching `{"id":"_…"` gives the record. The same payload is the fallback when the API refuses.
- The record carries `name`, `avatar`, `description`, `visual_description`, `personality`, `scenario`, `first_mes`, `alternate_greetings`, `greetings[]` (advanced; the `default` entry is the opening message, not an alternate), `mes_example`, `creator_notes`, `pre_history_instructions`, `post_history_instructions`, `character_note`, `system_prompt`, `tags`, `community_tags`, `rating`, `creator.{uid,vanityUrl,displayName}` and `lorebooks[]`.
- **Field mapping follows Wyvern's own V2 exporter, found in its bundle.** That writer is `{spec:"chara_card_v2", spec_version:"2.0", ...s, data:s}` with `creator_notes: e.creator_notes`, `system_prompt: e.pre_history_instructions`, `post_history_instructions: e.post_history_instructions`, `extensions.depth_prompt: {prompt: e.character_note, depth: 4}`, and `extensions.wyvern` for pronouns/outfits. The editor's labels agree: `pre_history_instructions` is **System Prompt** and `post_history_instructions` is **Final Instructions**.
- `creator_notes` is the **Long Description**, and creators can put a complete HTML page in it (one sampled record: 13,963 characters of HTML/CSS). It is exported verbatim, as Wyvern's own exporter does; do not treat it as a short note.
- `GET https://app.wyvern.chat/api/lorebooks/character/{characterId}` answers an array of books. Entries are SillyTavern-shaped: `entry_id`, `keys`, `secondary_keys`, `content`, `comment`, `constant`, `enabled`, `insertion_order`, `position`, `case_sensitive`, `whole_words_only`, `scan_persona`, `key_logic`, `delay`, `sticky`, `cooldown`.
- `linked_world` was `null` on every sampled record; lorebooks ride in the dedicated endpoint (and sometimes a summary array on the character).
- Live checks: id-slug `_nmXknhz6VQaUGhQytabCm` (creator `gloomy`) and custom-slug `HippoJr/eveline` both read; the second keeps a 935-character System Prompt.

### Card PNG and portrait notes

- A card PNG is the character JSON in `tEXt` chunks, base64-encoded: keyword `chara` for spec V2, `ccv3` for spec V3, inserted directly after `IHDR` and before `IDAT`. Each chunk is length (big-endian) + type + payload + CRC32 over type+payload.
- Write both. Tavo reads `ccv3` and answers "no PNG metadata" for a `chara`-only file; SillyTavern, Chub and Risu read `chara`. Chub's own `chara_card_v2.png` was parsed as the reference: `IHDR, tEXt (chara), IDAT…, IEND`.
- The JSON is emitted as a V2/V3 card with a V1 mirror: `name`, `description`, `personality`, `scenario`, `first_mes`, `mes_example` and `avatar` at the top level next to `data`. A V2/V3 reader ignores them; the pre-V2 importers read nothing else.
- A JSON card cannot carry an image by spec, so the portrait rides as a JPEG data URI (~40 KB at 512×512) at `avatar`, `data.avatar` and `data.extensions.avatar`. Keep a public URL there as the fallback when the bytes could not be fetched.
- Portrait bytes are tried through `background.js` (`jaix:image`) first, then as a `crossOrigin="anonymous"` image. The worker is the only route for `cdn.crushon.ai` (403 without the session cookie); the Emochi and Polybuzz hosts answer `Access-Control-Allow-Origin: *` when the request carries `Origin`, so the direct load covers a dead worker. The worker answers base64 and the content script decodes it with `createImageBitmap`, so the canvas is never tainted.
- `describePng()` reads a built file back and returns its chunk list and text keywords; the panel prints them after every PNG export so a reader-side failure is distinguishable from a file-side one.
- **0.12.0 browser check.** A live JanitorAI record with one lorebook entry was built into a card in Chromium: 1.14 MB, chunks `IHDR, tEXt (chara), tEXt (ccv3), IDAT…`, both base64 chunks decoded to V2/V3 JSON with the entry, and `avatarSource` was `cors` (no initials fallback). The unit tests still check CRCs against `zlib.crc32` and the exact chunk order.
- **Tavo's avatar field.** Tavo's documented character object exposes `avatar`, its importer accepts a full CCv3 wrapper or a bare `data` object, and the 1.9.0 APK contains no `avatar_url` string. The JSON writes the portrait at `avatar`, `data.avatar` and `data.extensions.avatar`; the PNG remains the guaranteed route because the image is the file.
- **Language metadata.** The V2/V3 card carries `extensions.jaix.language = {code, name, confidence, mixed?}`; the JanitorAI JSON adds a `language` string and the plain-text export adds `Language: <name> (<pct>%)`. The detector is deterministic and local: script counts, function-word frequencies and a few distinctive letters. It does not rewrite any text. `mixed` is set when the field-by-field passes disagree, and the panel note names the languages.
- **0.13.0 browser check.** The panel was opened against a stub Polybuzz reader in the in-app browser: the **Character text** picker rendered with English and Page language, a mixed card showed `English 57% · mixed` and `Mixed languages: English, Spanish.`, and the block list and export row stayed unchanged. The Polybuzz locale tests run the real reader against a fake page whose `/en/` and `/es/` HTML carry different greetings.
- `extensions` from a reader are merged into `data.extensions` beside the portrait `avatar`, so Wyvern's `depth_prompt` and future site-specific blocks survive the export.

---

## License

[MIT](LICENSE).

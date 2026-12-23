import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, "..", "src", name), "utf8");

// A minimal DOM is enough to mount the panel in Node and exercise the real
// Character text wiring without a browser or a build step.
class FakeElement {
  constructor(tag, text) {
    this.nodeType = text === undefined ? 1 : 3;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.attrs = {};
    this.listeners = {};
    this.style = {};
    this.className = "";
    this.textContent = text === undefined ? "" : text;
    this.value = "";
    this.disabled = false;
    this.checked = false;
    this.parent = null;
  }
  appendChild(child) {
    if (child && typeof child === "object") {
      child.parent = this;
      if (child.nodeType === 3) this.textContent += child.textContent;
      else this.children.push(child);
    }
    return child;
  }
  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name === "class") this.className = String(value);
    if (name === "value") this.value = String(value);
  }
  addEventListener(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  }
  focus() {}
  attachShadow() {
    this.shadowRoot = new FakeElement("shadow-root");
    return this.shadowRoot;
  }
  get classList() {
    const self = this;
    const has = (name) => self.className.split(/\s+/).includes(name);
    return {
      contains: has,
      add(name) {
        if (!has(name)) self.className = (self.className + " " + name).trim();
      },
      remove(name) {
        self.className = self.className
          .split(/\s+/)
          .filter((token) => token && token !== name)
          .join(" ");
      },
      toggle(name, force) {
        const on = force === undefined ? !has(name) : Boolean(force);
        if (on) this.add(name);
        else this.remove(name);
        return on;
      },
    };
  }
  matches(selector) {
    if (selector.startsWith(".")) return this.classList.contains(selector.slice(1));
    if (selector.startsWith("#")) return this.attrs.id === selector.slice(1);
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }
  querySelector(selector) {
    for (const child of this.children) {
      if (child.matches && child.matches(selector)) return child;
      const found = child.querySelector && child.querySelector(selector);
      if (found) return found;
    }
    return null;
  }
}

function fakeDocument() {
  const document = {
    readyState: "complete",
    documentElement: new FakeElement("html"),
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_ns, tag) => new FakeElement(tag),
    createTextNode: (text) => new FakeElement("#text", String(text)),
    getElementById(id) {
      const find = (node) => {
        if (!node || node.nodeType !== 1) return null;
        if (node.attrs && node.attrs.id === id) return node;
        for (const child of node.children || []) {
          const found = find(child);
          if (found) return found;
        }
        return null;
      };
      return find(document.documentElement);
    },
    addEventListener() {},
  };
  return document;
}

function fire(element, type) {
  for (const fn of element.listeners[type] || []) fn({ target: element, key: type });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function mountPanel(readerFile, scanCharacter) {
  const win = { addEventListener() {} };
  new Function("window", read(readerFile))(win);
  if (scanCharacter) win.JAIX.scraper.scanCharacter = scanCharacter;
  win.JAIX.exporters = { toBlocks: () => [] };
  const document = fakeDocument();
  const chrome = {
    runtime: {
      getManifest: () => ({ version: "test" }),
      getURL: (path) => "extension://" + path,
    },
  };
  class FakeMutationObserver {
    observe() {}
  }
  new Function("window", "document", "chrome", "requestAnimationFrame", "MutationObserver", read("panel.js"))(
    win,
    document,
    chrome,
    (fn) => fn(),
    FakeMutationObserver,
  );
  const host = document.getElementById("jaix-host");
  const shadow = host.shadowRoot;
  const launcher = shadow.querySelector(".jaix-fab");
  fire(launcher, "click");
  return { win, shadow };
}

test("panel renders Character text for every supported site reader", () => {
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
    const win = { addEventListener() {} };
    new Function("window", read(file))(win);
    const reader = win.JAIX.scraper;
    const { shadow } = mountPanel(file);
    const field = shadow.querySelector(".jaix-langfield");
    assert.ok(field, file + " did not render the Character text field");
    const select = field.querySelector(".jaix-select");
    assert.ok(select, file + " did not render the Character text select");
    assert.equal(select.children.length, reader.localeOptions.length, file + " option count");
    assert.equal(select.value, reader.defaultLocale, file + " default selection");
    reader.localeOptions.forEach((option, index) => {
      assert.equal(select.children[index].attrs.value, option.value);
      assert.equal(select.children[index].textContent, option.label);
    });
    if (reader.localeOptions.length === 1) {
      assert.match(select.attrs.title, /one version/i);
    } else {
      assert.match(select.attrs.title, /language row/i);
    }
  }
});

test("Emochi panel defaults to English and lists its language choices", () => {
  const { shadow } = mountPanel("emochi.js");
  const select = shadow.querySelector(".jaix-select");
  assert.equal(select.value, "en");
  const values = select.children.map((option) => option.attrs.value);
  assert.deepEqual(values.slice(0, 2), ["en", "page"]);
  assert.ok(values.includes("es-ES") && values.includes("ja-JP") && values.includes("pt-BR"));
});

test("changing Character text rescans at the same depth with the chosen locale", async () => {
  const scans = [];
  const card = {
    name: "Mrs. Morgan",
    creator: "Bella",
    avatarUrl: "",
    tags: [],
    fields: {
      description: "Your teacher.",
      personality: "",
      scenario: "",
      greeting: "Hello.",
      altGreetings: [],
      exampleDialogue: "",
    },
    lorebooks: [],
    scriptRefs: [],
    failedLorebooks: 0,
    sourceLabel: "Emochi card",
  };
  const { shadow } = mountPanel("emochi.js", async (opts) => {
    scans.push(opts);
    return card;
  });
  const select = shadow.querySelector(".jaix-select");
  const scanRow = shadow.querySelector(".jaix-scanrow");
  const [quick, deep] = scanRow.children;

  fire(quick, "click");
  await settle();
  assert.equal(scans.length, 1);
  assert.equal(scans[0].deep, false);
  assert.equal(scans[0].locale, "en");

  select.value = "ja-JP";
  fire(select, "change");
  await settle();
  assert.equal(scans.length, 2);
  assert.equal(scans[1].deep, false);
  assert.equal(scans[1].locale, "ja-JP");

  fire(deep, "click");
  await settle();
  assert.equal(scans.length, 3);
  assert.equal(scans[2].deep, true);
  assert.equal(scans[2].locale, "ja-JP");

  select.value = "es-ES";
  fire(select, "change");
  await settle();
  assert.equal(scans.length, 4);
  assert.equal(scans[3].deep, true);
  assert.equal(scans[3].locale, "es-ES");
});

test("a single-version reader still passes its one-character contract through the panel", async () => {
  const scans = [];
  const card = {
    name: "Vale",
    creator: "",
    avatarUrl: "",
    tags: [],
    fields: {
      description: "Night shift.",
      personality: "",
      scenario: "",
      greeting: "Still open?",
      altGreetings: [],
      exampleDialogue: "",
    },
    lorebooks: [],
    scriptRefs: [],
    failedLorebooks: 0,
    sourceLabel: "Crushon.ai card",
  };
  const { shadow } = mountPanel("crushon.js", async (opts) => {
    scans.push(opts);
    return card;
  });
  const select = shadow.querySelector(".jaix-select");
  assert.equal(select.value, "source");
  fire(shadow.querySelector(".jaix-scanrow").children[0], "click");
  await settle();
  assert.equal(scans.length, 1);
  assert.equal(scans[0].locale, "source");
});

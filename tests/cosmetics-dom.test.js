import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { installCosmetics, removeCosmetics } from "../src/cosmetics.js";

const settle = () => new Promise(setImmediate);
function fixture(html) {
  const dom = new JSDOM(html);
  installCosmetics(dom.window.document, { Locale: { get: key => key } });
  return dom;
}

test("labels populated through text nodes and reused search rows are swept immediately", async () => {
  const dom = fixture('<p data-encore-id="listRowSubtitle"><span id="owner">Spotify</span> • <span id="label"></span></p>');
  const d = dom.window.document;
  const label = d.getElementById("label");
  label.append(d.createTextNode("Loading"));
  await settle();
  label.firstChild.data = "  Limited\u00a0ads  ";
  await settle();
  assert.equal(label.style.display, "none");
  assert.equal(d.getElementById("owner").getAttribute("data-adblockee-hidden"), "limited-separator");
  label.firstChild.data = "A real playlist description";
  await settle();
  assert.equal(label.style.display, "");
  assert.equal(d.getElementById("owner").hasAttribute("data-adblockee-hidden"), false);
  assert.equal(label.previousSibling.textContent, " • ");
  dom.window.close();
});

test("new cards, changed element tags and delayed playlist info buttons are covered", async () => {
  const dom = fixture('<main><h1>My playlist</h1><div id="header"><span id="cluster"><span>Limited ads</span></span><span> • </span><span>Spotify</span></div></main>');
  const d = dom.window.document;
  d.querySelector("main").insertAdjacentHTML("beforeend", '<div data-encore-id="cardSubtitle"><span>Playlist</span><div id="chip"><p>Limited ads</p></div></div>');
  d.getElementById("cluster").insertAdjacentHTML("beforeend", '<button aria-label="Loading"></button>');
  await settle();
  d.querySelector("button").setAttribute("aria-label", "Limited ads. More information");
  await settle();
  assert.equal(d.getElementById("chip").style.display, "none");
  assert.equal(d.getElementById("cluster").style.display, "none");
  assert.equal(d.querySelector("h1").style.display, "");
  assert.equal(d.getElementById("header").style.display, "");
  dom.window.close();
});

test("localized labels preserve existing styles and separators on disposal", async () => {
  const dom = new JSDOM('<p data-encore-id="listRowSubtitle"><span>Spotify</span> · <span id="chip" style="display:inline-flex!important"><span>Weniger Werbung</span></span></p>');
  const d = dom.window.document;
  installCosmetics(d, { Locale: { get: key => key.endsWith("reward-title") ? "Weniger Werbung" : key } });
  assert.equal(d.getElementById("chip").style.display, "none");
  removeCosmetics(d);
  assert.equal(d.getElementById("chip").style.display, "inline-flex");
  assert.equal(d.getElementById("chip").style.getPropertyPriority("display"), "important");
  assert.equal(d.getElementById("chip").previousSibling.textContent, " · ");
  assert.equal(d.querySelectorAll("[data-adblockee-hidden]").length, 0);
  dom.window.close();
});

test("banner selectors match complete creative shells while playback and music art stay visible", () => {
  const dom = fixture('<main><div aria-hidden="true" id="banner"><iframe id="leaderboard-ad-element"></iframe></div><div data-testid="ad-companion-card"></div><div data-testid="canvas-ad-container"></div><div data-testid="canvas-ad-player"></div><div data-testid="video-player-ad-wrapper"></div><div data-testid="ad-controls"></div><div data-testid="sponsored-playlist-cover-art"></div></main>');
  const d = dom.window.document;
  for (const selector of ['#banner', '[data-testid="ad-companion-card"]', '[data-testid="canvas-ad-container"]', '[data-testid="canvas-ad-player"]', '[data-testid="video-player-ad-wrapper"]']) {
    assert.equal(dom.window.getComputedStyle(d.querySelector(selector)).display, "none", selector);
  }
  for (const selector of ['[data-testid="ad-controls"]', '[data-testid="sponsored-playlist-cover-art"]']) {
    assert.notEqual(dom.window.getComputedStyle(d.querySelector(selector)).display, "none", selector);
  }
  dom.window.close();
});

test("Premium promotions collapse without removing navigation, account links or restriction notices", () => {
  const dom = fixture(`<header id="navigation"><input aria-label="Search"><button aria-label="Upgrade to Premium">Explore Premium</button><button aria-label="Profile">Profile</button></header>
    <main><div data-testid="premium-upsell-banner" id="premium">Listen without ads <button>Go Premium</button></div>
    <div data-testid="upgrade-banner" id="upgrade">Go Premium</div>
    <div data-encore-id="banner" id="offer">Listen without ads <button aria-label="Go Premium">Go Premium</button></div>
    <div data-encore-id="banner" id="catalogue-restricted-banner">This album requires Premium <button aria-label="Upgrade to Premium">Upgrade</button></div>
    <h1>Go Premium</h1><a href="/premium" id="account">Manage Premium</a><button aria-label="Play">Play</button></main>`);
  const d = dom.window.document;
  for (const selector of ['header button[aria-label="Upgrade to Premium"]', '#premium', '#upgrade', '#offer']) {
    assert.equal(dom.window.getComputedStyle(d.querySelector(selector)).display, "none", selector);
  }
  for (const selector of ['#navigation', 'input', 'button[aria-label="Profile"]', '#catalogue-restricted-banner', 'h1', '#account', 'button[aria-label="Play"]']) {
    assert.notEqual(dom.window.getComputedStyle(d.querySelector(selector)).display, "none", selector);
  }
  removeCosmetics(d);
  assert.notEqual(dom.window.getComputedStyle(d.querySelector('#premium')).display, "none");
  dom.window.close();
});

test("localized upgrade labels and delayed Premium banners are hidden after navigation", async () => {
  const dom = new JSDOM('<main></main>');
  const d = dom.window.document;
  const labels = { 'upgrade.tooltip.title': 'Premium entdecken', 'upgrade.button': 'Premium holen' };
  installCosmetics(d, { Locale: { get: key => labels[key] ?? key } });
  d.querySelector('main').insertAdjacentHTML('beforeend', '<button aria-label="Premium entdecken">Premium holen</button><div data-testid="premium-banner">Go Premium</div><button title="Premium holen">Premium holen</button>');
  await settle();
  for (const node of d.querySelectorAll('main > *')) assert.equal(dom.window.getComputedStyle(node).display, 'none');
  dom.window.close();
});

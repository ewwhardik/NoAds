const DEFAULTS = {
  enabled: true,
  whitelist: [],
  aggressiveMode: false,
  hideImages: true,
  youtubeAdSkip: true,
  blockTrackers: true,
  blockSocialWidgets: true,
  blockCookieNags: true,
  blockPopups: true,
  antiAdblockBypass: true,
  customSelectors: [],
  statsTotal: 0,
  statsBySite: {}
};

const TOGGLE_IDS = [
  "enabled", "hideImages", "blockTrackers", "blockSocialWidgets",
  "blockCookieNags", "youtubeAdSkip", "aggressiveMode",
  "antiAdblockBypass", "blockPopups"
];

async function load() {
  const s = await chrome.storage.sync.get(DEFAULTS);
  TOGGLE_IDS.forEach((id) => { document.getElementById(id).checked = !!s[id]; });
  document.getElementById("totalBlocked").textContent = s.statsTotal || 0;

  renderChips("whitelistList", s.whitelist, removeWhitelistItem, "No sites whitelisted yet.");
  renderChips("selectorList", s.customSelectors, removeSelectorItem, "No custom selectors yet.");
  renderSiteStats(s.statsBySite);
}

function renderChips(listId, items, onRemove, emptyText) {
  const el = document.getElementById(listId);
  el.innerHTML = "";
  if (!items.length) {
    const li = document.createElement("li");
    li.className = "empty-note";
    li.textContent = emptyText;
    el.appendChild(li);
    return;
  }
  items.forEach((item) => {
    const li = document.createElement("li");
    li.className = "chip";
    const span = document.createElement("span");
    span.textContent = item;
    const btn = document.createElement("button");
    btn.textContent = "×";
    btn.title = "Remove";
    btn.addEventListener("click", () => onRemove(item));
    li.appendChild(span);
    li.appendChild(btn);
    el.appendChild(li);
  });
}

function renderSiteStats(bySite) {
  const el = document.getElementById("siteStats");
  el.innerHTML = "";
  const entries = Object.entries(bySite || {}).sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (!entries.length) {
    const li = document.createElement("li");
    li.innerHTML = `<span class="empty-note">No activity recorded yet</span>`;
    el.appendChild(li);
    return;
  }
  entries.forEach(([host, count]) => {
    const li = document.createElement("li");
    const s1 = document.createElement("span"); s1.textContent = host;
    const s2 = document.createElement("span"); s2.textContent = count;
    li.appendChild(s1); li.appendChild(s2);
    el.appendChild(li);
  });
}

function bindSimpleToggle(id) {
  document.getElementById(id).addEventListener("change", (e) => {
    chrome.storage.sync.set({ [id]: e.target.checked });
  });
}

async function removeWhitelistItem(host) {
  const { whitelist } = await chrome.storage.sync.get({ whitelist: [] });
  await chrome.storage.sync.set({ whitelist: whitelist.filter((h) => h !== host) });
  load();
}

async function removeSelectorItem(sel) {
  const { customSelectors } = await chrome.storage.sync.get({ customSelectors: [] });
  await chrome.storage.sync.set({ customSelectors: customSelectors.filter((s) => s !== sel) });
  load();
}

document.addEventListener("DOMContentLoaded", () => {
  load();
  TOGGLE_IDS.forEach(bindSimpleToggle);

  document.getElementById("addWhitelist").addEventListener("click", async () => {
    const input = document.getElementById("whitelistInput");
    const val = input.value.trim().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    if (!val) return;
    const { whitelist } = await chrome.storage.sync.get({ whitelist: [] });
    if (!whitelist.includes(val)) whitelist.push(val);
    await chrome.storage.sync.set({ whitelist });
    input.value = "";
    load();
  });

  document.getElementById("addSelector").addEventListener("click", async () => {
    const input = document.getElementById("selectorInput");
    const val = input.value.trim();
    if (!val) return;
    try { document.querySelector(val); } catch { alert("That doesn't look like a valid CSS selector."); return; }
    const { customSelectors } = await chrome.storage.sync.get({ customSelectors: [] });
    if (!customSelectors.includes(val)) customSelectors.push(val);
    await chrome.storage.sync.set({ customSelectors });
    input.value = "";
    load();
  });

  document.getElementById("resetStats").addEventListener("click", async () => {
    await chrome.storage.sync.set({ statsTotal: 0, statsBySite: {}, statsByCategory: {} });
    load();
  });

  document.getElementById("exportBtn").addEventListener("click", async () => {
    const s = await chrome.storage.sync.get(DEFAULTS);
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "noads-settings.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("importBtn").addEventListener("click", () => {
    document.getElementById("importFile").click();
  });

  document.getElementById("importFile").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await chrome.storage.sync.set({ ...DEFAULTS, ...parsed });
      load();
      alert("Settings imported.");
    } catch (err) {
      alert("Couldn't read that file — is it a NoAds export?");
    }
    e.target.value = "";
  });

  ["whitelistInput", "selectorInput"].forEach((id) => {
    document.getElementById(id).addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        document.getElementById(id === "whitelistInput" ? "addWhitelist" : "addSelector").click();
      }
    });
  });
});

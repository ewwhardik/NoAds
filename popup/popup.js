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
  statsTotal: 0
};

let currentHost = "";
let currentTabId = null;

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; }
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function render(settings, pageCount) {
  const whitelisted = settings.whitelist.includes(currentHost);
  const statusCard = document.querySelector(".status-card");
  const statusLabel = document.getElementById("statusLabel");
  const whitelistBtn = document.getElementById("whitelistBtn");

  document.getElementById("hostLabel").textContent = currentHost || "this page";
  document.getElementById("masterToggle").checked = settings.enabled;
  document.getElementById("ytToggle").checked = settings.youtubeAdSkip;
  document.getElementById("imgToggle").checked = settings.hideImages;
  document.getElementById("trackerToggle").checked = settings.blockTrackers;
  document.getElementById("socialToggle").checked = settings.blockSocialWidgets;
  document.getElementById("cookieToggle").checked = settings.blockCookieNags;
  document.getElementById("bypassToggle").checked = settings.antiAdblockBypass;
  document.getElementById("popupToggle").checked = settings.blockPopups;
  document.getElementById("aggroToggle").checked = settings.aggressiveMode;
  document.getElementById("statTotal").textContent = settings.statsTotal || 0;
  document.getElementById("statPage").textContent = pageCount || 0;
  document.getElementById("bypassLabel").textContent = settings.antiAdblockBypass ? "bypass on" : "bypass off";

  if (!settings.enabled) {
    statusCard.classList.add("paused");
    statusLabel.textContent = "NoAds paused";
  } else if (whitelisted) {
    statusCard.classList.add("paused");
    statusLabel.textContent = "Paused on this site";
  } else {
    statusCard.classList.remove("paused");
    statusLabel.textContent = "Protecting this site";
  }

  whitelistBtn.textContent = whitelisted ? "Resume on this site" : "Pause on this site";
  whitelistBtn.classList.toggle("active", whitelisted);
}

async function refresh() {
  const tab = await getActiveTab();
  currentTabId = tab?.id ?? null;
  currentHost = hostOf(tab?.url || "");

  const settings = await chrome.storage.sync.get(DEFAULTS);
  const badgeKey = `badge_${currentTabId}`;
  const session = (await chrome.storage.session?.get([badgeKey])) ?? {};
  render(settings, session[badgeKey] || 0);
}

function bindToggle(id, key) {
  document.getElementById(id).addEventListener("change", (e) => {
    chrome.storage.sync.set({ [key]: e.target.checked });
  });
}

function bindTabs() {
  const tabs = document.querySelectorAll(".tab");
  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
      document.getElementById(`tab-${btn.dataset.tab}`).classList.remove("hidden");
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  refresh();
  bindTabs();

  bindToggle("masterToggle", "enabled");
  bindToggle("ytToggle", "youtubeAdSkip");
  bindToggle("imgToggle", "hideImages");
  bindToggle("trackerToggle", "blockTrackers");
  bindToggle("socialToggle", "blockSocialWidgets");
  bindToggle("cookieToggle", "blockCookieNags");
  bindToggle("bypassToggle", "antiAdblockBypass");
  bindToggle("popupToggle", "blockPopups");
  bindToggle("aggroToggle", "aggressiveMode");

  document.getElementById("whitelistBtn").addEventListener("click", async () => {
    const { whitelist } = await chrome.storage.sync.get({ whitelist: [] });
    const idx = whitelist.indexOf(currentHost);
    if (idx >= 0) whitelist.splice(idx, 1);
    else whitelist.push(currentHost);
    await chrome.storage.sync.set({ whitelist });
    refresh();
    chrome.tabs.reload(currentTabId);
  });

  document.getElementById("pickerBtn").addEventListener("click", () => {
    chrome.tabs.sendMessage(currentTabId, { type: "NOADS_BLOCK_LAST_ELEMENT" }).catch(() => {});
    window.close();
  });

  document.getElementById("optionsBtn").addEventListener("click", () => chrome.runtime.openOptionsPage());
  document.getElementById("openOptions").addEventListener("click", (e) => {
    e.preventDefault();
    chrome.runtime.openOptionsPage();
  });
});

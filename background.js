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
  statsByCategory: {},
  statsBySite: {}
};

const RULESET_IDS = ["ad_rules", "antiadblock_rules"];

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(DEFAULTS, (stored) => {
    chrome.storage.sync.set({ ...DEFAULTS, ...stored });
  });
  applyEnabledState();
  buildContextMenus();
});

chrome.runtime.onStartup?.addListener(applyEnabledState);

function applyEnabledState() {
  chrome.storage.sync.get(["enabled"], ({ enabled }) => {
    chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: enabled === false ? [] : RULESET_IDS,
      disableRulesetIds: enabled === false ? RULESET_IDS : []
    }).catch(() => {});
  });
}

function buildContextMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "noads-block-element",
      title: "Block this element with NoAds",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "noads-toggle-site",
      title: "Pause / resume NoAds on this site",
      contexts: ["all"]
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  if (info.menuItemId === "noads-block-element") {
    chrome.tabs.sendMessage(tab.id, { type: "NOADS_BLOCK_LAST_ELEMENT" }).catch(() => {});
  }
  if (info.menuItemId === "noads-toggle-site") {
    toggleSiteWhitelist(tab);
  }
});

async function toggleSiteWhitelist(tab) {
  try {
    const host = new URL(tab.url).hostname.replace(/^www\./, "");
    const { whitelist } = await chrome.storage.sync.get({ whitelist: [] });
    const idx = whitelist.indexOf(host);
    if (idx >= 0) whitelist.splice(idx, 1); else whitelist.push(host);
    await chrome.storage.sync.set({ whitelist });
    chrome.tabs.reload(tab.id);
  } catch (_) {}
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "toggle-noads") {
    const { enabled } = await chrome.storage.sync.get({ enabled: true });
    await chrome.storage.sync.set({ enabled: !enabled });
  }
});

chrome.storage.onChanged.addListener((changes) => {
  if (changes.enabled) applyEnabledState();
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "NOADS_BLOCKED") {
    chrome.storage.sync.get(["statsTotal", "statsBySite", "statsByCategory"], (s) => {
      const total = (s.statsTotal || 0) + msg.count;
      const bySite = { ...(s.statsBySite || {}) };
      bySite[msg.host] = (bySite[msg.host] || 0) + msg.count;
      const byCategory = { ...(s.statsByCategory || {}) };
      const cat = msg.category || "ads";
      byCategory[cat] = (byCategory[cat] || 0) + msg.count;
      chrome.storage.sync.set({ statsTotal: total, statsBySite: bySite, statsByCategory: byCategory });
    });

    if (sender.tab?.id) {
      const key = `badge_${sender.tab.id}`;
      chrome.storage.session?.get([key], (res) => {
        const n = (res[key] || 0) + msg.count;
        chrome.storage.session.set({ [key]: n });
        chrome.action.setBadgeText({ tabId: sender.tab.id, text: n > 0 ? String(n) : "" });
        chrome.action.setBadgeBackgroundColor({ tabId: sender.tab.id, color: "#7B61FF" });
      });
    }
    sendResponse({ ok: true });
  }
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session?.remove(`badge_${tabId}`);
});

chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status === "loading") {
    chrome.storage.session?.remove(`badge_${tabId}`);
    chrome.action.setBadgeText({ tabId, text: "" });
  }
});

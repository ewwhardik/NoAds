(() => {
  const HOST = location.hostname.replace(/^www\./, "");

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

  const AD_KEYWORD_RE = /(^|[-_/])(ad|ads|advert|advertisement|sponsor|sponsored|banner-ad|promoted)([-_/]|$)/i;
  const AD_SRC_RE = /(doubleclick|googlesyndication|adservice|amazon-adsystem|adnxs|taboola|outbrain|criteo|pubmatic|openx|moatads|adroll|adform|advertising\.com|adsystem|\/ads\/|ad-banner|adserver)/i;
  const TRACKER_KEYWORD_RE = /(^|[-_/])(track(er|ing)?|analytics|pixel|beacon)([-_/]|$)/i;
  const SOCIAL_SRC_RE = /(platform\.twitter\.com|connect\.facebook\.net\/.*\/(like|share)|widgets\.pinterest\.com|platform\.linkedin\.com)/i;
  const COOKIE_KEYWORD_RE = /(cookie[-_ ]?(consent|banner|notice|bar|law)|gdpr[-_ ]?(consent|banner)|onetrust|cookiebot|cookie-policy|consent-banner)/i;

  let settings = { ...DEFAULTS };
  let lastRightClicked = null;

  function isWhitelisted() {
    return settings.whitelist.some(d => HOST === d || HOST.endsWith("." + d));
  }

  function reportBlocked(n = 1, category = "ads") {
    chrome.runtime.sendMessage({ type: "NOADS_BLOCKED", host: HOST, count: n, category }).catch(() => {});
  }

  function hideEl(el, category = "ads") {
    if (!el || el.dataset.noadsHidden) return;
    el.dataset.noadsHidden = "1";
    el.classList.add("noads-hidden");
    el.style.setProperty("display", "none", "important");
    reportBlocked(1, category);
  }

  function closestContainer(el) {
    let node = el;
    for (let i = 0; i < 3; i++) {
      if (!node.parentElement) break;
      const parent = node.parentElement;
      if (["BODY", "HTML", "MAIN"].includes(parent.tagName)) break;
      if (parent.children.length <= 3) node = parent; else break;
    }
    return node;
  }

  function scanNode(root) {
    if (!settings.enabled || isWhitelisted()) return;

    if (settings.hideImages) {
      root.querySelectorAll?.("img, iframe, ins, div, a").forEach(el => {
        if (el.dataset.noadsHidden) return;

        const src = el.getAttribute("src") || el.getAttribute("data-src") || "";
        const idcls = ((el.id || "") + " " + (el.className || "")).toString();

        if (src && AD_SRC_RE.test(src)) { hideEl(closestContainer(el), "ads"); return; }
        if (AD_KEYWORD_RE.test(idcls)) { hideEl(closestContainer(el), "ads"); return; }
        if (el.hasAttribute("data-ad-slot") || el.hasAttribute("data-ad-client")) { hideEl(el, "ads"); return; }

        if (settings.blockTrackers) {
          if ((el.tagName === "IMG" && el.width <= 2 && el.height <= 2) || TRACKER_KEYWORD_RE.test(idcls)) {
            hideEl(el, "trackers"); return;
          }
        }

        if (settings.blockSocialWidgets && src && SOCIAL_SRC_RE.test(src)) {
          hideEl(closestContainer(el), "social"); return;
        }

        if (settings.blockCookieNags && COOKIE_KEYWORD_RE.test(idcls)) {
          hideEl(el, "cookie"); return;
        }
      });
    }

    if (settings.aggressiveMode) {
      root.querySelectorAll?.('[aria-label*="ponsor" i], [data-testid*="ponsor" i]').forEach(el => hideEl(el, "ads"));
    }

    for (const sel of settings.customSelectors) {
      try { root.querySelectorAll?.(sel).forEach(el => hideEl(el, "custom")); } catch (_) {}
    }
  }

  // --- Element picker support: remember what was right-clicked so the
  // background's context-menu action can hide it and save a selector.
  document.addEventListener("contextmenu", (e) => { lastRightClicked = e.target; }, true);

  function buildSelector(el) {
    if (!el || el === document.body) return null;
    if (el.id) return `#${CSS.escape(el.id)}`;
    if (el.className && typeof el.className === "string") {
      const cls = el.className.trim().split(/\s+/).slice(0, 2).map(c => CSS.escape(c)).join(".");
      if (cls) return `${el.tagName.toLowerCase()}.${cls}`;
    }
    return null;
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === "NOADS_BLOCK_LAST_ELEMENT") {
      const target = closestContainer(lastRightClicked || document.body);
      const selector = buildSelector(target);
      hideEl(target, "custom");
      if (selector) {
        chrome.storage.sync.get({ customSelectors: [] }, ({ customSelectors }) => {
          if (!customSelectors.includes(selector)) {
            customSelectors.push(selector);
            chrome.storage.sync.set({ customSelectors });
          }
        });
      }
      sendResponse({ ok: true, selector });
    }
    return true;
  });

  function init() {
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      if (!settings.enabled || isWhitelisted()) return;

      scanNode(document.documentElement);

      const observer = new MutationObserver((mutations) => {
        if (!settings.enabled || isWhitelisted()) return;
        for (const m of mutations) {
          m.addedNodes.forEach(n => { if (n.nodeType === 1) scanNode(n); });
        }
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    });
  }

  chrome.storage.onChanged.addListener((changes) => {
    for (const k in changes) settings[k] = changes[k].newValue;
  });

  if (document.documentElement) init();
  else document.addEventListener("DOMContentLoaded", init);
})();

(() => {
  const DEFAULTS = { enabled: true, antiAdblockBypass: true, whitelist: [] };
  let settings = { ...DEFAULTS };
  const HOST = location.hostname.replace(/^www\./, "");

  const NAG_TEXT_RE =
    /(disable.{0,20}ad[\s-]?block|turn off.{0,20}ad[\s-]?block|ad[\s-]?block(er)? (is )?(detected|enabled)|whitelist (us|this site)|please.{0,15}ad[\s-]?block|support us by disabling)/i;

  function isWhitelisted() {
    return settings.whitelist.some((d) => HOST === d || HOST.endsWith("." + d));
  }

  function looksLikeOverlay(el) {
    if (!el || el.nodeType !== 1) return false;
    const style = window.getComputedStyle(el);
    const fixedOrModal = style.position === "fixed" || style.position === "sticky";
    const highZ = parseInt(style.zIndex || "0", 10) > 999;
    const bigEnough = el.offsetWidth > 200 && el.offsetHeight > 100;
    return (fixedOrModal || highZ) && bigEnough;
  }

  function sweep(root) {
    if (!settings.enabled || !settings.antiAdblockBypass || isWhitelisted()) return;
    const candidates = root.querySelectorAll?.("div, section, aside, dialog") || [];
    candidates.forEach((el) => {
      if (el.dataset.noadsChecked) return;
      const text = (el.innerText || "").slice(0, 300);
      if (text && NAG_TEXT_RE.test(text) && looksLikeOverlay(el)) {
        el.dataset.noadsChecked = "1";
        el.style.setProperty("display", "none", "important");
        unlockScroll();
        chrome.runtime.sendMessage({ type: "NOADS_BLOCKED", host: HOST, count: 1, category: "antiAdblock" }).catch(() => {});
      } else {
        el.dataset.noadsChecked = "1";
      }
    });
  }

  function unlockScroll() {
    // Nag overlays commonly lock scroll via inline style or a class on
    // <html>/<body>. Clear the usual suspects once we've removed the nag.
    [document.documentElement, document.body].forEach((node) => {
      if (!node) return;
      if (node.style.overflow === "hidden") node.style.overflow = "";
      if (node.style.position === "fixed") node.style.position = "";
      ["no-scroll", "noscroll", "modal-open", "overflow-hidden", "ab-lock"].forEach((c) =>
        node.classList.remove(c)
      );
    });
  }

  function init() {
    chrome.storage.sync.get(DEFAULTS, (stored) => {
      settings = { ...DEFAULTS, ...stored };
      sweep(document.documentElement);
      const obs = new MutationObserver((muts) => {
        for (const m of muts) {
          m.addedNodes.forEach((n) => { if (n.nodeType === 1) sweep(n); });
        }
      });
      obs.observe(document.documentElement, { childList: true, subtree: true });
    });
  }

  chrome.storage.onChanged.addListener((changes) => {
    for (const k in changes) settings[k] = changes[k].newValue;
  });

  if (document.documentElement) init();
  else document.addEventListener("DOMContentLoaded", init);
})();

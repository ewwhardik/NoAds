/*
 * NoAds — anti-adblock-detection layer.
 * Runs in the page's MAIN world at document_start, before site scripts.
 * Most "please disable your ad blocker" nags work by (a) loading a small
 * bait script/element that a blocker would normally remove, then checking
 * if it's gone, or (b) calling into known ad-tech globals and checking for
 * a thrown/undefined result. We pre-define the common ones as benign,
 * harmless values so those checks pass, and never blanket-remove the bait
 * element itself (that's handled separately/carefully in hide.css).
 */
(() => {
  try {
    const noop = () => {};
    const noopReturnTrue = () => true;

    // --- Common globals many detector scripts probe for ---
    const stubs = {
      canRunAds: true,
      __adblockDetected: false,
      adBlockDetected: false,
      isAdBlockActive: false,
    };
    for (const [key, val] of Object.entries(stubs)) {
      try {
        if (!(key in window)) {
          Object.defineProperty(window, key, {
            value: val, writable: true, configurable: true,
          });
        }
      } catch (_) {}
    }

    // --- adsbygoogle (Google Ads) push queue: keep it a harmless array-like
    // object instead of undefined, so "typeof adsbygoogle === 'undefined'"
    // style checks don't fire, without actually loading real ad creatives.
    try {
      if (!window.adsbygoogle || !Array.isArray(window.adsbygoogle)) {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push = window.adsbygoogle.push || noop;
        window.adsbygoogle.loaded = true;
      }
    } catch (_) {}

    // --- googletag stub: enough surface area that a "googletag.apiReady"
    // check resolves without pulling real ad-manager code.
    try {
      if (!window.googletag) {
        window.googletag = {
          cmd: { push: (fn) => { try { fn && fn(); } catch (_) {} } },
          apiReady: true,
          pubads: () => ({
            addEventListener: noop,
            refresh: noop,
            enableSingleRequest: noop,
            collapseEmptyDivs: noop,
          }),
          defineSlot: () => ({ addService: () => ({}) }),
          enableServices: noop,
          display: noop,
        };
      }
    } catch (_) {}

    // --- Known third-party anti-adblock detection libraries. If a site
    // loaded one before we could block the network request, neutralize
    // the object it exposes so its callbacks report "no blocker found".
    const killLib = (name, shape) => {
      try {
        Object.defineProperty(window, name, {
          configurable: true, writable: true, value: shape,
        });
      } catch (_) {}
    };
    killLib("fuckAdBlock", { onDetected: noop, onNotDetected: (fn) => fn && fn(), check: noop });
    killLib("FuckAdBlock", function () { return { onDetected: noop, onNotDetected: (fn) => fn && fn(), check: noop }; });
    killLib("blockAdBlock", { onDetected: noop, onNotDetected: (fn) => fn && fn(), check: noop });
    killLib("BlockAdBlock", function () { return { onDetected: noop, onNotDetected: (fn) => fn && fn(), check: noop }; });
    killLib("adblockDetector", { init: noop });

    // --- Neutralize thrown-error style checks: some scripts wrap an ad
    // script call in try/catch and flag adblock if it throws. Swallow
    // errors originating from known bait filenames instead of surfacing
    // them, so the page's own error handler never sees a "blocked" signal.
    window.addEventListener("error", (e) => {
      const src = (e && e.filename) || "";
      if (/\b(ads|advert|banner|doubleclick|adsbygoogle)\b/i.test(src)) {
        e.stopImmediatePropagation();
      }
    }, true);
  } catch (_) {
    // Fail silent — never break the host page.
  }
})();

/*
 * NoAds — popup/popunder blocker.
 * Ad popunders almost always call window.open() from code that isn't a
 * direct synchronous result of a real click (timers, mouseover, injected
 * onclick on unrelated wrapper divs). We don't block window.open outright
 * (that would break real "share" / OAuth popups) — instead we only allow
 * it through a short trust window right after a genuine, trusted user
 * gesture, and only once per gesture.
 */
(() => {
  try {
    let trustedUntil = 0;
    let usedThisGesture = false;

    const markGesture = (e) => {
      if (!e.isTrusted) return;
      trustedUntil = Date.now() + 1200;
      usedThisGesture = false;
    };
    ["click", "mousedown", "keydown"].forEach((t) =>
      window.addEventListener(t, markGesture, true)
    );

    const nativeOpen = window.open.bind(window);
    window.open = function (...args) {
      const withinTrustWindow = Date.now() < trustedUntil;
      if (withinTrustWindow && !usedThisGesture) {
        usedThisGesture = true;
        return nativeOpen(...args);
      }
      // Swallow the popunder; return a dummy object so poorly-written ad
      // scripts calling methods on the result don't throw and break the page.
      return {
        closed: true, close() {}, focus() {}, blur() {},
        postMessage() {}, location: { href: "" },
      };
    };
  } catch (_) {}
})();

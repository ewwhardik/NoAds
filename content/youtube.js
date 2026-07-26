(() => {
  const DEFAULTS = { enabled: true, youtubeAdSkip: true, whitelist: [] };
  let settings = { ...DEFAULTS };
  let wasMuted = false;

  const YT_AD_SELECTORS = [
    "ytd-display-ad-renderer",
    "ytd-promoted-sparkles-web-renderer",
    "ytd-in-feed-ad-layout-renderer",
    "ytd-ad-slot-renderer",
    "ytd-banner-promo-renderer",
    "#masthead-ad",
    "ytd-companion-slot-renderer",
    ".ytd-video-masthead-ad-v3-renderer",
    "ytd-statement-banner-renderer"
  ];

  function hideStatic() {
    if (!settings.enabled || !settings.youtubeAdSkip) return;
    YT_AD_SELECTORS.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        el.style.setProperty("display", "none", "important");
      });
    });
  }

  function handleVideoAd() {
    if (!settings.enabled || !settings.youtubeAdSkip) return;
    const player = document.querySelector(".html5-video-player");
    const video = document.querySelector("video");
    if (!player) return;

    const isAd = player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting");

    const skipBtn = document.querySelector(
      ".ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button"
    );
    if (skipBtn) { skipBtn.click(); return; }

    const closeOverlay = document.querySelector(".ytp-ad-overlay-close-button");
    if (closeOverlay) closeOverlay.click();

    if (isAd && video) {
      if (!wasMuted) { wasMuted = video.muted; }
      video.muted = true;
      // Jump to the end so the ad break finishes immediately once
      // skip becomes available / the segment ends.
      if (video.duration && isFinite(video.duration)) {
        video.currentTime = video.duration;
      }
      video.playbackRate = 16;
    } else if (video && video.playbackRate !== 1) {
      video.playbackRate = 1;
      video.muted = wasMuted;
    }
  }

  function tick() {
    hideStatic();
    handleVideoAd();
  }

  chrome.storage.sync.get(DEFAULTS, (stored) => {
    settings = { ...DEFAULTS, ...stored };
    setInterval(tick, 400);
    const obs = new MutationObserver(hideStatic);
    obs.observe(document.documentElement, { childList: true, subtree: true });
  });

  chrome.storage.onChanged.addListener((changes) => {
    for (const k in changes) settings[k] = changes[k].newValue;
  });
})();

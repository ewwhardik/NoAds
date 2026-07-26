# NoAds — Ad Blocker by Hardik

GitHub: https://github.com/ewwhardik

## Install (unpacked — not on the Chrome Web Store)
1. Unzip `noads.zip` somewhere permanent (Chrome loads it live from disk, so don't delete the folder after installing).
2. Go to `chrome://extensions`.
3. Turn on **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the unzipped `noads` folder.
5. Pin the NoAds icon for quick access. Default shortcut: **Alt+Shift+A** toggles it on/off from anywhere.

## What it does

**Blocking**
- Network-level: blocks ~30 known ad/tracker domains before they load (Doubleclick, Google Syndication, Taboola, Criteo, etc.)
- Cosmetic: hides ad banners, sponsored cards, tracking pixels, social-widget embeds, and cookie-consent nags via pattern matching + a live MutationObserver
- YouTube: auto-skip/fast-forward video ads, hide feed/masthead/companion ad units
- Popup/popunder blocker: blocks `window.open()` calls that aren't a direct result of your click, without breaking real share/login popups

**Anti-adblock-detection bypass**
- Blocks known anti-adblock vendor scripts (BlockAdBlock, Admiral, Sourcepoint, etc.) at the network level, before they can run
- Stubs common detection globals (`canRunAds`, `adsbygoogle`, `googletag`, and known detector-library objects) so "is an ad blocker running?" checks pass cleanly
- Detects and removes "please disable your ad blocker" nag overlays, and unlocks the page scroll they often freeze
- Deliberately avoids blanket-hiding generic bait elements (the classic `.ad` / `.ads` div some detectors plant to see if it gets removed) — real ad slots are matched more precisely instead, so the bait doesn't trip

Nothing is 100% undetectable forever — some sites roll out custom checks faster than any list can track — but this covers the overwhelming majority of nags you'll hit day to day. If a site ever breaks, hit "Pause on this site" from the popup.

**Extra tools**
- Right-click any element → **"Block this element with NoAds"** (or use the picker button in the popup) to hide something site-specific and save it as a custom filter
- Export/import your whole settings file (whitelist, filters, toggles) as JSON

## Customization
- **Popup**: master on/off, live per-page + all-time counters, tabbed Filters / Power / This-Site panels, per-site pause, element picker
- **Options page** (gear icon in popup): category toggles, anti-adblock bypass controls, whitelist manager, custom CSS selectors, per-site stats, backup/restore

## Notes
- All stats are stored locally via `chrome.storage` — nothing is sent anywhere.
- "Aggressive mode" can occasionally hide non-ad content on sites that mislabel sections as "sponsored" — off by default.

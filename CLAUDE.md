# SintBot website

Public repository [sint908/sintbot-site](https://github.com/sint908/sintbot-site) for sintbot.com. **Pushing main deploys.** This file holds current rules only: replace a rule when it changes, do not append a dated log (history is in git).

## What the site says

- SintBot is a free, open-source personal AI agent on the user's own computer (Mac or Windows), and a team's teammate in a shared channel. Name Slack and Feishu as the places it is messaged; Slack first in English. WeCom is not offered: its guide addresses only redirect to the install guide.
- Claude Code and Codex are what runs the work; Claude, GPT, GLM, MiniMax, DeepSeek and Kimi are models or providers. Do not mix the two, and do not name or hint at relay services: say official keys or "Anthropic-compatible service".
- Changing model or thinking depth with the same provider continues the conversation; changing provider, or Claude Code ↔ Codex, starts a new one. Saved project notes stay.
- English copy says "channel" and "your computer". The brand line is "your agents in the group chat" / 「把你的 Agents 接进项目群」; do not reword it.
- Free and open source goes with the licence name, PolyForm Shield 1.0.0, which never changes with copy. No prices, offers or payment links. No removed-feature notices, old-version notes or unfinished-feature lists.
- SintLab is author and publisher, as a name without a link. No personal account anywhere on the site, its metadata or this repository.
- Describe the product separately from what a given version ships; installation steps match the released package exactly.
- Comparison page: claims about official products carry a source and date. Recheck the official documentation before editing them.
- `privacy.html` states what the software and the site really do. Update it with any new request, stored value or kind of event.
- `keyword-research.html` is the Google Ads API record: keep the address live, `noindex`, out of the sitemap, and true to the read-only, own-account tool.

## Where things live

| What | Source | Generate |
| --- | --- | --- |
| Homepage copy, EN and ZH | `app.js` translations | `node scripts/build-zh.mjs` writes `index.html`, `zh/index.html`, `llms.txt`, `llms-full.txt` |
| Guides | `guide/**` and `zh/guide/**`, edited directly, both languages together | `build-guide-seo.mjs` for metadata, then `build-zh.mjs` |
| Changelog | `CHANGELOG*.json` at the public repository's version tag | `node scripts/changelog.mjs`; never by hand |
| Version numbers | `<span data-current-version>` in guides, `VERSION` | `sync-version.mjs --write --guides-reviewed` after reading the guides |
| Desktop version and download links | homepage `_aarch64.dmg` link | `build-zh.mjs`; `download.js` derives the Intel link |
| `install.sh`, `install.ps1` | identical to the product repository | copied at release |
| Mark, wordmark, avatar, spark, icons, share images | brand scripts kept outside this repository | never edit the SVG paths by hand |

## Before committing

1. `node scripts/build-zh.mjs --check`, `node scripts/build-guide-seo.mjs --check`, `node scripts/check-lastmod.mjs`, `node --check app.js`, and `node --test scripts/track-source.test.mjs` if `track.js` changed.
2. `sitemap.xml` `lastmod` is today (Beijing time) for every page whose text changed.
3. Changed CSS or script: bump its `?v=` on every page that loads it, or returning readers get the cached file.
4. Titles within about 62 characters, descriptions within about 155.
5. Look at desktop and 390px, both languages, light and dark: no sideways overflow. Use `?lang=en` for English, `?notrack=1` to stay out of the statistics, `?flow=off` to switch the moving background off. Headless Chrome on the old Mac runs at about 15 frames a second, so it says nothing about smoothness.
6. Deploy only after the npm package and version tag exist. The hourly version sync must not publish mismatched copy.

Keep `CNAME`, verification files and `_config.yml` exclusions. Internal documents are not published.

## Design

The brand guideline (v2.7) is the authority. In this repository:

- Tokens are at the top of `styles.css`; brand rules at the end of `styles.css` and `guide.css`. Use tokens, or add a dark counterpart beside the dark block. `data-theme="dark"` only swaps values; there is no second set of rules. A new page copies the inline theme line in the head and the `theme.js` tag.
- Black, white and grey. Signal orange `#ff611a` only for something in progress, at most one per screen; never in the mark, links or decoration. Chat windows keep each app's own colours.
- Aspekta 400 and 500, Fragment Mono for labels and code; Chinese uses system fonts without negative tracking in running text. Text sizes come from 10 / 11 / 12 / 13, 15 / 16 / 18, 20 / 24 / 28 / 32 / 36 / 42; big titles use `clamp()`.
- Matt plates, engraved lines, short shadows; no large gradients, long shadows or glows. Radii 2 / 4 / 8 / full. No pictures of hardware we do not have.
- `favicon.svg` is the mark on light grounds and the tab icon; `favicon-reversed.svg` only on dark grounds. Beside it the name is the drawn wordmark (`assets/wordmark.svg`, ratio 4.4836, as a CSS mask over real text), never type.
- Icons: one 1.25px line set. `.ico` sets only `--s`; never set a stroke width.
- Keys follow the page language. Copy keys are a glyph with an accessible name. Chinese headings use `.zh-title-line` spans, no decorative commas or final full stops.
- Hover rules go inside `@media(hover:hover) and (pointer:fine)`. Focus rings take the colour of the ground's text.

## Motion

- Everything is complete and readable without scripts and with reduced motion. Headings and text never wait for scrolling; only rules, numbers and ornament animate.
- Nothing loops off screen and nothing animates a layout property. Smoothness comes first: full frame rate on an M4 Mac mini, a 2018 Intel MacBook is the weakest to allow for.
- Demo and use-case windows are timed in the markup (`data-at`, `data-step`, `data-in` / `data-out`, `data-type`, `data-duration`) and played by `motion.js`. What a scene shows must be true of the product: in Slack a follow-up joins a running task only inside its thread with an @mention, and commands start with `!`.
- `flow.js` is the moving background: sparks turn with the flow and drift nearer and further, with no glow, breathing or flashing (each was tried and removed). It drops to fewer points, then to the still texture, when frames are slow or WebGL2 is missing.
- Phones: the demo window is as tall as its scene, a sideways swipe changes scene, vertical swipes scroll.

## Analytics

Umami plus `track.js` on every page; all events are listed at the top of that file and carry `page` and `lang`. Keep event names stable. Record nothing people type and no identifiers; attribution lives in tab session storage for 30 minutes. No Google Analytics.

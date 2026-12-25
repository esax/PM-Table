# 総理の食卓 / 首相的餐桌 (Prime Minister's Table)

An interactive 16-bit RPG/dungeon-style dining map of Japanese Prime Ministers (Yoshihiko Noda, Shinzo Abe, Yoshihide Suga, Fumio Kishida, Shigeru Ishiba, Sanae Takaichi) from September 2, 2011 to December 15, 2026.

## Features
- **Trilingual i18n** (`ja`, `zh-Hant`, `zh-Hans`, plus `en` ready in `js/i18n.js`)
- **16-bit Pixel-Art PM Portraits** + Pixel Heart visit counters (red hearts for 1–5 visits, gold heart × N for 6+ visits)
- **Leaflet + MarkerCluster** interactive map with warm retro parchment tiles
- **518 geocoded restaurants** covering 1,405 visits, with Tabelog scores & direct links

## Live site

[https://esax.github.io/PM-Table/](https://esax.github.io/PM-Table/)

Published from this repository by GitHub Pages (Actions). No build step.

## Data

- **首相動静** — official Prime Minister's Office dinner logs (dates, companions, venues)
- **官邸ログ kanteilog.com / 各社首相動静** — structured daily logs used for the Noda records
- **食べログ** — Tabelog scores and restaurant pages

## Local preview

Serve the repository root with any static server (for example `python3 -m http.server 8080`). Asset URLs are relative, so the same files work locally and under the `/PM-Table/` Pages subpath.

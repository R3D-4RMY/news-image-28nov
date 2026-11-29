# News Image 28 Nov 2026

[![make.fun](https://make.fun/b/news-image-20261128/badge.svg)](https://make.fun/bounty/news-image-20261128)
[![GitHub](https://img.shields.io/badge/github-R3D--4RMY%2Fnews--image--28nov-blue)](https://github.com/R3D-4RMY/news-image-28nov)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A code-drawn newspaper front page summing up Saturday 28 November 2026:
**THE WORLD TODAY** — quake shakes Southern California, Macy's 100th parade
two days late, Trump holds course after the midterm rebuke, Taiwan votes,
Russia fires 162 drones at Ukraine, and more of the day in brief.

Bounty: [news-image-20261128 on make.fun](https://make.fun/bounty/news-image-20261128)

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png — 1024x1024, deterministic (two runs, same bytes)
```

`main.ts` (Node 22, standard library only) draws the whole page in code —
vector shapes and a 5x7 bitmap font — and encodes the PNG itself. No
network, no clock, no randomness, no external images.

## Stories in the image

- **Lead:** Magnitude-5.0 earthquake off Manhattan Beach, Southern
  California, followed by a second large shock and dozens of aftershocks;
  glass shattered at LAX, a Delta jet aborted its landing.
- **New York:** Macy's 100th Thanksgiving parade staged its first-ever
  weather-delayed do-over on Saturday — 100 balloons, 1,000 clowns, two
  days late after the Thanksgiving nor'easter; power restored to hundreds
  of thousands.
- **Washington:** Trump sticking to his agenda after the midterm rebuke
  gave Democrats the House and Senate; no pivot expected.
- **Taipei:** Taiwan local elections — KMT held northern strongholds,
  Taipei Mayor Chiang Wan-an re-elected with about 54%; DPP gained in the
  south and centre, six major cities split 3-3.
- **Kyiv:** Russia launched 162 drones at Ukraine overnight into Saturday
  (74 jet-powered, 141 shot down or jammed); 10 killed, 55 injured.
- **Also:** Netanyahu offered Eisenkot first turn as PM in a rotation unity
  government; US disabled a ship breaching the Iran blockade in the Gulf of
  Oman; Houthi strike hit the Aramco Jazan refinery; Kuwait drone attack
  killed 2 Italian technicians; EU failed to approve a €45bn loan for
  Ukraine; FCC cleared SpaceX's plan for one million satellites; Argentina
  banned its central bank from printing money; Brent crude about $95.44.

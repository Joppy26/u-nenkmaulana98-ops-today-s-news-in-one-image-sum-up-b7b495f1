# The World Today — Sunday 6 December 2026

[![make.fun bounty](https://make.fun/badge/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1)
[![rank](https://make.fun/badge/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1/Joppy26/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1/rank.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1)
[![reward](https://make.fun/badge/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1/Joppy26/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1/reward.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1)

A single newspaper-style front page summing up the world news of Sunday
6 December 2026, rendered as one PNG image (1024x1024, under 1 MiB).

## What the page shows

- **Lead story:** Hostages held at the Reko Diq copper mine in Pakistan
  (Reuters / AP reports, 6 December 2026).
- **Washington:** Trump picks Mike Waltz as White House press secretary
  (AP, 6 December 2026).
- **Economy:** US sheds 6,000 jobs in November (Dow Jones, 6 December 2026).
- **China:** 26 killed in a highway tunnel fire (Xinhua, 6 December 2026).
- **Middle East:** Gaza stabilisation force could arrive within a month
  (AP, 6 December 2026).
- **Washington:** John Bolton sentenced to six months in prison
  (AP, 6 December 2026).
- **Sport:** Gukesh draws game eight of the World Chess Championship
  (reports, 6 December 2026).
- **Markets strip:** US stocks slide; Bitcoin below $50,000
  (Dow Jones, 6 December 2026).

Every story on the page names its source and the date 6 December 2026.
All news content is embedded in the entry; the program makes no network
calls.

## How to run it

Requires Node 22 or later (the grader runs Node 22.23.4). No dependencies
to install — the program uses only the Node standard library, renders its
own stroke font, and encodes its own PNG.

```sh
node main.ts
```

This writes `/output/entry.png`. To write elsewhere, pass a directory:

```sh
node main.ts /tmp/news-out
```

The output is deterministic: repeated runs produce byte-identical PNGs.

## How it works

- `main.ts` — the whole entry: canvas, stroke font (vector glyphs drawn as
  thick line segments), seven hand-drawn scene illustrations, the newspaper
  layout, and a hand-rolled PNG encoder (zlib from the Node standard
  library for DEFLATE).

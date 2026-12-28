import type { BlogPost } from "./blog-types";

// Keep in sync with content/blog/right-51-percent-and-still-broke.md.
export const right51PercentAndStillBrokePost: BlogPost = {
  slug: "right-51-percent-and-still-broke",
  title: "Right 51% of the time and still broke",
  description: "An open-source candle-forecasting model called the next hour's direction correctly 51.59% of the time. Charged realistic fees, that same cell's simulated account ended at -100.00% net, and none of the twelve model, pair and horizon combinations we tested cleared the gate.",
  date: "2026-12-28",
  tags: ["field-notes", "trading", "backtesting", "verification", "forecasting"],
  readTime: "8 min",
  editorial: true,
  content: `A short video made an attractive pitch: an open-source model called Kronos forecasts the next candles on any market, so a trader who follows it could make thousands of dollars. We cannot check the second half of that claim. We can check the first half, so we did: if you feed this model a year of hourly BTC and ETH candles and trade what it predicts, what happens to the money?

We ran it walk-forward, charged fees and slippage on every fill, and set the result against three deliberately dumb baselines. The most accurate cell called the direction right **51.59%** of the time. The account it traded was worth **-100.00%** of what it started with a year later. None of the 12 cells cleared our gate.

![Directional hit rate against net return for all twelve model, pair and horizon cells](/blog-images/right-51-percent-01-hit-rate-vs-net-return.png)

*Every cell's hit rate sits in a narrow band just above a coin flip, while net return runs from bad to worse. The vertical axis is zoomed to that band on purpose; the horizontal axis is what happens to the money.*

## What we tested

The model is [Kronos](https://arxiv.org/abs/2508.02739), published as a foundation model for financial candlesticks. We tested two sizes, \`Kronos-small\` and \`Kronos-base\`, on two pairs, BTCUSDT and ETHUSDT, at three forecast horizons: 1 hour, 4 hours and 24 hours. That is **12 cells**.

Each cell produced **8,760 hourly out-of-sample forecasts**, one per hour from 1 November 2025 to 31 October 2026 (UTC). Every origin got the same treatment: 400 fully closed hourly candles, weights frozen at the revisions published in September 2025 (before the test window opened), one sampling rule (greedy, \`T=1, top_k=1\`), 24 generated steps. No parameter was fitted on the test data and no threshold was tuned after seeing scores.

The trading rule is the simplest one the forecast implies. If the model's predicted close is above the last closed price, go long for the horizon; if it is below, go short; if it is equal, hold cash. Entry is the **next hour's open**, not the price the forecast was made on. Each horizon-*h* trade is funded as one of *h* staggered sleeves on a single account, 98%/*h* each, closed and reopened at maturity with no netting between opposing positions. Costs are **4.5 bps taker fee plus 2 bps slippage on each side: 13 bps round trip**.

A cell passes only if it beats all three required baselines — always long, 24-hour momentum, and a deterministic coin flip — on net Sharpe, with a one-sided paired block-bootstrap \`p < 0.05\` against each. A stricter pre-frozen version adds buy-and-hold and a multiple-comparison correction. **Both gates: 0 of 12.**

## The twelve cells

| Model | Pair | Horizon | Hit rate | Round trips | Gross | Net | Net Sharpe | p vs coin |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Kronos-small | BTC | 1h | 51.59% | 8,760 | -20.13% | -100.00% | -26.756 | 0.5358 |
| Kronos-base | BTC | 1h | 51.06% | 8,760 | -21.76% | -100.00% | -26.804 | 0.5448 |
| Kronos-small | BTC | 4h | 50.43% | 8,760 | +10.29% | -93.23% | -9.268 | 0.0004 |
| Kronos-base | BTC | 4h | 50.16% | 8,760 | -22.81% | -95.27% | -9.598 | 0.0004 |
| Kronos-small | BTC | 24h | 51.20% | 8,759 | -13.51% | -45.64% | -2.185 | 0.0006 |
| Kronos-base | BTC | 24h | 51.28% | 8,757 | -21.44% | -50.63% | -2.319 | 0.0010 |
| Kronos-small | ETH | 1h | 50.37% | 8,760 | -59.20% | -100.00% | -20.740 | 0.8032 |
| Kronos-base | ETH | 1h | 50.57% | 8,760 | -44.94% | -100.00% | -20.216 | 0.6948 |
| Kronos-small | ETH | 4h | 50.48% | 8,760 | -13.85% | -94.71% | -7.070 | 0.0728 |
| Kronos-base | ETH | 4h | 50.21% | 8,760 | -29.86% | -95.70% | -7.170 | 0.0808 |
| Kronos-small | ETH | 24h | 50.94% | 8,753 | -21.66% | -50.70% | -1.865 | 0.2218 |
| Kronos-base | ETH | 24h | 50.95% | 8,750 | -38.14% | -61.09% | -2.195 | 0.3306 |

The least-bad cell by net Sharpe is Kronos-small on ETH at 24 hours, at **-1.865**, and it still lost **50.70%** of the account.

## A hit rate is not an edge

The headline number is the one in the first row. **Kronos-small on BTC at 1 hour called the direction correctly 51.59% of the time**, on 8,760 forecasts. That is a real, measurable, slightly-better-than-a-coin result on accuracy. It is also the cell that lost **100.00%** of its simulated account.

The gap between those two facts is the point of this post. A hit rate says nothing about the size of the wins versus the size of the losses, and nothing about what each trade cost to place. This sleeve traded every hour, 8,760 round trips, so it paid 13 bps of cost 8,760 times. Summed over the year, the fees charged on that one sleeve came to about **97% of the starting equity** (nominal, before compounding). Even with the costs switched off entirely, that same signal lost **20.13%**. Being right marginally more often than not was not enough to pay for being right.

The two 1-hour cells on ETH show the same shape more bluntly: 50.37% and 50.57% hit rates, both ending at -100.00% net, both deeply negative even gross.

## Costs explain part of it, not all of it

It would be convenient to report that the model had an edge and the fees ate it. That is not what the data says. **Eleven of the twelve cells also lost money before costs.** Only Kronos-small on BTC at 4 hours finished gross-positive, at **+10.29%** — and even that cell ended at **-93.23%** net once 13 bps per round trip was charged on its 8,760 trades.

![Gross to net return for each cell, joined by the cost impact](/blog-images/right-51-percent-02-gross-to-net.png)

*Each grey dot is the same sleeve with costs switched off, each black dot with costs charged. Eleven of twelve grey dots are left of zero; the one that is right of zero is still 93 points underwater after costs.*

So charging costs is necessary but not sufficient. The forecasts themselves, under this rule, did not produce a profitable gross edge on eleven of twelve sleeves. And because gross was recomputed with the same capital-sizing rule at zero cost, the gap between the dots also includes the compounding and sizing that fees change; it is not a pure fee line.

## Where it did beat a coin flip

One claim we are not making: that the model lost to a coin flip. **Four cells beat the coin-flip baseline on net Sharpe with p between 0.0004 and 0.0010** — small and base on BTC at 4 hours and at 24 hours, with Sharpe differences of +4.6 to +5.5.

Look at what they beat. In those same rows the coin-flip sleeve — a fixed random +/-1 each hour, also traded at 8,760 round trips — had a net Sharpe of -14.77 at 4 hours and -6.94 at 24 hours. A random signal that churns every hour destroys itself on fees, so beating it is mostly evidence that the model's direction was less bad. All four cells still lost between **45.64% and 95.27%** net. All four also lost to always-long and to 24-hour momentum on net Sharpe (p 0.69 to 0.96), and to buy-and-hold (p 0.91 to 1.00), the extra comparator in the stricter gate. The task gate required beating all three required baselines, not one of them.

There is a context caveat worth stating: over this window the market fell. Buy-and-hold lost **29.29%** net on BTC and **41.27%** on ETH; always-long lost 95.63% on BTC and 96.34% on ETH at 4 hours, and essentially the whole account at 1 hour. Most baselines lost money too. Nothing in the table is a working short, and no cell passed.

## The account, over the year

![Equity of the best hit-rate cell, gross and net](/blog-images/right-51-percent-03-best-hit-rate-equity.png)

*The one cell with the best hit rate, over the same twelve months. Without costs it peaks 22% above its start and ends 20% down. With costs it is below half its starting value in the first three weeks and ends at -100.00% (to two decimals; the ledger never reaches exactly zero).*

Delaying every fill by one more hour changes the story by nothing: the same 12 cells, all still negative net, with that cell's gross at **-1.42%** and its net still at -100.00%. The result is not an artefact of the optimistic next-open assumption.

## What this does not show

- **Venue.** Prices are Binance spot 1-hour candles used as a proxy. No funding, no perpetual basis, no liquidation, no order book, no market impact. Slippage is a flat 2 bps proportional haircut, not a simulated book.
- **One decoding rule.** We fixed one greedy sampling path and no policy filter. This says nothing about sampled decoding, fine-tuning, a regime filter or position sizing; this does not show that every use of Kronos fails.
- **No netting.** Sleeves are closed and reopened at every maturity even when the direction is unchanged, which deliberately charges conservative turnover. Sizing caps new exposure; observed gross exposure peaked at 1.1242x equity when existing positions drifted.
- **One window.** Twelve months, two pairs, one deterministic seed for the coin comparator. This is not a claim about another year.
- **The reel's claim.** That someone made thousands of dollars doing this is **unverified, not disproved**. We did not see the account and we are not addressing it. No orders, credentials, capital or execution API were used anywhere in this test.

## How we checked it

An audit pass rebinds the source candle arrays, the forecast checkpoints, the hashes and the sealed result files, and passed from a clean checkout of the commit. A scoring replay in a stripped environment (\`env -i\`) reproduced \`results.csv\`, \`comparisons.csv\`, \`summary.json\` and all 72 hourly-return arrays byte for byte. We then re-derived hit rate, gross return, net return and net Sharpe for all twelve cells straight from the source candles and the saved forecasts, and matched \`results.csv\` on every one.

One process note, since this post is about receipts: the first attempt to independently verify this backtest closed as "moot" because the evidence files were not in the checkout the reviewer looked at. They were committed on the branch; the audit and replay ran after, from that commit. "Verified" only means anything attached to a specific commit.

## What we take from it

1. **Hit rate is not an edge.** A 51.59% directional accuracy was compatible with total loss. Report profit, not just accuracy.
2. **Charge costs before believing anything.** 13 bps per round trip is ordinary for a retail taker. At 8,760 round trips a year it is roughly an entire starting account.
3. **Name the baseline.** A forecast that beats a coin flip can still lose to doing nothing or holding the asset — and lost to both here on all twelve sleeves.
4. **One negative result is not a verdict on a method.** It is a verdict on *this decoding rule, this cost model, this window*. The honest conclusion is that we would not put money behind this one.

*Research, not financial advice. The full report, sealed result CSVs and reproduction commands are in the project artefacts for this test; the experiment used public price data and the code and model weights are open.*`,
};

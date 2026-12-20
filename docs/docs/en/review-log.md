# Statistics and the review log

The original plugin already shows forecast, intervals, eases and card types (see
[Statistics](flashcards/statistics.md)). This fork adds a **review log** and analytics built on it. All of
it is on _Settings → Statistics_.

## The review log

Every answer you give is appended to a local log (kept in `data.json`, the most recent **20 000**
entries). An entry holds: which card (note path + card index + front text), which top-level deck
("subject"), the grade (Again/Hard/Good/Easy) and the time. Reviews you did in Anki and pulled in by
the [Anki sync](anki-sync.md) are logged with their real time.

- **Existing collections:** the first time the plugin sees your cards after installing the log, it adds
  **one synthetic entry per already-scheduled card** (its last review date, estimated from the due date
  and interval). These entries feed the calendar, streak and totals, but **not accuracy or leech
  detection**, so they cannot distort your real numbers. Badges they would earn are granted silently.
- **Editing a card's front text** gives it a new identity in the log (same rule as its schedule).
- Nothing in the log changes any card's schedule.

Since this version each entry also records the card's **state before the answer** (new, learning, young,
mature) and its **interval after it**. Older entries lack these fields and are skipped by the
true-retention numbers below.

## True retention

On the statistics page, **True retention** shows how often you actually remembered cards that were
already in the review state, the way Anki defines it: of the answers given to cards that were not new and
not in learning steps, the share that was **not Again** (Hard counts as remembered). Three rows (young
cards under 32 days, mature cards, all), each with the last 30 days and all time, e.g. `91% (45/49)`.
With FSRS your **desired retention** is shown next to it, so you can see whether the scheduler delivers
what you asked for.

!!! note "📸 SCREENSHOT: true-retention"
**Save as:** `docs/media/en/true-retention.png`
**Capture:** Statistics page, the True retention block with young / mature / all rows filled in.
**Then replace this block with:** `![true-retention](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/true-retention.png)`

## Accuracy and weak decks

Accuracy per subject is the share of Good/Easy answers, with older reviews **fading out** (half-life 60
days), so a deck you fixed last month stops looking weak. The **three subjects with the lowest accuracy**
are your _weak decks_; the [smart session](study-modes.md#smart-session) draws from them.

## Leeches

A card answered **Again four or more times in a row** is a _leech_. During review it gets a red bar. The
log also counts it toward its deck, so decks with leeches join smart sessions. A leech stops being one as
soon as you answer it better than Again.

## Mastery profile (radar)

![mastery-radar](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/mastery-radar.png)

One axis per subject deck. Three measures:

| Axis     | Meaning                                                                    |
| -------- | -------------------------------------------------------------------------- |
| Coverage | Share of the deck's cards that are no longer new                           |
| Mature   | Share with an interval of at least 32 days                                 |
| Accuracy | Decayed accuracy from the review log (appears once there are real reviews) |

The sortable table below lists cards, new / young / mature counts, coverage, accuracy and average ease
per deck.

## Activity: charts and calendar

- **30-day and 365-day bars**: reviews per day, with your current streak and the total in the summary.
- **Review calendar** (GitHub style): one square per day, weeks as columns, weekday labels on the left and
  month labels on top. Today has an outline.

![heatmap-calendar](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/heatmap-calendar.png)

- It follows the **Period** dropdown of the page (month, quarter, year, lifetime up to 5 years).
- **Shades** are relative to your [daily goal](gamification.md#daily-goal) when one is set (darkest =
  goal reached); without a goal they use fixed steps (1–2, 3–5, 6–9, 10+ reviews).
- **Click a day** to see how many reviews you did, how many were correct and in which decks.
- Below the calendar: active days, longest streak and best day in the shown period.
- **Streak** days are **local calendar days** (your midnight, not UTC). Today may still be empty: the
  streak stays alive until midnight, and [streak freezes](gamification.md#streak-and-freezes) can bridge a
  single missed day.

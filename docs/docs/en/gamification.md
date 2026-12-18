# Gamification

Badges, a daily goal and streak freezes. Everything lives on **Statistics → Gamification** and can be
switched off with one toggle (_Enable gamification_).

## Daily goal

A slider sets how many reviews you aim for each day (`0` turns the goal off). The status bar then shows
`streak · done/goal today`, and a notice appears once when you reach the goal.

## Streak and freezes

- A streak is the number of consecutive **local** calendar days with at least one review. Today may still
  be empty: the streak stays alive until midnight.
- Every 7 days of streak earns a **streak freeze** (you can hold 2).
- If you miss exactly one day, a freeze is spent automatically and the streak continues. The frozen day
  keeps the streak alive but does not add to the count.

## Badges

Each badge is a tile with a progress ring. Locked badges are greyed out; earned ones turn gold.
Built-in badges: 3 / 7 / 30-day streaks, 100 and 1000 reviews, 10 reviews in one day.

### Custom badges

Add them from the **Custom badges** form (emoji icon, name, rule, target) and remove them with the `×`
on the tile. You can also edit them by hand in `.obsidian/plugins/<plugin-folder>/data.json`, under
`settings`:

```json
"customBadges": [
    { "id": "marathon", "icon": "🏃", "title": "Marathon", "metric": "reviews", "target": 500 },
    { "id": "week-warrior", "icon": "🛡️", "title": "Week warrior", "metric": "streak", "target": 14 }
]
```

| Field    | Meaning                                                                    |
| -------- | -------------------------------------------------------------------------- |
| `id`     | Unique text id (duplicates get a `_` suffix)                               |
| `icon`   | Emoji shown on the tile (up to 4 characters; default 🏅)                   |
| `title`  | Name shown on the tile                                                     |
| `metric` | `streak` (days in a row), `reviews` (total logged) or `today` (in one day) |
| `target` | Whole number ≥ 1; the badge is earned when the metric reaches it           |

Close and reopen Obsidian (or reload the plugin) after editing `data.json` by hand. Entries with an
unknown metric, a missing title or a target below 1 are ignored.

## Smart session

Command: **Review weak cards (smart session)**. It builds a queue from the decks where your accuracy is
lowest, plus any deck that contains leeches, and takes cards from those decks in turn (round-robin).

- **Smart session size** (Statistics → Gamification): the maximum number of cards, `0` for no limit.
  Leeches are always taken first, the rest is random.
- When the session ends, a summary shows how many cards you did, your accuracy, the minutes spent, the
  decks that need more work and the cards you missed.
- **Repeat mistakes** (button in the summary) starts a cram-style round with only the cards you failed:
  it never changes their schedule, so practising them again cannot inflate their intervals.

Command: **Review leech cards (cards you keep failing)** starts a session with only the due leech cards
(4 or more _Again_ in a row), taken from every deck.

## Calendar

The review calendar follows the **period** dropdown of the statistics page (month, quarter, year,
lifetime). Month labels sit above the columns and a legend explains the colours. Click a day to see how
many reviews you did, how many were correct and which decks they belonged to.

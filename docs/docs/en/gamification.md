# Gamification

Badges, a daily goal and streak freezes. Everything lives on **Statistics → Gamification** and can be
switched off with one toggle (_Enable gamification_).

## Daily goal

!!! note "📸 SCREENSHOT: gamification-block"
**Save as:** `docs/media/en/gamification-block.png`
**Capture:** Statistics → Gamification: the toggle, daily goal slider, Smart session size slider, today's progress line and the freezes line.
**Then replace this block with:** `![gamification-block](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/gamification-block.png)`

A slider sets how many reviews you aim for each day (`0` turns the goal off). The status bar then shows
`streak · done/goal today`, and a notice appears once when you reach the goal.

!!! note "📸 SCREENSHOT: status-bar-streak"
**Save as:** `docs/media/en/status-bar-streak.png`
**Capture:** The Obsidian status bar with the streak/goal item, e.g. '5d streak · 12/20 today'.
**Then replace this block with:** `![status-bar-streak](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/status-bar-streak.png)`

## Streak and freezes

- A streak is the number of consecutive **local** calendar days with at least one review. Today may still
  be empty: the streak stays alive until midnight.
- Every 7 days of streak earns a **streak freeze** (you can hold 2).
- If you miss exactly one day, a freeze is spent automatically and the streak continues. The frozen day
  keeps the streak alive but does not add to the count.

## Badges

!!! note "📸 SCREENSHOT: badges-grid"
**Save as:** `docs/media/en/badges-grid.png`
**Capture:** The badge grid with a mix: some earned (gold), some locked with a progress ring, and one custom badge with its × button.
**Then replace this block with:** `![badges-grid](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/badges-grid.png)`

Each badge is a tile with a progress ring. Locked badges are greyed out; earned ones turn gold.
Built-in badges: 3 / 7 / 30-day streaks, 100 and 1000 reviews, 10 reviews in one day.

### Custom badges

!!! note "📸 SCREENSHOT: custom-badge-form"
**Save as:** `docs/media/en/custom-badge-form.png`
**Capture:** The Custom badges form with an emoji, a name, the rule dropdown and target filled in, above the Add badge button.
**Then replace this block with:** `![custom-badge-form](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/custom-badge-form.png)`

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

## Smart sessions

The smart session, the leech session and "Repeat mistakes" are described in
[Study modes](study-modes.md#smart-session). The only gamification setting they use is **Smart session
size**, next to the daily goal.

## Calendar

The review calendar (with the click-a-day details, legend and summary) is described in
[Statistics & review log](review-log.md#activity-charts-and-calendar). When a daily goal is set, its
shades are relative to the goal.

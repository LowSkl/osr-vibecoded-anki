# Anki Sync

Copies your flashcards to [Anki](https://apps.ankiweb.net/) through the
[AnkiConnect](https://ankiweb.net/shared/info/2055492159) add-on, so that you can also review them
in Anki (desktop, AnkiDroid, AnkiMobile) and use Anki features such as image occlusion add-ons,
filtered decks or the FSRS optimizer.

!!! info "What is synchronised"
Card _content_ flows Obsidian → Anki. Optionally (setting _Sync review history with Anki_) your
_review history_ flows both ways, see [Review history](#review-history) below.

## Setup

1. In Anki (desktop) install the AnkiConnect add-on (code `2055492159`) and restart Anki.
2. In the plugin settings open **Data → Anki sync** and press **Test connection**.
3. Run the command **Preview Anki sync (dry run, changes nothing)**.
4. If the preview looks right run **Sync flashcards to Anki**.

Anki has to be running during a sync. On mobile Obsidian `127.0.0.1` is the phone itself, so the sync
works only if you point the URL at a computer that runs Anki (and allow that origin in AnkiConnect's
configuration).

## What happens on the first real sync

- Every card gets an id appended to its line in your note, for example
  `What is ATP? :: Adenosine triphosphate ^sr-id-k3j9x0abcd`. This is a normal Obsidian block id, so
  it is invisible in reading view. The same id is stored in the `ObsidianID` field of the Anki note;
  that is how the two are matched, no extra mapping file is needed.
- Three Anki note types are created if they do not exist: `Obsidian Basic`,
  `Obsidian Basic (and reversed)` and `Obsidian Cloze` (the prefix is configurable).
- Decks are created from the flashcard tag / folder: `#flashcards/science/physics` becomes
  `Obsidian::science::physics`.
- Images referenced by cards are copied into Anki's media folder.

!!! note "Cards that end with a code block"
Obsidian does not accept a block id directly after a closing code fence, so such cards cannot be
synced. The preview lists them. Add a line after the code block or give the card a `^block-id`.

## Later syncs

| Situation                                 | Result                                                                                                                                                                |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Card unchanged                            | Nothing is touched.                                                                                                                                                   |
| Card text edited in Obsidian              | The Anki note is updated **in place** (same note, review history kept). Edits you made to that note in Anki are overwritten.                                          |
| Card moved to another tag/folder          | Its Anki cards move to the matching deck.                                                                                                                             |
| Tags                                      | Missing managed tags are added. Tags you added in Anki are never removed.                                                                                             |
| Card type changed (e.g. basic → cloze)    | Anki cannot convert in place: the old note is deleted and a new one created. Its review history is lost.                                                              |
| Card deleted in Obsidian                  | Reported as _orphaned_ and kept. Deleted only if you enable _Delete Anki notes whose card was removed_. A sync that finds **no** cards at all never deletes anything. |
| Same `^sr-id-…` on two cards (copy-paste) | Both are skipped and reported until you remove the duplicate.                                                                                                         |

## Orphans and leftover deck copies

Anki notes whose card no longer exists in Obsidian are listed in the sync report as _orphans_. The
list is grouped by deck: tick single notes, a whole deck (checkbox next to the deck name), **Select
all**, or **Select leftover deck copies**, then press **Delete selected**. Nothing is deleted unless
you confirm (or enable _Delete Anki notes whose card was removed_).

_Leftover deck copies_ are notes with an id ending in `::deckN` whose main card is still synced.
They appear after switching from "one note per deck" to "one note, decks as tags" (or when a card is
removed from an extra deck). The report marks them with `⧉`. Enable **Auto-clean leftover deck
copies** to delete them automatically on every sync; the main note keeps its own review history, the
copies' history is lost. A sync that finds no cards at all never deletes anything.

## Review history

Off by default. When enabled, every sync also exchanges reviews:

- **Anki → Obsidian.** Reviews you did in Anki (for example on your phone) are replayed on the Obsidian
  card with the time they really happened, using the scheduling algorithm you selected (SM-2 or FSRS).
- **Obsidian → Anki.** Each grade (Again/Hard/Good/Easy) you give in Obsidian is queued and answered in
  Anki during the next sync.

Things to know:

- Only reviews made **after** you enable the setting are sent to Anki. Anki reviews of synced cards are
  imported from the beginning.
- Obsidian grades arrive in Anki stamped with the time of the **sync**, not of the review (AnkiConnect
  cannot back-date). Sync soon after reviewing if that matters to you.
- Each side keeps its own scheduler, so due dates end up **close, not identical** (different
  parameters, learning steps, fuzz). If you optimise FSRS weights in Anki they will diverge more.
- A review we sent to Anki is never applied back, and a review is never applied twice. As a safety net an
  Anki review that is not newer than the last review Obsidian knows about is skipped.
  If both sides reviewed the same card between syncs, both reviews are exchanged; the later one wins
  in each scheduler.
- Not synchronised: _Reset_ (forget) in Obsidian, manual reschedules / forgetting in Anki, reviews in
  filtered/cram decks, and explicitly numbered clozes (`==1;;…==`, their card order cannot be matched
  reliably). The preview tells you how many reviews would be dropped.
- The bookkeeping lives in `anki-sync-state.json` inside the plugin folder (per device). Do not delete
  it while you keep using the sync: it remembers which Anki reviews were already handled.
- Needs a recent AnkiConnect (it must support `getReviewsOfCards` and `answerCards`).

## Supported card content

Basic, reversed, multi-line and cloze cards. Bold/italic/strike/highlight, lists, quotes, inline and
fenced code, links, images and LaTeX (`$…$`, `$$…$$` → Anki's MathJax) are converted. Tables,
callouts, footnotes and transclusions of other notes are not converted.

Cloze patterns from your settings are translated to Anki's `{{c1::answer::hint}}`. Not supported
(reported, card skipped): the generalised _overlapping_ clozes (`a`, `h`, `s` ids) and cards mixing
numbered and un-numbered clozes.

## Limitations

- Card content flows Obsidian → Anki only; edits to card text in Anki are not read back.
- Needs Anki running. There is no AnkiWeb API.
- Block ids of cards that already had a _foreign_ block id (not `^sr-id-…`) are combined with the note
  path to form the Anki id; renaming or moving such a note makes the old Anki note an orphan.

## One card in several decks

Anki has no "a card in two decks": a card belongs to exactly one deck, and decks are just where a card
lives. Obsidian tags work the other way round (one note can carry any number of tags), so the plugin
bridges the two:

- **One note, decks as tags** (recommended): one Anki note in the first deck, the other decks as tags
  (`deck::Name`). In Anki, study them with a filtered deck or a search such as `tag:deck::Name`.
- **One note per deck**: a separate Anki note (a "copy") per deck, with ids `<id>`, `<id>::deck1`, ...

In the second mode a grade belongs to **all copies**:

- A review in Obsidian is sent to every copy (each copy keeps its own newer Anki review if it has one).
- A review done on one copy in Anki is pulled into Obsidian and mirrored to the other copies, unless
  that copy has reviews of its own in the same batch.
- Copies' own revlog rows are marked as ours, so they never come back as new reviews.

## Deck differences report

The sync report lists cards whose deck or `deck::` tags differ between Anki and Obsidian. It is a
**report only**: nothing is written to your notes. Each row has **Open note** (jumps to the card's
line) and **Show in Anki** (opens the Anki browser on that note, via AnkiConnect `guiBrowse`).

If you moved a card to another deck in Anki, the next sync moves it back to the deck Obsidian says.
To make the change stick, change the card's tag or folder in Obsidian. Sync never removes tags, so a
deck tag deleted in Obsidian keeps being listed until you delete it in Anki too.

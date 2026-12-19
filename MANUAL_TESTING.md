# Manual test checklist

Automated tests cover the logic. This list covers what they cannot: the real Obsidian, Anki and Ollama.
Tick items as you go. If one fails, write down the **step number, what you expected, what happened** and
any text from the red error notice or from the developer console (Ctrl+Shift+I → Console).

## 0. Before you start

- [ ] `pnpm prettier --write src tests docs MANUAL_TESTING.md` then `pnpm lint` → no errors
- [ ] `pnpm build && pnpm test` → all green
- [ ] Reload the plugin (disable and enable it) so the new `main.js` is really running
- [ ] Use a **test vault** or a copy of your notes. First syncs write block ids (`^sr-id-…`) into notes
- [ ] A note with a flashcard tag and a few cards of each kind, for example:

    ```markdown
    #flashcards/test

    Capital of France :: Paris
    Mitochondria make ::: ATP

    What makes ATP
    in cells?
    ?
    Mitochondria

    The ==nucleus== holds the ==DNA==
    ```

## 1. Language

- [ ] Settings → Language: choose **Русский**, restart Obsidian
- [ ] Settings → Data: the Anki and Local AI groups are in Russian
- [ ] Command palette shows the Russian command names (Anki, blurting, AI cards)
- [ ] Run a sync preview: window title and lines are Russian
- [ ] Switch back to English, restart: everything is English again
- [ ] A language without its own translation (for example Swedish) shows English, not empty text

## 2. Anki: content sync (Obsidian → Anki)

Needs Anki running with the AnkiConnect add-on.

- [ ] Settings → Data → Anki sync → **Test connection** → "connected" notice
- [ ] With Anki closed: Test connection → a readable "Cannot reach AnkiConnect…" notice
- [ ] **Preview** → window says "nothing was changed", lists cards "Will be created", and how many cards
      will get block ids. Notes are **not** modified
- [ ] **Sync now** → cards get ` ^sr-id-xxxxxxxxxx` at the end of their line; decks and note types appear
      in Anki (`Obsidian::test` …, `Obsidian Basic`, `Obsidian Basic (and reversed)`, `Obsidian Cloze`)
- [ ] Anki shows the right front/back for: a single-line card, a reversed card (2 cards), a multi-line
      card, a cloze card (the hidden word is hidden, the sentence is intact)
- [ ] Sync again → "0 to create, 0 to update, N unchanged"
- [ ] Edit a card's text in Obsidian, sync → the same Anki note changes (check Browse → Card Info: the
      note id is unchanged)
- [ ] Add an image `![[pic.png]]` to a card, sync → the image shows in Anki
- [ ] A card that ends with a code block is listed as a problem, not silently skipped
- [ ] Copy a card (duplicate block id) → the sync reports the duplicate and skips both copies
- [ ] Delete a card in Obsidian → listed as "In Anki but no longer in Obsidian", **not** deleted from Anki
- [ ] Turn on "Delete Anki notes whose card was removed…", sync → the note is deleted from Anki

## 3. Anki: review history

Turn on "Sync review history with Anki".

- [ ] Preview window has a **Review history** section (never missing). With the option off it says "OFF"
      and where to turn it on
- [ ] Answer a card in **Anki**, run Preview → "would apply 1 review…"
- [ ] Sync → open the card in Obsidian's review: it is no longer new / its due date changed
- [ ] Sync again → "no new reviews on either side" (the same review is not applied twice)
- [ ] Answer a card in **Obsidian's** review (any grade), sync → Anki's Card Info shows a new review
- [ ] Sync again → still nothing new (the review we sent does not come back)
- [ ] Review a reversed card's **second** side in Anki → the correct side changes in Obsidian
- [ ] Close Anki, answer in Obsidian, sync (error shown), start Anki, sync → the review arrives
- [ ] Both sides answer the same card between syncs → after a sync both reviews exist on both sides

## 4. Type your answer

Settings → Flashcards → "Type your answer before revealing it" → on.

- [ ] A Q&A card shows an answer box and it has the focus
- [ ] Type the correct answer, **Enter** → verdict "✓ Matches", **Good** is outlined
- [ ] Same with a typo → "≈ Almost", Good outlined
- [ ] Half the answer → "~ Partly right", Hard outlined; the missing words are listed
- [ ] Wrong answer → "✗ Not quite", Again outlined
- [ ] Leave it empty, Enter → "You did not type an answer", no button outlined
- [ ] **Shift+Enter** adds a new line instead of revealing
- [ ] Clicking _Show answer_ instead of Enter also works and keeps what you typed
- [ ] A card whose answer has a number: a wrong number gives "Not quite"
- [ ] Russian answer: `ёлка` typed as `елка` matches
- [ ] Cloze cards behave as before (inline inputs), no extra answer box
- [ ] Cram mode: only Again/Easy are shown; a good answer outlines Easy
- [ ] Rating still works with the mouse and with keys; nothing is rated automatically
- [ ] Turn the option off → cards look exactly as before

## 5. Blurting

Open a note with some real content, command **Blurting: recall the active note from memory**.

- [ ] The note text is **not** shown while you write; the timer runs
- [ ] Enter a forecast, write a few lines from memory, **Check against the note**
- [ ] The score, the verdict and the "what to do next" line make sense for your text
- [ ] With a forecast far above the result: "you overestimated by N points…"
- [ ] "Your note, marked up": words you wrote are green, key words you missed are red, filler is grey
- [ ] A paraphrase / another word form of a word (e.g. plural) is counted as written
- [ ] "Words you wrote that are not in the note" lists your extra words
- [ ] **Copy missed points** → paste somewhere: a checklist of the lines you mostly missed
- [ ] **Try again** returns to a blank writing screen
- [ ] An empty note says there is no text to compare
- [ ] Russian note and Russian recall work (inflected forms match)

## 6. Local AI (Ollama)

Needs Ollama running and a model (`ollama pull qwen2.5:7b`).

- [ ] Settings → Local AI → **Detect models** lists your models; with exactly one it selects it
- [ ] With Ollama stopped: Detect models → readable "Cannot reach Ollama…" notice
- [ ] With no model chosen, the AI command and the AI review button say to choose a model first
- [ ] Command **Generate flashcards from the active note with local AI** → a progress line "part 1 of N"
- [ ] **Cancel** during generation closes the window and stops further requests
- [ ] The suggestions appear in **your** syntax (`::` or your separator; `==cloze==` or your pattern)
- [ ] You can untick and edit a card; the "Insert selected (N)" count follows
- [ ] A card that already exists in the note is flagged and unticked
- [ ] **Insert selected** → the cards are at the end of the note; a note without a flashcard tag also
      gets `#flashcards` above them
- [ ] The inserted cards are recognised after the plugin reloads its cards (they appear as new cards)
- [ ] Your own edits to the note made while the window was open are **not** lost
- [ ] A long note (many headings) is processed in several parts
- [ ] Blurting → **Review my recall with local AI** → a labelled AI review with remembered / missing /
      contradicting points, in the note's language
- [ ] A wrong statement in your recall appears under "Things that contradict the note"
- [ ] A model that answers with garbage shows an error notice, and the app keeps working

## 6b. Smart sessions, leeches, poem trainer

- [ ] Answer a card in a subdeck with _Good_ during **Review weak cards**: it leaves the queue and the counter goes down.
- [ ] _Smart session size_ = 5 limits the session; leech cards (4× Again) come first.
- [ ] Closing the session shows the summary; **Repeat mistakes** starts a cram round and does not change intervals in `data.json`.
- [ ] **Review leech cards** shows a notice when there are none.
- [ ] Poem trainer: start from line 3, hint twice, strict mode, previous-line-only.

## 6c. Statistics, calendar, gamification

- [ ] Calendar follows the Period dropdown; clicking a day shows count, % correct and deck chips.
- [ ] Weekday and month labels, legend, today outline and the summary line are visible.
- [ ] Set a daily goal: status bar shows `N d streak · x/goal`, notice appears once at the goal.
- [ ] Add a custom badge with the form, then edit `customBadges` in `data.json` (typo in `metric` is ignored); delete with ×.
- [ ] Streak freeze: miss exactly one day after a streak; on the next start a freeze is spent and the streak survives.

## 6d. Anki extras

- [ ] Deck-copy mode: grade a card in Obsidian, sync, both copies get a review. Grade copy A in Anki, sync: copy B is mirrored, no duplicate review in Obsidian's log.
- [ ] Report: leftover deck copies are marked `⧉`; _Select leftover deck copies_ and delete.
- [ ] Deck differences block: **Open note**, **Show in Anki**, **Remove extra tags** work.
- [ ] _Clear unused tags_ button and command report a count; the after-sync setting works.

## 7. Regression: the original plugin

- [ ] A normal flashcard review (without the new options) works, ratings update the schedule comments
- [ ] Cram mode works; skipping cards works; the deck tree and counters look normal
- [ ] Note review (review queue) works
- [ ] Opening and closing settings pages does not throw errors in the console
- [ ] Turning every new option off returns to the original behaviour

## If something fails, send me

1. The step number and what you saw.
2. Text of any red notice and any red line in the developer console.
3. For sync problems: the "Problems" list from the report window.
4. For AI problems: the model name and your Ollama version (`ollama --version`).

# Fork settings and commands

Everything this fork adds, in one place. Defaults are shown in `code`. Settings live in `data.json`
(`settings` object) and most of them have a control in the settings tabs named below.

## Settings

### Flashcards → Flashcard review

| Setting                                                               | Default | Effect                                                                                                |
| --------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| Type your answer before revealing it (`typeInAnswer`)                 | off     | Answer box with a word-by-word verdict. [More](study-modes.md#type-your-answer)                       |
| Also check typed answers with AI automatically (`typeInAnswerAiAuto`) | off     | AI meaning check for every revealed typed answer. [More](local-ai.md#check-a-typed-answer-by-meaning) |

### Statistics → Gamification

| Setting                                     | Default | Effect                                                                                     |
| ------------------------------------------- | ------- | ------------------------------------------------------------------------------------------ |
| Enable gamification (`gamificationEnabled`) | on      | Badges, daily goal, streak freezes. Off hides all of it.                                   |
| Daily goal (`dailyGoal`)                    | `20`    | Reviews per day to aim for; `0` turns the goal off. Also scales calendar shades.           |
| Smart session size (`weakSessionLimit`)     | `30`    | Max cards in a smart session; `0` = no limit.                                              |
| Custom badges (`customBadges`)              | `[]`    | Your own badges. Form in the UI or edit `data.json`. [More](gamification.md#custom-badges) |

### Data → Local AI

| Setting                                                       | Default                    | Effect                                      |
| ------------------------------------------------------------- | -------------------------- | ------------------------------------------- |
| AI provider (`aiProvider`)                                    | `ollama`                   | `ollama` or `openai` (OpenAI-compatible).   |
| Ollama URL (`ollamaUrl`)                                      | `http://127.0.0.1:11434`   | Where Ollama listens.                       |
| Model (`ollamaModel`)                                         | empty                      | Installed model name (use _Detect models_). |
| Context size (`ollamaNumCtx`)                                 | `8192`                     | Tokens Ollama reads at once.                |
| Base URL (`openaiBaseUrl`)                                    | `http://localhost:3001/v1` | OpenAI-compatible endpoint.                 |
| API key (`openaiApiKey`)                                      | empty                      | Sent as a Bearer token.                     |
| Model (`openaiModel`)                                         | `auto`                     | `auto`, `auto:smart` or a model id.         |
| Card type / extra instructions (`aiCardKind`, `aiCardPrompt`) | `mixed` / empty            | Remembered from the generation setup step.  |

### Data → Anki sync

| Setting                                                            | Default                         | Effect                                                                                                               |
| ------------------------------------------------------------------ | ------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| AnkiConnect URL / API key (`ankiConnectUrl`, `ankiApiKey`)         | `http://127.0.0.1:8765` / empty | Connection.                                                                                                          |
| Root deck (`ankiRootDeck`)                                         | `Obsidian`                      | Decks are created below it.                                                                                          |
| Note type prefix / Tag prefix (`ankiModelPrefix`, `ankiTagPrefix`) | `Obsidian` / `obsidian`         | Names of note types and managed tags.                                                                                |
| Drop the flashcard tag from deck names (`ankiStripRootTag`)        | on                              | `#flashcards/physics` becomes deck `physics`.                                                                        |
| Multi-deck cards in Anki (`ankiDeckMode`)                          | `duplicates`                    | `duplicates`: a note per deck. `tags`: one note, other decks as tags. [More](anki-sync.md#one-card-in-several-decks) |
| Show heading context on the card (`ankiIncludeContext`)            | on                              | Adds the heading path to the card.                                                                                   |
| Delete Anki notes whose card was removed (`ankiDeleteOrphans`)     | off                             | Otherwise they are reported as orphans.                                                                              |
| Auto-clean leftover deck copies (`ankiCleanMigrationDuplicates`)   | off                             | Deletes `<id>::deckN` copies whose main card still syncs.                                                            |
| Clear unused tags after each sync (`ankiClearUnusedTags`)          | off                             | Asks Anki to drop unused tags.                                                                                       |
| Sync review history with Anki (`ankiSyncReviews`)                  | off                             | Two-way review exchange. [More](anki-sync.md#review-history)                                                         |

### Scheduling → FSRS

| Setting                      | Default | Effect                                                                                                                                                                                         |
| ---------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FSRS weights (`fsrsWeights`) | empty   | Personalised FSRS parameters (17, 19 or 21 numbers, e.g. from the FSRS optimizer in Anki). Empty uses the default weights. Reload the plugin after changing; only future reviews are affected. |

## Commands

Open the command palette (`Ctrl/Cmd+P`) and type the name.

| Command                                                | What it does                                                      |
| ------------------------------------------------------ | ----------------------------------------------------------------- |
| Generate flashcards from the active note with local AI | [AI card generation](local-ai.md#generate-flashcards-from-a-note) |
| Blurting: recall the active note from memory           | [Blurting](study-modes.md#blurting)                               |
| Poem trainer: recall the active note line by line      | [Poem trainer](study-modes.md#poem-trainer)                       |
| Review weak cards (smart session)                      | [Smart session](study-modes.md#smart-session)                     |
| Review leech cards (cards you keep failing)            | [Leech session](study-modes.md#leech-session)                     |
| Sync flashcards to Anki                                | Real sync.                                                        |
| Preview Anki sync (dry run, changes nothing)           | Shows the report without writing anything.                        |
| Clear unused tags in Anki                              | [Cleaning up tags](anki-sync.md#cleaning-up-tags)                 |

## Files and data

| Where                                                    | What                                                                                                            |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `data.json` → `settings`                                 | All settings above.                                                                                             |
| `data.json` → `reviewLog`                                | The review log (last 20 000 entries): card, subject, grade, time, card state before the answer, interval after. |
| `data.json` → `gamificationState` / `gamificationEarned` | Freezes, goal notice day, earned badge ids.                                                                     |
| `data.json` → `reviewLogBackfilled`                      | `true` once the one-time calendar backfill ran.                                                                 |
| Plugin folder, Anki review state file                    | Watermark, pending Obsidian reviews, own revlog ids. See [Anki sync](anki-sync.md#review-history).              |

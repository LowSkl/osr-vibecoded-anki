# Fork features at a glance

This fork of [Obsidian Spaced Repetition](https://github.com/st3v3nmw/obsidian-spaced-repetition) keeps
everything the original plugin does (cards, decks, SM-2/FSRS, note review, statistics) and adds a layer
of **study tools**, **local AI**, **learning analytics**, **gamification** and a **two-way Anki sync**.
Every new feature can be switched off, and none of them changes how your cards are scheduled unless a
page below says so explicitly.

!!! note "📸 SCREENSHOT: overview-toolbar"
**Save as:** `docs/media/en/overview-toolbar.png`
**Capture:** The plugin's review screen with a card open, so the new buttons (Check meaning with AI, Explain my mistake) are visible next to the answer box.
**Then replace this block with:** `![overview-toolbar](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/overview-toolbar.png)`

| Area             | What you get                                                                                            | Page                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Answering        | Type your answer first; word-by-word verdict; optional AI check **by meaning**; AI "Explain my mistake" | [Study modes](study-modes.md), [AI features](local-ai.md) |
| Generating cards | AI suggests cards from a note, in the background, with progress and a review step                       | [AI features](local-ai.md)                                |
| Active recall    | Blurting, poem trainer (line by line, hints, strict mode), smart sessions                               | [Study modes](study-modes.md)                             |
| Analytics        | Review log, per-deck accuracy, leech detection, mastery radar, activity heatmap and calendar            | [Statistics & review log](review-log.md)                  |
| Motivation       | Daily goal, streak, streak freezes, badges (including your own)                                         | [Gamification](gamification.md)                           |
| Anki             | Content sync, review-history sync both ways, deck-copy handling, cleanup tools, difference report       | [Anki sync](anki-sync.md)                                 |
| Reference        | Every new setting and command in one place                                                              | [Fork settings & commands](fork-settings.md)              |

## Where things live

- **Settings → Statistics**: mastery profile, activity charts, calendar, **Gamification** block.
- **Settings → Data**: Anki sync, Local AI.
- **Settings → Flashcards → Flashcard review**: _Type your answer_, interleaving order.
- **Command palette** (`Ctrl/Cmd+P`): everything in [Fork settings & commands](fork-settings.md#commands).
- **data.json** (`.obsidian/plugins/<plugin-folder>/data.json`): your settings, the review log and the
  gamification state. See [Data storage](data-storage.md).

## Privacy

AI features call the URL you configure. With Ollama on `127.0.0.1` nothing leaves your computer. With an
OpenAI-compatible provider your note text goes to that provider. The Anki sync talks only to AnkiConnect
on the address you configure.

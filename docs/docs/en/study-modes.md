# Study Modes

Ways of studying that go beyond "look at the answer and rate yourself". All of them are built on the
same idea: **trying to recall something, and getting feedback, teaches more than re-reading it.**

## Type your answer

_Settings → Flashcards → Flashcard review → Type your answer before revealing it_ (off by default).

An answer box appears under the question of **question/answer cards** (basic, reversed, multi-line).
Type what you remember and press **Enter** (**Shift+Enter** adds a line) or click _Show answer_. Above
the real answer you then see:

- a verdict (`✓ Matches`, `≈ Almost`, `~ Partly right`, `✗ Not quite`) with a percentage,
- your answer with the words that matched in green and the words that did not struck through,
- the words of the real answer you did not write.

The matching rating button is **outlined**. It is only a suggestion: nothing is rated for you, and
**Easy is never suggested**, because "that was effortless" is your call.

How the comparison works:

| What       | Rule                                                                                                                       |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| Ignored    | case, punctuation, markdown (`**bold**`, `[[links]]`…), Latin accents (`café` = `cafe`), apostrophes                       |
| Russian    | `ё` = `е`, but `й` stays `й` (so _мой_ ≠ _мои_)                                                                            |
| Suggestion | ≥ 85 % similar → _Good_ (typos are forgiven) · ≥ 50 % → _Hard_ · otherwise _Again_                                         |
| Numbers    | a missing or wrong number in the expected answer caps the result at _Again_ (`1914` vs `1941`)                             |
| Sentences  | a right answer wrapped in a sentence ("it is Paris") is accepted; dumping many unrelated words around it only earns _Hard_ |
| Cram mode  | only Again/Easy exist: _Good_ highlights Easy, everything else Again                                                       |

Cloze cards keep their own inline inputs. Answers made only of an image or formula are not compared.

## Blurting

Command: **Blurting: recall the active note from memory**.

1. Optionally estimate how much you will remember (%).
2. Write down everything you remember about the note **without looking at it**. Order and wording do
   not matter. A timer runs in the background.
3. Press _Check against the note_.

The result screen reads top to bottom:

- **The score**, for example _62% of the key words are in your text (18 of 29 key words)_. Key words are
  the meaningful words of the note: filler words ("the", "and", "и", "в") are ignored and different
  forms of a word count as the same word.
- **A verdict in plain words** (Excellent / Good / Partial / Weak) and **what to do next**. Below
  70 % the advice is to read the red words, press _Try again_ and write the note once more: the second
  attempt is what makes it stick.
- **Your forecast against reality**, if you entered one. Repeatedly *over*estimating means that re-reading
  feels like knowing and that you should test yourself sooner.
- **Your note, marked up**: every word you wrote is **green**, every key word you did **not** write is
  **red**, filler and punctuation are grey. This is the quickest way to see the gaps.
- **Words you wrote that are not in the note**: not necessarily wrong (you may have used synonyms), but
  worth checking.

_Copy missed points_ puts the lines you mostly forgot on the clipboard as a markdown task list, and
_Review my recall with local AI_ asks a local model to judge your text by meaning (see
[Local AI](local-ai.md)).

The comparison is keyword based and cannot judge meaning, so treat the score as a mirror rather than a
grade. It does not change any schedule.

## Interleaving

Already available: _Flashcards → Flashcard review → Review card order within deck → Every card random
deck and card_ mixes cards of all decks instead of finishing one topic at a time.

## Smart session

Command: **Review weak cards (smart session)**. A session built from your own results (see
[Statistics & review log](review-log.md)) instead of from a deck you pick.

- **Which cards:** the due cards of the **three weakest subjects** (lowest decayed accuracy) plus any
  subject that contains leeches. With no accuracy data yet it simply uses all subjects.
- **Interleaved round-robin:** the next card always comes from the next deck in turn, so topics alternate
  instead of being studied block by block.
- **Size limit:** _Smart session size_ (_Settings → Statistics → Gamification_, default 30, `0` = no limit).
  Leech cards are always taken first, the rest is random.
- **Normal scheduling:** answers count as ordinary reviews (they change the schedule and go into the log).

### Summary and "Repeat mistakes"

When the session ends a window shows how many cards you did, your accuracy, the minutes spent, the decks
that need more work and the cards you missed.

![session-summary](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/session-summary.png)

**Repeat mistakes (N)** starts a cram-style round with only the cards you failed. It **never changes their
schedule**, so practising them again cannot inflate their intervals.

### Leech session

Command: **Review leech cards (cards you keep failing)**. Only the **due** leech cards, from every deck,
with normal scheduling. If there are none you get a notice instead of an empty session.

## Poem trainer

Command: **Poem trainer: recall the active note line by line**. For poems, lyrics you are allowed to
memorise, prayers, formulas: any text where the exact order of lines matters.

![poem-trainer](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/poem-trainer.png)

1. The note is split into lines (empty lines, headings, tags and frontmatter are skipped).
2. You see the lines so far and type the **next** line from memory, then press **Enter** or _Check line_.
3. A right line turns green; a wrong one shows the correct line and **your answer word by word**
   (matching words in green, extra words struck through, the words you missed listed).
4. At the end you get the number of lines recalled exactly.

Options (shown before the first line):

| Option                          | Effect                                                                                                                                               |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Start from line**             | Begin in the middle, useful for long texts learned in parts.                                                                                         |
| **Strict (exact characters)**   | The line must match character for character (case and punctuation included). Off: case, punctuation and accents are ignored.                         |
| **Show only the previous line** | Hides the rest, so each line is recalled from the one before it.                                                                                     |
| **Hint**                        | Level 1: the first word. Level 2: the first letter of every word. A line recalled with a hint is accepted but does not count toward the exact score. |

The poem trainer never touches schedules or the review log.

## Cloze deletions inside formulas

Highlight clozes (`==answer==`) around a formula work as usual:

```
Kinetic energy: $E_k=$ ==$\frac{mv^2}{2}$==
```

You can also put the `==` markers **inside** the `$…$`:

```
$PV===\nu RT== = ==\frac{m}{M}RT==$
```

Before the cards are built, the plugin moves the markers out of the formula and splits it at the cloze
boundaries (`$PV=$==$\nu RT$== $=$ ==$\frac{m}{M}RT$==`), both for Obsidian review and for the
[Anki sync](anki-sync.md). In a run such as `===`, the last two `=` open the cloze and the rest belong to the
formula; when closing, the first two `=` close it. Formulas with an odd number of `==` markers (for example
a programming-style `$a == b$`) are left untouched. Your note is never rewritten: this happens only while
the cards are being built.

## Cloze blanks you type into

With **Convert cloze patterns to inputs** (_Settings → Flashcards_) a cloze card shows an input for every
blank. After you reveal the answer each blank is judged and coloured:

- **Green**: right. **Orange**: a near miss (a typo in a word). **Red, struck through**: wrong; what you
  typed is shown before the correct answer.
- Words are compared **ignoring case, punctuation, `ё/е` and accents**.
- **Formulas** are compared as LaTeX the way you would type them: `$`, spaces, `\dfrac`/`\frac`,
  `\cdot`/`*`, `{2}`/`2` and `\text{…}` wrappers do not matter, but a different symbol, index or exponent does.
  You type `\frac{mv^2}{2}`, not what the formula looks like when rendered.
- A summary line shows `Blanks correct: x/n` and the matching rating button is **highlighted** (never
  _Easy_, and never pressed for you), like for typed answers on normal cards.

The AI check works here too: the button **Check meaning with AI** (and the automatic check, if enabled)
sends the sentence with numbered blanks, the right answers and yours, and judges each blank, formulas by
mathematical equivalence. Its verdict re-highlights the rating button.

### Formula answers on normal cards

If a normal card's answer is a formula, the typed answer is not compared word by word (that would list
`\Delta`, `\frac` as "missing words"). An exact formula match is accepted; otherwise you get a note and the AI
check. AI feedback is rendered as markdown, so formulas in `$…$` display properly.

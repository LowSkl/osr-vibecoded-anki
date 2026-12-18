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

## Poem trainer additions

In the poem trainer you can now **start from any line** (useful for learning a long text in parts), tick
**Strict** to require exact characters (case and punctuation included), and press **Hint: first word**.
The hint button has two levels: the first word, then the first letter of every word. A line recalled with
a hint is accepted but does not count towards the exact score. **Show only the previous line** hides the
rest of the text so each line is recalled from the one before it. After a wrong line, your answer is
shown word by word (matching words in green) with the words you missed.

See also [Gamification](gamification.md) for the smart session, daily goal and badges.

# Study Modes

Ways of studying that go beyond "look at the answer and rate yourself". All of them are built on the
same idea: **trying to recall something, and getting feedback, teaches more than re-reading it.**

## Type your answer

*Settings → Flashcards → Flashcard review → Type your answer before revealing it* (off by default).

An answer box appears under the question of **question/answer cards** (basic, reversed, multi-line).
Type what you remember and press **Enter** (**Shift+Enter** adds a line) or click *Show answer*. Above
the real answer you then see:

- a verdict (`✓ Matches`, `≈ Almost`, `~ Partly right`, `✗ Not quite`) with a percentage,
- your answer with the words that matched in green and the words that did not struck through,
- the words of the real answer you did not write.

The matching rating button is **outlined**. It is only a suggestion: nothing is rated for you, and
**Easy is never suggested**, because "that was effortless" is your call.

How the comparison works:

| What | Rule |
| --- | --- |
| Ignored | case, punctuation, markdown (`**bold**`, `[[links]]`…), Latin accents (`café` = `cafe`), apostrophes |
| Russian | `ё` = `е`, but `й` stays `й` (so *мой* ≠ *мои*) |
| Suggestion | ≥ 85 % similar → *Good* (typos are forgiven) · ≥ 50 % → *Hard* · otherwise *Again* |
| Numbers | a missing or wrong number in the expected answer caps the result at *Again* (`1914` vs `1941`) |
| Sentences | a right answer wrapped in a sentence ("it is Paris") is accepted; dumping many unrelated words around it only earns *Hard* |
| Cram mode | only Again/Easy exist: *Good* highlights Easy, everything else Again |

Cloze cards keep their own inline inputs. Answers made only of an image or formula are not compared.

## Blurting

Command: **Blurting: recall the active note from memory**.

1. Optionally estimate how much you will remember (%).
2. Write down everything you remember about the note **without looking at it**. Order and wording do
   not matter. A timer runs in the background.
3. Press *Check against the note*. You see how much of the note's key points you recalled, which lines
   you **missed** (with the missing terms), and words you wrote that do not occur in the note (possible
   mistakes, or paraphrases).
4. If you gave an estimate you also see how well it matched reality. Repeatedly **over**estimating is a
   sign that re-reading feels like knowing, and that you should self-test sooner.
5. *Copy gaps as checklist* puts the missed points on the clipboard as a markdown task list.

The comparison is keyword based: it removes stop words (English and Russian), reduces long words to a
5-letter stem so that *митохондрия* and *митохондрии* match, and counts the share of each line's key
terms that appear in your text. It **cannot judge meaning**, so the suggested self-rating (≥ 90 % Easy,
≥ 70 % Good, ≥ 40 % Hard, else Again) is a mirror to look into rather than a grade. It does not change
any schedule.

## Interleaving

Already available: *Flashcards → Flashcard review → Review card order within deck → Every card random
deck and card* mixes cards of all decks instead of finishing one topic at a time.

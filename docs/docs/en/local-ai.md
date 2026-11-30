# Local AI (Ollama)

Optional features that use a language model running **on your own computer** through
[Ollama](https://ollama.com/). Nothing is sent to any online service: requests go to the URL you
configure, which by default is `http://127.0.0.1:11434` (your own machine). If you point it at another
computer, your note text goes there.

!!! warning "Small models make mistakes"
Everything the model produces is shown to you first. Cards are inserted only after you tick them, and
the blurting review is labelled as AI output. The note always remains the source of truth.

## Setup

1. Install Ollama and start it.
2. Download a model, for example `ollama pull qwen2.5:7b` or `ollama pull llama3.1:8b`. Bigger models
   write better cards, especially in languages other than English.
3. In _Settings → Data → Local AI (Ollama)_ press **Detect models** (it lists what is installed and picks
   the model if there is only one), or type the model name.

| Setting      | Meaning                                                                                                                                                                  |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Ollama URL   | Where Ollama listens. Default `http://127.0.0.1:11434`.                                                                                                                  |
| Model        | Name of an installed model.                                                                                                                                              |
| Context size | How much text the model reads at once (default 8192 tokens). Higher needs more memory. Long notes are split into parts automatically, so you rarely need to change this. |

## Generate flashcards from a note

Command: **Generate flashcards from the active note with local AI**.

The note is cut at headings into parts of about 4000 characters (at most 10 parts), and the model is
asked for atomic cards for each part: one fact per card, questions that make sense without the note,
short answers, in the language of the note. Cloze cards are suggested for definitions.

You then see the suggestions, each in an editable box in **your own card syntax** (your separators and
cloze pattern):

- untick the cards you do not want, edit the ones you like;
- cards that are too long, or whose cloze hides too many parts, carry a warning;
- cards whose question **already exists in the note** are flagged _Already in the note_ and unticked;
- later copies of the same question, and cards whose answer just repeats the question, are dropped.

_Insert selected_ appends the cards to the end of the note (and adds your first flashcard tag above them
if the note has none, so the plugin picks them up). Nothing is written before that click, and the write
does not overwrite edits you make in the meantime.

## AI review in blurting

After a [blurting](study-modes.md#blurting) check, _Review my recall with local AI_ sends the note and
your text to the model, which judges **by meaning** (a paraphrase counts, unlike with the keyword
comparison) and lists:

- what you remembered correctly,
- important points you did not mention,
- statements that contradict the note ("You wrote X. The note says Y.").

## Troubleshooting

| Message                                      | What to do                                                                           |
| -------------------------------------------- | ------------------------------------------------------------------------------------ |
| _Cannot reach Ollama_                        | Start Ollama (`ollama serve`) and check the URL.                                     |
| _model … not found_                          | Install it with `ollama pull <name>` or choose another one.                          |
| _did not return valid JSON_                  | Try again, or use a larger model. Parts that fail are skipped, the rest still works. |
| _did not answer within 180 seconds_          | The model is too slow for your hardware: pick a smaller one.                         |
| _The model did not suggest any usable cards_ | The note may contain few facts, or the model is too small.                           |

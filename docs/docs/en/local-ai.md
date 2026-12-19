# AI features (Ollama and OpenAI-compatible)

Optional features that use a language model. By default a model running **on your own computer** through
[Ollama](https://ollama.com/); alternatively any **OpenAI-compatible** endpoint (for example a
[FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi) gateway or any service that offers
`/chat/completions`). Requests go only to the URL you configure. Ollama on `127.0.0.1` keeps everything on
your machine; with a remote provider your note text is sent there.

!!! warning "Small models make mistakes"
Everything the model produces is shown to you first. Cards are inserted only after you tick them, the
AI verdict on your answer is only a hint (it never rates the card for you), and the blurting review
is labelled as AI output. The note always remains the source of truth.

## Setup

!!! note "📸 SCREENSHOT: ai-settings"
**Save as:** `docs/media/en/ai-settings.png`
**Capture:** Settings → Data → Local AI section with the provider dropdown, URL, model and the Detect models button visible.
**Then replace this block with:** `![ai-settings](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/ai-settings.png)`

1. Pick the **AI provider** in _Settings → Data → Local AI_.
2. **Ollama:** install and start it, then `ollama pull qwen2.5:7b` (or `llama3.1:8b`). Press **Detect
   models** to list what is installed, or type the model name.
3. **OpenAI-compatible:** set the **base URL** (FreeLLMAPI default `http://localhost:3001/v1`), the **API
   key** (sent as a Bearer token) and the **model** (`auto`, `auto:smart` or a specific id).

| Setting                                      | Meaning                                                                                       |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| AI provider                                  | `ollama` or `openai` (OpenAI-compatible).                                                     |
| Ollama URL / Model                           | Where Ollama listens (default `http://127.0.0.1:11434`) and which installed model to use.     |
| Context size                                 | How much text Ollama reads at once (default 8192 tokens). Long notes are split automatically. |
| OpenAI-compatible base URL / API key / Model | Endpoint, Bearer key and model id for the second provider.                                    |

Reliability details for the OpenAI-compatible provider: if the server rejects the JSON-mode request
(`response_format`) the plugin retries without it, and transient errors (**429, 502, 503, 504**) are
retried automatically with a growing delay before you see an error.

## Generate flashcards from a note

Command: **Generate flashcards from the active note with local AI**.

!!! note "📸 SCREENSHOT: ai-cards-setup"
**Save as:** `docs/media/en/ai-cards-setup.png`
**Capture:** The first step of the AI flashcards window: card type dropdown (mixed / basic / cloze), the extra instructions box and the two buttons Generate here / Generate in background.
**Then replace this block with:** `![ai-cards-setup](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/ai-cards-setup.png)`

1. **Setup step.** Choose the card type (**mixed**, **basic** or **cloze**) and optionally add your own
   instructions ("focus on dates", "answer in English"). **Generate here** keeps the window open;
   **Generate in background** closes it and shows progress in the status bar, with a way to cancel.
2. The note is cut at headings into parts of about 4000 characters (at most 10 parts) and the model is
   asked for atomic cards: one fact per card, questions that make sense without the note, short answers,
   in the language of the note. Cloze cards are suggested for definitions.
3. **Review step.** Each suggestion appears in an editable box in **your own card syntax**:

!!! note "📸 SCREENSHOT: ai-cards-review"
**Save as:** `docs/media/en/ai-cards-review.png`
**Capture:** The review step with several suggested cards: one ticked, one unticked with the 'Already in the note' flag, one with a length warning.
**Then replace this block with:** `![ai-cards-review](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/ai-cards-review.png)`

- untick the cards you do not want, edit the ones you like;
- too-long cards and clozes that hide too much carry a warning;
- cards whose question **already exists in the note** are flagged and unticked;
- duplicate questions and cards whose answer just repeats the question are dropped.

_Insert selected_ appends the cards to the end of the note (adding your first flashcard tag above them if
the note has none). Nothing is written before that click, and the write does not overwrite edits you
make in the meantime.

If the model returns nothing usable, the window shows **what the model actually returned** and a **Try
again** button, which is the quickest way to tell a too-small model from a bad prompt.

## Check a typed answer by meaning

With [Type your answer](study-modes.md#type-your-answer) on, the answer screen gains a **Check meaning
with AI** button. The model compares your answer with the real one **by meaning** (a paraphrase counts)
and gives a verdict (`✓ Correct in meaning`, `~ Partly right`, `✗ Not correct`; for a wrong answer it can name the part that contradicts the answer). The verdict **highlights** the matching
rating button but never presses it.

!!! note "📸 SCREENSHOT: ai-answer-check"
**Save as:** `docs/media/en/ai-answer-check.png`
**Capture:** A card after revealing: the word-by-word comparison, the AI verdict line and the outlined rating button.
**Then replace this block with:** `![ai-answer-check](https://raw.githubusercontent.com/LowSkl/osr-vibecoded-anki/main/docs/media/en/ai-answer-check.png)`

The setting **Also check typed answers with AI automatically** (_Settings → Flashcards → Flashcard review_)
runs the check for every revealed answer (slower, needs the model to be reachable). A reminder that
"AI judgement can be wrong; you still choose the grade" is shown with every verdict.

### Explain my mistake

After a verdict that says the answer is wrong, **Explain my mistake** asks the model to explain **why** your
answer is wrong or what is missing and to state the correct idea, in at most three sentences, using only the
correct answer from your card (no outside knowledge) and in the language of that answer. It is read-only:
nothing is saved.

## AI review in blurting

After a [blurting](study-modes.md#blurting) check, _Review my recall with local AI_ sends the note and
your text to the model, which judges **by meaning** and lists what you remembered, what you missed, and
statements that contradict the note.

## Troubleshooting

| Message                                      | What to do                                                                       |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| _Cannot reach Ollama_ / provider unreachable | Start Ollama (`ollama serve`) or the gateway, and check the URL.                 |
| _model … not found_                          | `ollama pull <name>` or choose another model.                                    |
| _did not return valid JSON_                  | Try again or use a larger model; parts that fail are skipped.                    |
| _did not answer within 180 seconds_          | The model is too slow for your hardware: pick a smaller one.                     |
| HTTP 401/403 (OpenAI-compatible)             | Check the API key.                                                               |
| HTTP 429 and friends                         | Retried automatically; if it persists the provider is rate-limiting you.         |
| _The model did not suggest any usable cards_ | The note has few facts or the model is too small; see _What the model returned_. |

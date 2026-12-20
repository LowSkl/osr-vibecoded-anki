/**
 * English texts of the Anki sync, study modes and local-AI features.
 *
 * Placeholders look like ${name}. Every other language must provide exactly the same keys and the
 * same placeholders (src/lang/messages/ru.ts is type-checked against this object and tests/unit/
 * lang/messages.test.ts compares the placeholders).
 */
export const EN_MESSAGES = {
    // ---- Anki: errors from AnkiConnect ----
    ANKI_ERR_UNREACHABLE:
        "Cannot reach AnkiConnect at ${url}. Is Anki running with the AnkiConnect add-on installed? (${reason})",
    ANKI_ERR_HTTP: "AnkiConnect returned HTTP ${status}",
    ANKI_ERR_NON_JSON: "AnkiConnect returned a non-JSON response",
    ANKI_ERR_BAD_SHAPE: "Unexpected AnkiConnect response shape",
    ANKI_ERR_MODEL_FIELDS:
        'Anki note type "${model}" exists but is missing field(s): ${fields}. Rename or delete it in Anki (or change the note type prefix in the plugin settings).',
    ANKI_ERR_NO_IDS: "Cannot write to Anki: some cards have no id yet. Assign block ids first.",
    ANKI_ERR_OLD_VERSION:
        "AnkiConnect API version ${version} is too old (need ${required}+). Update the add-on.",

    // ---- Anki: problems listed in the sync report ----
    ANKI_PROBLEM_MEDIA_MISSING: 'Image "${target}" referenced in ${path} was not found',
    ANKI_PROBLEM_CLOZE_IN_BASIC:
        "This is a normal question/answer card but its text contains Anki cloze markup ({{c1::…}}), which Anki rejects. Remove the markup or turn the card into a cloze card.",
    ANKI_PROBLEM_UNKNOWN_HINT:
        "(Anki gives no reason; usually the card text clashes with its note type, e.g. cloze markup in a normal card, or a cloze with no deletion.)",
    ANKI_PROBLEM_CREATE_REFUSED: "Anki refused to create the note",
    ANKI_PROBLEM_DUPLICATE_REMOTE:
        'Anki has more than one note with ObsidianID "${id}" (note ${noteId} ignored)',
    ANKI_PROBLEM_DUPLICATE_ID:
        'Block id "^${id}" is used by ${count} cards. Remove the duplicates (usually from copy-pasting a card) and sync again.',
    ANKI_PROBLEM_EMPTY_SCAN:
        "No flashcards were found in the vault, so ${count} Anki note(s) were NOT deleted.",
    ANKI_PROBLEM_REVIEW_APPLY: "Could not apply Anki reviews to ${id}: ${reason}",
    ANKI_PROBLEM_REVIEW_READBACK: "Could not read back pushed reviews from Anki: ${reason}",
    ANKI_PROBLEM_REVIEW_SEND: "Could not send reviews to Anki: ${reason}",
    ANKI_PROBLEM_REVIEW_REFUSED: "Anki did not accept a review for ${id}",
    ANKI_PROBLEM_ID_NOT_ASSIGNABLE:
        "${where}: card ends with a code block, so no block id can be added. Add a line of text after the code block or give the card a ^block-id manually.",
    ANKI_CLOZE_MATH_OVERLAP:
        "The cloze starts or ends inside a $formula$, so Anki cannot read it. Put the closing == after the closing $ (==$x$==, not ==$x==$).",
    ANKI_CLOZE_NONE: "no cloze deletion found",
    ANKI_CLOZE_OVERLAP: "generalised overlapping clozes (a/h/s) have no Anki equivalent",
    ANKI_CLOZE_MIXED: "numbered and un-numbered clozes are mixed in one card",
    ANKI_CLOZE_BADNUM: "cloze numbers must be 1 or greater",
    ANKI_CLOZE_EMPTY_SIDE: "front or back is empty",

    // ---- Anki: plan summary ----
    ANKI_SUMMARY_CREATE: "${n} to create",
    ANKI_SUMMARY_UPDATE: "${n} to update",
    ANKI_SUMMARY_UNCHANGED: "${n} unchanged",
    ANKI_SUMMARY_REPLACE: "${n} to replace (type changed)",
    ANKI_SUMMARY_DELETE: "${n} to delete",
    ANKI_SUMMARY_ORPHANS: "${n} orphaned (kept)",
    ANKI_SUMMARY_PROBLEMS: "${n} problem(s)",

    // ---- Anki: review history status ----
    ANKI_REVIEW_ERROR: "Review history could NOT be synchronised: ${reason}",
    ANKI_REVIEW_ERROR_NOTE: "Card content was synchronised normally.",
    ANKI_REVIEW_OFF:
        "Review history sync is OFF, so reviews are not exchanged with Anki. Turn on “${setting}” in ${where}.",
    ANKI_REVIEW_NONE: "Review history: no new reviews on either side.",
    ANKI_REVIEW_DRY:
        "Review history: would apply ${pulled} review(s) from Anki to ${cards} card(s) and send ${pushed} review(s) to Anki.",
    ANKI_REVIEW_DONE:
        "Review history: applied ${pulled} review(s) from Anki to ${cards} card(s); sent ${pushed} review(s) to Anki.",
    ANKI_REVIEW_WAITING: "${n} review(s) are waiting for their card to appear in Anki.",
    ANKI_REVIEW_DISCARDED:
        "${n} review(s) were dropped because their card has no matching Anki card.",

    // ---- Anki: notices and report window ----
    ANKI_NOTICE_CONNECTED: "Anki: connected (AnkiConnect API v${version})",
    ANKI_NOTICE_BUSY: "Anki sync is already running",
    ANKI_NOTICE_PREVIEWING: "Anki: previewing sync…",
    ANKI_NOTICE_SYNCING: "Anki: syncing…",
    ANKI_NOTICE_FAILED: "Anki sync failed: ${reason}",
    ANKI_REPORT_TITLE_PREVIEW: "Anki sync – preview (nothing was changed)",
    ANKI_REPORT_TITLE_DONE: "Anki sync – done",
    ANKI_REPORT_COUNTS:
        "Created ${created}, updated ${updated}, deleted ${deleted}, images ${media}.",
    ANKI_REPORT_IDS_PREVIEW:
        "${n} card(s) will get a block id (^sr-id-…) appended to their line in your notes on the first real sync.",
    ANKI_REPORT_IDS_DONE: "${n} card(s) received a block id (^sr-id-…) in your notes.",
    ANKI_REPORT_REVIEW_HEADING: "Review history",
    ANKI_REPORT_LIST_CREATE: "Will be created",
    ANKI_REPORT_LIST_UPDATE: "Will be updated",
    ANKI_REPORT_LIST_ORPHANS: "In Anki but no longer in Obsidian",
    ANKI_REPORT_LIST_PROBLEMS: "Problems",
    ANKI_REPORT_MORE: "… and ${n} more",

    // ---- Commands ----
    ANKI_CMD_SYNC: "Sync flashcards to Anki",
    ANKI_CMD_PREVIEW: "Preview Anki sync (dry run, changes nothing)",
    STUDY_CMD_BLURT: "Blurting: recall the active note from memory",
    AI_CMD_CARDS: "Generate flashcards from the active note with local AI",

    // ---- Settings: Anki ----
    ANKI_SETTINGS_PATH: "Settings → Data → Anki sync",
    ANKI_SET_HEADING: "Anki sync (AnkiConnect)",
    ANKI_SET_INTRO:
        "Copies your flashcards to Anki as notes. Requires Anki to be running with the AnkiConnect add-on (code 2055492159). Run the preview first: the first real sync adds a block id (^sr-id-…) to the end of every card line in your notes.",
    ANKI_SET_URL_NAME: "AnkiConnect URL",
    ANKI_SET_URL_DESC: "Default: http://127.0.0.1:8765",
    ANKI_SET_KEY_NAME: "AnkiConnect API key",
    ANKI_SET_KEY_DESC:
        "Only if you configured one in the add-on. Stored unencrypted in this plugin's data.json.",
    ANKI_SET_DECK_NAME: "Root deck",
    ANKI_SET_DECK_DESC: "Decks are created below this one, e.g. Obsidian::science::physics",
    ANKI_SET_MODEL_NAME: "Note type prefix",
    ANKI_SET_MODEL_DESC:
        "Anki note types are named '<prefix> Basic', '<prefix> Basic (and reversed)' and '<prefix> Cloze'.",
    ANKI_SET_TAG_NAME: "Tag prefix",
    ANKI_SET_TAG_DESC:
        "Cards get the tags <prefix> and <prefix>::<note name>. Leave empty for no tags.",
    ANKI_SET_STRIP_NAME: "Drop the flashcard tag from deck names",
    ANKI_SET_STRIP_DESC:
        "#flashcards/science becomes the deck 'science' instead of 'flashcards::science'.",
    ANKI_SET_CONTEXT_NAME: "Show heading context on the card",
    ANKI_SET_CONTEXT_DESC:
        "Adds the headings above the card to the small source line under the answer.",
    ANKI_SET_DELETE_NAME: "Delete Anki notes whose card was removed from Obsidian",
    ANKI_SET_DELETE_DESC:
        "Off by default. When off they are only reported. Deleting also deletes their review history in Anki.",
    ANKI_SET_CLEAN_DUPES_NAME: "Auto-clean leftover deck copies",
    ANKI_SET_CLEAN_DUPES_DESC:
        "When a card has been synced to several decks (per-deck copies) and now lives in one note, delete the leftover copies automatically. Their review history in Anki is lost; the main note keeps its own.",
    ANKI_ORPHAN_SELECT_ALL: "Select all",
    ANKI_ORPHAN_SELECT_NONE: "Select none",
    ANKI_ORPHAN_SELECT_DUPES: "Select leftover deck copies (${n})",
    ANKI_MEMBERSHIP_HEADING: "Deck differences between Anki and Obsidian",
    ANKI_MEMBERSHIP_HINT:
        "Report only; nothing is written to your notes. If you moved a card to another deck in Anki, a sync moves it back to the deck Obsidian says. To make a change stick, change the card's tag or folder in Obsidian (button below). Sync never removes tags, so a deck tag you deleted in Obsidian keeps showing up here until you delete it in Anki.",
    ANKI_MEMBERSHIP_DECK: "Obsidian: ${obsidian} · Anki: ${anki}",
    ANKI_MEMBERSHIP_TAGS: "extra deck tags in Anki: ${tags}",
    ANKI_MEMBERSHIP_OPEN_NOTE: "Open note",
    ANKI_MEMBERSHIP_OPEN_ANKI: "Show in Anki",
    ANKI_CMD_DELETE_IDS: "Delete card IDs (Anki sync) in the active note",
    ANKI_CARDIDS_DELETE: "Delete card IDs (Anki sync)",
    ANKI_CARDIDS_CONFIRM:
        "Removes the ^sr-id-… markers from the cards of this note. Cards keep their text and schedule, but on the next Anki sync the existing Anki notes of these cards are no longer recognised: they are reported as orphans and new notes are created. Continue?",
    ANKI_CARDIDS_CONFIRM_ALL:
        "Removes the ^sr-id-… markers from EVERY note in the vault. Cards keep their text and schedule, but on the next Anki sync all existing Anki notes are reported as orphans and new notes are created. Continue?",
    ANKI_CARDIDS_PROGRESS: "Removing card IDs...",
    ANKI_CARDIDS_DONE: "Removed ${n} card ID(s).",
    ANKI_BTN_DELETE_ALL_IDS: "Delete all card IDs in the vault",
    ANKI_SET_CLEAR_TAGS_BTN_DESC:
        "Ask Anki to drop tags from its tag list that no note uses any more.",
    ANKI_SET_DELETE_IDS_DESC:
        "Removes the ^sr-id-… markers from every card in the vault. Existing Anki notes become orphans on the next sync.",
    ANKI_BTN_CLEAR_TAGS: "Clear unused tags",
    ANKI_CMD_CLEAR_TAGS: "Clear unused tags in Anki",
    ANKI_TAGS_CLEARED: "Anki: removed ${n} unused tag(s) from the tag list.",
    ANKI_TAGS_REMOVED: "Anki: removed extra deck tags from ${n} note(s).",
    ANKI_SET_CLEAR_TAGS_NAME: "Clear unused tags after each sync",
    ANKI_SET_CLEAR_TAGS_DESC:
        "After a sync, ask Anki to drop tags that no note uses any more (for example old deck tags). Safe: used tags are never touched.",
    ANKI_MEMBERSHIP_REMOVE_TAGS: "Remove extra tags",
    ANKI_MEMBERSHIP_REMOVE_ALL: "Remove all extra deck tags in Anki (${n} notes)",
    ANKI_SET_REVIEWS_NAME: "Sync review history with Anki",
    ANKI_SET_REVIEWS_DESC:
        "Reviews done in Anki are applied to your Obsidian cards, and grades you give in Obsidian are sent to Anki. Only reviews made AFTER you enable this are sent. Obsidian grades reach Anki stamped with the time of the sync, and each side keeps its own scheduler, so due dates are close but not identical.",
    ANKI_SET_ACTIONS: "Actions",
    ANKI_BTN_TEST: "Test connection",
    ANKI_BTN_PREVIEW: "Preview",
    ANKI_BTN_SYNC: "Sync now",

    // ---- Study: type your answer ----
    STUDY_TYPEIN_NAME: "Type your answer before revealing it",
    STUDY_TYPEIN_DESC:
        "Study mode for question/answer cards: type what you remember, then compare it with the real answer. Missing and extra words are marked and a rating is suggested (never Easy). Retrieval with feedback beats just looking at the answer.",
    STUDY_TYPEIN_PLACEHOLDER: "Type your answer, then press Enter…",
    STUDY_TYPEIN_NONE: "You did not type an answer.",
    STUDY_TYPEIN_YOURS: "Your answer: ",
    STUDY_TYPEIN_MISSING: "Missing: ",
    STUDY_VERDICT_MATCH: "✓ Matches",
    STUDY_VERDICT_ALMOST: "≈ Almost",
    STUDY_VERDICT_PARTLY: "~ Partly right",
    STUDY_VERDICT_WRONG: "✗ Not quite",

    // ---- Study: blurting ----
    STUDY_BLURT_TITLE: "Blurting: ${note}",
    STUDY_BLURT_INTRO:
        "Write down everything you remember about this note without looking at it. Wording and order do not matter; finding the gaps is the point.",
    STUDY_BLURT_PREDICT: "Before you start: how much of the note do you expect to remember? (%)",
    STUDY_BLURT_PREDICT_PLACEHOLDER: "optional",
    STUDY_BLURT_PLACEHOLDER: "Start writing…",
    STUDY_BLURT_CHECK: "Check against the note",
    STUDY_BLURT_RESULT_TITLE: "Result: ${note}",
    STUDY_BLURT_NO_TEXT: "This note has no text to compare against.",
    STUDY_BLURT_SCORE: "${percent}% of the key words are in your text",
    STUDY_BLURT_SCORE_SUB: "${recalled} of ${total} key words · ${time}",
    STUDY_BLURT_KEYWORDS_HELP:
        "Key words are the meaningful words of the note. Filler words like “the” or “and” are ignored, and different forms of a word count as the same word.",
    STUDY_BLURT_LEVEL_EXCELLENT: "Excellent: you recalled almost everything.",
    STUDY_BLURT_LEVEL_GOOD: "Good: you recalled most of it.",
    STUDY_BLURT_LEVEL_PARTIAL: "Partial: a large part is still missing.",
    STUDY_BLURT_LEVEL_WEAK: "Weak: most of the note was not recalled.",
    STUDY_BLURT_NEXT_EXCELLENT: "Nothing to fix here. Test yourself again in a few days.",
    STUDY_BLURT_NEXT_MIDDLE:
        "Read the red words below, then press “Try again” and write it once more. The second attempt is what makes it stick.",
    STUDY_BLURT_NEXT_WEAK:
        "Read the note once more, then press “Try again” and write what you remember. Every gap you find now is one you can fix.",
    STUDY_BLURT_CAL_OVER:
        "You expected ${predicted}% but got ${actual}%: you overestimated by ${gap} points. Re-reading feels like knowing; testing yourself shows what you really know.",
    STUDY_BLURT_CAL_UNDER:
        "You expected ${predicted}% but got ${actual}%: you know more than you think.",
    STUDY_BLURT_CAL_OK:
        "You expected ${predicted}% and got ${actual}%: your estimate was accurate.",
    STUDY_BLURT_MARKUP_TITLE: "Your note, marked up",
    STUDY_BLURT_LEGEND:
        "Green: you wrote it. Red: you did not write it. Grey: filler or punctuation.",
    STUDY_BLURT_UNKNOWN_TITLE: "Words you wrote that are not in the note",
    STUDY_BLURT_UNKNOWN_HELP:
        "This is not necessarily wrong, you may have used synonyms. Check that none of them is a mistake.",
    STUDY_BLURT_COPY: "Copy missed points",
    STUDY_BLURT_COPIED: "Missed points copied to the clipboard",
    STUDY_BLURT_AGAIN: "Try again",
    STUDY_BLURT_CLOSE: "Close",
    STUDY_BLURT_CHECKLIST_TITLE: "Gaps from blurting (${date})",
    STUDY_BLURT_CHECKLIST_MISSING: "missing: ${terms}",

    // ---- Local AI (Ollama): errors, settings ----
    AI_ERR_UNREACHABLE: "Cannot reach the AI server at ${url}. Is it running? (${reason})",
    AI_ERR_HTTP: "The AI server returned HTTP ${status}: ${detail}",
    AI_ERR_BAD_JSON: "The model did not return valid JSON. Try again, or use a larger model.",
    AI_ERR_TIMEOUT: "The AI server did not answer within ${seconds} seconds.",
    AI_FAILED: "Local AI request failed: ${reason}",
    AI_NOT_CONFIGURED: "Choose an Ollama model first: ${where}.",
    AI_SETTINGS_PATH: "Settings → Data → Local AI (Ollama)",
    AI_SET_HEADING: "Local AI (Ollama)",
    AI_SET_INTRO:
        "Optional. Uses a model running on your own computer through Ollama, so nothing leaves your machine. Used to generate flashcards from a note and for AI feedback in blurting. Small models make mistakes, so everything is shown to you before it is used.",
    AI_SET_URL_NAME: "Ollama URL",
    AI_SET_URL_DESC: "Default: http://127.0.0.1:11434",
    AI_SET_MODEL_NAME: "Model",
    AI_SET_MODEL_DESC:
        "Name of an installed model, e.g. llama3.1:8b or qwen2.5:7b. Use “Detect models” to see what is installed.",
    AI_SET_CTX_NAME: "Context size (tokens)",
    AI_SET_CTX_DESC:
        "How much text the model can read at once. Higher needs more memory. Long notes are split into parts automatically.",
    AI_BTN_DETECT: "Detect models",
    AI_NOTICE_MODELS: "Ollama models: ${models}",
    AI_NOTICE_NO_MODELS:
        "Ollama is reachable but has no models. Install one first, for example: ollama pull llama3.1:8b",
    AI_NOTICE_PICKED: "Model set to ${model}",

    // ---- Local AI: card generation ----
    AI_CARDS_TITLE: "AI flashcards: ${note}",
    AI_CARDS_WORKING: "Reading the note… part ${i} of ${n} (${model})",
    AI_CARDS_CANCEL: "Cancel",
    AI_CARDS_NONE:
        "The model did not suggest any usable cards. Try a larger model, or a note with more factual content.",
    AI_CARDS_FOUND: "${n} cards suggested. Untick or edit any card before inserting.",
    AI_CARDS_TRUNC: "The note is long: only the first ${n} parts were processed.",
    AI_CARD_BASIC: "Q&A",
    AI_CARD_CLOZE: "Cloze",
    AI_WARN_LONG_Q: "Long question",
    AI_WARN_LONG_A: "Long answer: consider splitting",
    AI_WARN_MANY_CLOZE: "Many hidden parts: consider splitting",
    AI_WARN_DUP: "Already in the note",
    AI_CARDS_INSERT: "Insert selected (${n})",
    AI_CARDS_INSERTED: "Inserted ${n} card(s) into ${note}",
    AI_CARDS_CLOSE: "Close",

    // ---- Local AI: blurting review ----
    AI_BLURT_BUTTON: "Review my recall with local AI",
    AI_BLURT_WORKING: "Asking ${model}… this can take a minute.",
    AI_BLURT_TITLE: "AI review",
    AI_BLURT_WARNING:
        "Written by a small local model: it can be wrong. Trust the note, not the AI.",
    AI_BLURT_REMEMBERED: "Remembered correctly",
    AI_BLURT_MISSING: "Important points you did not mention",
    AI_BLURT_MISTAKES: "Things that contradict the note",
    AI_BLURT_SAID: "You wrote: “${said}”. The note says: “${correct}”.",
    AI_BLURT_EMPTY: "The AI found nothing to add.",
    AI_BLURT_TRUNC: "The note is long: the AI only saw its first ${n} characters.",

    // ---- Local AI: meaning check of a typed answer ----
    AI_ANSWER_BUTTON: "Check meaning with AI",
    AI_ANSWER_WORKING: "Asking ${model}…",
    AI_ANSWER_GOOD: "✓ Correct in meaning",
    AI_ANSWER_HARD: "~ Partly right",
    AI_ANSWER_AGAIN: "✗ Not correct",
    AI_ANSWER_WRONG_LABEL: "Contradicts the answer: ",
    AI_ANSWER_WARNING: "AI judgement can be wrong; you still choose the grade.",
    AI_ANSWER_AUTO_NAME: "Also check typed answers with AI automatically",
    AI_ANSWER_AUTO_DESC:
        "When on, every revealed typed answer is also judged by meaning (needs Ollama, slower). The word-by-word result stays visible and the AI button is always available either way.",

    // ---- Local AI: generation setup / background ----
    AI_KIND_LABEL: "Card kind",
    AI_KIND_MIXED: "Q&A + cloze",
    AI_KIND_BASIC: "Q&A only",
    AI_KIND_CLOZE: "Cloze only",
    AI_PROMPT_LABEL: "Extra instructions (optional)",
    AI_PROMPT_PLACEHOLDER:
        "e.g. ask about causes and consequences; answers under 10 words; focus on dates",
    AI_PROMPT_NAME: "Default instructions for card generation",
    AI_PROMPT_DESC:
        "Added to every generation request. You can change it per run in the generator window.",
    AI_CARDS_SETUP_HINT:
        "The model reads the note in parts. Pick a card kind and add instructions if you want.",
    AI_CARDS_GENERATE: "Generate here",
    AI_CARDS_GENERATE_BG: "Generate in background",
    AI_CARDS_RETRY: "Try again",
    AI_CARDS_NONE_HINT:
        "Parts processed: ${processed}; unreadable replies: ${unreadable}. Add instructions, pick a card kind, or try a larger model.",
    AI_CARDS_SAMPLE: "What the model returned",
    AI_BG_PROGRESS: "AI cards: part ${i}/${n}",
    AI_BG_DONE: "AI suggested ${n} card(s) for ${note}",
    AI_BG_BUSY: "AI card generation is already running in the background",

    // ---- Statistics: mastery profile ----
    STATS_MASTERY_TITLE: "Mastery profile",
    STATS_MASTERY_DESC: "Coverage of each deck: how much of it you have already learned",
    STATS_MASTERY_DECK: "Deck",
    STATS_MASTERY_ALL: "All decks",
    STATS_MASTERY_OTHER: "Other",
    STATS_MASTERY_COVERAGE: "Coverage, %",
    STATS_MASTERY_MATURE: "Mature, %",
    STATS_MASTERY_SUMMARY: "${coverage}% covered · ${mature}% mature · ${total} cards",
    STATS_MASTERY_EMPTY: "No cards to profile yet.",
    STATS_MASTERY_TABLE_DECK: "Deck",
    STATS_MASTERY_TABLE_CARDS: "Cards",
    STATS_MASTERY_TABLE_NEW: "New",
    STATS_MASTERY_TABLE_YOUNG: "Young",
    STATS_MASTERY_TABLE_MATURE: "Mature",
    STATS_MASTERY_TABLE_COVERAGE: "Coverage",
    STATS_MASTERY_TABLE_EASE: "Avg ease",
    // ---- Study: status bar / pending / notices ----
    STUDY_STATUS_CARDS: " card(s) due",
    STUDY_STATUS_NOTES: " note(s) due",
    STUDY_STATUS_UPDATE: "Spaced Repetition: new Update!",
    STUDY_PENDING_FSRS:
        "Waiting for the next FSRS review step. Next card due in ${time} (HH:mm:ss).",
    STUDY_CARDS_MISMATCH: "Cards count does not match cards from question text. Skipping redraw.",
    // ---- Local AI: provider choice ----
    AI_SET_PROVIDER_NAME: "AI provider",
    AI_SET_PROVIDER_DESC:
        "Ollama runs models on your machine. FreeLLMAPI / OpenAI-compatible uses a remote or local gateway.",
    AI_PROVIDER_OLLAMA: "Ollama (local)",
    AI_PROVIDER_OPENAI: "FreeLLMAPI / OpenAI-compatible",
    AI_SET_OPENAI_URL_NAME: "OpenAI-compatible base URL",
    AI_SET_OPENAI_URL_DESC: "FreeLLMAPI default: http://localhost:3001/v1",
    AI_SET_OPENAI_KEY_NAME: "API key",
    AI_SET_OPENAI_KEY_DESC:
        "The unified key from your gateway. Stored unencrypted in data.json. Leave empty for keyless local servers.",
    AI_SET_OPENAI_MODEL_NAME: "Model (OpenAI-compatible)",
    AI_SET_OPENAI_MODEL_DESC: "e.g. auto, auto:smart or a specific model id.",
    AI_ANSWER_EXPLAIN_BUTTON: "Explain my mistake",
    AI_ANSWER_EXPLAIN_WORKING: "Asking ${model} why…",
    AI_ANSWER_EXPLAIN_TITLE: "Why:",
    STATS_MASTERY_ACCURACY: "Accuracy, %",
    STATS_MASTERY_TABLE_ACCURACY: "Accuracy",
    // ---- Study: weak session + poem trainer ----
    STUDY_CLOZE_RESULT: "Blanks correct: ${ok}/${n}",
    STUDY_TYPEIN_FORMULA_NOTE:
        "The answer is a formula, so it is not compared word by word. Check the meaning with AI or compare it with the answer below.",
    STUDY_CMD_LEECH: "Review leech cards (cards you keep failing)",
    STUDY_SESSION_NONE: "No matching cards are due right now.",
    STUDY_SUMMARY_MISTAKES: "Cards you missed",
    STUDY_SUMMARY_RETRY: "Repeat mistakes (${n})",
    STUDY_POEM_CUE: "Show only the previous line",
    STUDY_POEM_HINT_2: "Hint: first letters",
    STUDY_POEM_MISSING: "Missing: ${words}",
    STATS_RETENTION_TITLE: "True retention",
    STATS_RETENTION_NONE:
        "No data yet. True retention counts answers given to cards that were already in the review state, recorded from now on.",
    STATS_RETENTION_YOUNG: "Young cards (interval under 32 days)",
    STATS_RETENTION_MATURE: "Mature cards (32 days and more)",
    STATS_RETENTION_ALL: "All review cards",
    STATS_RETENTION_ROW: "${pct}% (${ok}/${n})",
    STATS_RETENTION_DESC:
        "Each row: last 30 days · all time. Share of answers that were not Again, for cards already in the review state (not new, not in learning steps).",
    STATS_RETENTION_TARGET: "Your FSRS target is ${pct}%.",
    STATS_HEATMAP_STATS:
        "Active days: ${days} · longest streak: ${longest} · best day: ${best} (${n})",
    STATS_HEATMAP_DAY: "${date}: ${count} review(s), ${acc}% correct",
    STATS_HEATMAP_DAY_EMPTY: "${date}: no reviews",
    STUDY_CMD_WEAK: "Review weak cards (smart session)",
    STUDY_WEAK_NONE: "No weak decks yet: review a few cards first so accuracy can be measured.",
    STUDY_CMD_POEM: "Poem trainer: recall the active note line by line",
    STUDY_POEM_TITLE: "Poem trainer: ${note}",
    STUDY_POEM_HINT: "Type the next line exactly, then press Enter. Previous lines stay visible.",
    STUDY_POEM_LINE: "Line ${n}:",
    STUDY_POEM_PLACEHOLDER: "Type the next line…",
    STUDY_POEM_CHECK: "Check line",
    STUDY_POEM_NEXT: "Next line",
    STUDY_POEM_SCORE: "${correct} of ${total} lines recalled exactly.",
    STUDY_POEM_EMPTY: "This note has no lines to practise.",
    // ---- Statistics: reviews heatmap / streak ----
    STATS_HEATMAP_TITLE: "Review activity",
    STATS_HEATMAP_DESC: "Reviews per day over the last 30 days",
    STATS_HEATMAP_SERIES: "Reviews",
    STATS_HEATMAP_SUMMARY: "Current streak: ${streak} day(s) · total reviews logged: ${total}",
    // ---- Anki: manual orphan selection ----
    ANKI_ORPHAN_HINT:
        "These Anki notes no longer have a card in Obsidian. They are kept; tick the ones you want to delete, then confirm.",
    ANKI_ORPHAN_DELETE_SELECTED: "Delete selected (${n})",
    ANKI_ORPHAN_DELETED: "Deleted ${n} orphaned Anki note(s).",
    // ---- Anki: deck mode (duplicates vs tags) ----
    ANKI_SET_DECKMODE_NAME: "Multi-deck cards in Anki",
    ANKI_SET_DECKMODE_DESC:
        "Duplicates: one Anki note per deck (independent scheduling). Tags: one note, all decks as Anki tags; build filtered decks by tag to study per deck without duplicates.",
    ANKI_DECKMODE_DUPLICATES: "Duplicate note per deck",
    ANKI_DECKMODE_TAGS: "Single note + tags (no duplicates)",
    // ---- Stats: streak badge + year heatmap ----
    STATS_STREAK_TOOLTIP: "Current review streak (days in a row)",
    STATS_STREAK_BADGE: "${n}d streak",
    STATS_HEATMAP_YEAR_TITLE: "Review activity (year)",
    STATS_HEATMAP_YEAR_DESC: "Reviews per day over the last 365 days",
    // ---- Stats: calendar heatmap ----
    STATS_HEATMAP_CAL_TITLE: "Review calendar",
    STATS_HEATMAP_CAL_DESC:
        "Each square is a day; greener = more reviews (period as selected above).",
    STATS_HEATMAP_CELL: "${date}: ${count} review(s)",
    // ---- Gamification badges ----
    STATS_GAME_TITLE: "Gamification",
    STATS_GAME_ENABLE: "Enable gamification",
    STATS_GAME_ENABLE_DESC: "Badges, daily goal and streak freezes.",
    STATS_GAME_GOAL: "Daily goal (reviews)",
    STATS_GAME_GOAL_DESC: "Reviews per day to aim for; 0 turns the goal off.",
    STATS_GAME_STATUS: "${n}d streak · ${done}/${goal} today",
    STATS_GAME_TODAY: "Today: ${done}/${goal} reviews",
    STATS_GAME_FREEZES:
        "Streak freezes: ${n}/${max}. One is earned every 7 days of streak and automatically saves it when you miss a single day.",
    STATS_GAME_GOAL_DONE: "Daily goal reached: ${goal} reviews!",
    STATS_GAME_FREEZE_USED: "Streak freeze used: your streak is safe.",
    STATS_GAME_FREEZE_EARNED: "Streak freeze earned!",
    STATS_GAME_BADGES: "Badges",
    STATS_GAME_PROGRESS: "${cur}/${target}",
    BADGE_EARNED: "Badge earned: ${name}",
    BADGE_NAME_STREAK3: "Warm-up",
    BADGE_NAME_STREAK7: "Full week",
    BADGE_NAME_STREAK30: "Iron habit",
    BADGE_NAME_REVIEWS100: "Hundred",
    BADGE_NAME_REVIEWS1000: "Thousand",
    BADGE_NAME_DAY10: "Sprint",
    BADGE_DESC_STREAK: "Study ${n} days in a row",
    BADGE_DESC_REVIEWS: "Log ${n} reviews in total",
    BADGE_DESC_TODAY: "Do ${n} reviews in one day",
    BADGE_METRIC_STREAK: "Streak (days in a row)",
    BADGE_METRIC_REVIEWS: "Total reviews",
    BADGE_METRIC_TODAY: "Reviews in one day",
    STATS_GAME_BADGE_REMOVE: "Remove badge",
    STATS_GAME_CUSTOM_TITLE: "Custom badges",
    STATS_GAME_CUSTOM_NAME: "New badge: icon and name",
    STATS_GAME_CUSTOM_DESC:
        "Icon is an emoji. You can also edit customBadges in data.json (see docs).",
    STATS_GAME_CUSTOM_PLACEHOLDER: "Badge name",
    STATS_GAME_CUSTOM_RULE: "Rule: metric and target",
    STATS_GAME_CUSTOM_ADD: "Add badge",
    STATS_GAME_CUSTOM_INVALID: "Enter a name and a target of at least 1.",
    STATS_HEATMAP_LESS: "Less",
    STATS_HEATMAP_MORE: "More",
    STATS_GAME_SESSION_LIMIT: "Smart session size",
    STATS_GAME_SESSION_LIMIT_DESC: "Max cards in a smart session (leeches first); 0 = no limit.",
    STUDY_SUMMARY_TITLE: "Session complete",
    STUDY_SUMMARY_EMPTY: "No cards were reviewed this time.",
    STUDY_SUMMARY_CARDS: "cards",
    STUDY_SUMMARY_ACCURACY: "accuracy",
    STUDY_SUMMARY_MINUTES: "min",
    STUDY_SUMMARY_FOCUS: "Needs work: ${decks}",
    STUDY_SUMMARY_CLEAN: "No mistakes, nothing to pull up.",
    STUDY_POEM_HINT_BTN: "Hint: first word",
    STUDY_POEM_STRICT: "Strict (exact characters)",
    STUDY_POEM_START: "Start from line",
    BADGE_STREAK3: "Badge: 3-day streak!",
    BADGE_STREAK7: "Badge: 7-day streak!",
    BADGE_STREAK30: "Badge: 30-day streak!",
    BADGE_REVIEWS100: "Badge: 100 reviews!",
    BADGE_REVIEWS1000: "Badge: 1000 reviews!",
    BADGE_DAY10: "Badge: 10 reviews today!",
} satisfies Record<string, string>;

export type MessageKey = keyof typeof EN_MESSAGES;

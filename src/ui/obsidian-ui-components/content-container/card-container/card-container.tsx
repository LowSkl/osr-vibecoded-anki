import "src/ui/obsidian-ui-components/content-container/card-container/card-container.css";
import moment from "moment";
import { App, Notice, Platform } from "obsidian";

import { AnswerReview } from "src/ai/answer-review";
import { CardType } from "src/data/data-structures/card/questions/question";
import { SRSettings } from "src/data/settings";
import { t } from "src/lang/helpers";
import { msg } from "src/lang/messages/translate";
import type SRPlugin from "src/main";
import { RepItemScheduleInfo } from "src/scheduling/algorithms/base/rep-item-schedule-info";
import { ReviewResponse } from "src/scheduling/algorithms/base/repetition-item";
import { FlashcardReviewMode } from "src/scheduling/flashcard-review-sequencer";
import { AnswerComparison, compareAnswers } from "src/study/answer-comparison";
import { cardKeyOf, leechKeys } from "src/study/review-log";
import { ReviewLogRecorder } from "src/study/review-log-recorder";
import ContextSectionComponent from "src/ui/obsidian-ui-components/content-container/card-container/context-section/context-section";
import ResponseSectionComponent from "src/ui/obsidian-ui-components/content-container/card-container/response-section/response-section";
import CardToolbarComponent from "src/ui/obsidian-ui-components/content-container/card-container/toolbar/toolbar";
import {
    CardState,
    SessionData,
} from "src/ui/obsidian-ui-components/content-container/content-manager";
import { ConfirmationModal } from "src/ui/obsidian-ui-components/modals/confirmation-modal";
import { escapeHtml } from "src/utils/escape-html";
import EmulatedPlatform from "src/utils/platform-detector";
import { RenderMarkdownWrapper } from "src/utils/renderers";

// TODO: Refactor cloze rendering into the renderers file
export class CardContainer {
    private app: App;
    private plugin: SRPlugin;
    private cardState: CardState;

    private view: HTMLDivElement;

    private toolbar: CardToolbarComponent;
    private contextSection: ContextSectionComponent | null = null;

    private scrollWrapper: HTMLDivElement;
    private content: HTMLDivElement;
    private pendingClock: HTMLDivElement | null = null;
    private pendingResumeTimeout: number | null = null;

    private response: ResponseSectionComponent;

    // "Type your answer" study mode: the input of the card currently shown (null otherwise)
    private typeInEl: HTMLTextAreaElement | null = null;
    // guards against an AI answer check finishing after the user moved to another card
    private typeInAiToken = 0;

    private clozeInputs: NodeListOf<HTMLInputElement> | null = null;
    private clozeAnswers: NodeListOf<Element> | null = null;

    private processReviewHandler: (response: ReviewResponse) => Promise<void>;
    private skipCardHandler: () => void;
    private showAnswerHandler: () => void;
    private jumpToCardHandler: () => Promise<void>;

    constructor(
        app: App,
        plugin: SRPlugin,
        settings: SRSettings,
        parentEl: HTMLElement,
        deleteCurrentCard: () => void,
        backToDeckHandler: () => Promise<void>,
        editCardHandler: () => void,
        processReviewHandler: (response: ReviewResponse) => Promise<void>,
        skipCardHandler: () => void,
        showAnswerHandler: () => void,
        jumpToCurrentCardHandler: () => Promise<void>,
        displayCurrentCardInfoNoticeHandler: () => void,
        closeModal?: () => void,
    ) {
        // Init properties
        this.app = app;
        this.plugin = plugin;
        this.cardState = CardState.Closed;
        this.processReviewHandler = processReviewHandler;
        this.skipCardHandler = skipCardHandler;
        this.showAnswerHandler = showAnswerHandler;
        this.jumpToCardHandler = jumpToCurrentCardHandler;

        // Build ui
        this.view = parentEl.createDiv();
        this.view.addClasses(["sr-container", "sr-card-container", "sr-is-hidden"]);

        this.setCustomHotKeyState(settings.useCustomHotkeys);

        this.toolbar = new CardToolbarComponent(
            this.view,
            settings.showDeleteButtonInCardView,
            deleteCurrentCard,
            backToDeckHandler,
            editCardHandler,
            jumpToCurrentCardHandler,
            displayCurrentCardInfoNoticeHandler,
            this.skipCardHandler,
            () => {
                new ConfirmationModal(
                    app,
                    t("DELETE_SCHEDULING_DATA_OF_CURRENT_CARD"),
                    t("CONFIRM_SCHEDULING_DATA_DELETION_OF_CURRENT_CARD"),
                    t("SCHEDULING_DATA_DELETION_IN_PROGRESS_OF_CURRENT_CARD"),
                    async () => {
                        await this.processReviewHandler(ReviewResponse.Reset);
                    },
                ).open();
            },
            closeModal,
        );

        this.scrollWrapper = this.view.createDiv();
        this.scrollWrapper.addClass("sr-scroll-wrapper");

        this.content = this.scrollWrapper.createDiv();
        this.content.addClass("sr-content");

        this.response = new ResponseSectionComponent(
            this.view,
            settings,
            this.showAnswerHandler,
            this.processReviewHandler,
        );
    }

    // #region -> public methods

    /**
     * Shows the FlashcardView if it is hidden
     */
    async openSession(sessionData: SessionData, settings: SRSettings) {
        // Prevents rest of code, from running if this was executed multiple times after one another
        if (!this.view.hasClass("sr-is-hidden")) {
            return;
        }

        await this.drawCardFront(sessionData, settings);

        this.view.removeClass("sr-is-hidden");
        activeDocument.addEventListener("keydown", this._keydownHandler);
    }

    /**
     * Hides the FlashcardView if it is visible
     */
    closeSession() {
        // Prevents the rest of code, from running if this was executed multiple times after one another

        if (this.view.hasClass("sr-is-hidden")) {
            return;
        }
        if (this.pendingResumeTimeout !== null) {
            window.clearTimeout(this.pendingResumeTimeout);
            this.pendingResumeTimeout = null;
        }
        this.cardState = CardState.Closed;
        activeDocument.removeEventListener("keydown", this._keydownHandler);
        this.view.addClass("sr-is-hidden");
    }

    /**
     * Blocks the key input to the FlashcardView
     *
     * @param block
     */
    blockKeyInput(block: boolean) {
        if (block) {
            activeDocument.addEventListener("keydown", this._keydownHandler);
        } else {
            activeDocument.removeEventListener("keydown", this._keydownHandler);
        }
    }

    public async drawCardFront(sessionData: SessionData, settings: SRSettings) {
        this.typeInAiToken++;
        this.toolbar.setResetButtonDisabled(true);
        // Update current deck info
        this.cardState = sessionData.cardData.currentCardState;

        this._updateInfoBar(sessionData, settings.flashcardCardOrder);

        // Update card content
        this.typeInEl = null;
        await this.drawCardFrontContent(sessionData, settings);

        // Update response buttons
        this.response.resetResponseButtons();

        // Setup cloze input listeners
        this._setupClozeInputListeners();

        // auto-focus the first cloze input if this card is a cloze card
        if (sessionData.currentQuestion.questionType === CardType.Cloze) {
            const firstInput: HTMLInputElement | null =
                activeDocument.querySelector(".cloze-input");
            if (firstInput) {
                firstInput.focus();
            }
        } else if (settings.typeInAnswer) {
            // Study mode: recall by typing, before the answer is revealed
            this.drawTypeInInput();
        }
        void this.markLeech(sessionData);
    }

    /** Adds an answer box under the question. Enter reveals the answer, Shift+Enter adds a line. */
    private drawTypeInInput(): void {
        const wrapper = this.content.createDiv({ cls: "sr-typein" });
        const input = wrapper.createEl("textarea", {
            cls: "sr-typein-input",
            attr: { rows: "2", placeholder: msg("STUDY_TYPEIN_PLACEHOLDER") },
        });
        input.addEventListener("keydown", (e: KeyboardEvent) => {
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                input.blur();
                this.showAnswerHandler();
            }
        });
        this.typeInEl = input;
        input.focus();
    }

    /** Shows how the typed answer compares with the real one, above the real answer. */
    private drawTypeInResult(comparison: AnswerComparison, typedNothing: boolean): void {
        const box = this.content.createDiv({ cls: "sr-typein-result" });

        if (typedNothing) {
            box.createDiv({ cls: "sr-typein-label", text: msg("STUDY_TYPEIN_NONE") });
            return;
        }

        const verdict = msg(
            comparison.exact
                ? "STUDY_VERDICT_MATCH"
                : comparison.suggestion === "good"
                  ? "STUDY_VERDICT_ALMOST"
                  : comparison.suggestion === "hard"
                    ? "STUDY_VERDICT_PARTLY"
                    : "STUDY_VERDICT_WRONG",
        );
        box.createDiv({
            cls: ["sr-typein-verdict", `sr-typein-${comparison.suggestion ?? "none"}`],
            text: `${verdict} (${Math.round(comparison.similarity * 100)}%)`,
        });

        const typedLine = box.createDiv({ cls: "sr-typein-line" });
        typedLine.createSpan({ cls: "sr-typein-label", text: msg("STUDY_TYPEIN_YOURS") });
        for (const segment of comparison.typedSegments) {
            typedLine.createSpan({
                cls: segment.kind === "extra" ? "sr-typein-extra" : "sr-typein-same",
                text: `${segment.text} `,
            });
        }

        if (comparison.missingWords.length > 0) {
            const missingLine = box.createDiv({ cls: "sr-typein-line" });
            missingLine.createSpan({ cls: "sr-typein-label", text: msg("STUDY_TYPEIN_MISSING") });
            missingLine.createSpan({
                cls: "sr-typein-missing",
                text: comparison.missingWords.join(" · "),
            });
        }
    }

    private drawCardContext(sessionData: SessionData, settings: SRSettings) {
        if (settings.showContextInCards) {
            this.contextSection = new ContextSectionComponent(this.content);
            this.contextSection.updateCardContext(
                settings.showContextInCards,
                sessionData.currentQuestion,
                sessionData.currentNote,
            );
        }
    }

    private async drawCardFrontContent(sessionData: SessionData, settings: SRSettings) {
        // Update card content
        this.content.empty();

        // Create context section
        this.drawCardContext(sessionData, settings);

        // Build card content
        const wrapper: RenderMarkdownWrapper = new RenderMarkdownWrapper(
            this.app,
            this.plugin,
            sessionData.currentNote.filePath,
        );

        await wrapper.renderMarkdownWrapper(
            sessionData.cardData.currentCard.front.trimStart(),
            this.content,
            sessionData.currentQuestion.questionText.textDirection,
            // sessionData.cardData.currentCardState
        );
        // Set scroll position back to top
        this.content.scrollTop = 0;
    }

    public drawPendingState(nextPendingDueUnix: number): void {
        this.toolbar.setResetButtonDisabled(true);
        this.cardState = CardState.Front;
        this.content.empty();
        this.response.hideAllButtons();
        this.pendingClock = this.content.createDiv({
            cls: "sr-centered",
        });

        const updatePendingClock = () => {
            const startTime = moment();
            const endTime = moment(nextPendingDueUnix);

            // Calculate the difference in milliseconds
            const duration = moment.duration(endTime.diff(startTime));

            const hours = Math.floor(duration.asHours());
            const minutes = duration.minutes();
            const seconds = duration.seconds();

            const formatted = `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

            this.pendingClock?.setText(msg("STUDY_PENDING_FSRS", { time: formatted }));
            this.pendingResumeTimeout = window.setTimeout(() => {
                updatePendingClock();
            }, 1000);
        };

        updatePendingClock();
    }

    // #region -> Deck Info

    private setCustomHotKeyState(state: boolean) {
        if (state) {
            if (!this.view.hasClass("sr-custom-hotkeys")) {
                this.view.addClass("sr-custom-hotkeys");
            }
        } else {
            if (this.view.hasClass("sr-custom-hotkeys")) {
                this.view.removeClass("sr-custom-hotkeys");
            }
        }
    }

    private _updateInfoBar(sessionData: SessionData, flashcardCardOrder: string) {
        if (sessionData.deckData.chosenDeck === null || sessionData.deckData.currentDeck === null)
            return;

        this.toolbar.updateInfo(
            sessionData.deckData.chosenDeck,
            sessionData.deckData.currentDeck,
            sessionData.deckData.chosenDeckStats,
            sessionData.deckData.currentDeckStats,
            sessionData.totalCardsInSession,
            sessionData.totalDecksInSession,
            sessionData.deckData.currentDeckTotalCardsInQueue,
            flashcardCardOrder,
        );
    }

    private _setupClozeInputListeners(): void {
        this.clozeInputs = activeDocument.querySelectorAll(".cloze-input");

        this.clozeInputs.forEach((input) => {
            input.addEventListener("keydown", (e: KeyboardEvent) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    (input as HTMLElement).blur();
                    this.showAnswerHandler();
                }
            });
        });
    }
    private _evaluateClozeAnswers(): void {
        this.clozeAnswers = activeDocument.querySelectorAll(".cloze-answer");

        if (this.clozeInputs !== null && this.clozeAnswers.length === this.clozeInputs.length) {
            for (let i = 0; i < this.clozeAnswers.length; i++) {
                const clozeInput = this.clozeInputs[i];
                const clozeAnswer = this.clozeAnswers[i] as HTMLElement;

                const inputText = clozeInput.value.trim();
                const answerText = clozeAnswer.innerText.trim();

                clozeAnswer.empty();

                const answerElement = clozeAnswer.createSpan({
                    text: escapeHtml(inputText),
                    cls: "cloze-answer",
                });

                answerElement.setCssProps({
                    color: inputText === answerText ? "green" : "red",
                    "text-Decoration": inputText === answerText ? "none" : "line-through",
                });

                if (inputText !== answerText) {
                    const span = clozeAnswer.createSpan({
                        text: escapeHtml(answerText),
                        cls: "cloze-answer-wrong",
                    });
                    span.setCssProps({
                        color: "green",
                        "text-decoration": "none",
                    });
                }
            }
        }
    }

    public async drawBack(
        sessionData: SessionData,
        reviewMode: FlashcardReviewMode,
        settings: SRSettings,
        determineButtonSchedule: (response: ReviewResponse) => RepItemScheduleInfo | null,
    ) {
        this.typeInAiToken++;
        this.setCustomHotKeyState(settings.useCustomHotkeys);
        this.cardState = sessionData.cardData.currentCardState;

        this.toolbar.setResetButtonDisabled(false);

        // Study mode "type your answer": read what was typed before the front is redrawn
        const typedAnswer: string | null = this.typeInEl ? this.typeInEl.value : null;
        this.typeInEl = null;
        const comparison: AnswerComparison | null =
            typedAnswer !== null
                ? compareAnswers(sessionData.cardData.currentCard.back, typedAnswer)
                : null;

        // Show answer text
        if (sessionData.currentQuestion.questionType !== CardType.Cloze) {
            await this.drawCardFrontContent(sessionData, settings);
            const hr: HTMLElement = activeDocument.createElement("hr");
            this.content.appendChild(hr);
            if (comparison !== null && typedAnswer !== null) {
                this.drawTypeInResult(comparison, typedAnswer.trim() === "");
            }
            if (typedAnswer !== null && typedAnswer.trim() !== "" && settings.typeInAnswer) {
                this.drawTypeInAiBox(sessionData, typedAnswer, reviewMode, settings);
            }
        } else {
            this.content.empty();
            this.drawCardContext(sessionData, settings);
        }

        const wrapper: RenderMarkdownWrapper = new RenderMarkdownWrapper(
            this.app,
            this.plugin,
            sessionData.currentNote.filePath,
        );
        await wrapper.renderMarkdownWrapper(
            sessionData.cardData.currentCard.back,
            this.content,
            sessionData.currentQuestion.questionText.textDirection,
            // sessionData.cardData.currentCardState,
        );

        // Evaluate cloze answers
        this._evaluateClozeAnswers();

        // Show response buttons
        this.response.showRatingButtons(
            reviewMode,
            settings.flashcardAgainText,
            settings.flashcardHardText,
            settings.flashcardGoodText,
            settings.flashcardEasyText,
            settings.showIntervalInReviewButtons,
            determineButtonSchedule,
        );
        // NEW: restore keyboard focus after cloze confirmation
        if (this.plugin.uiManager === null) throw new Error("UI manager not initialized!!!");
        this.plugin.uiManager.setSRViewInFocus(true);
        // Highlight the grade suggested by the typed answer (never Easy: that is the learner's call)
        const suggested = this.response.markSuggested(
            comparison?.suggestion ?? null,
            reviewMode === FlashcardReviewMode.Cram,
        );
        (suggested ?? this.response.againButton).buttonEl.focus();
    }

    /** Optional meaning-check of the typed answer; the literal result above stays visible. */
    private drawTypeInAiBox(
        sessionData: SessionData,
        typed: string,
        reviewMode: FlashcardReviewMode,
        settings: SRSettings,
    ): void {
        const box = this.content.createDiv({ cls: "sr-typein-ai" });
        const button = box.createEl("button", {
            cls: "sr-typein-ai-button",
            text: msg("AI_ANSWER_BUTTON"),
        });
        const question = sessionData.cardData.currentCard.front;
        const expected = sessionData.cardData.currentCard.back;

        const run = async (silent: boolean) => {
            const ai = this.plugin.commandManager.aiService;
            if (silent ? !ai.isConfigured() : !ai.ensureConfigured()) return;
            const token = ++this.typeInAiToken;
            button.disabled = true;
            const status = box.createDiv({
                cls: "sr-typein-ai-working",
                text: msg("AI_ANSWER_WORKING", { model: ai.model }),
            });
            try {
                const review = await ai.reviewAnswer(question, expected, typed);
                if (token !== this.typeInAiToken) return; // another card is shown now
                status.remove();
                button.remove();
                this.drawTypeInAiResult(box, review, reviewMode, question, expected, typed);
            } catch (e) {
                if (token !== this.typeInAiToken) return;
                status.remove();
                button.disabled = false;
                new Notice(
                    msg("AI_FAILED", { reason: e instanceof Error ? e.message : String(e) }),
                    8000,
                );
            }
        };
        button.addEventListener("click", () => void run(false));
        if (settings.typeInAnswerAiAuto) void run(true);
    }

    private drawTypeInAiResult(
        box: HTMLElement,
        review: AnswerReview,
        reviewMode: FlashcardReviewMode,
        question: string,
        expected: string,
        typed: string,
    ): void {
        const key =
            review.grade === "good"
                ? "AI_ANSWER_GOOD"
                : review.grade === "hard"
                  ? "AI_ANSWER_HARD"
                  : "AI_ANSWER_AGAIN";
        box.createDiv({
            cls: ["sr-typein-verdict", `sr-typein-${review.grade}`],
            text: msg(key),
        });
        if (review.summary !== "") box.createDiv({ cls: "sr-typein-line", text: review.summary });
        if (review.missing.length > 0) {
            const line = box.createDiv({ cls: "sr-typein-line" });
            line.createSpan({ cls: "sr-typein-label", text: msg("STUDY_TYPEIN_MISSING") });
            line.createSpan({ cls: "sr-typein-missing", text: review.missing.join(" · ") });
        }
        if (review.wrong.length > 0) {
            const line = box.createDiv({ cls: "sr-typein-line" });
            line.createSpan({ cls: "sr-typein-label", text: msg("AI_ANSWER_WRONG_LABEL") });
            line.createSpan({ cls: "sr-typein-missing", text: review.wrong.join(" · ") });
        }
        box.createDiv({ cls: "sr-typein-label", text: msg("AI_ANSWER_WARNING") });
        // Re-suggest the grade from the AI verdict; rating is still the learner's click.
        this.response.markSuggested(review.grade, reviewMode === FlashcardReviewMode.Cram);
        if (review.grade !== "good") {
            const explain = box.createEl("button", {
                cls: "sr-typein-ai-button",
                text: msg("AI_ANSWER_EXPLAIN_BUTTON"),
            });
            explain.addEventListener(
                "click",
                () => void this.runExplain(box, explain, question, expected, typed),
            );
        }
    }

    private async runExplain(
        box: HTMLElement,
        button: HTMLButtonElement,
        question: string,
        expected: string,
        typed: string,
    ): Promise<void> {
        const ai = this.plugin.commandManager.aiService;
        if (!ai.ensureConfigured()) return;
        const token = ++this.typeInAiToken;
        button.disabled = true;
        const status = box.createDiv({
            cls: "sr-typein-ai-working",
            text: msg("AI_ANSWER_EXPLAIN_WORKING", { model: ai.model }),
        });
        try {
            const text = await ai.explainMistake(question, expected, typed);
            if (token !== this.typeInAiToken) return;
            status.remove();
            button.remove();
            box.createDiv({ cls: "sr-typein-line", text: msg("AI_ANSWER_EXPLAIN_TITLE") });
            box.createDiv({ cls: "sr-typein-line", text });
        } catch (e) {
            if (token !== this.typeInAiToken) return;
            status.remove();
            button.disabled = false;
            new Notice(
                msg("AI_FAILED", { reason: e instanceof Error ? e.message : String(e) }),
                8000,
            );
        }
    }

    /** Marks the current card as a leech (repeatedly forgotten) once the log is read. */
    private async markLeech(sessionData: SessionData): Promise<void> {
        const token = this.typeInAiToken;
        const log = await ReviewLogRecorder.snapshot();
        if (token !== this.typeInAiToken) return;
        const key = cardKeyOf(
            sessionData.currentNote.filePath,
            sessionData.cardData.currentCard.cardIdx,
            sessionData.cardData.currentCard.front,
        );
        this.view.toggleClass("sr-leech", leechKeys(log).has(key));
    }

    private _keydownHandler = (e: KeyboardEvent) => {
        if (!this.plugin.isInitialized) throw new Error("SR plugin or data not initialized!!!");
        if (this.plugin.uiManager === null) throw new Error("UI manager not initialized!!!");
        // Prevents any input, if the edit modal is open or if the view is not in focus
        if (
            this.plugin.dataManager.data.settings.useCustomHotkeys ||
            (activeDocument.activeElement !== null &&
                (activeDocument.activeElement.nodeName === "TEXTAREA" ||
                    activeDocument.activeElement.nodeName === "INPUT")) ||
            this.cardState === CardState.Closed ||
            !this.plugin.uiManager.getSRInFocusState() ||
            Platform.isMobile || // No keyboard events on mobile
            EmulatedPlatform().isMobile
        ) {
            return;
        }

        const consumeKeyEvent = () => {
            e.preventDefault();
            e.stopPropagation();
        };

        switch (e.code) {
            case "KeyS":
                this.skipCardHandler();
                consumeKeyEvent();
                break;
            case "KeyJ":
                void this.jumpToCardHandler();
                consumeKeyEvent();
                break;
            case "Enter":
            case "NumpadEnter":
            case "Space":
                if (this.cardState === CardState.Front) {
                    this.showAnswerHandler();
                    consumeKeyEvent();
                } else if (this.cardState === CardState.Back) {
                    void this.processReviewHandler(ReviewResponse.Good);
                    consumeKeyEvent();
                }
                break;
            case "Numpad1":
            case "Digit1":
                if (this.cardState !== CardState.Back) {
                    break;
                }
                void this.processReviewHandler(ReviewResponse.Hard);
                consumeKeyEvent();
                break;
            case "Numpad2":
            case "Digit2":
                if (this.cardState !== CardState.Back) {
                    break;
                }
                void this.processReviewHandler(ReviewResponse.Good);
                consumeKeyEvent();
                break;
            case "Numpad3":
            case "Digit3":
                if (this.cardState !== CardState.Back) {
                    break;
                }
                void this.processReviewHandler(ReviewResponse.Easy);
                consumeKeyEvent();
                break;
            case "Numpad0":
            case "Digit0":
                if (this.cardState !== CardState.Back) {
                    break;
                }
                void this.processReviewHandler(ReviewResponse.Reset);
                consumeKeyEvent();
                break;
            default:
                break;
        }
    };
}

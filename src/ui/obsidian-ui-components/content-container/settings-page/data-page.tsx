import { Setting, SettingGroup } from "obsidian";

import { removeCardIdsFromVault } from "src/anki/card-id-cleaner";
import { DataManager } from "src/data/data-manager";
import { DataStore } from "src/data/data-store/base/data-store";
import { DEFAULT_SETTINGS } from "src/data/settings";
import { SettingsManager } from "src/data/settings-manager";
import { t } from "src/lang/helpers";
import { msg } from "src/lang/messages/translate";
import SRPlugin from "src/main";
import { SettingsPage } from "src/ui/obsidian-ui-components/content-container/settings-page/settings-page";
import { SettingsPageType } from "src/ui/obsidian-ui-components/content-container/settings-page/settings-page-manager";
import { ConfirmationModal } from "src/ui/obsidian-ui-components/modals/confirmation-modal";

/**
 * Settings page for data storage options and scheduling data management.
 *
 * @class DataPage
 * @extends {SettingsPage}
 */
export class DataPage extends SettingsPage {
    constructor(
        pageContainerEl: HTMLElement,
        plugin: SRPlugin,
        settingsManager: SettingsManager,
        dataManager: DataManager,
        pageType: SettingsPageType,
        applySettingsUpdate: (callback: () => unknown) => void,
        display: () => void,
        openPage: (pageType: SettingsPageType) => void,
        scrollListener: (scrollPosition: number) => void,
    ) {
        super(
            pageContainerEl,
            plugin,
            settingsManager,
            dataManager,
            pageType,
            applySettingsUpdate,
            display,
            openPage,
            scrollListener,
        );

        // TODO: Implement this when the other data stores are implemented

        const dataStorageGroup = new SettingGroup(this.containerEl).setHeading(
            t("GROUP_DATA_STORAGE"),
        );
        //     .addSetting((setting: Setting) => {
        //         setting
        //             .setName(t("GROUP_DATA_STORAGE"))
        //             .setDesc(t("GROUP_DATA_STORAGE_DESC"))
        //             .addDropdown((dropdown) => {
        //                 dropdown
        //                     .addOptions({
        //                         [StorageType.NOTES]: t("STORE_IN_NOTES"),
        //                         // [StorageType.FOLDER]: "Store in vault folder (beta)",
        //                         // [StorageType.PLUGIN_DATA]: "Store in plugin data (beta)",
        //                     })
        //                     .setValue(this.settingsManager.settings.dataStore)
        //                     .onChange(async (value) => {
        //                         const oldMode = this.settingsManager.settings
        //                             .dataStore as StorageType;
        //                         const newMode = value as StorageType;

        //                         // Revert the dropdown immediately; only apply after confirmation.
        //                         dropdown.setValue(oldMode);

        //                         let migrateMessage: string = "";
        //                         let confirmMessage: string = "";
        //                         let migratingMessage: string = "";

        //                         switch (newMode) {
        //                             // case StorageType.FOLDER:
        //                             //     migrateMessage = t("MIGRATE_TO_FOLDER");
        //                             //     confirmMessage = t("CONFIRM_MIGRATE_TO_FOLDER");
        //                             //     migratingMessage = t("MIGRATING_TO_FOLDER");
        //                             //     break;
        //                             // case StorageType.PLUGIN_DATA:
        //                             //     migrateMessage = t("MIGRATE_TO_PLUGIN_DATA");
        //                             //     confirmMessage = t("CONFIRM_MIGRATE_TO_PLUGIN_DATA");
        //                             //     migratingMessage = t("MIGRATING_TO_PLUGIN_DATA");
        //                             //     break;
        //                             case StorageType.NOTES:
        //                                 migrateMessage = t("MIGRATE_TO_NOTES");
        //                                 confirmMessage = t("CONFIRM_MIGRATE_TO_NOTES");
        //                                 migratingMessage = t("MIGRATING_TO_NOTES");
        //                                 break;
        //                         }

        //                         new ConfirmationModal(
        //                             this.plugin.app,
        //                             migrateMessage,
        //                             confirmMessage,
        //                             migratingMessage,
        //                             async () => {
        //                                 dropdown.setValue(newMode);
        //                                 this.settingsManager.settings.dataStore = newMode;
        //                                 this.dataManager.setupDataStoreAndAlgorithmInstances(
        //                                     this.settingsManager.settings,
        //                                 );
        //                                 await DataStore.instance.isStructureInitialized.then(
        //                                     async (isInitialized) => {
        //                                         if (!isInitialized) {
        //                                             await DataStore.instance.isStructureInitialized;
        //                                         }
        //                                         await DataStore.instance.migrateDataStore(oldMode);
        //                                         await this.settingsManager.save();
        //                                         this.display();
        //                                     },
        //                                 );
        //                             },
        //                         ).open();
        //                     });
        //             });
        //     });

        // dataStorageGroup.addSetting((setting: Setting) => {
        //     setting.infoEl.insertAdjacentText("beforeend", t("PLUGIN_DATA_STORE_INFO"));
        // });

        // if (this.settingsManager.settings.dataStore === StorageType.FOLDER) {
        //     dataStorageGroup.addSetting((setting: Setting) => {
        //         setting
        //             .setName("Schedule data location in vault")
        //             .setDesc(
        //                 'Root folder for schedule files. Data is stored in "Schedule Data" as markdown files.',
        //             )
        //             .addText((text) => {
        //                 const commitValue = async () => {
        //                     this.settingsManager.settings.scheduleDataVaultLocation =
        //                         text.getValue().trim() ||
        //                         DEFAULT_SETTINGS.scheduleDataVaultLocation;
        //                     await this.settingsManager.save();
        //                 };

        //                 text.setPlaceholder(DEFAULT_SETTINGS.scheduleDataVaultLocation)
        //                     .setValue(this.settingsManager.settings.scheduleDataVaultLocation)
        //                     .onChange(() => {
        //                         this.settingsManager.settings.scheduleDataVaultLocation =
        //                             text.getValue().trim() ||
        //                             DEFAULT_SETTINGS.scheduleDataVaultLocation;
        //                     });

        //                 text.inputEl.addEventListener("blur", () => {
        //                     void commitValue();
        //                 });
        //             });
        //     });
        // }

        dataStorageGroup
            .addSetting((setting: Setting) => {
                setting
                    .setName(t("INLINE_SCHEDULING_COMMENTS"))
                    .setDesc(t("INLINE_SCHEDULING_COMMENTS_DESC"))
                    .addToggle((toggle) =>
                        toggle
                            .setValue(this.settingsManager.settings.cardCommentOnSameLine)
                            .onChange(async (value) => {
                                this.settingsManager.settings.cardCommentOnSameLine = value;
                                await this.settingsManager.save();
                            }),
                    );
            })
            .addSetting((setting: Setting) => {
                setting
                    .setName(t("USE_CALLOUTS_FOR_SCHEDULING_COMMENTS"))
                    .setDesc(t("USE_CALLOUTS_FOR_SCHEDULING_COMMENTS_DESC"))
                    .addToggle((toggle) =>
                        toggle
                            .setValue(
                                this.settingsManager.settings.useCalloutsForSchedulingComments,
                            )
                            .onChange(async (value) => {
                                this.settingsManager.settings.useCalloutsForSchedulingComments =
                                    value;
                                await this.settingsManager.save();
                            }),
                    );
            })
            .addSetting((setting: Setting) => {
                setting
                    .setName(t("MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT"))
                    .setDesc(t("MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT_DESC"))
                    .addButton((button) => {
                        button
                            .setButtonText(t("MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT_BUTTON"))
                            .setClass("mod-warning")
                            .onClick(() => {
                                new ConfirmationModal(
                                    this.plugin.app,
                                    t("MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT"),
                                    t("CONFIRM_MIGRATE_SCHEDULING_COMMENTS_TO_CALLOUT"),
                                    t("MIGRATING_SCHEDULING_COMMENTS_TO_CALLOUT"),
                                    async () => {
                                        await DataStore.instance.fileModifier.migrateCommentsToCallouts();
                                        this.display();
                                    },
                                ).open();
                            });
                    });
            });

        new SettingGroup(this.containerEl)
            .setHeading(t("DELETE_SCHEDULING_DATA_ALL"))
            .addSetting((setting: Setting) => {
                setting
                    .setName(t("DELETE_TAGS_WHEN_DELETING_SCHEDULING_DATA"))
                    .setDesc(t("DELETE_TAGS_WHEN_DELETING_SCHEDULING_DATA_DESC"))
                    .addToggle((toggle) =>
                        toggle
                            .setValue(
                                this.settingsManager.settings.deleteTagsOnSchedulingDataDeletion,
                            )
                            .onChange(async (value) => {
                                this.settingsManager.settings.deleteTagsOnSchedulingDataDeletion =
                                    value;
                                await this.settingsManager.save();
                            }),
                    );
            })
            .addSetting((setting: Setting) => {
                setting
                    .setName(t("DELETE_SCHEDULING_DATA_ALL"))
                    .setDesc(t("DELETE_SCHEDULING_DATA_ALL_DESC"))
                    .addButton((button) => {
                        button
                            .setButtonText(t("DELETE"))
                            .setClass("mod-warning")
                            .onClick(() => {
                                new ConfirmationModal(
                                    this.plugin.app,
                                    t("DELETE_SCHEDULING_DATA_ALL"),
                                    t("CONFIRM_SCHEDULING_DATA_ALL_DELETION"),
                                    t("SCHEDULING_DATA_ALL_DELETION_IN_PROGRESS"),
                                    async () => {
                                        const settings = this.settingsManager.settings;
                                        await DataStore.instance.fileModifier.deleteAllSchedulingData(
                                            settings.deleteTagsOnSchedulingDataDeletion,
                                            settings.flashcardTags,
                                            settings.tagsToReview,
                                        );
                                    },
                                ).open();
                            });
                    });
            })
            .addSetting((setting: Setting) => {
                setting
                    .setName(t("DELETE_SCHEDULING_DATA_IN_NOTES"))
                    .setDesc(t("DELETE_SCHEDULING_DATA_IN_NOTES_DESC"))
                    .addButton((button) => {
                        button
                            .setButtonText(t("DELETE"))
                            .setClass("mod-warning")
                            .onClick(() => {
                                new ConfirmationModal(
                                    this.plugin.app,
                                    t("DELETE_SCHEDULING_DATA_IN_NOTES"),
                                    t("CONFIRM_SCHEDULING_DATA_IN_NOTES_DELETION"),
                                    t("SCHEDULING_DATA_IN_NOTES_DELETION_IN_PROGRESS"),
                                    async () => {
                                        await DataStore.instance.fileModifier.deleteAllSchedulingDataInNotes(
                                            this.settingsManager.settings
                                                .deleteTagsOnSchedulingDataDeletion,
                                            this.settingsManager.settings.tagsToReview,
                                        );
                                    },
                                ).open();
                            });
                    });
            })
            .addSetting((setting: Setting) => {
                setting
                    .setName(t("DELETE_SCHEDULING_DATA_IN_CARDS"))
                    .setDesc(t("DELETE_SCHEDULING_DATA_IN_CARDS_DESC"))
                    .addButton((button) => {
                        button
                            .setButtonText(t("DELETE"))
                            .setClass("mod-warning")
                            .onClick(() => {
                                new ConfirmationModal(
                                    this.plugin.app,
                                    t("DELETE_SCHEDULING_DATA_IN_CARDS"),
                                    t("CONFIRM_SCHEDULING_DATA_IN_CARDS_DELETION"),
                                    t("SCHEDULING_DATA_IN_CARDS_DELETION_IN_PROGRESS"),
                                    async () => {
                                        await DataStore.instance.fileModifier.deleteAllSchedulingDataInCards(
                                            this.settingsManager.settings
                                                .deleteTagsOnSchedulingDataDeletion,
                                            this.settingsManager.settings.flashcardTags,
                                        );
                                    },
                                ).open();
                            });
                    });
            });

        this.addAnkiSyncGroup();
        this.addAiGroup();

        new SettingGroup(this.containerEl)
            .setHeading(t("GROUP_RESET_SETTINGS"))
            .addSetting((setting: Setting) => {
                setting
                    .setName(t("GROUP_RESET_SETTINGS"))
                    .setDesc(t("GROUP_RESET_SETTINGS_DESC"))
                    .addButton((button) => {
                        button
                            .setButtonText(t("RESET_SETTINGS"))
                            .setClass("mod-warning")
                            .onClick(() => {
                                new ConfirmationModal(
                                    this.plugin.app,
                                    t("RESET_SETTINGS"),
                                    t("CONFIRM_RESET_SETTINGS"),
                                    t("RESET_SETTINGS_CONFIRMATION"),
                                    async () => {
                                        await this.settingsManager.saveSettings(DEFAULT_SETTINGS);
                                        this.display();
                                    },
                                ).open();
                            });
                    });
            });
    }

    /** A text input row. `set` receives the trimmed value. */
    private textSetting(
        name: string,
        desc: string,
        get: () => string,
        set: (value: string) => void,
        placeholder?: string,
    ) {
        return (setting: Setting) => {
            setting
                .setName(name)
                .setDesc(desc)
                .addText((text) => {
                    text.setValue(get()).onChange(async (value) => {
                        set(value.trim());
                        await this.settingsManager.save();
                    });
                    if (placeholder) text.setPlaceholder(placeholder);
                });
        };
    }

    private toggleSetting(
        name: string,
        desc: string,
        get: () => boolean,
        set: (value: boolean) => void,
    ) {
        return (setting: Setting) => {
            setting
                .setName(name)
                .setDesc(desc)
                .addToggle((toggle) =>
                    toggle.setValue(get()).onChange(async (value) => {
                        set(value);
                        await this.settingsManager.save();
                    }),
                );
        };
    }

    /**
     * Settings for the sync with Anki through the AnkiConnect add-on.
     */
    private addAnkiSyncGroup(): void {
        const settings = this.settingsManager.settings;
        const anki = this.plugin.commandManager.ankiSyncService;

        new SettingGroup(this.containerEl)
            .setHeading(msg("ANKI_SET_HEADING"))
            .addSetting((setting: Setting) => {
                setting.setDesc(msg("ANKI_SET_INTRO"));
            })
            .addSetting(
                this.textSetting(
                    msg("ANKI_SET_URL_NAME"),
                    msg("ANKI_SET_URL_DESC"),
                    () => settings.ankiConnectUrl,
                    (v) => (settings.ankiConnectUrl = v),
                    "http://127.0.0.1:8765",
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("ANKI_SET_KEY_NAME"),
                    msg("ANKI_SET_KEY_DESC"),
                    () => settings.ankiApiKey,
                    (v) => (settings.ankiApiKey = v),
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("ANKI_SET_DECK_NAME"),
                    msg("ANKI_SET_DECK_DESC"),
                    () => settings.ankiRootDeck,
                    (v) => (settings.ankiRootDeck = v),
                    "Obsidian",
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("ANKI_SET_MODEL_NAME"),
                    msg("ANKI_SET_MODEL_DESC"),
                    () => settings.ankiModelPrefix,
                    (v) => (settings.ankiModelPrefix = v),
                    "Obsidian",
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("ANKI_SET_TAG_NAME"),
                    msg("ANKI_SET_TAG_DESC"),
                    () => settings.ankiTagPrefix,
                    (v) => (settings.ankiTagPrefix = v),
                    "obsidian",
                ),
            )
            .addSetting((setting: Setting) => {
                setting
                    .setName(msg("ANKI_SET_DECKMODE_NAME"))
                    .setDesc(msg("ANKI_SET_DECKMODE_DESC"))
                    .addDropdown((drop) => {
                        drop.addOption("duplicates", msg("ANKI_DECKMODE_DUPLICATES"))
                            .addOption("tags", msg("ANKI_DECKMODE_TAGS"))
                            .setValue(settings.ankiDeckMode ?? "duplicates")
                            .onChange(async (value) => {
                                settings.ankiDeckMode = value as "duplicates" | "tags";
                                await this.settingsManager.save();
                            });
                    });
            })
            .addSetting(
                this.toggleSetting(
                    msg("ANKI_SET_STRIP_NAME"),
                    msg("ANKI_SET_STRIP_DESC"),
                    () => settings.ankiStripRootTag,
                    (v) => (settings.ankiStripRootTag = v),
                ),
            )
            .addSetting(
                this.toggleSetting(
                    msg("ANKI_SET_CONTEXT_NAME"),
                    msg("ANKI_SET_CONTEXT_DESC"),
                    () => settings.ankiIncludeContext,
                    (v) => (settings.ankiIncludeContext = v),
                ),
            )
            .addSetting(
                this.toggleSetting(
                    msg("ANKI_SET_DELETE_NAME"),
                    msg("ANKI_SET_DELETE_DESC"),
                    () => settings.ankiDeleteOrphans,
                    (v) => (settings.ankiDeleteOrphans = v),
                ),
            )
            .addSetting(
                this.toggleSetting(
                    msg("ANKI_SET_CLEAR_TAGS_NAME"),
                    msg("ANKI_SET_CLEAR_TAGS_DESC"),
                    () => settings.ankiClearUnusedTags,
                    (v) => (settings.ankiClearUnusedTags = v),
                ),
            )
            .addSetting(
                this.toggleSetting(
                    msg("ANKI_SET_CLEAN_DUPES_NAME"),
                    msg("ANKI_SET_CLEAN_DUPES_DESC"),
                    () => settings.ankiCleanMigrationDuplicates,
                    (v) => (settings.ankiCleanMigrationDuplicates = v),
                ),
            )
            .addSetting(
                this.toggleSetting(
                    msg("ANKI_SET_REVIEWS_NAME"),
                    msg("ANKI_SET_REVIEWS_DESC"),
                    () => settings.ankiSyncReviews,
                    (v) => (settings.ankiSyncReviews = v),
                ),
            )
            .addSetting((setting: Setting) => {
                setting
                    .setName(msg("ANKI_SET_ACTIONS"))
                    .addButton((button) =>
                        button.setButtonText(msg("ANKI_BTN_TEST")).onClick(async () => {
                            await anki.testConnection();
                        }),
                    )
                    .addButton((button) =>
                        button.setButtonText(msg("ANKI_BTN_PREVIEW")).onClick(async () => {
                            await anki.run(true);
                        }),
                    )
                    .addButton((button) =>
                        button
                            .setButtonText(msg("ANKI_BTN_SYNC"))
                            .setCta()
                            .onClick(async () => {
                                await anki.run(false);
                            }),
                    );
            })
            .addSetting((setting: Setting) => {
                setting
                    .setName(msg("ANKI_BTN_CLEAR_TAGS"))
                    .setDesc(msg("ANKI_SET_CLEAR_TAGS_BTN_DESC"))
                    .addButton((button) =>
                        button.setButtonText(msg("ANKI_BTN_CLEAR_TAGS")).onClick(async () => {
                            await anki.clearUnusedTags();
                        }),
                    );
            })
            .addSetting((setting: Setting) => {
                setting
                    .setName(msg("ANKI_BTN_DELETE_ALL_IDS"))
                    .setDesc(msg("ANKI_SET_DELETE_IDS_DESC"))
                    .addButton((button) =>
                        button
                            .setButtonText(msg("ANKI_BTN_DELETE_ALL_IDS"))
                            .setWarning()
                            .onClick(() => {
                                new ConfirmationModal(
                                    this.plugin.app,
                                    msg("ANKI_BTN_DELETE_ALL_IDS"),
                                    msg("ANKI_CARDIDS_CONFIRM_ALL"),
                                    msg("ANKI_CARDIDS_PROGRESS"),
                                    async () => {
                                        await removeCardIdsFromVault(this.plugin.app);
                                    },
                                ).open();
                            }),
                    );
            });
    }

    /**
     * Settings for the optional local language model (Ollama).
     */
    private addAiGroup(): void {
        const settings = this.settingsManager.settings;
        const ai = this.plugin.commandManager.aiService;

        new SettingGroup(this.containerEl)
            .setHeading(msg("AI_SET_HEADING"))
            .addSetting((setting: Setting) => {
                setting.setDesc(msg("AI_SET_INTRO"));
            })
            .addSetting((setting: Setting) => {
                setting
                    .setName(msg("AI_SET_PROVIDER_NAME"))
                    .setDesc(msg("AI_SET_PROVIDER_DESC"))
                    .addDropdown((drop) => {
                        drop.addOption("ollama", msg("AI_PROVIDER_OLLAMA"))
                            .addOption("openai", msg("AI_PROVIDER_OPENAI"))
                            .setValue(settings.aiProvider)
                            .onChange(async (value) => {
                                settings.aiProvider = value as "ollama" | "openai";
                                await this.settingsManager.save();
                            });
                    });
            })
            .addSetting(
                this.textSetting(
                    msg("AI_SET_OPENAI_URL_NAME"),
                    msg("AI_SET_OPENAI_URL_DESC"),
                    () => settings.openaiBaseUrl,
                    (v) => (settings.openaiBaseUrl = v),
                    "http://localhost:3001/v1",
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("AI_SET_OPENAI_KEY_NAME"),
                    msg("AI_SET_OPENAI_KEY_DESC"),
                    () => settings.openaiApiKey,
                    (v) => (settings.openaiApiKey = v),
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("AI_SET_OPENAI_MODEL_NAME"),
                    msg("AI_SET_OPENAI_MODEL_DESC"),
                    () => settings.openaiModel,
                    (v) => (settings.openaiModel = v),
                    "auto",
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("AI_SET_URL_NAME"),
                    msg("AI_SET_URL_DESC"),
                    () => settings.ollamaUrl,
                    (v) => (settings.ollamaUrl = v),
                    "http://127.0.0.1:11434",
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("AI_SET_MODEL_NAME"),
                    msg("AI_SET_MODEL_DESC"),
                    () => settings.ollamaModel,
                    (v) => (settings.ollamaModel = v),
                    "llama3.1:8b",
                ),
            )
            .addSetting(
                this.textSetting(
                    msg("AI_SET_CTX_NAME"),
                    msg("AI_SET_CTX_DESC"),
                    () => String(settings.ollamaNumCtx),
                    (v) => {
                        const n = parseInt(v, 10);
                        // ignore nonsense instead of storing it
                        if (Number.isFinite(n) && n >= 512) settings.ollamaNumCtx = n;
                    },
                    "8192",
                ),
            )
            .addSetting((setting: Setting) => {
                setting
                    .setName(msg("AI_PROMPT_NAME"))
                    .setDesc(msg("AI_PROMPT_DESC"))
                    .addTextArea((text) => {
                        text.setValue(settings.aiCardPrompt).onChange(async (value) => {
                            settings.aiCardPrompt = value;
                            await this.settingsManager.save();
                        });
                        text.inputEl.rows = 3;
                        text.inputEl.setCssProps({ width: "100%" });
                    });
            })
            .addSetting((setting: Setting) => {
                setting.addButton((button) =>
                    button.setButtonText(msg("AI_BTN_DETECT")).onClick(async () => {
                        await ai.detectModels();
                    }),
                );
            });
    }
}

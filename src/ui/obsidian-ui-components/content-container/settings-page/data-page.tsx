import { Setting, SettingGroup } from "obsidian";

import { DataManager } from "src/data/data-manager";
import { DataStore } from "src/data/data-store/base/data-store";
import { DEFAULT_SETTINGS } from "src/data/settings";
import { SettingsManager } from "src/data/settings-manager";
import { t } from "src/lang/helpers";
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

    /**
     * Settings for the one-way (content) sync to Anki via the AnkiConnect add-on.
     */
    private addAnkiSyncGroup(): void {
        const settings = this.settingsManager.settings;
        const anki = this.plugin.commandManager.ankiSyncService;

        const textSetting = (
            name: string,
            desc: string,
            get: () => string,
            set: (value: string) => void,
            placeholder?: string,
        ) => {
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
        };

        const toggleSetting = (
            name: string,
            desc: string,
            get: () => boolean,
            set: (value: boolean) => void,
        ) => {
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
        };

        new SettingGroup(this.containerEl)
            .setHeading("Anki sync (AnkiConnect)")
            .addSetting((setting: Setting) => {
                setting.setDesc(
                    "Copies your flashcards to Anki as notes. Requires Anki to be running with the AnkiConnect add-on (code 2055492159). Run the preview first: the first real sync adds a block id (^sr-id-…) to the end of every card line in your notes.",
                );
            })
            .addSetting(
                textSetting(
                    "AnkiConnect URL",
                    "Default: http://127.0.0.1:8765",
                    () => settings.ankiConnectUrl,
                    (v) => (settings.ankiConnectUrl = v),
                    "http://127.0.0.1:8765",
                ),
            )
            .addSetting(
                textSetting(
                    "AnkiConnect API key",
                    "Only if you configured one in the add-on. Stored unencrypted in this plugin's data.json.",
                    () => settings.ankiApiKey,
                    (v) => (settings.ankiApiKey = v),
                ),
            )
            .addSetting(
                textSetting(
                    "Root deck",
                    "Decks are created below this one, e.g. Obsidian::science::physics",
                    () => settings.ankiRootDeck,
                    (v) => (settings.ankiRootDeck = v),
                    "Obsidian",
                ),
            )
            .addSetting(
                textSetting(
                    "Note type prefix",
                    "Anki note types are named '<prefix> Basic', '<prefix> Basic (and reversed)' and '<prefix> Cloze'.",
                    () => settings.ankiModelPrefix,
                    (v) => (settings.ankiModelPrefix = v),
                    "Obsidian",
                ),
            )
            .addSetting(
                textSetting(
                    "Tag prefix",
                    "Cards get the tags <prefix> and <prefix>::<note name>. Leave empty for no tags.",
                    () => settings.ankiTagPrefix,
                    (v) => (settings.ankiTagPrefix = v),
                    "obsidian",
                ),
            )
            .addSetting(
                toggleSetting(
                    "Drop the flashcard tag from deck names",
                    "#flashcards/science becomes the deck 'science' instead of 'flashcards::science'.",
                    () => settings.ankiStripRootTag,
                    (v) => (settings.ankiStripRootTag = v),
                ),
            )
            .addSetting(
                toggleSetting(
                    "Show heading context on the card",
                    "Adds the headings above the card to the small source line under the answer.",
                    () => settings.ankiIncludeContext,
                    (v) => (settings.ankiIncludeContext = v),
                ),
            )
            .addSetting(
                toggleSetting(
                    "Delete Anki notes whose card was removed from Obsidian",
                    "Off by default. When off they are only reported. Deleting also deletes their review history in Anki.",
                    () => settings.ankiDeleteOrphans,
                    (v) => (settings.ankiDeleteOrphans = v),
                ),
            )
            .addSetting(
                toggleSetting(
                    "Sync review history with Anki",
                    "Reviews done in Anki are applied to your Obsidian cards, and grades you give in Obsidian are sent to Anki. Only reviews made AFTER you enable this are sent. Obsidian grades reach Anki stamped with the time of the sync, and each side keeps its own scheduler, so due dates are close but not identical.",
                    () => settings.ankiSyncReviews,
                    (v) => (settings.ankiSyncReviews = v),
                ),
            )
            .addSetting((setting: Setting) => {
                setting
                    .setName("Actions")
                    .addButton((button) =>
                        button.setButtonText("Test connection").onClick(async () => {
                            await anki.testConnection();
                        }),
                    )
                    .addButton((button) =>
                        button.setButtonText("Preview").onClick(async () => {
                            await anki.run(true);
                        }),
                    )
                    .addButton((button) =>
                        button
                            .setButtonText("Sync now")
                            .setCta()
                            .onClick(async () => {
                                await anki.run(false);
                            }),
                    );
            });
    }
}

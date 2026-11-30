import { AnkiConnectClient } from "src/anki/anki-connect-client";
import {
    buildModelDefinitions,
    contentFieldNames,
    ensureModels,
    modelNamesFor,
    sanitizeModelPrefix,
} from "src/anki/anki-models";
import { AnkiNoteDraft } from "src/anki/anki-types";
import { MediaProvider, runSync, withBookkeeping } from "src/anki/sync-engine";

import { FakeAnki } from "./fake-anki";

const draft = (id: string, over: Partial<AnkiNoteDraft> = {}): AnkiNoteDraft => ({
    obsidianId: id,
    kind: "basic",
    deckName: "Obsidian::bio",
    fields: { Front: `front ${id}`, Back: "back", Source: "src" },
    tags: ["obsidian"],
    media: [],
    syncHash: `hash-${id}`,
    sourcePath: "n.md",
    lineNo: 0,
    ...over,
});

const OPTS = { modelPrefix: "Obsidian", deleteOrphans: false, dryRun: false };
const noMedia: MediaProvider = async () => null;

function setup() {
    const fake = new FakeAnki();
    return { fake, client: new AnkiConnectClient(fake.transport) };
}

describe("runSync (full cycle against a fake Anki)", () => {
    test("first sync creates models, decks and notes with bookkeeping fields", async () => {
        const { fake, client } = setup();
        const report = await runSync(client, [draft("a"), draft("b")], OPTS, noMedia);

        expect(report.created).toBe(2);
        expect([...fake.models.keys()].sort()).toEqual(
            Object.values(modelNamesFor("Obsidian")).sort(),
        );
        expect(fake.decks.has("Obsidian::bio")).toBe(true);
        const notes = [...fake.notes.values()];
        expect(notes).toHaveLength(2);
        expect(notes[0].fields["ObsidianID"]).toBe("a");
        expect(notes[0].fields["SyncHash"]).toBe("hash-a");
        expect(notes[0].modelName).toBe("Obsidian Basic");
    });

    test("syncing again is a no-op", async () => {
        const { fake, client } = setup();
        await runSync(client, [draft("a")], OPTS, noMedia);
        fake.calls.length = 0;
        const report = await runSync(client, [draft("a")], OPTS, noMedia);
        expect(report.plan.unchanged).toBe(1);
        expect(report.created + report.updated + report.deleted).toBe(0);
        const writes = fake.calls.filter((c) =>
            [
                "addNotes",
                "updateNoteFields",
                "updateNoteTags",
                "changeDeck",
                "deleteNotes",
                "createDeck",
                "createModel",
            ].includes(c),
        );
        expect(writes).toEqual([]);
    });

    test("changed content is updated in place (same Anki note id => review history kept)", async () => {
        const { fake, client } = setup();
        await runSync(client, [draft("a")], OPTS, noMedia);
        const idBefore = [...fake.notes.keys()][0];
        const changed = draft("a", {
            syncHash: "new",
            fields: { Front: "edited", Back: "b", Source: "s" },
        });
        const report = await runSync(client, [changed], OPTS, noMedia);
        expect(report.updated).toBe(1);
        expect([...fake.notes.keys()]).toEqual([idBefore]);
        expect(fake.notes.get(idBefore).fields["Front"]).toBe("edited");
        expect(fake.notes.get(idBefore).fields["SyncHash"]).toBe("new");
    });

    test("deck change moves cards and creates the new deck", async () => {
        const { fake, client } = setup();
        await runSync(client, [draft("a")], OPTS, noMedia);
        await runSync(client, [draft("a", { deckName: "Obsidian::chem" })], OPTS, noMedia);
        expect(fake.decks.has("Obsidian::chem")).toBe(true);
        expect([...fake.notes.values()][0].deck).toBe("Obsidian::chem");
    });

    test("tags are merged, never stripped", async () => {
        const { fake, client } = setup();
        await runSync(client, [draft("a")], OPTS, noMedia);
        [...fake.notes.values()][0].tags.push("mine");
        await runSync(client, [draft("a", { tags: ["obsidian", "obsidian::N"] })], OPTS, noMedia);
        expect([...fake.notes.values()][0].tags).toEqual(["obsidian", "mine", "obsidian::N"]);
    });

    test("orphans are kept unless deletion is enabled", async () => {
        const { fake, client } = setup();
        await runSync(client, [draft("a"), draft("b")], OPTS, noMedia);
        const kept = await runSync(client, [draft("a")], OPTS, noMedia);
        expect(kept.plan.orphans).toHaveLength(1);
        expect(fake.notes.size).toBe(2);

        const deleted = await runSync(
            client,
            [draft("a")],
            { ...OPTS, deleteOrphans: true },
            noMedia,
        );
        expect(deleted.deleted).toBe(1);
        expect(fake.notes.size).toBe(1);
    });

    test("an empty scan never wipes Anki", async () => {
        const { fake, client } = setup();
        await runSync(client, [draft("a")], OPTS, noMedia);
        const report = await runSync(client, [], { ...OPTS, deleteOrphans: true }, noMedia);
        expect(report.deleted).toBe(0);
        expect(fake.notes.size).toBe(1);
        expect(report.problems.some((p) => p.kind === "empty-scan-delete-blocked")).toBe(true);
    });

    test("changing the card type replaces the note", async () => {
        const { fake, client } = setup();
        await runSync(client, [draft("a")], OPTS, noMedia);
        const report = await runSync(
            client,
            [
                draft("a", {
                    kind: "cloze",
                    fields: { Text: "{{c1::x}}", "Back Extra": "", Source: "" },
                }),
            ],
            OPTS,
            noMedia,
        );
        expect(report.created).toBe(1);
        const notes = [...fake.notes.values()];
        expect(notes).toHaveLength(1);
        expect(notes[0].modelName).toBe("Obsidian Cloze");
    });

    test("dry run changes nothing in Anki, even the models", async () => {
        const { fake, client } = setup();
        const report = await runSync(
            client,
            [draft("a"), draft("b")],
            { ...OPTS, dryRun: true },
            noMedia,
        );
        expect(report.dryRun).toBe(true);
        expect(report.plan.create).toHaveLength(2);
        expect(fake.models.size).toBe(0);
        expect(fake.notes.size).toBe(0);
        expect(
            fake.calls.filter((c) => ["createModel", "createDeck", "addNotes"].includes(c)),
        ).toEqual([]);
    });

    test("dry run against an existing collection reports real differences", async () => {
        const { client } = setup();
        await runSync(client, [draft("a")], OPTS, noMedia);
        const report = await runSync(
            client,
            [draft("a", { syncHash: "x" }), draft("n")],
            { ...OPTS, dryRun: true },
            noMedia,
        );
        expect(report.plan.update).toHaveLength(1);
        expect(report.plan.create).toHaveLength(1);
    });

    test("writing cards that have no id is refused", async () => {
        const { client } = setup();
        const noId: AnkiNoteDraft = { ...draft("a"), obsidianId: null };
        await expect(runSync(client, [noId], OPTS, noMedia)).rejects.toThrow("no id yet");
    });

    test("old AnkiConnect versions are rejected", async () => {
        const { fake, client } = setup();
        fake.version = 5;
        await expect(runSync(client, [draft("a")], OPTS, noMedia)).rejects.toThrow("too old");
    });

    test("notes refused by Anki become problems, the rest still sync", async () => {
        const { fake, client } = setup();
        fake.refuseNotesWithText = "front bad";
        const report = await runSync(client, [draft("bad"), draft("ok")], OPTS, noMedia);
        expect(report.created).toBe(1);
        expect(report.problems.filter((p) => p.kind === "note-failed")).toHaveLength(1);
    });

    test("a failing update is reported without aborting the others", async () => {
        const { fake, client } = setup();
        await runSync(client, [draft("a"), draft("b")], OPTS, noMedia);
        fake.failActions.add("updateNoteFields");
        const report = await runSync(
            client,
            [draft("a", { syncHash: "1" }), draft("b", { syncHash: "2" })],
            OPTS,
            noMedia,
        );
        expect(report.updated).toBe(0);
        expect(report.problems.filter((p) => p.kind === "note-failed")).toHaveLength(2);
    });

    test("media is stored once per file; missing media is a problem, not a crash", async () => {
        const { fake, client } = setup();
        const media = [
            { filename: "a.png", linkTarget: "x/a.png" },
            { filename: "gone.png", linkTarget: "gone.png" },
        ];
        const provider: MediaProvider = async (ref) => (ref.filename === "a.png" ? "QUJD" : null);
        const report = await runSync(
            client,
            [draft("a", { media }), draft("b", { media })],
            OPTS,
            provider,
        );
        expect(report.mediaStored).toBe(1);
        expect(fake.media.get("a.png")).toBe("QUJD");
        expect(report.problems.filter((p) => p.kind === "media-missing")).toHaveLength(1);
        expect(report.created).toBe(2);
    });

    test("large batches are chunked", async () => {
        const { fake, client } = setup();
        const drafts = Array.from({ length: 120 }, (_, i) => draft(`id${i}`));
        const report = await runSync(client, drafts, OPTS, noMedia);
        expect(report.created).toBe(120);
        expect(fake.calls.filter((c) => c === "addNotes")).toHaveLength(3);
    });
});

describe("models", () => {
    test("prefix sanitising", () => {
        expect(sanitizeModelPrefix('A"b*c:d_e')).toBe("Abcde");
        expect(sanitizeModelPrefix("  ")).toBe("Obsidian");
    });

    test("definitions are consistent", () => {
        const defs = buildModelDefinitions("X");
        expect(defs.cloze.isCloze).toBe(true);
        expect(defs.reversed.cardTemplates).toHaveLength(2);
        for (const kind of ["basic", "reversed", "cloze"] as const) {
            expect(defs[kind].inOrderFields.includes("ObsidianID")).toBe(true);
            expect(defs[kind].inOrderFields.includes("SyncHash")).toBe(true);
            for (const f of contentFieldNames(kind))
                expect(defs[kind].inOrderFields.includes(f)).toBe(true);
        }
    });

    test("ensureModels refuses a foreign model that lacks bookkeeping fields", async () => {
        const { fake, client } = setup();
        fake.models.set("Obsidian Basic", ["Front", "Back"]);
        await expect(ensureModels(client, "Obsidian")).rejects.toThrow(
            "missing field(s): Source, ObsidianID, SyncHash",
        );
    });

    test("ensureModels leaves valid existing models alone", async () => {
        const { fake, client } = setup();
        await ensureModels(client, "Obsidian");
        fake.calls.length = 0;
        await ensureModels(client, "Obsidian");
        expect(fake.calls.includes("createModel")).toBe(false);
    });

    test("withBookkeeping", () => {
        expect(withBookkeeping(draft("a"))["ObsidianID"]).toBe("a");
        expect(withBookkeeping({ ...draft("a"), obsidianId: null })["ObsidianID"]).toBe("");
    });
});

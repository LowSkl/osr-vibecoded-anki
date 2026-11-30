import { modelNamesFor } from "src/anki/anki-models";
import { AnkiNoteDraft, RemoteNote } from "src/anki/anki-types";
import { planSync, summarizePlan } from "src/anki/sync-planner";

const modelNames = modelNamesFor("Obsidian");
const OPTS = { deleteOrphans: false, modelNames };

const draft = (id: string | null, over: Partial<AnkiNoteDraft> = {}): AnkiNoteDraft => ({
    obsidianId: id,
    kind: "basic",
    deckName: "Obsidian::a",
    fields: { Front: "f", Back: "b", Source: "s" },
    tags: ["obsidian"],
    media: [],
    syncHash: "h1",
    sourcePath: "n.md",
    lineNo: 0,
    ...over,
});

const remote = (id: string, over: Partial<RemoteNote> = {}): RemoteNote => ({
    noteId: Math.floor(Math.random() * 1e6),
    modelName: modelNames.basic,
    fields: { ObsidianID: id, SyncHash: "h1" },
    tags: ["obsidian"],
    cardIds: [11],
    deckName: "Obsidian::a",
    ...over,
});

describe("planSync", () => {
    test("new card is created; id-less card (dry run) is created too", () => {
        const plan = planSync([draft("x"), draft(null)], [], OPTS);
        expect(plan.create).toHaveLength(2);
        expect(plan.update).toHaveLength(0);
    });

    test("identical card is unchanged", () => {
        const plan = planSync([draft("x")], [remote("x")], OPTS);
        expect(plan.unchanged).toBe(1);
        expect(plan.create).toHaveLength(0);
        expect(plan.update).toHaveLength(0);
    });

    test("changed hash -> fields update only", () => {
        const plan = planSync([draft("x", { syncHash: "h2" })], [remote("x")], OPTS);
        expect(plan.update).toHaveLength(1);
        expect(plan.update[0].fieldsChanged).toBe(true);
        expect(plan.update[0].tagsChanged).toBe(false);
        expect(plan.update[0].deckChanged).toBe(false);
    });

    test("missing managed tag is added but user tags are preserved", () => {
        const plan = planSync(
            [draft("x", { tags: ["obsidian", "obsidian::N"] })],
            [remote("x", { tags: ["obsidian", "mine"] })],
            OPTS,
        );
        expect(plan.update[0].tagsChanged).toBe(true);
        expect(plan.update[0].mergedTags).toEqual(["obsidian", "mine", "obsidian::N"]);
    });

    test("extra user tags alone are not a change", () => {
        const plan = planSync([draft("x")], [remote("x", { tags: ["obsidian", "mine"] })], OPTS);
        expect(plan.unchanged).toBe(1);
    });

    test("deck move is detected; unknown remote deck is ignored", () => {
        const moved = planSync([draft("x", { deckName: "Obsidian::b" })], [remote("x")], OPTS);
        expect(moved.update[0].deckChanged).toBe(true);
        const unknown = planSync(
            [draft("x", { deckName: "Obsidian::b" })],
            [remote("x", { deckName: null })],
            OPTS,
        );
        expect(unknown.unchanged).toBe(1);
    });

    test("changed card type replaces the note", () => {
        const plan = planSync([draft("x", { kind: "cloze" })], [remote("x")], OPTS);
        expect(plan.replace).toHaveLength(1);
        expect(plan.create).toHaveLength(1);
        expect(plan.update).toHaveLength(0);
    });

    test("orphans are kept by default", () => {
        const plan = planSync([draft("x")], [remote("x"), remote("gone")], OPTS);
        expect(plan.orphans).toHaveLength(1);
        expect(plan.remove).toHaveLength(0);
    });

    test("orphans are removed when deletion is enabled", () => {
        const plan = planSync([draft("x")], [remote("x"), remote("gone")], {
            ...OPTS,
            deleteOrphans: true,
        });
        expect(plan.remove).toHaveLength(1);
        expect(plan.orphans).toHaveLength(0);
    });

    test("deletion is blocked when the scan found no cards at all", () => {
        const plan = planSync([], [remote("a"), remote("b")], { ...OPTS, deleteOrphans: true });
        expect(plan.remove).toHaveLength(0);
        expect(plan.orphans).toHaveLength(2);
        expect(plan.problems[0].kind).toBe("empty-scan-delete-blocked");
    });

    test("duplicate local ids are skipped and reported", () => {
        const plan = planSync([draft("x"), draft("x", { lineNo: 5 }), draft("y")], [remote("x")], {
            ...OPTS,
            deleteOrphans: true,
        });
        expect(plan.problems.filter((p) => p.kind === "duplicate-id")).toHaveLength(1);
        expect(plan.create).toHaveLength(1);
        // the ambiguous id must neither be updated nor have its Anki note deleted
        expect(plan.remove).toHaveLength(0);
        expect(plan.update).toHaveLength(0);
    });

    test("duplicate remote notes: first wins, problem reported", () => {
        const plan = planSync(
            [draft("x")],
            [remote("x", { noteId: 1 }), remote("x", { noteId: 2 })],
            OPTS,
        );
        expect(plan.problems.filter((p) => p.kind === "duplicate-remote")).toHaveLength(1);
        expect(plan.unchanged).toBe(1);
    });

    test("remote notes without ObsidianID are not ours and are ignored", () => {
        const plan = planSync([draft("x")], [remote("", { fields: {} })], {
            ...OPTS,
            deleteOrphans: true,
        });
        expect(plan.remove).toHaveLength(0);
        expect(plan.create).toHaveLength(1);
    });

    test("summary text", () => {
        const plan = planSync([draft("x")], [remote("gone")], OPTS);
        expect(summarizePlan(plan)).toBe(
            "1 to create, 0 to update, 0 unchanged, 1 orphaned (kept)",
        );
        const big = planSync(
            [draft("x", { kind: "cloze" }), draft("x", { kind: "cloze" })],
            [remote("x"), remote("g")],
            { ...OPTS, deleteOrphans: true },
        );
        expect(summarizePlan(big)).toContain("1 problem(s)");
        const rep = planSync([draft("x", { kind: "cloze" })], [remote("x"), remote("g")], {
            ...OPTS,
            deleteOrphans: true,
        });
        expect(summarizePlan(rep)).toBe(
            "1 to create, 0 to update, 0 unchanged, 1 to replace (type changed), 1 to delete",
        );
    });
});

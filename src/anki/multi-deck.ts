import { Card } from "src/data/data-structures/card/card";
import { Deck } from "src/data/data-structures/deck/deck";

/** One (card, deck) placement. The same card appears once per deck it belongs to. */
export interface CardDeckPair {
    card: Card;
    deck: Deck;
}

/**
 * Mirrors Obsidian's deck semantics for Anki: a card tagged with several flashcards topics lives
 * in several decks, so it must yield one Anki note per deck. Walks the tree keeping duplicates
 * across decks (unlike getDistinctRepItemCount, which collapses them).
 */
export function cardDeckPairs(tree: Deck): CardDeckPair[] {
    const out: CardDeckPair[] = [];
    const walk = (d: Deck): void => {
        for (const c of d.newRepItems) out.push({ card: c, deck: d });
        for (const c of d.dueRepItems) out.push({ card: c, deck: d });
        for (const s of d.subdecks) walk(s);
    };
    walk(tree);
    return out;
}

/** Stable per-(card,deck) identity so the same card in two decks is two notes, not a duplicate. */
export function pairKey(obsidianId: string, deckName: string): string {
    return `${obsidianId}::${deckName}`;
}

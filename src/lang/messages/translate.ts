import { EN_MESSAGES, MessageKey } from "src/lang/messages/en";

/**
 * Thin translation layer for the pure (Obsidian-free) modules.
 *
 * Inside the plugin the translator is replaced by the plugin's own `t()` (see main.ts), so these
 * modules follow the language chosen in the plugin settings. Everywhere else (unit tests, tools)
 * the English catalogue is used directly, which keeps those modules testable without Obsidian.
 */

export type Translator = (key: MessageKey, vars?: Record<string, unknown>) => string;

/** Replaces every `${name}` in `template` with the matching value of `vars`. */
export function interpolate(template: string, vars?: Record<string, unknown>): string {
    if (!vars) return template;
    return template.replace(/\$\{(\w+)\}/g, (whole, name: string) =>
        name in vars ? String(vars[name]) : whole,
    );
}

const english: Translator = (key, vars) => interpolate(EN_MESSAGES[key], vars);

let active: Translator = english;

/** Pass null to go back to the built-in English catalogue. */
export function setTranslator(translator: Translator | null): void {
    active = translator ?? english;
}

export function msg(key: MessageKey, vars?: Record<string, unknown>): string {
    return active(key, vars);
}

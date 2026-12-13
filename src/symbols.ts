// 일부 코드는 slash-snippets-plugin(https://github.com/echo-saurav/slash-snippets-plugin, MIT License, Copyright (c) 2025 Saurav)에서 가져왔습니다.
// 라이선스 전문은 THIRD_PARTY_NOTICES.md를 참고하세요.
import { Editor, EditorPosition, EditorSuggest, EditorSuggestContext, EditorSuggestTriggerInfo, MarkdownView, prepareFuzzySearch } from 'obsidian';
import type AtozLitePlugin from './main';

export interface SymbolItem {
    id: string;
    symbol: string;
    closing?: string;
}

export const DEFAULT_SYMBOLS: SymbolItem[] = [
    { id: '"', symbol: '"', closing: '"' },
    { id: "'", symbol: "'", closing: "'" },
    { id: '...', symbol: '…' },
    { id: '-', symbol: '—' },
    { id: ',', symbol: '‚' },
    { id: '>>', symbol: '《', closing: '》' },
    { id: 'end>', symbol: '》' },
    { id: '[[', symbol: '「', closing: '」' },
    { id: 'end]]', symbol: '」' },
    { id: '(', symbol: '（', closing: '）' },
    { id: 'end)', symbol: '）' },
];

function buildTriggerRegex(trigger: string): RegExp {
    if (trigger.length === 0) return /(?!)/;

    const escaped = trigger.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const first = escaped[0];
    return new RegExp(`${escaped}([^${first}\\s]*)$`);
}

// 커서 앞뒤가 여는 기호와 닫는 기호 한 쌍이면 Backspace 한 번으로 둘 다 지운다.
export function handleSmartBackspace(plugin: AtozLitePlugin, evt: KeyboardEvent) {
    if (evt.key !== 'Backspace') return;

    const view = plugin.app.workspace.getActiveViewOfType(MarkdownView);
    if (!view) return;

    const editor = view.editor;
    const cursor = editor.getCursor();
    const line = editor.getLine(cursor.line);

    if (cursor.ch > 0 && cursor.ch < line.length) {
        const prevChar = line[cursor.ch - 1];
        const nextChar = line[cursor.ch];

        const pair = prevChar && plugin.settings.symbols.find(
            s => s.symbol === prevChar && s.closing
        );
        if (pair && pair.closing === nextChar) {
            editor.replaceRange('',
                { line: cursor.line, ch: cursor.ch - 1 },
                { line: cursor.line, ch: cursor.ch + 1 }
            );
            evt.preventDefault();
            evt.stopPropagation();
        }
    }
}

export class SymbolSuggestions extends EditorSuggest<SymbolItem> {
    private autoInserted = false;

    constructor(private plugin: AtozLitePlugin) {
        super(plugin.app);
    }

    onTrigger(cursor: EditorPosition, editor: Editor): EditorSuggestTriggerInfo | null {
        this.autoInserted = false;
        const line = editor.getLine(cursor.line).substring(0, cursor.ch);
        const match = line.match(buildTriggerRegex(this.plugin.settings.symbolTrigger));
        return match ? {
            start: { line: cursor.line, ch: match.index! },
            end: cursor,
            query: match[1] ?? ''
        } : null;
    }

    getSuggestions(ctx: EditorSuggestContext): SymbolItem[] {
        if (this.plugin.settings.symbolLimit < 1) return [];
        const query = ctx.query.toLowerCase();
        const fuzzy = prepareFuzzySearch(query);

        const SYMBOL_RECENT_WEIGHT = 0.0000001;
        const suggestions: SymbolItem[] = this.plugin.settings.symbols
            .map(item => {
                const result = fuzzy(item.id.toLowerCase());
                const lastUsed = this.plugin.settings.recentSymbols[item.id] ?? 0;
                return { item, score: result ? result.score : -1, recent: lastUsed };
            })
            .filter(res => res.score !== -1)
            .map(res => ({ item: res.item, finalScore: res.score + res.recent * SYMBOL_RECENT_WEIGHT }))
            .sort((a, b) => b.finalScore - a.finalScore)
            .slice(0, this.plugin.settings.symbolLimit)
            .map(res => res.item);

        // 후보가 하나로 좁혀지면 바로 넣는다. 기호에 트리거 문자가 들어 있으면 넣지 않는다.
        if (query.length > 0 && suggestions.length === 1 && !this.autoInserted) {
            const targetItem = suggestions[0];
            if (!targetItem || targetItem.symbol.includes(this.plugin.settings.symbolTrigger)) {
                return suggestions;
            }

            this.autoInserted = true;
            window.setTimeout(() => {
                if (!this.context) return;
                this.selectSuggestion(targetItem);
                this.close();
            }, 0);
        }
        return suggestions;
    }

    renderSuggestion(item: SymbolItem, el: HTMLElement) {
        el.setText(`${item.id} ${item.symbol}`);
    }

    selectSuggestion(item: SymbolItem) {
        if (!this.context) return;

        const { editor, start, end } = this.context;

        if (item.closing) {
            const selection = editor.getSelection();

            if (selection) {
                editor.replaceRange(item.symbol + selection + item.closing, start, end);
            } else {
                editor.replaceRange('', start, end);
                editor.replaceSelection(item.symbol + item.closing);

                const cursor = editor.getCursor();
                editor.setCursor({ line: cursor.line, ch: cursor.ch - item.closing.length });
            }
        } else {
            editor.replaceRange(item.symbol, start, end);
        }

        this.recordRecent(item);
    }

    private recordRecent(item: SymbolItem) {
        const recent = this.plugin.settings.recentSymbols;
        recent[item.id] = Date.now();
        this.plugin.settings.recentSymbols = Object.fromEntries(
            Object.entries(recent)
                .sort((a, b) => b[1] - a[1])
                .slice(0, this.plugin.settings.symbolLimit)
        );
        this.plugin.debouncedSave();
    }
}

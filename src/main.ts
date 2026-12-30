import { App, Editor, MarkdownView, Notice, Plugin, PluginSettingTab, Setting, TFile, WorkspaceLeaf } from 'obsidian';
import { t } from './locales';
import { DEFAULT_SYMBOLS, handleSmartBackspace, SymbolItem, SymbolSuggestions } from './symbols';
import { VersionManagerFeature } from './versionManager';

interface AtozLiteSettings {
    workFilePath: string;
    isCursorCenterEnabled: boolean;
    symbolTrigger: string;
    symbolLimit: number;
    symbols: SymbolItem[];
    recentSymbols: Record<string, number>;
    versionFolder: string;
}

const DEFAULT_SETTINGS: AtozLiteSettings = {
    workFilePath: 'work.md',
    isCursorCenterEnabled: false,
    symbolTrigger: '~',
    symbolLimit: 5,
    symbols: DEFAULT_SYMBOLS,
    recentSymbols: {},
    versionFolder: '',
};

export default class AtozLitePlugin extends Plugin {
    settings!: AtozLiteSettings;
    versionManager!: VersionManagerFeature;
    private saveTimer: number | null = null;

    async onload() {
        // 기본값의 배열·객체를 설정에서 고쳐도 원본이 바뀌지 않도록 복사해 쓴다.
        this.settings = Object.assign(structuredClone(DEFAULT_SETTINGS), await this.loadData() as Partial<AtozLiteSettings> | null);
        this.addSettingTab(new AtozLiteSettingTab(this.app, this));

        this.addRibbonIcon('lucide-file-pen', t('command.openWorkFile'), () => void this.openWorkFile());
        this.addCommand({ id: 'open-work-file', name: t('command.openWorkFile'), icon: 'lucide-file-pen', callback: () => void this.openWorkFile() });

        this.addCommand({ id: 'delete-line', name: t('command.deleteLine'), icon: 'lucide-trash-2', editorCallback: (editor) => deleteLine(editor) });
        this.addCommand({ id: 'copy-selection-or-line', name: t('command.copy'), icon: 'copy', editorCallback: (editor) => cutCopy(editor, false) });
        this.addCommand({ id: 'cut-selection-or-line', name: t('command.cut'), icon: 'lucide-scissors', editorCallback: (editor) => cutCopy(editor, true) });
        this.addCommand({ id: 'go-to-note-start', name: t('command.goToNoteStart'), icon: 'lucide-arrow-up-to-line', editorCallback: (editor) => editor.exec('goStart') });
        this.addCommand({ id: 'go-to-note-end', name: t('command.goToNoteEnd'), icon: 'lucide-arrow-down-to-line', editorCallback: (editor) => editor.exec('goEnd') });
        this.addCommand({ id: 'toggle-cursor-center', name: t('command.toggleCursorCenter'), icon: 'lucide-align-vertical-justify-center', callback: () => void this.toggleCursorCenter() });
        this.addCommand({ id: 'focus-main-editor', name: t('command.focusMainEditor'), icon: 'lucide-text-cursor', callback: () => void this.focusMainEditor() });

        this.versionManager = new VersionManagerFeature(this);
        this.versionManager.install();

        this.registerEvent(this.app.workspace.on('editor-change', (editor) => {
            if (this.settings.isCursorCenterEnabled) scrollToCursorCenter(editor);
        }));

        this.registerEditorSuggest(new SymbolSuggestions(this));
        this.registerDomEvent(document, 'keydown', (evt: KeyboardEvent) => handleSmartBackspace(this, evt), true);
    }

    onunload() {
        if (this.saveTimer !== null) {
            window.clearTimeout(this.saveTimer);
            void this.saveSettings();
        }
    }

    async saveSettings() {
        await this.saveData(this.settings);
    }

    debouncedSave() {
        if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
        this.saveTimer = window.setTimeout(() => {
            this.saveTimer = null;
            void this.saveSettings();
        }, 500);
    }

    async toggleCursorCenter() {
        this.settings.isCursorCenterEnabled = !this.settings.isCursorCenterEnabled;
        await this.saveSettings();

        if (this.settings.isCursorCenterEnabled) {
            const view = this.app.workspace.getActiveViewOfType(MarkdownView);
            if (view) scrollToCursorCenter(view.editor);
        }
    }

    // 메인 영역에서 가장 최근에 쓴 노트의 편집기로 커서를 옮긴다. 열린 노트가 없으면 작업 노트를 연다.
    async focusMainEditor(): Promise<void> {
        const { workspace } = this.app;

        const rootLeaves: WorkspaceLeaf[] = [];
        workspace.iterateRootLeaves((leaf) => {
            if (leaf.view instanceof MarkdownView && leaf.view.file) rootLeaves.push(leaf);
        });

        const target = rootLeaves.sort((a, b) => getActiveTime(b) - getActiveTime(a))[0];
        if (!target) {
            await this.openWorkFile();
            return;
        }

        workspace.setActiveLeaf(target, { focus: true });
        if (target.view instanceof MarkdownView) target.view.editor.focus();
    }

    // 작업 노트가 메인 영역에 이미 열려 있으면 그 탭으로, 아니면 새 탭에서 연다.
    async openWorkFile(): Promise<void> {
        const { workspace, vault } = this.app;
        const path = this.settings.workFilePath;

        try {
            const targetFile = vault.getAbstractFileByPath(path);
            if (!(targetFile instanceof TFile)) {
                new Notice(t('work.fileNotFound', { path }));
                return;
            }

            let existingLeaf: WorkspaceLeaf | null = null;
            workspace.iterateRootLeaves((leaf) => {
                if (!existingLeaf && leaf.view instanceof MarkdownView && leaf.view.file?.path === path) {
                    existingLeaf = leaf;
                }
            });

            const leaf = existingLeaf ?? workspace.getLeaf(true);
            if (!existingLeaf) await leaf.openFile(targetFile);

            workspace.setActiveLeaf(leaf, { focus: true });
            if (leaf.view instanceof MarkdownView) leaf.view.editor.focus();
        } catch {
            new Notice(t('work.openFailed'));
        }
    }
}

// 탭을 마지막으로 활성화한 시각. 공개 API가 아니어서 없으면 0으로 본다.
function getActiveTime(leaf: WorkspaceLeaf): number {
    return (leaf as WorkspaceLeaf & { activeTime?: number }).activeTime ?? 0;
}

// 커서가 화면 세로 중앙에 오도록 스크롤한다.
function scrollToCursorCenter(editor: Editor) {
    const cursor = editor.getCursor();
    editor.scrollIntoView({ from: cursor, to: cursor }, true);
}

// 마지막 행이 아니면 다음 행과의 줄바꿈까지, 마지막 행이면 앞 행과의 줄바꿈부터 지운다.
function deleteLine(editor: Editor) {
    const { line } = editor.getCursor();
    const lineCount = editor.lineCount();

    if (lineCount === 1) {
        editor.setValue('');
    } else if (line < lineCount - 1) {
        editor.replaceRange('', { line, ch: 0 }, { line: line + 1, ch: 0 });
    } else {
        editor.replaceRange('',
            { line: line - 1, ch: editor.getLine(line - 1).length },
            { line, ch: editor.getLine(line).length });
    }
}

// 선택 영역이 없으면 현재 행 전체를 대상으로 복사하거나 잘라낸다.
async function cutCopy(editor: Editor, isCut: boolean) {
    const hasSelection = editor.getSelection().length > 0;
    if (!hasSelection) {
        const { line } = editor.getCursor();
        editor.setSelection({ line, ch: 0 }, { line, ch: editor.getLine(line).length });
    }

    const text = editor.getSelection();
    if (!text) return;

    await navigator.clipboard.writeText(text);
    if (isCut) {
        editor.replaceSelection('');
    } else if (!hasSelection) {
        editor.setCursor(editor.getCursor('to'));
    }
}

class AtozLiteSettingTab extends PluginSettingTab {
    constructor(app: App, private plugin: AtozLitePlugin) {
        super(app, plugin);
    }

    getSettingDefinitions() {
        return [
            {
                name: t('settings.work.path.name'),
                desc: t('settings.work.path.desc'),
                control: { type: 'text' as const, key: 'workFilePath', placeholder: t('settings.work.path.placeholder') },
            },
            {
                name: t('settings.cursorCenter.name'),
                desc: t('settings.cursorCenter.desc'),
                control: { type: 'toggle' as const, key: 'isCursorCenterEnabled' },
            },
            {
                type: 'group' as const,
                heading: t('settings.version.heading'),
                items: [
                    {
                        name: t('settings.version.folder.name'),
                        desc: t('settings.version.folder.desc'),
                        control: { type: 'text' as const, key: 'versionFolder', placeholder: t('settings.version.folder.placeholder') },
                    },
                ],
            },
            {
                type: 'group' as const,
                heading: t('settings.symbols.heading'),
                items: [
                    {
                        name: t('settings.symbols.trigger.name'),
                        desc: t('settings.symbols.trigger.desc'),
                        render: (setting: Setting) => {
                            setting.addText((text) => {
                                text.setPlaceholder('~').setValue(this.plugin.settings.symbolTrigger);
                                text.inputEl.addEventListener('blur', () => {
                                    const trigger = text.getValue().trim();
                                    if (!trigger) {
                                        new Notice(t('settings.symbols.trigger.empty'));
                                        text.setValue(DEFAULT_SETTINGS.symbolTrigger);
                                        this.plugin.settings.symbolTrigger = DEFAULT_SETTINGS.symbolTrigger;
                                    } else {
                                        this.plugin.settings.symbolTrigger = trigger;
                                    }
                                    void this.plugin.saveSettings();
                                });
                            });
                        },
                    },
                    {
                        name: t('settings.symbols.limit.name'),
                        desc: t('settings.symbols.limit.desc'),
                        control: { type: 'number' as const, key: 'symbolLimit', min: 0 },
                    },
                    ...this.plugin.settings.symbols.flatMap((sym: SymbolItem, i: number) => [
                        {
                            name: `#${i + 1} id`,
                            render: (setting: Setting) => {
                                setting.addText((text) => text
                                    .setPlaceholder('ID')
                                    .setValue(sym.id)
                                    .onChange((v) => {
                                        this.plugin.settings.symbols[i]!.id = v;
                                        this.plugin.debouncedSave();
                                    })
                                ).addExtraButton((btn) => btn
                                    .setIcon('lucide-trash-2')
                                    .setTooltip(t('settings.symbols.delete'))
                                    .onClick(async () => {
                                        this.plugin.settings.symbols.splice(i, 1);
                                        await this.plugin.saveSettings();
                                        this.update();
                                    })
                                );
                            },
                        },
                        {
                            name: t('settings.symbols.item', { index: i + 1 }),
                            render: (setting: Setting) => {
                                setting.addText((text) => text
                                    .setPlaceholder(t('settings.symbols.placeholder'))
                                    .setValue(sym.symbol)
                                    .onChange((v) => {
                                        this.plugin.settings.symbols[i]!.symbol = v;
                                        this.plugin.debouncedSave();
                                    })
                                );
                            },
                        },
                        {
                            name: t('settings.symbols.closingItem', { index: i + 1 }),
                            render: (setting: Setting) => {
                                setting.addText((text) => text
                                    .setPlaceholder(t('settings.symbols.closingPlaceholder'))
                                    .setValue(sym.closing ?? '')
                                    .onChange((v) => {
                                        const closing = v.trim();
                                        if (closing) {
                                            this.plugin.settings.symbols[i]!.closing = closing;
                                        } else {
                                            delete this.plugin.settings.symbols[i]!.closing;
                                        }
                                        this.plugin.debouncedSave();
                                    })
                                );
                            },
                        },
                    ]),
                    {
                        name: '',
                        render: (setting: Setting) => {
                            setting.addButton((btn) => btn
                                .setButtonText(t('settings.symbols.add'))
                                .onClick(async () => {
                                    this.plugin.settings.symbols.push({ id: '', symbol: '' });
                                    await this.plugin.saveSettings();
                                    this.update();
                                })
                            );
                        },
                    },
                ],
            },
        ];
    }
}

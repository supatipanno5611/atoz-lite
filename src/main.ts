import { App, Editor, MarkdownView, Notice, Plugin, PluginSettingTab, Setting, TFile, WorkspaceLeaf } from 'obsidian';
import { t } from './locales';

interface AtozLiteSettings {
    workFilePath: string;
}

const DEFAULT_SETTINGS: AtozLiteSettings = {
    workFilePath: 'work.md',
};

export default class AtozLitePlugin extends Plugin {
    settings!: AtozLiteSettings;

    async onload() {
        this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData() as Partial<AtozLiteSettings> | null);
        this.addSettingTab(new AtozLiteSettingTab(this.app, this));

        this.addRibbonIcon('lucide-file-pen', t('command.openWorkFile'), () => void this.openWorkFile());
        this.addCommand({ id: 'open-work-file', name: t('command.openWorkFile'), icon: 'lucide-file-pen', callback: () => void this.openWorkFile() });

        this.addCommand({ id: 'delete-line', name: t('command.deleteLine'), icon: 'lucide-trash-2', editorCallback: (editor) => deleteLine(editor) });
        this.addCommand({ id: 'copy-selection-or-line', name: t('command.copy'), icon: 'copy', editorCallback: (editor) => cutCopy(editor, false) });
        this.addCommand({ id: 'cut-selection-or-line', name: t('command.cut'), icon: 'lucide-scissors', editorCallback: (editor) => cutCopy(editor, true) });
    }

    async saveSettings() {
        await this.saveData(this.settings);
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

    display(): void {
        this.containerEl.empty();
        new Setting(this.containerEl)
            .setName(t('settings.work.path.name'))
            .setDesc(t('settings.work.path.desc'))
            .addText((text) => text
                .setPlaceholder(t('settings.work.path.placeholder'))
                .setValue(this.plugin.settings.workFilePath)
                .onChange(async (value) => {
                    this.plugin.settings.workFilePath = value;
                    await this.plugin.saveSettings();
                }));
    }
}

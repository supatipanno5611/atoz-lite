export const en = {
    'command.openWorkFile': 'Open work note',
    'command.deleteLine': 'Delete current line',
    'command.copy': 'Copy selection or current line',
    'command.cut': 'Cut selection or current line',
    'settings.work.path.name': 'Work note path',
    'settings.work.path.desc': 'Vault-relative path used by the work note command.',
    'settings.work.path.placeholder': 'Example: work.md',
    'work.fileNotFound': 'File not found: {{path}}',
    'work.openFailed': 'Failed to open work note.',
};

export type TranslationKey = keyof typeof en;

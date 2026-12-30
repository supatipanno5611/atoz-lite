# ATOZ Lite

[![Ko-fi](https://img.shields.io/badge/Ko--fi-FF5E5B?logo=kofi&logoColor=white)](https://ko-fi.com/dosakkhayo)

ATOZ Lite is a small Obsidian plugin with only a few everyday editing commands. It is the lightweight version of [a to z](https://github.com/supatipanno5611/atoz).

## Features

| Command | What it does |
| --- | --- |
| Open work note | Opens the note set as your work note. If it is already open in the main area, it switches to that tab. Also available from the ribbon. |
| Delete current line | Deletes the line the cursor is on. |
| Copy selection or current line | Copies the selection. With nothing selected, copies the current line. |
| Cut selection or current line | Cuts the selection. With nothing selected, cuts the current line. |
| Move cursor to start of note | Moves the cursor to the very beginning of the current note. |
| Move cursor to end of note | Moves the cursor to the very end of the current note. |
| Toggle cursor centering | Turns cursor centering on or off. While it is on, the line you are editing stays near the vertical center of the screen. Also available in the settings. |
| Focus main editor | Moves the cursor to the note you used most recently in the main area, for example from a sidebar. If no note is open there, it opens your work note. |
| Version: Save current state | Saves the body of the current note as a separate version note. |
| Version: Revert to saved version | Replaces the body of the current note with a saved version you pick. |
| Version: Open comparison view | Opens a tab that shows the differences between two versions. |

Set the work note path in the plugin settings (default: `work.md`).

### Versions

Each version is an ordinary note named `<number>_<YYYYMMDDHHmmss>.md`. It holds the body of the original note and a `version` property that links back to it. Version notes are created beside the original note, or in the version note folder if you set one in the plugin settings.

Reverting keeps the current note's properties and can be undone with Ctrl/Cmd+Z. It does not save the current state first, so save a version beforehand if you want to keep it.

In the comparison view, click a row in the list to compare that version with the one before it. Click the selected row again to rename the version.

### Symbols

Type the trigger character (default: `~`) followed by a symbol's ID to get symbol suggestions. For example, `~...` inserts `…`. When only one suggestion is left, it is inserted right away. Symbols with a closing symbol are inserted as a pair with the cursor between them, or wrap the selection. Pressing Backspace between an empty pair deletes both. Edit the trigger, the number of suggestions and the symbol list in the plugin settings.

The plugin uses Korean UI text when Obsidian's interface language is Korean, and English otherwise.

Korean documentation: [atoz-docs.vercel.app](https://atoz-docs.vercel.app)

## Installation

In Obsidian, open **Settings → Community plugins → Browse**, search for **ATOZ Lite**, then install and enable it.

## License

[MIT](LICENSE)

The symbol suggestions include code adapted from [slash-snippets-plugin](https://github.com/echo-saurav/slash-snippets-plugin) by Saurav, used under the MIT License. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for the full license text.

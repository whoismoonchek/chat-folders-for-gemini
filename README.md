![Chat Folders for Gemini](docs/images/banner.png)

English | [Русский](README.ru.md)

**Chat Folders for Gemini is a Firefox extension that adds folders to the Gemini sidebar.** Gemini only lets you pin and rename chats. This puts them in order.

![Folders in the sidebar](docs/images/screenshot-en.png)

## What it does

- **Folders above your chat list.** Drag a chat in, or tick many at once.
- **Sorts by name for you.** Chats called “Work: plan” and “Work: email” go into a Work folder in one click.
- **Keeps the main list short.** You can hide chats that are already in folders.
- **Backup.** Save your folders to a file and load them on another computer.
- **Four languages.** English, Polish, Ukrainian and Russian, chosen by your browser's language.

## Install

1. Open [Chat Folders for Gemini on Firefox Add-ons](https://addons.mozilla.org/firefox/addon/chat-folders-for-gemini/) and press **Add to Firefox**.
2. Reload Gemini. The **Folders** section appears above your chats.

You need Firefox 142 or newer on a computer. Updates arrive by themselves.

To test your own changes to the code, open `about:debugging#/runtime/this-firefox`, press **Load Temporary Add-on** and pick `extension/manifest.json`.

## Privacy

The extension works only on `gemini.google.com`. It stores chat IDs, chat names and your folders in your own browser. It sends nothing anywhere, doesn't read your conversations and never changes or deletes chats.

## Good to know

- Folders live in one browser. They don't sync to your phone or to the Gemini desktop app.
- Removing the extension removes the folders, so save a copy first.
- A chat you delete in Gemini stays in its folder until you remove it there.

## Folders disappeared?

Google probably changed the page. Your folders are still saved.

1. Click the extension's icon. The folders open in a separate panel.
2. Choose **⋮ → Copy diagnostics**. They describe the page layout and contain no chat names.
3. Paste them into a new issue here.

For developers: the page selectors are in `SEL` at the top of [`extension/folders.js`](extension/folders.js). There is no build step.

## Who made this

I'm [whoismoonchek](https://github.com/whoismoonchek), a graphic designer. I got tired of sorting chats by renaming them, so I built this with the help of AI. My other project is [Design Radar](https://github.com/whoismoonchek/design-radar).

This is an unofficial project. It isn't made or endorsed by Google. Gemini is a trademark of Google LLC.

[MIT license](LICENSE)

![chat-folders-for-gemini](docs/images/banner.webp)

English | [Русский](README.ru.md)

**chat-folders-for-gemini is a Firefox extension that adds folders to the Gemini sidebar.** Gemini only lets you pin and rename chats. This puts them in order.

![Folders in the sidebar](docs/images/screenshot-en.png)

## What it does

- **Folders above your chat list.** Drag a chat in, or tick many at once.
- **Sorts by name for you.** Chats called “Work: plan” and “Work: email” go into a Work folder in one click.
- **Keeps the main list short.** You can hide chats that are already in folders.
- **Backup.** Save your folders to a file and load them on another computer.
- **Four languages.** English, Polish, Ukrainian and Russian, chosen by your browser's language.

## How to start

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

## If something goes wrong

**Folders disappeared**

Google probably changed the page. Your folders are still saved.

1. Click the extension's icon. The folders open in a separate panel.
2. Choose **⋮ → Copy diagnostics**. They describe the page layout and contain no chat names.
3. Paste them into a new issue here.

For developers: the page selectors are in `SEL` at the top of [`extension/folders.js`](extension/folders.js). There is no build step.

## Who made this

I'm [whoismoonchek](https://github.com/whoismoonchek), a graphic designer. I got tired of sorting chats by renaming them, so I built this extension with the help of AI.

This is an unofficial project. It isn't made or endorsed by Google. Gemini is a trademark of Google LLC.

## More of my tools

Small free tools for designers. You can find all of them on [my profile](https://github.com/whoismoonchek).

| | Project | What it does |
|---|---|---|
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/design-jobs-radar.png" width="40" alt=""> | **[design-jobs-radar](https://github.com/whoismoonchek/design-jobs-radar)** | Telegram bot: finds fresh graphic design jobs in Poland and compares them with your skills |
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/design-trends-radar.png" width="40" alt=""> | **[design-trends-radar](https://github.com/whoismoonchek/design-trends-radar)** | Telegram bot: sums up the design week |
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/design-channel-finder.png" width="40" alt=""> | **[design-channel-finder](https://github.com/whoismoonchek/design-channel-finder)** | Windows app: finds YouTube channels that may need a designer, with their work email |
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/clienttime.png" width="40" alt=""> | **[clienttime](https://github.com/whoismoonchek/clienttime)** | Windows app: shows what time it is for each of your clients |
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/chat-folders-for-gemini.png" width="40" alt=""> | **[chat-folders-for-gemini](https://github.com/whoismoonchek/chat-folders-for-gemini)** | Firefox extension: folders for your Gemini chats |

[MIT license](LICENSE)

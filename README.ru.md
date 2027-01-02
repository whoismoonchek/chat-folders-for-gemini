![chat-folders-for-gemini](docs/images/banner.webp)

[English](README.md) | Русский

**chat-folders-for-gemini — расширение для Firefox, которое добавляет папки в боковую панель Gemini.** В самом Gemini чаты можно только закреплять и переименовывать. Здесь их можно разложить по местам.

![Папки в боковой панели](docs/images/screenshot-ru.png)

## Что умеет

- **Папки над списком чатов.** Перетащи чат мышкой или отметь галочками сразу много.
- **Сам раскладывает по названию.** Чаты «Работа: план» и «Работа: письмо» попадут в папку «Работа» в один клик.
- **Короткий общий список.** Разложенные чаты можно скрыть.
- **Копия в файл.** Сохрани папки и загрузи их на другом компьютере.
- **Четыре языка.** Английский, польский, украинский и русский, по языку браузера.

## Как начать

1. Открой [Chat Folders for Gemini в магазине Firefox](https://addons.mozilla.org/firefox/addon/chat-folders-for-gemini/) и нажми **Добавить в Firefox**.
2. Обнови страницу Gemini. Над чатами появится раздел **Папки**.

Нужен Firefox 142 или новее на компьютере. Обновления приходят сами.

Чтобы проверить свои правки в коде, открой `about:debugging#/runtime/this-firefox`, нажми **Загрузить временное дополнение** и выбери `extension/manifest.json`.

## Приватность

Расширение работает только на `gemini.google.com`. Оно хранит id чатов, их названия и твои папки в твоём же браузере. Никуда ничего не отправляет, не читает переписку, не меняет и не удаляет чаты.

## Что стоит знать

- Папки живут в одном браузере. На телефоне и в программе Gemini для компьютера их не будет.
- Вместе с расширением удалятся и папки, поэтому сначала сохрани копию.
- Чат, который ты удалил в Gemini, останется в папке, пока не уберёшь его и оттуда.

## Если что-то не так

**Папки пропали**

Скорее всего, Google поменял страницу. Сами папки сохранились.

1. Нажми на иконку расширения. Папки откроются отдельной панелью.
2. Выбери **⋮ → Скопировать диагностику**. В ней описана вёрстка страницы, названий чатов там нет.
3. Вставь её в новый issue в этом проекте.

Для разработчиков: селекторы страницы лежат в `SEL` в начале [`extension/folders.js`](extension/folders.js). Сборка не нужна.

## Кто это сделал

Я [whoismoonchek](https://github.com/whoismoonchek), графический дизайнер. Мне надоело наводить порядок переименованием чатов, и я сделал это расширение с помощью ИИ.

Это неофициальный проект. Google его не делал и не одобрял. Gemini — товарный знак Google LLC.

## Другие мои инструменты

Небольшие бесплатные инструменты для дизайнеров. Все они есть в [моём профиле](https://github.com/whoismoonchek).

| | Проект | Что делает |
|---|---|---|
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/design-jobs-radar.png" width="40" alt=""> | **[design-jobs-radar](https://github.com/whoismoonchek/design-jobs-radar/blob/main/README.ru.md)** | Telegram-бот: ищет свежие вакансии графического дизайнера в Польше и сравнивает их с твоими навыками |
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/design-trends-radar.png" width="40" alt=""> | **[design-trends-radar](https://github.com/whoismoonchek/design-trends-radar/blob/main/README.ru.md)** | Telegram-бот: собирает главное за неделю в дизайне |
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/design-channel-finder.png" width="40" alt=""> | **[design-channel-finder](https://github.com/whoismoonchek/design-channel-finder/blob/main/README.ru.md)** | Программа для Windows: находит YouTube-каналы, которым может пригодиться дизайнер, и их рабочую почту |
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/clienttime.png" width="40" alt=""> | **[clienttime](https://github.com/whoismoonchek/clienttime/blob/main/README.ru.md)** | Программа для Windows: показывает, сколько времени у каждого клиента |
| <img src="https://raw.githubusercontent.com/whoismoonchek/whoismoonchek/main/assets/icons/chat-folders-for-gemini.png" width="40" alt=""> | **[chat-folders-for-gemini](https://github.com/whoismoonchek/chat-folders-for-gemini/blob/main/README.ru.md)** | Расширение для Firefox: папки для чатов Gemini |

[Лицензия MIT](LICENSE)

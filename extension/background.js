// Клик по иконке расширения открывает/закрывает папки отдельной панелью.
// Это запасной вход на случай, если Google поменяет боковую панель.
browser.browserAction.onClicked.addListener((tab) => {
  browser.tabs.sendMessage(tab.id, { type: "toggle-panel" }).catch(() => {
    // Не страница Gemini: ничего не делаем.
  });
});

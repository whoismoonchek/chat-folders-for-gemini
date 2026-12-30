/*
 * Папки для чатов — личное расширение для gemini.google.com.
 *
 * Что делает: рисует раздел «Папки» над списком чатов и хранит, какой чат в какой папке.
 * Чего НЕ делает: не отправляет запросы в сеть, не читает текст переписки,
 * не меняет и не удаляет сами чаты. Сохраняются только id чата, его название и папка.
 */
(() => {
  "use strict";

  if (window.__chatFoldersLoaded) return;
  window.__chatFoldersLoaded = true;

  // ───────────────────────── Настройки ─────────────────────────
  // Если Google поменяет вёрстку и папки пропадут, чинить нужно в первую очередь SEL.
  const SEL = {
    row: '[data-test-id="conversation"]',
    title: '[data-test-id="conversation-title"], .title-text, .conversation-title-text',
    chatsSection:
      'expandable-section[data-test-id="chats-expandable-section"], expandable-section[storagekey="chats"]',
    chatArea: "chat-window, bard-sidenav-content, [role='dialog']",
  };
  const COLORS = ["#8ab4f8", "#81c995", "#fdd663", "#fcad70", "#f28b82", "#ff8bcb", "#c58af9", "#9aa0a6"];
  const TICK_MS = 800;

  // ───────────────────────── Состояние ─────────────────────────
  const account = (location.pathname.match(/^\/u\/(\d+)(?:\/|$)/) || [])[1] || "0";
  const STORE_KEY = `folders:u${account}`;
  const emptyState = () => ({ version: 1, hideFiled: false, folders: [] });

  let state = emptyState();
  let seen = new Map(); // id -> название; чаты, которые Gemini уже показал в списке
  let host = null; // наш раздел «Папки»
  let floating = false; // панель открыта отдельно кнопкой расширения
  let editing = null; // id папки, которую переименовывают
  let drag = null; // { type: "chat" | "folder", id }
  let layer = null; // открытое меню или окно
  let toastTimer = 0;
  let lastSignature = "";

  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const folderOf = (chatId) => state.folders.find((f) => f.chats.some((c) => c.id === chatId));
  const folderById = (id) => state.folders.find((f) => f.id === id);
  /** Текст интерфейса на языке браузера, см. папку _locales. */
  const t = (key, ...subs) => browser.i18n.getMessage(key, subs.map(String)) || key;

  /** Приводит данные из хранилища или файла к правильному виду; мусор отбрасывает. */
  function cleanState(raw) {
    const out = emptyState();
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.folders)) return out;
    out.hideFiled = raw.hideFiled === true;
    const used = new Set();
    for (const f of raw.folders) {
      if (!f || typeof f !== "object") continue;
      const chats = [];
      for (const c of Array.isArray(f.chats) ? f.chats : []) {
        const id = normalizeId(c && c.id);
        if (!id || used.has(id)) continue;
        used.add(id);
        chats.push({ id, title: String(c.title || t("untitled")).slice(0, 300) });
      }
      out.folders.push({
        id: typeof f.id === "string" && f.id ? f.id : uid(),
        name: String(f.name || t("folder")).slice(0, 80),
        color: COLORS.includes(f.color) ? f.color : COLORS[0],
        open: f.open !== false,
        chats,
      });
    }
    return out;
  }

  async function load() {
    const data = await browser.storage.local.get(STORE_KEY);
    state = cleanState(data[STORE_KEY]);
  }

  async function save() {
    render();
    applyHidden();
    try {
      await browser.storage.local.set({ [STORE_KEY]: state });
    } catch (e) {
      toast(t("saveFailed"));
    }
  }

  // ───────────────────── Чтение списка Gemini ─────────────────────
  function normalizeId(value) {
    const m = /^(?:c_)?([0-9a-f]{8,64})$/i.exec(String(value || "").trim());
    return m ? m[1].toLowerCase() : null;
  }

  function idFromPath(path) {
    const m = /\/(?:app|gem\/[^/?#]+)\/([^/?#]+)/.exec(path || "");
    return m ? normalizeId(m[1]) : null;
  }

  const ownLink = (row) => (row.matches("a") ? row : row.querySelector("a[href], a[data-conversation-id]"));

  function rowId(row) {
    const link = ownLink(row);
    const fromLink =
      link && (normalizeId(link.getAttribute("data-conversation-id")) || idFromPath(link.getAttribute("href")));
    if (fromLink) return fromLink;
    const own = normalizeId(row.getAttribute("data-conversation-id"));
    if (own) return own;
    const m = /c_([0-9a-f]{8,64})/i.exec(row.getAttribute("jslog") || "");
    return m ? m[1].toLowerCase() : null;
  }

  function rowTitle(row) {
    const el = row.querySelector(SEL.title);
    const link = ownLink(row);
    const text =
      (el && el.textContent) || (link && (link.getAttribute("aria-label") || link.textContent)) || "";
    return text.replace(/\s+/g, " ").trim();
  }

  const isOurs = (el) => !!el.closest(".gf-host, .gf-layer");

  /** Строки чатов в боковой панели: по метке Google, а если её нет — по ссылкам /app/<id>. */
  function getRows() {
    let rows = [...document.querySelectorAll(SEL.row)].filter((r) => !isOurs(r));
    if (!rows.length) {
      rows = [...document.querySelectorAll('a[href*="/app/"]')].filter(
        (a) => !isOurs(a) && !a.closest(SEL.chatArea) && idFromPath(a.getAttribute("href"))
      );
    }
    return rows;
  }

  function commonParent(nodes) {
    let el = nodes[0].parentElement;
    while (el && !nodes.every((n) => el.contains(n))) el = el.parentElement;
    return el;
  }

  /** Место для папок: прямо над списком чатов вместе с его заголовком. */
  function findAnchor(rows) {
    const section = document.querySelector(SEL.chatsSection);
    if (section && section.parentElement) return { anchor: section, list: section };
    if (rows.length < 2) return null; // по одной строке список не угадать
    const list = commonParent(rows);
    if (!list || !list.parentElement || list === document.body || list.matches("main, chat-app, #app-root")) return null;
    if (list.closest(SEL.chatArea)) return null;
    let anchor = list;
    let prev = list.previousElementSibling;
    if (prev === host) prev = prev.previousElementSibling;
    const isHeader =
      prev && !prev.querySelector("a[href]") && !prev.matches("a[href]") && prev.getBoundingClientRect().height <= 60;
    if (isHeader) anchor = prev;
    return { anchor, list };
  }

  const currentChatId = () => idFromPath(location.pathname);

  // ───────────────────── Маленькие помощники для DOM ─────────────────────
  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k === "style") for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c);
    return el;
  }

  const ICONS = {
    chevron: "M9 6l6 6-6 6",
    folder: "M3.5 7a2 2 0 0 1 2-2h3.7a2 2 0 0 1 1.5.7L12.2 7.5h6.3a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z",
    plus: "M12 5.5v13M5.5 12h13",
    more: "M12 6h.01M12 12h.01M12 18h.01",
    close: "M7 7l10 10M17 7L7 17",
    check: "M5.5 12.5l4 4 9-9.5",
  };
  function icon(name, color) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", `gf-icon gf-icon-${name}`);
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", ICONS[name]);
    svg.append(path);
    if (color) svg.style.color = color;
    return svg;
  }

  const iconButton = (name, label, onclick, extra = "") =>
    h("button", { type: "button", class: `gf-btn ${extra}`, title: label, "aria-label": label, onclick }, icon(name));

  // ───────────────────────── Раздел «Папки» ─────────────────────────
  function render() {
    if (!host) return;
    const active = currentChatId();
    const scroll = host.scrollTop;
    const parts = [
      h(
        "div",
        { class: "gf-head" },
        h("span", { class: "gf-head-title" }, t("folders")),
        iconButton("plus", t("newFolder"), () => createFolder()),
        iconButton("more", t("foldersMenu"), (e) => openMainMenu(e.currentTarget)),
        floating && iconButton("close", t("closePanel"), () => setFloating(false))
      ),
      state.folders.length
        ? h("div", { class: "gf-list" }, state.folders.map((f) => folderView(f, active)))
        : h(
            "div",
            { class: "gf-empty" },
            t("noFolders")
          ),
      floating && !getRows().length
        ? h("div", { class: "gf-empty" }, t("noList"))
        : null,
    ];
    host.replaceChildren(...parts.filter(Boolean));
    host.scrollTop = scroll;
    const input = host.querySelector(".gf-rename");
    if (input && document.activeElement !== input) {
      input.focus();
      input.select();
    }
  }

  function folderView(folder, active) {
    const holdsActive = folder.chats.some((c) => c.id === active);
    const toggle = () => {
      folder.open = !folder.open;
      save();
    };
    const row =
      editing === folder.id
        ? h("div", { class: "gf-folder" }, icon("folder", folder.color), renameInput(folder))
        : h(
            "div",
            { class: "gf-folder" + (holdsActive && !folder.open ? " gf-active" : ""), draggable: "true" },
            h(
              "div", // не <button>: Firefox не даёт перетаскивать элементы за кнопку
              {
                role: "button",
                tabindex: "0",
                class: "gf-folder-main",
                "aria-expanded": String(folder.open),
                title: folder.name,
                onclick: toggle,
                onkeydown: (e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  toggle();
                  host.querySelector(`[data-folder="${folder.id}"] .gf-folder-main`)?.focus();
                },
              },
              icon("chevron"),
              icon("folder", folder.color),
              h("span", { class: "gf-name" }, folder.name),
              h("span", { class: "gf-count" }, String(folder.chats.length))
            ),
            iconButton("plus", t("addChats"), () => openPicker(folder.id), "gf-hover"),
            iconButton("more", t("folderMenu"), (e) => openFolderMenu(e.currentTarget, folder.id), "gf-hover")
          );

    const box = h(
      "div",
      { class: "gf-folder-box" + (folder.open ? " gf-open" : ""), "data-folder": folder.id },
      row,
      folder.open &&
        h(
          "div",
          { class: "gf-chats" },
          folder.chats.length
            ? folder.chats.map((c) => chatView(c, folder, active))
            : h("div", { class: "gf-empty gf-empty-in" }, t("emptyFolder"))
        )
    );

    // Перетаскивание: чат кладём внутрь, папку ставим перед этой.
    row.addEventListener("dragstart", (e) => {
      startDrag("folder", folder.id);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", folder.name);
      e.stopPropagation();
    });
    box.addEventListener("dragover", (e) => {
      if (!drag || (drag.type === "folder" && drag.id === folder.id)) return;
      e.preventDefault();
      e.stopPropagation();
      box.classList.add(drag.type === "chat" ? "gf-drop-in" : "gf-drop-before");
    });
    box.addEventListener("dragleave", (e) => {
      if (!box.contains(e.relatedTarget)) box.classList.remove("gf-drop-in", "gf-drop-before");
    });
    box.addEventListener("drop", (e) => {
      if (!drag) return;
      e.preventDefault();
      e.stopPropagation();
      const d = drag;
      endDrag();
      if (d.type === "chat") putChats(folder.id, [d.id]);
      else moveFolderBefore(d.id, folder.id);
    });
    return box;
  }

  function chatView(chat, folder, active) {
    const prefix = folder.name.toLowerCase() + ":";
    // В папке «App» чат «App: planner» показываем просто как «planner».
    const shown = chat.title.toLowerCase().startsWith(prefix)
      ? chat.title.slice(prefix.length).trim() || chat.title
      : chat.title;
    const el = h(
      "div",
      { class: "gf-chat" + (chat.id === active ? " gf-active" : "") },
      h(
        "a",
        { href: chatUrl(chat.id), title: chat.title, class: "gf-chat-link", onclick: (e) => openChat(e, chat.id) },
        shown
      ),
      iconButton("close", t("removeChat"), () => removeChat(chat.id), "gf-hover")
    );
    el.addEventListener("dragstart", (e) => {
      startDrag("chat", chat.id);
      e.dataTransfer.effectAllowed = "move";
      e.stopPropagation();
    });
    return el;
  }

  function renameInput(folder) {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      editing = null;
      const value = input.value.trim().slice(0, 80);
      if (ok && value) folder.name = value;
      save();
    };
    const input = h("input", {
      class: "gf-rename",
      value: folder.name,
      maxlength: "80",
      "aria-label": t("folderName"),
      onkeydown: (e) => {
        if (e.key === "Enter" && !e.isComposing) finish(true);
        if (e.key === "Escape") finish(false);
      },
      onblur: () => {
        // Раздел мог быть перерисован сайтом, тогда поле просто вернётся на место.
        if (input.isConnected) finish(true);
      },
    });
    return input;
  }

  function startDrag(type, id) {
    drag = { type, id };
    if (type === "chat") document.documentElement.classList.add("gf-dragging");
  }

  function endDrag() {
    drag = null;
    document.documentElement.classList.remove("gf-dragging");
    document
      .querySelectorAll(".gf-drop-in, .gf-drop-before")
      .forEach((x) => x.classList.remove("gf-drop-in", "gf-drop-before"));
  }

  // ───────────────────────── Действия ─────────────────────────
  function createFolder(chatIds = []) {
    const folder = {
      id: uid(),
      name: t("newFolder"),
      color: COLORS[state.folders.length % COLORS.length],
      open: true,
      chats: [],
    };
    state.folders.unshift(folder);
    editing = folder.id;
    if (chatIds.length) putChats(folder.id, chatIds, true);
    else save();
  }

  function titleFor(id) {
    if (seen.get(id)) return seen.get(id);
    const f = folderOf(id);
    const c = f && f.chats.find((x) => x.id === id);
    return (c && c.title) || t("untitled");
  }

  function putChats(folderId, ids, quiet) {
    const folder = folderById(folderId);
    if (!folder || !ids.length) return;
    const items = ids.map((id) => ({ id, title: titleFor(id) }));
    const set = new Set(ids);
    for (const f of state.folders) f.chats = f.chats.filter((c) => !set.has(c.id));
    folder.chats.unshift(...items);
    folder.open = true;
    save();
    if (!quiet && ids.length > 1) toast(t("moved", ids.length, folder.name));
  }

  function withUndo(message, change) {
    const before = JSON.stringify(state);
    change();
    save();
    toast(message, () => {
      state = cleanState(JSON.parse(before));
      save();
    });
  }

  function removeChat(id) {
    const folder = folderOf(id);
    if (!folder) return;
    withUndo(t("chatRemoved"), () => {
      folder.chats = folder.chats.filter((c) => c.id !== id);
    });
  }

  function deleteFolder(id) {
    const folder = folderById(id);
    if (!folder) return;
    withUndo(t("folderDeleted", folder.name), () => {
      state.folders = state.folders.filter((f) => f.id !== id);
    });
  }

  function moveFolderBefore(id, targetId) {
    const folder = folderById(id);
    if (!folder || id === targetId) return;
    state.folders = state.folders.filter((f) => f.id !== id);
    state.folders.splice(state.folders.findIndex((f) => f.id === targetId), 0, folder);
    save();
  }

  function shiftFolder(id, step) {
    const i = state.folders.findIndex((f) => f.id === id);
    const j = i + step;
    if (i < 0 || j < 0 || j >= state.folders.length) return;
    [state.folders[i], state.folders[j]] = [state.folders[j], state.folders[i]];
    save();
  }

  const chatUrl = (id) => `${location.origin}${account === "0" ? "" : `/u/${account}`}/app/${id}`;

  function openChat(e, id) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; // новая вкладка и т. п.
    if (currentChatId() === id) return e.preventDefault();
    // Если чат есть в списке Gemini, жмём на него: откроется без перезагрузки страницы.
    const row = getRows().find((r) => rowId(r) === id);
    const link = row && ownLink(row);
    if (!link) return; // иначе обычный переход по ссылке
    e.preventDefault();
    link.click();
    setTimeout(() => {
      if (currentChatId() !== id) location.assign(chatUrl(id));
      else render();
    }, 700);
  }

  /** «App: planner» → «App», «[Работа] план» → «Работа». */
  function prefixOf(title) {
    const m = /^\s*\[([^\]]{1,24})\]\s*\S/.exec(title) || /^\s*([^:[\]]{1,24}):\s+\S/.exec(title);
    return m ? m[1].trim() : null;
  }

  function groupByPrefix() {
    const groups = new Map();
    for (const [id, title] of seen) {
      if (folderOf(id)) continue;
      const p = prefixOf(title);
      if (!p) continue;
      const key = p.toLowerCase();
      if (!groups.has(key)) groups.set(key, { name: p, ids: [] });
      groups.get(key).ids.push(id);
    }
    const ready = [...groups].filter(
      ([key, g]) => g.ids.length > 1 || state.folders.some((f) => f.name.toLowerCase() === key)
    );
    if (!ready.length) {
      toast(t("noPrefixes"));
      return;
    }
    const total = ready.reduce((n, [, g]) => n + g.ids.length, 0);
    withUndo(t("moved", total, ready.map(([, g]) => g.name).join(", ")), () => {
      for (const [key, g] of ready) {
        let folder = state.folders.find((f) => f.name.toLowerCase() === key);
        if (!folder) {
          folder = { id: uid(), name: g.name, color: COLORS[state.folders.length % COLORS.length], open: true, chats: [] };
          state.folders.push(folder);
        }
        folder.chats.push(...g.ids.map((id) => ({ id, title: titleFor(id) })));
      }
    });
  }

  // ───────────────────────── Меню и окна ─────────────────────────
  function closeLayer() {
    if (layer) layer.remove();
    layer = null;
  }

  function openLayer(node, cls) {
    closeLayer();
    layer = h("div", { class: `gf-layer ${cls}` }, node);
    guardKeys(layer);
    layer.addEventListener("mousedown", (e) => {
      if (e.target === layer) closeLayer();
    });
    layer.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLayer();
    });
    paintTheme(layer);
    document.body.append(layer);
  }

  function openMenu(button, items) {
    const menu = h(
      "div",
      { class: "gf-menu", role: "menu" },
      items.filter(Boolean).map((it) =>
        it instanceof Node
          ? it
          : h(
              "button",
              {
                type: "button",
                role: "menuitem",
                class: "gf-menu-item" + (it.danger ? " gf-danger" : ""),
                onclick: () => {
                  closeLayer();
                  it.run();
                },
              },
              h("span", {}, it.label),
              it.checked && icon("check")
            )
      )
    );
    const r = button.getBoundingClientRect();
    openLayer(menu, "gf-layer-menu");
    const m = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(r.left, innerWidth - m.width - 8)) + "px";
    menu.style.top = Math.max(8, r.bottom + 4 + m.height > innerHeight ? r.top - m.height - 4 : r.bottom + 4) + "px";
    const first = menu.querySelector("button");
    if (first) first.focus({ preventScroll: true });
  }

  function openMainMenu(button) {
    openMenu(button, [
      { label: t("groupByPrefix"), run: groupByPrefix },
      {
        label: t("hideFiled"),
        checked: state.hideFiled,
        run: () => {
          state.hideFiled = !state.hideFiled;
          save();
        },
      },
      { label: t("exportFile"), run: exportFile },
      { label: t("importFile"), run: importFile },
      { label: t("copyDiagnostics"), run: copyDiagnostics },
    ]);
  }

  function openFolderMenu(button, id) {
    const folder = folderById(id);
    const active = currentChatId();
    const i = state.folders.indexOf(folder);
    openMenu(button, [
      active &&
        !folder.chats.some((c) => c.id === active) && {
          label: t("addOpenChat"),
          run: () => putChats(id, [active]),
        },
      { label: t("addChats") + "…", run: () => openPicker(id) },
      {
        label: t("rename"),
        run: () => {
          editing = id;
          render();
        },
      },
      i > 0 && { label: t("moveUp"), run: () => shiftFolder(id, -1) },
      i < state.folders.length - 1 && { label: t("moveDown"), run: () => shiftFolder(id, 1) },
      h(
        "div",
        { class: "gf-colors", role: "group", "aria-label": t("folderColor") },
        COLORS.map((c, n) =>
          h("button", {
            type: "button",
            class: "gf-color" + (c === folder.color ? " gf-on" : ""),
            style: { background: c },
            "aria-label": t("colorN", n + 1),
            onclick: () => {
              folder.color = c;
              closeLayer();
              save();
            },
          })
        )
      ),
      { label: t("deleteFolder"), danger: true, run: () => deleteFolder(id) },
    ]);
  }

  /** Окно, где можно отметить сразу много чатов. */
  function openPicker(folderId) {
    const folder = folderById(folderId);
    const chosen = new Set();
    let query = "";
    const list = h("div", { class: "gf-pick-list" });
    const ok = h("button", {
      type: "button",
      class: "gf-primary",
      onclick: () => {
        closeLayer();
        putChats(folderId, [...chosen]);
      },
    });
    const draw = () => {
      const items = [...seen].filter(
        ([id, title]) => !folder.chats.some((c) => c.id === id) && title.toLowerCase().includes(query)
      );
      list.replaceChildren(
        ...(items.length
          ? items.map(([id, title]) => {
              const other = folderOf(id);
              const box = h("input", {
                type: "checkbox",
                onchange: () => {
                  if (box.checked) chosen.add(id);
                  else chosen.delete(id);
                  drawOk();
                },
              });
              box.checked = chosen.has(id);
              return h(
                "label",
                { class: "gf-pick" },
                box,
                h("span", { class: "gf-name" }, title),
                other && h("span", { class: "gf-pick-folder" }, other.name)
              );
            })
          : [h("div", { class: "gf-empty" }, t("nothingFound"))])
      );
    };
    const drawOk = () => {
      ok.textContent = chosen.size ? t("addN", chosen.size) : t("add");
      ok.disabled = !chosen.size;
    };
    const more = h(
      "button",
      {
        type: "button",
        class: "gf-secondary",
        onclick: async () => {
          more.disabled = true;
          const before = seen.size;
          await loadOlder();
          if (!more.isConnected) return;
          more.disabled = false;
          more.textContent = seen.size > before ? t("loadMore") : t("noMore");
          draw();
        },
      },
      t("loadOlder")
    );
    const search = h("input", {
      class: "gf-search",
      type: "search",
      placeholder: t("search"),
      "aria-label": t("search"),
      oninput: (e) => {
        query = e.target.value.trim().toLowerCase();
        draw();
      },
    });
    draw();
    drawOk();
    openLayer(
      h(
        "div",
        { class: "gf-dialog", role: "dialog", "aria-modal": "true", "aria-label": t("addTo", folder.name) },
        h(
          "div",
          { class: "gf-dialog-head" },
          icon("folder", folder.color),
          h("span", { class: "gf-name" }, t("addTo", folder.name)),
          iconButton("close", t("close"), closeLayer)
        ),
        search,
        list,
        h("div", { class: "gf-dialog-foot" }, more, ok)
      ),
      "gf-layer-dialog"
    );
    search.focus();
  }

  /** Gemini подгружает старые чаты при прокрутке: прокручиваем его список вниз. */
  async function loadOlder() {
    const rows = getRows();
    let el = rows.length ? rows[rows.length - 1].parentElement : null;
    while (el && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll|overlay/.test(getComputedStyle(el).overflowY)))
      el = el.parentElement;
    if (!el || el === document.documentElement) return;
    const start = el.scrollTop;
    const before = seen.size;
    for (let i = 0; i < 6 && seen.size === before; i++) {
      el.scrollTop = el.scrollHeight;
      await new Promise((r) => setTimeout(r, 500));
      readRows();
    }
    el.scrollTop = start;
  }

  function toast(text, undo) {
    document.querySelectorAll(".gf-toast").forEach((el) => el.remove());
    clearTimeout(toastTimer);
    const el = h(
      "div",
      { class: "gf-layer gf-toast", role: "status" },
      h("span", {}, text),
      undo &&
        h("button", { type: "button", onclick: () => { el.remove(); undo(); } }, t("undo"))
    );
    paintTheme(el);
    document.body.append(el);
    toastTimer = setTimeout(() => el.remove(), undo ? 8000 : 4000);
  }

  // ───────────────────── Копия, загрузка, диагностика ─────────────────────
  function exportFile() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    const a = h("a", { href: url, download: "gemini-folders-backup.json" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function importFile() {
    const input = h("input", { type: "file", accept: ".json,application/json" });
    input.addEventListener("change", async () => {
      try {
        const raw = JSON.parse(await input.files[0].text());
        if (!raw || !Array.isArray(raw.folders)) throw new Error("bad file");
        const next = cleanState(raw);
        withUndo(t("imported", next.folders.length), () => {
          state = next;
        });
      } catch {
        toast(t("badFile"));
      }
    });
    input.click();
  }

  /** Описание вёрстки без названий чатов и текста: по нему можно починить селекторы. */
  function diagnostics() {
    const rows = getRows();
    const describe = (el) => {
      const attrs = ["id", "role", "data-test-id", "storagekey"]
        .filter((a) => el.hasAttribute(a))
        .map((a) => `[${a}=${el.getAttribute(a).slice(0, 40)}]`)
        .join("");
      return el.tagName.toLowerCase() + attrs + (el.classList.length ? "." + [...el.classList].slice(0, 3).join(".") : "");
    };
    const chain = [];
    for (let el = rows[0]; el && el !== document.body; el = el.parentElement) chain.push(describe(el));
    return JSON.stringify(
      {
        version: browser.runtime.getManifest().version,
        browser: navigator.userAgent,
        rowsByTestId: document.querySelectorAll(SEL.row).length,
        rows: rows.length,
        rowsWithId: rows.filter(rowId).length,
        rowsWithTitle: rows.filter(rowTitle).length,
        chatsSection: !!document.querySelector(SEL.chatsSection),
        placed: !!host && host.isConnected && !floating,
        rowPath: chain,
        testIds: [...new Set([...document.querySelectorAll("[data-test-id]")].map((e) => e.getAttribute("data-test-id")))].slice(0, 60),
      },
      null,
      2
    );
  }

  async function copyDiagnostics() {
    try {
      await navigator.clipboard.writeText(diagnostics());
      toast(t("diagCopied"));
    } catch {
      toast(t("copyFailed"));
    }
  }

  // ───────────────────── Встраивание в страницу ─────────────────────
  /** Клавиши в наших полях не должны срабатывать как горячие клавиши Gemini. */
  function guardKeys(el) {
    for (const type of ["keydown", "keyup", "keypress"]) el.addEventListener(type, (e) => e.stopPropagation());
  }

  function paintTheme(el) {
    const c = getComputedStyle(document.body).color.match(/[\d.]+/g) || [0, 0, 0];
    const sample = host && host.isConnected ? getComputedStyle(host).color.match(/[\d.]+/g) || c : c;
    const light = 0.299 * sample[0] + 0.587 * sample[1] + 0.114 * sample[2] > 128;
    el.classList.toggle("gf-dark", light); // светлый текст = тёмная тема
  }

  /** Берём шрифт у самих чатов: у панели Gemini его может не быть, и тогда буквы выходят с засечками. */
  function matchFont(rows) {
    const sample = rows.length && (rows[0].querySelector(SEL.title) || ownLink(rows[0]));
    if (!sample) return;
    const { fontFamily, fontWeight } = getComputedStyle(sample);
    if (host.style.fontFamily !== fontFamily) host.style.fontFamily = fontFamily;
    if (host.style.fontWeight !== fontWeight) host.style.fontWeight = fontWeight;
  }

  function makeHost() {
    host = h("section", { class: "gf-host", "aria-label": t("chatFolders") });
    guardKeys(host);
    // Бросили мимо папки: ничего не происходит, ссылка не открывается.
    for (const type of ["dragover", "drop"]) {
      host.addEventListener(type, (e) => {
        if (!drag) return;
        e.preventDefault();
        if (type === "drop") endDrag();
      });
    }
  }

  function setFloating(on) {
    floating = on;
    if (host) host.remove();
    place(getRows());
    render();
  }

  function place(rows) {
    if (!host) makeHost();
    matchFont(rows);
    if (floating) {
      if (host.parentElement !== document.body) document.body.append(host);
      host.classList.add("gf-floating");
      host.classList.remove("gf-capped");
      paintTheme(host);
      return;
    }
    host.classList.remove("gf-floating");
    const spot = findAnchor(rows);
    if (!spot) return; // боковая панель закрыта или ещё грузится
    if (host.nextElementSibling !== spot.anchor || host.parentElement !== spot.anchor.parentElement) {
      spot.anchor.parentElement.insertBefore(host, spot.anchor);
      render();
    }
    // Если прокручивается сам список, наш раздел не должен занять всю высоту.
    host.classList.toggle("gf-capped", /auto|scroll/.test(getComputedStyle(spot.list).overflowY));
    paintTheme(host);
  }

  /** Запоминает увиденные чаты и подтягивает новые названия после переименования. */
  function readRows() {
    const rows = getRows();
    let renamed = false;
    for (const row of rows) {
      const id = rowId(row);
      const title = id && rowTitle(row);
      if (!title) continue;
      // Название берём, только если оно изменилось именно в этой вкладке:
      // иначе старая вкладка вернула бы прежнее имя, а новая — своё, и так по кругу.
      if (seen.get(id) === title) continue;
      seen.set(id, title);
      const folder = folderOf(id);
      const chat = folder && folder.chats.find((c) => c.id === id);
      if (chat && chat.title !== title) {
        chat.title = title;
        renamed = true;
      }
    }
    if (renamed && !editing) save();
    return rows;
  }

  function applyHidden(rows = getRows()) {
    const filed = new Set(state.hideFiled ? state.folders.flatMap((f) => f.chats.map((c) => c.id)) : []);
    for (const row of rows) {
      const hide = filed.has(rowId(row));
      if (hide !== row.hasAttribute("data-gf-hidden")) row.toggleAttribute("data-gf-hidden", hide);
    }
  }

  function tick() {
    if (document.hidden) return;
    const rows = readRows();
    place(rows);
    applyHidden(rows);
    const signature = `${location.pathname}|${floating}|${rows.length > 0}`;
    if (signature !== lastSignature && !editing && !drag) {
      lastSignature = signature;
      render();
    }
  }

  // Перетаскивание чата из списка Gemini в папку.
  document.addEventListener(
    "pointerdown",
    (e) => {
      const row = e.target instanceof Element && !isOurs(e.target) && e.target.closest(SEL.row);
      const link = row && ownLink(row);
      if (link && rowId(row)) link.draggable = true;
    },
    true
  );
  document.addEventListener(
    "dragstart",
    (e) => {
      const el = e.target instanceof Element ? e.target : e.target.parentElement;
      if (!el || isOurs(el)) return;
      const row = el.closest(SEL.row) || el.closest('a[href*="/app/"]');
      const id = row && !row.closest(SEL.chatArea) && rowId(row);
      if (!id) return;
      if (rowTitle(row)) seen.set(id, rowTitle(row));
      startDrag("chat", id);
    },
    true
  );
  document.addEventListener("dragend", endDrag, true);

  // Папки поменялись в другой вкладке.
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[STORE_KEY]) return;
    const next = cleanState(changes[STORE_KEY].newValue);
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    state = next;
    if (!editing) render();
    applyHidden();
  });

  browser.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "toggle-panel") setFloating(!floating);
  });

  load().then(() => {
    tick();
    setInterval(tick, TICK_MS);
  });
})();

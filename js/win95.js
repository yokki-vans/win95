/* ============================================
   Windows 95 — Complete JavaScript Implementation
   ============================================ */

(function() {
  'use strict';

  // ===================== STATE =====================
  const state = {
    windows: [],
    nextId: 1,
    zIndex: 5000,
    activeWindow: null,
    startMenuOpen: false,
    bootComplete: false,
    drag: null,
    resize: null,
  };

  // ===================== UTILITY =====================
  function qs(sel, ctx) { return (ctx || document).querySelector(sel); }
  function qsa(sel, ctx) { return (ctx || document).querySelectorAll(sel); }
  function on(el, evt, fn) { el.addEventListener(evt, fn); }
  function off(el, evt, fn) { el.removeEventListener(evt, fn); }
  function prevent(e) { e.preventDefault(); e.stopPropagation(); }

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  // ===================== BOOT =====================
  function boot() {
    const barInner = qs('#boot-bar-inner');
    const status = qs('#boot-status');
    let pct = 0;
    const msgs = [
      'Loading system files...',
      'Starting MS-DOS...',
      'Loading VMM32.VXD...',
      'Loading device drivers...',
      'Initializing registry...',
      'Starting Windows 95...',
      'Welcome!',
    ];

    const interval = setInterval(() => {
      pct += Math.random() * 12 + 3;
      if (pct > 100) pct = 100;
      barInner.style.width = pct + '%';
      status.textContent = msgs[Math.min(Math.floor(pct / 15), msgs.length - 1)];
      if (pct >= 100) {
        clearInterval(interval);
        setTimeout(() => {
          qs('#boot-screen').classList.add('hidden');
          state.bootComplete = true;
          initDesktop();
          initTaskbar();
          updateClock();
          setInterval(updateClock, 1000);
        }, 500);
      }
    }, 200);
  }

  // ===================== DESKTOP =====================
  function initDesktop() {
    const icons = [
      { label: 'My Computer', icon: '💻', action: () => openApp('mycomputer') },
      { label: 'Recycle Bin', icon: '🗑️', action: () => {} },
      { label: 'Notepad', icon: '📝', action: () => openApp('notepad') },
      { label: 'Calculator', icon: '🔢', action: () => openApp('calculator') },
      { label: 'Minesweeper', icon: '💣', action: () => openApp('minesweeper') },
      { label: 'Internet Explorer', icon: '🌐', action: () => openApp('browser') },
    ];

    const container = qs('#desktop-icons');
    icons.forEach((ic, idx) => {
      const div = document.createElement('div');
      div.className = 'desktop-icon';
      div.innerHTML = `<div class="icon">${ic.icon}</div><div class="label">${ic.label}</div>`;
      div.dataset.index = idx;
      on(div, 'dblclick', (e) => { prevent(e); ic.action(); });
      container.appendChild(div);
    });

    // Desktop right-click menu
    on(document, 'contextmenu', (e) => {
      if (e.target.closest('.window')) return;
      if (e.target.closest('#taskbar')) return;
      if (e.target.closest('#start-menu')) return;
      prevent(e);
      showDesktopContextMenu(e.clientX, e.clientY);
    });

    on(document, 'click', (e) => {
      const ctx = qs('#desktop-context-menu');
      if (ctx && !ctx.contains(e.target)) ctx.remove();
    });
  }

  function showDesktopContextMenu(x, y) {
    const old = qs('#desktop-context-menu');
    if (old) old.remove();

    const menu = document.createElement('div');
    menu.id = 'desktop-context-menu';
    menu.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:9998;background:var(--bg-window);border:2px solid;border-color:var(--border-raise) var(--border-darkshadow) var(--border-darkshadow) var(--border-raise);min-width:150px;padding:2px;box-shadow:2px 2px 0 rgba(0,0,0,0.3);`;

    const items = [
      { label: 'Arrange Icons', disabled: true },
      { type: 'divider' },
      { label: 'Paste', disabled: true },
      { type: 'divider' },
      { label: 'New ▸', disabled: true },
      { type: 'divider' },
      { label: 'Properties', disabled: true },
    ];

    items.forEach(item => {
      if (item.type === 'divider') {
        const d = document.createElement('div');
        d.style.cssText = 'height:2px;margin:3px 2px;background:var(--border-shadow);border-bottom:1px solid var(--border-raise);';
        menu.appendChild(d);
      } else {
        const d = document.createElement('div');
        d.textContent = item.label;
        d.style.cssText = `padding:3px 20px;cursor:${item.disabled?'default':'pointer'};font-family:var(--font);font-size:var(--font-size);color:${item.disabled?'var(--text-disabled)':'var(--text-window)'};`;
        if (!item.disabled) {
          on(d, 'mouseenter', () => d.style.background = 'var(--highlight)');
          on(d, 'mouseleave', () => d.style.background = '');
        }
        menu.appendChild(d);
      }
    });

    document.body.appendChild(menu);

    // Ensure menu stays in viewport
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) menu.style.left = (window.innerWidth - rect.width - 5) + 'px';
    if (rect.bottom > window.innerHeight) menu.style.top = (window.innerHeight - rect.height - 5) + 'px';
  }

  // ===================== WINDOW MANAGER =====================
  function createWindow(opts) {
    const id = state.nextId++;
    const defaults = {
      title: 'Window',
      icon: '💻',
      width: 500,
      height: 400,
      left: 50 + (state.windows.length * 20),
      top: 50 + (state.windows.length * 20),
      app: null,
      menus: [],
      content: '',
      oncreate: null,
      resizable: true,
      minimizable: true,
      maximizable: true,
      statusbar: null,
    };
    const cfg = Object.assign({}, defaults, opts);

    // Clamp position
    cfg.left = Math.min(cfg.left, window.innerWidth - 160);
    cfg.top = Math.min(cfg.top, window.innerHeight - 100);

    const el = document.createElement('div');
    el.className = 'window';
    el.id = 'win-' + id;
    el.style.cssText = `left:${cfg.left}px;top:${cfg.top}px;width:${cfg.width}px;height:${cfg.height}px;z-index:${state.zIndex++};`;

    // Title bar
    const tbar = document.createElement('div');
    tbar.className = 'window-titlebar';
    tbar.innerHTML = `
      <div class="icon">${cfg.icon}</div>
      <div class="title">${cfg.title}</div>
      <div class="window-controls">
        ${cfg.minimizable ? '<button class="window-btn min-btn" data-action="minimize">_</button>' : ''}
        ${cfg.maximizable ? '<button class="window-btn max-btn" data-action="maximize">□</button>' : ''}
        <button class="window-btn close-btn" data-action="close">✕</button>
      </div>
    `;
    el.appendChild(tbar);

    // Body
    const body = document.createElement('div');
    body.className = 'window-body';

    // Menu bar
    if (cfg.menus && cfg.menus.length > 0) {
      const mbar = document.createElement('div');
      mbar.className = 'window-menu-bar';
      cfg.menus.forEach((menu, idx) => {
        const mi = document.createElement('div');
        mi.className = 'window-menu-item';
        mi.dataset.menuIdx = idx;
        mi.textContent = menu.label;
        on(mi, 'click', (e) => {
          prevent(e);
          toggleMenuDropdown(id, idx);
        });
        on(mi, 'mouseenter', () => {
          if (qs(`#win-${id} .window-menu-item.open`)) {
            toggleMenuDropdown(id, idx);
          }
        });
        mbar.appendChild(mi);
      });
      body.appendChild(mbar);

      // Dropdown containers
      cfg.menus.forEach((menu, idx) => {
        const dd = document.createElement('div');
        dd.className = 'window-menu-dropdown';
        dd.dataset.menuIdx = idx;
        menu.items.forEach(item => {
          if (item.type === 'divider') {
            const d = document.createElement('div');
            d.className = 'dropdown-divider';
            dd.appendChild(d);
          } else {
            const d = document.createElement('div');
            d.className = 'dropdown-item' + (item.disabled ? ' disabled' : '');
            if (item.checked !== undefined) {
              const check = document.createElement('span');
              check.className = 'check';
              check.textContent = item.checked ? '✓' : '';
              d.appendChild(check);
            }
            const label = document.createElement('span');
            label.textContent = item.label;
            d.appendChild(label);
            if (item.shortcut) {
              const sc = document.createElement('span');
              sc.className = 'shortcut';
              sc.textContent = item.shortcut;
              d.appendChild(sc);
            }
            if (!item.disabled && item.action) {
              on(d, 'click', (e) => {
                prevent(e);
                closeAllDropdowns(id);
                item.action();
              });
            }
            dd.appendChild(d);
          }
        });
        body.appendChild(dd);
      });
    }

    // Content area
    const content = document.createElement('div');
    content.className = 'window-content' + (cfg.sunken !== false ? ' sunken' : '');
    content.innerHTML = cfg.content || '';
    body.appendChild(content);

    // Status bar
    if (cfg.statusbar) {
      const sb = document.createElement('div');
      sb.className = 'window-statusbar';
      sb.innerHTML = cfg.statusbar;
      body.appendChild(sb);
    }

    el.appendChild(body);

    // Resize handle
    if (cfg.resizable) {
      const rh = document.createElement('div');
      rh.className = 'window-resize-handle';
      el.appendChild(rh);
      on(rh, 'mousedown', (e) => { prevent(e); initResize(id, e); });
    }

    document.body.appendChild(el);

    const winObj = { id, el, cfg, minimized: false, maximized: false };
    state.windows.push(winObj);

    // Events
    on(tbar, 'mousedown', (e) => {
      if (e.target.closest('.window-controls')) return;
      focusWindow(id);
      initDrag(id, e);
    });

    // Control buttons
    qsa('.window-btn', el).forEach(btn => {
      on(btn, 'click', (e) => {
        prevent(e);
        const action = btn.dataset.action;
        if (action === 'close') closeWindow(id);
        else if (action === 'minimize') minimizeWindow(id);
        else if (action === 'maximize') maximizeWindow(id);
      });
    });

    // Focus on click anywhere in window
    on(el, 'mousedown', () => focusWindow(id));

    // App-specific init
    focusWindow(id);
    updateTaskbar();

    if (cfg.oncreate) cfg.oncreate(id, qs(`#win-${id} .window-content`));

    // Close dropdowns when clicking outside
    on(document, 'mousedown', (e) => {
      if (!e.target.closest(`#win-${id}`)) {
        closeAllDropdowns(id);
      }
    });

    return id;
  }

  function getWindow(id) {
    return state.windows.find(w => w.id === id);
  }

  function focusWindow(id) {
    const win = getWindow(id);
    if (!win) return;

    state.zIndex++;
    win.el.style.zIndex = state.zIndex;
    state.activeWindow = id;

    // Update active/inactive title bars
    state.windows.forEach(w => {
      const tb = qs('.window-titlebar', w.el);
      if (tb) tb.classList.toggle('inactive', w.id !== id);
    });

    updateTaskbar();
  }

  function closeWindow(id) {
    const win = getWindow(id);
    if (!win) return;
    win.el.remove();
    state.windows = state.windows.filter(w => w.id !== id);
    if (state.activeWindow === id) {
      state.activeWindow = state.windows.length > 0 ? state.windows[state.windows.length - 1].id : null;
      if (state.activeWindow) focusWindow(state.activeWindow);
    }
    updateTaskbar();
  }

  function minimizeWindow(id) {
    const win = getWindow(id);
    if (!win) return;
    win.minimized = !win.minimized;
    win.el.classList.toggle('minimized', win.minimized);
    if (win.minimized) {
      if (state.activeWindow === id) {
        // Focus next window
        const others = state.windows.filter(w => w.id !== id && !w.minimized);
        if (others.length > 0) focusWindow(others[others.length - 1].id);
        else state.activeWindow = null;
      }
    } else {
      focusWindow(id);
    }
    updateTaskbar();
  }

  function maximizeWindow(id) {
    const win = getWindow(id);
    if (!win) return;
    win.maximized = !win.maximized;
    win.el.classList.toggle('maximized', win.maximized);
    focusWindow(id);
  }

  // ===================== DRAG =====================
  function initDrag(id, e) {
    const win = getWindow(id);
    if (!win || win.maximized) return;
    const rect = win.el.getBoundingClientRect();
    state.drag = { id, startX: e.clientX, startY: e.clientY, origLeft: rect.left, origTop: rect.top };
    on(document, 'mousemove', onDrag);
    on(document, 'mouseup', stopDrag);
  }

  function onDrag(e) {
    if (!state.drag) return;
    const win = getWindow(state.drag.id);
    if (!win) return stopDrag();
    const dx = e.clientX - state.drag.startX;
    const dy = e.clientY - state.drag.startY;
    win.el.style.left = (state.drag.origLeft + dx) + 'px';
    win.el.style.top = (state.drag.origTop + dy) + 'px';
  }

  function stopDrag() {
    state.drag = null;
    off(document, 'mousemove', onDrag);
    off(document, 'mouseup', stopDrag);
  }

  // ===================== RESIZE =====================
  function initResize(id, e) {
    const win = getWindow(id);
    if (!win || win.maximized) return;
    const rect = win.el.getBoundingClientRect();
    state.resize = {
      id, startX: e.clientX, startY: e.clientY,
      origW: rect.width, origH: rect.height,
    };
    on(document, 'mousemove', onResize);
    on(document, 'mouseup', stopResize);
  }

  function onResize(e) {
    if (!state.resize) return;
    const r = state.resize;
    const win = getWindow(r.id);
    if (!win) return stopResize();
    const dw = e.clientX - r.startX;
    const dh = e.clientY - r.startY;
    const newW = Math.max(150, r.origW + dw);
    const newH = Math.max(80, r.origH + dh);
    win.el.style.width = newW + 'px';
    win.el.style.height = newH + 'px';
  }

  function stopResize() {
    state.resize = null;
    off(document, 'mousemove', onResize);
    off(document, 'mouseup', stopResize);
  }

  // ===================== MENU DROPDOWNS =====================
  function toggleMenuDropdown(winId, menuIdx) {
    const win = getWindow(winId);
    if (!win) return;

    const dd = qs(`#win-${winId} .window-menu-dropdown[data-menu-idx="${menuIdx}"]`);
    const mi = qs(`#win-${winId} .window-menu-item[data-menu-idx="${menuIdx}"]`);
    if (!dd || !mi) return;

    const isOpen = dd.classList.contains('open');
    closeAllDropdowns(winId);
    if (isOpen) return;

    dd.classList.add('open');
    mi.classList.add('open');

    // Position the dropdown below the menu item
    const miRect = mi.getBoundingClientRect();
    dd.style.left = '0px';
    dd.style.top = miRect.height + 'px';

    // Ensure dropdown stays in viewport
    const winRect = win.el.getBoundingClientRect();
    const ddRect = dd.getBoundingClientRect();
    if (ddRect.right > window.innerWidth) {
      dd.style.left = (window.innerWidth - ddRect.right) + 'px';
    }
  }

  function closeAllDropdowns(winId) {
    qsa(`#win-${winId} .window-menu-dropdown`).forEach(d => d.classList.remove('open'));
    qsa(`#win-${winId} .window-menu-item`).forEach(m => m.classList.remove('open'));
  }

  // ===================== START MENU =====================
  function toggleStartMenu(force) {
    const menu = qs('#start-menu');
    const btn = qs('#start-btn');
    state.startMenuOpen = force !== undefined ? force : !state.startMenuOpen;
    menu.classList.toggle('open', state.startMenuOpen);
    btn.classList.toggle('pressed', state.startMenuOpen);
  }

  function initStartMenu() {
    const container = qs('#start-menu-items');

    // Recursively build menu items
    function buildItem(item, containerEl) {
      if (item.type === 'divider') {
        const d = document.createElement('div');
        d.className = 'start-menu-divider';
        containerEl.appendChild(d);
        return;
      }

      const el = document.createElement('div');
      el.className = 'start-menu-item';
      if (item.disabled) el.style.color = 'var(--text-disabled)';
      el.innerHTML = `<span class="item-icon">${item.icon || '📄'}</span><span>${item.label}</span>`;
      if (item.submenu) {
        el.innerHTML += '<span style="margin-left:auto;">▸</span>';
      }
      if (!item.disabled && item.action) {
        on(el, 'click', (e) => { prevent(e); item.action(); });
      }

      if (item.submenu) {
        const sub = document.createElement('div');
        sub.className = 'start-menu-item-submenu';
        sub.style.cssText = 'display:none;position:absolute;left:100%;top:0;background:var(--bg-window);border:2px solid;border-color:var(--border-raise) var(--border-darkshadow) var(--border-darkshadow) var(--border-raise);min-width:160px;padding:2px;z-index:9600;';
        el.style.position = 'relative';
        el.appendChild(sub);

        item.submenu.forEach(si => buildItem(si, sub));

        on(el, 'mouseenter', () => { sub.style.display = 'block'; });
        on(el, 'mouseleave', () => { sub.style.display = 'none'; });
      }

      containerEl.appendChild(el);
    }

    const items = [
      {
        label: 'Programs',
        icon: '📂',
        submenu: [
          {
            label: 'Accessories',
            icon: '📁',
            submenu: [
              { label: 'Notepad', icon: '📝', action: () => { toggleStartMenu(false); openApp('notepad'); } },
              { label: 'Calculator', icon: '🔢', action: () => { toggleStartMenu(false); openApp('calculator'); } },
              { label: 'Minesweeper', icon: '💣', action: () => { toggleStartMenu(false); openApp('minesweeper'); } },
              { label: 'Internet Explorer', icon: '🌐', action: () => { toggleStartMenu(false); openApp('browser'); } },
            ]
          },
        ]
      },
      { type: 'divider' },
      { label: 'Documents', icon: '📄', disabled: true },
      { label: 'Settings', icon: '⚙️', disabled: true },
      { label: 'Find', icon: '🔍', disabled: true },
      { label: 'Help', icon: '❓', action: () => { toggleStartMenu(false); showAbout(); } },
      { label: 'Run...', icon: '🏃', disabled: true },
      { type: 'divider' },
      { label: 'Shut Down...', icon: '⏻', action: () => { toggleStartMenu(false); showShutdownDialog(); } },
    ];

    items.forEach(item => buildItem(item, container));

    // Start button
    on(qs('#start-btn'), 'click', (e) => {
      prevent(e);
      toggleStartMenu();
    });

    // Close on click outside
    on(document, 'click', (e) => {
      if (state.startMenuOpen && !e.target.closest('#start-menu') && !e.target.closest('#start-btn')) {
        toggleStartMenu(false);
      }
    });
  }

  // ===================== TASKBAR =====================
  function initTaskbar() {
    initStartMenu();
  }

  function updateTaskbar() {
    const container = qs('#taskbar-items');
    container.innerHTML = '';

    state.windows.forEach(win => {
      const item = document.createElement('div');
      item.className = 'taskbar-item' + (win.id === state.activeWindow ? ' active' : '');
      item.innerHTML = `<span class="app-icon">${win.cfg.icon || '📄'}</span><span>${win.cfg.title}</span>`;
      on(item, 'click', () => {
        if (win.minimized) {
          minimizeWindow(win.id); // toggle back
        }
        focusWindow(win.id);
      });
      container.appendChild(item);
    });
  }

  function updateClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    qs('#tray-clock').textContent = hours + ':' + mins;
  }

  // ===================== DIALOGS =====================
  function showDialog(title, bodyHTML, buttons) {
    const overlay = document.createElement('div');
    overlay.className = 'dialog-overlay';
    overlay.style.zIndex = 9999;

    const box = document.createElement('div');
    box.className = 'dialog-box';
    box.innerHTML = `
      <div class="dialog-title">${title}</div>
      <div class="dialog-body">${bodyHTML}</div>
      <div class="dialog-buttons"></div>
    `;

    const btnContainer = box.querySelector('.dialog-buttons');
    (buttons || [{ label: 'OK', primary: true }]).forEach(btn => {
      const b = document.createElement('button');
      b.className = 'btn';
      b.textContent = btn.label;
      if (btn.primary) b.style.fontWeight = 'bold';
      on(b, 'click', () => {
        if (btn.action) btn.action();
        overlay.remove();
      });
      btnContainer.appendChild(b);
    });

    overlay.appendChild(box);
    document.body.appendChild(overlay);

    // Center
    box.style.position = 'absolute';
    box.style.left = '50%';
    box.style.top = '50%';
    box.style.transform = 'translate(-50%, -50%)';

    return overlay;
  }

  function showAbout() {
    showDialog('About Windows 95', `
      <div class="about-content">
        <h1 style="font-size:28px;margin-bottom:4px;">Microsoft Windows 95</h1>
        <div style="font-size:13px;margin-bottom:12px;color:#000080;">Version 4.00.950</div>
        <div style="font-size:11px;color:#000;margin-bottom:4px;">Copyright © 1981-1995 Microsoft Corp.</div>
        <div style="font-size:11px;color:#000;margin-bottom:12px;">This product is licensed to:</div>
        <div style="font-size:12px;color:#000;margin-bottom:4px;font-weight:bold;">Windows 95 User</div>
        <div style="font-size:10px;color:#666;margin-top:8px;">Windows 95 Web Edition • Built with ❤️ for the browser</div>
      </div>
    `);
  }

  function showShutdownDialog() {
    showDialog('Shut Down Windows', `
      <div style="display:flex;align-items:center;gap:16px;padding:8px;">
        <div style="font-size:40px;">⏻</div>
        <div>
          <div style="font-weight:bold;margin-bottom:4px;">Shut down the computer?</div>
          <div style="font-size:11px;color:#666;">This will close all open applications.</div>
        </div>
      </div>
    `, [
      { label: 'Yes', action: () => {
        // Close all windows
        [...state.windows].forEach(w => closeWindow(w.id));
      }},
      { label: 'No', primary: true },
      { label: 'Cancel' },
    ]);
  }

  // ===================== APPS =====================
  function openApp(appName) {
    switch (appName) {
      case 'notepad': return openNotepad();
      case 'calculator': return openCalculator();
      case 'mycomputer': return openMyComputer();
      case 'minesweeper': return openMinesweeper();
      case 'browser': return openBrowser();
    }
  }

  // ---- NOTEPAD ----
  function openNotepad() {
    let textContent = '';

    const menus = [
      { label: 'File', items: [
        { label: 'New', shortcut: 'Ctrl+N', action: () => { textContent = ''; updateContent(); } },
        { type: 'divider' },
        { label: 'Save', shortcut: 'Ctrl+S', action: () => {
          const blob = new Blob([textContent], { type: 'text/plain' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'Untitled.txt';
          a.click();
        }},
        { type: 'divider' },
        { label: 'Exit', action: () => { closeWindow(winId); } },
      ]},
      { label: 'Edit', items: [
        { label: 'Cut', shortcut: 'Ctrl+X', action: () => {
          const ta = qs(`#win-${winId} textarea`);
          if (ta) document.execCommand('cut');
        }},
        { label: 'Copy', shortcut: 'Ctrl+C', action: () => {
          const ta = qs(`#win-${winId} textarea`);
          if (ta) document.execCommand('copy');
        }},
        { label: 'Paste', shortcut: 'Ctrl+V', action: () => {
          const ta = qs(`#win-${winId} textarea`);
          if (ta) document.execCommand('paste');
        }},
        { type: 'divider' },
        { label: 'Select All', shortcut: 'Ctrl+A', action: () => {
          const ta = qs(`#win-${winId} textarea`);
          if (ta) ta.select();
        }},
        { type: 'divider' },
        { label: 'Time/Date', shortcut: 'F5', action: () => {
          const ta = qs(`#win-${winId} textarea`);
          if (ta) {
            const d = new Date();
            ta.value += d.toLocaleString();
            updateContent();
          }
        }},
      ]},
      { label: 'Help', items: [
        { label: 'About Notepad', action: showAbout },
      ]},
    ];

    let winId;
    const updateContent = () => {
      const ta = qs(`#win-${winId} textarea`);
      if (ta) textContent = ta.value;
    };

    winId = createWindow({
      title: 'Untitled - Notepad',
      icon: '📝',
      width: 550, height: 380,
      menus,
      content: `<textarea class="win-input" style="resize:none;border:none;padding:4px;font-size:12px;line-height:1.4;background:#FFFFFF;"></textarea>`,
      sunken: false,
      oncreate(id, contentEl) {
        const ta = qs('textarea', contentEl);
        if (ta) {
          on(ta, 'input', () => { textContent = ta.value; });
          // Keyboard shortcuts
          on(ta, 'keydown', (e) => {
            if (e.ctrlKey && e.key === 's') {
              prevent(e);
              const blob = new Blob([ta.value], { type: 'text/plain' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'Untitled.txt';
              a.click();
            }
          });
        }
      },
      statusbar: 'Ln 1, Col 1',
    });
  }

  // ---- CALCULATOR ----
  function openCalculator() {
    let display = '0';
    let operator = null;
    let operand1 = null;
    let newNumber = true;

    const updateDisplay = () => {
      const w = getWindow(winId);
      if (!w) return;
      const d = qs('.calc-display', w.el);
      if (d) d.textContent = display;
    };

    const pressBtn = (val) => {
      if (val === 'C') {
        display = '0';
        operator = null;
        operand1 = null;
        newNumber = true;
      } else if (val === 'CE') {
        display = '0';
        newNumber = true;
      } else if (val === '←') {
        if (display.length > 1) display = display.slice(0, -1);
        else display = '0';
      } else if (val === '±') {
        if (display !== '0') {
          display = display.startsWith('-') ? display.slice(1) : '-' + display;
        }
      } else if (val === '.') {
        if (!display.includes('.')) display += '.';
      } else if ('0123456789'.includes(val)) {
        if (newNumber) { display = val; newNumber = false; }
        else { display = (display === '0' ? '' : display) + val; }
      } else if (val === '+' || val === '-' || val === '*' || val === '/') {
        if (operand1 !== null && !newNumber) {
          display = String(calculate(operand1, parseFloat(display), operator));
        }
        operand1 = parseFloat(display);
        operator = val;
        newNumber = true;
      } else if (val === '=') {
        if (operator !== null && operand1 !== null) {
          display = String(calculate(operand1, parseFloat(display), operator));
          operator = null;
          operand1 = null;
          newNumber = true;
        }
      }
      updateDisplay();
    };

    const calculate = (a, b, op) => {
      switch (op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/': return b !== 0 ? a / b : 'Error';
        default: return b;
      }
    };

    const buttons = [
      'C', 'CE', '←', '/',
      '7', '8', '9', '*',
      '4', '5', '6', '-',
      '1', '2', '3', '+',
      '±', '0', '.', '=',
    ];

    let winId;
    winId = createWindow({
      title: 'Calculator',
      icon: '🔢',
      width: 210, height: 240,
      resizable: false,
      maximizable: false,
      content: `
        <div class="calc-display">0</div>
        <div class="calc-buttons">
          ${buttons.map(b => `<div class="calc-btn${'+-*/='.includes(b) ? ' op' : ''}" data-val="${b}">${b}</div>`).join('')}
        </div>
      `,
      sunken: false,
      oncreate(id) {
        const win = getWindow(id);
        if (!win) return;
        const winId = id;
        qsa('.calc-btn', win.el).forEach(btn => {
          on(btn, 'click', () => pressBtn(btn.dataset.val));
        });
        // Keyboard support
        on(document, 'keydown', function handler(e) {
          if (!getWindow(winId)) { off(document, 'keydown', handler); return; }
          const key = e.key;
          if ('0123456789'.includes(key)) pressBtn(key);
          else if (key === '.') pressBtn('.');
          else if (key === '+') pressBtn('+');
          else if (key === '-') pressBtn('-');
          else if (key === '*') pressBtn('*');
          else if (key === '/') pressBtn('/');
          else if (key === 'Enter' || key === '=') pressBtn('=');
          else if (key === 'Escape') pressBtn('C');
          else if (key === 'Backspace') pressBtn('←');
        });
      },
    });
  }

  // ---- MY COMPUTER ----
  function openMyComputer() {
    const contents = [
      { name: '3½ Floppy (A:)', icon: '💾', type: 'drive' },
      { name: 'Local Disk (C:)', icon: '💿', type: 'drive' },
      { name: 'Local Disk (D:)', icon: '💿', type: 'drive' },
      { name: 'CD-ROM (E:)', icon: '💿', type: 'drive' },
      { name: 'Control Panel', icon: '⚙️', type: 'special' },
      { name: 'Printers', icon: '🖨️', type: 'special' },
    ];

    const contentHTML = `
      <div class="mycomputer-view">
        ${contents.map(item => `
          <div class="mc-item">
            <span class="mc-icon">${item.icon}</span>
            <span>${item.name}</span>
          </div>
        `).join('')}
      </div>
    `;

    const menus = [
      { label: 'File', items: [
        { label: 'Open', action: () => {} },
        { label: 'Explore', action: () => {} },
        { type: 'divider' },
        { label: 'Close', action: () => { closeWindow(winId); } },
      ]},
      { label: 'View', items: [
        { label: 'Large Icons', checked: true, action: () => {} },
        { label: 'Small Icons', action: () => {} },
        { label: 'List', action: () => {} },
        { label: 'Details', action: () => {} },
        { type: 'divider' },
        { label: 'Arrange Icons', disabled: true },
        { label: 'Line up Icons', action: () => {} },
        { type: 'divider' },
        { label: 'Options...', action: () => {} },
      ]},
      { label: 'Help', items: [
        { label: 'About Windows', action: showAbout },
      ]},
    ];

    let winId;
    winId = createWindow({
      title: 'My Computer',
      icon: '💻',
      width: 380, height: 340,
      menus,
      content: contentHTML,
      sunken: false,
      oncreate(id) {
        const win = getWindow(id);
        if (!win) return;
        qsa('.mc-item', win.el).forEach(item => {
          on(item, 'click', () => {
            qsa('.mc-item', win.el).forEach(i => i.classList.remove('active'));
            item.classList.add('active');
          });
          on(item, 'dblclick', () => {
            const name = item.querySelector('span:last-child').textContent;
            showDialog(name, `<div style="padding:12px;text-align:center;font-size:40px;">💿</div><div style="text-align:center;">${name}<br><span style="font-size:11px;color:#666;">Ready</span></div>`);
          });
        });
      },
    });
  }

  // ---- MINESWEEPER ----
  function openMinesweeper() {
    const ROWS = 9, COLS = 9, MINES = 10;
    let board = [];
    let revealed = [];
    let flagged = [];
    let gameOver = false;
    let firstClick = true;
    let mineCount = MINES;
    let timer = 0;
    let timerInterval = null;

    const initBoard = () => {
      board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
      revealed = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      flagged = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      gameOver = false;
      firstClick = true;
      mineCount = MINES;
      timer = 0;
      if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    };

    const placeMines = (safeR, safeC) => {
      let placed = 0;
      while (placed < MINES) {
        const r = Math.floor(Math.random() * ROWS);
        const c = Math.floor(Math.random() * COLS);
        if (board[r][c] === -1) continue;
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
        board[r][c] = -1;
        placed++;
      }
      // Calculate numbers
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (board[r][c] === -1) continue;
          let count = 0;
          for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === -1) count++;
            }
          board[r][c] = count;
        }
      }
    };

    const reveal = (r, c) => {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
      if (revealed[r][c] || flagged[r][c]) return;
      revealed[r][c] = true;
      if (board[r][c] === -1) {
        // Game over - mine hit
        gameOver = true;
        revealAll();
        return;
      }
      if (board[r][c] === 0) {
        for (let dr = -1; dr <= 1; dr++)
          for (let dc = -1; dc <= 1; dc++)
            reveal(r + dr, c + dc);
      }
      checkWin();
      render();
    };

    const revealAll = () => {
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          revealed[r][c] = true;
      render();
    };

    const checkWin = () => {
      const won = board.every((row, r) =>
        row.every((cell, c) =>
          cell === -1 ? flagged[r][c] : revealed[r][c]
        )
      );
      if (won) {
        gameOver = true;
        if (timerInterval) clearInterval(timerInterval);
        showDialog('Minesweeper', '<div style="text-align:center;font-size:40px;padding:12px;">🎉</div><div style="text-align:center;font-weight:bold;">You Win!</div>');
      }
      render();
    };

    const render = () => {
      const boardEl = qs(`#ms-${winId}-board`);
      if (!boardEl) return;
      boardEl.innerHTML = '';
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = document.createElement('div');
          cell.className = 'ms-cell';
          cell.dataset.r = r;
          cell.dataset.c = c;

          if (revealed[r][c]) {
            cell.classList.add('revealed');
            if (board[r][c] === -1) {
              cell.classList.add('mine');
              // Check if this was the clicked mine
            } else if (board[r][c] > 0) {
              cell.classList.add('n' + board[r][c]);
              cell.textContent = board[r][c];
            }
          } else if (flagged[r][c]) {
            cell.classList.add('flagged');
          }

          boardEl.appendChild(cell);
        }
      }

      // Update counters
      const mineDisplay = qs(`#ms-${winId}-mines`);
      if (mineDisplay) mineDisplay.textContent = String(mineCount).padStart(3, '0');
      const timerDisplay = qs(`#ms-${winId}-timer`);
      if (timerDisplay) timerDisplay.textContent = String(timer).padStart(3, '0');
    };

    initBoard();

    let winId;
    winId = createWindow({
      title: 'Minesweeper',
      icon: '💣',
      width: 180, height: 240,
      resizable: false,
      maximizable: false,
      sunken: false,
      content: `
        <div style="padding:4px;">
          <div class="minesweeper-header">
            <div class="ms-counter" id="ms-${0}-mines">010</div>
            <div class="ms-face" id="ms-${0}-face">🙂</div>
            <div class="ms-counter" id="ms-${0}-timer">000</div>
          </div>
          <div class="ms-board" id="ms-${0}-board"></div>
        </div>
      `,
      oncreate(id) {
        const winId = id;
        const content = qs(`#win-${winId} .window-content`);
        // Fix IDs in the content
        const minesEl = content.querySelector('.ms-counter:first-child');
        const faceEl = content.querySelector('.ms-face');
        const timerEl = content.querySelector('.ms-counter:last-child');
        const boardEl = content.querySelector('.ms-board');
        minesEl.id = `ms-${winId}-mines`;
        faceEl.id = `ms-${winId}-face`;
        timerEl.id = `ms-${winId}-timer`;
        boardEl.id = `ms-${winId}-board`;

        // Reset button
        on(faceEl, 'click', () => {
          initBoard();
          render();
          faceEl.textContent = '🙂';
        });

        // Board events
        on(boardEl, 'mousedown', (e) => {
          const cell = e.target.closest('.ms-cell');
          if (!cell || gameOver) return;
          const r = parseInt(cell.dataset.r);
          const c = parseInt(cell.dataset.c);

          if (e.button === 0) {
            // Left click
            if (flagged[r][c]) return;
            if (firstClick) {
              placeMines(r, c);
              firstClick = false;
              timerInterval = setInterval(() => {
                timer++;
                const td = qs(`#ms-${winId}-timer`);
                if (td) td.textContent = String(timer).padStart(3, '0');
              }, 1000);
            }
            reveal(r, c);
            if (gameOver) {
              faceEl.textContent = '😵';
              if (timerInterval) clearInterval(timerInterval);
            }
            render();
          }
        });

        on(boardEl, 'contextmenu', (e) => {
          prevent(e);
          const cell = e.target.closest('.ms-cell');
          if (!cell || gameOver) return;
          const r = parseInt(cell.dataset.r);
          const c = parseInt(cell.dataset.c);
          if (revealed[r][c]) return;
          flagged[r][c] = !flagged[r][c];
          mineCount += flagged[r][c] ? -1 : 1;
          render();
          checkWin();
        });

        render();
      },
    });
  }

  // ---- INTERNET EXPLORER (BROWSER) ----
  function openBrowser() {
    let currentUrl = 'https://google.com';
    let history = [];
    let historyIdx = -1;

    const menus = [
      { label: 'File', items: [
        { label: 'Open...', shortcut: 'Ctrl+O', action: () => {
          const url = prompt('Enter URL:', currentUrl);
          if (url) navigateTo(url);
        }},
        { type: 'divider' },
        { label: 'Close', action: () => { closeWindow(winId); } },
      ]},
      { label: 'View', items: [
        { label: 'Stop', shortcut: 'Esc', action: () => stopLoad() },
        { label: 'Refresh', shortcut: 'F5', action: () => navigateTo(currentUrl) },
        { type: 'divider' },
        { label: 'Full Screen', action: () => maximizeWindow(winId) },
      ]},
      { label: 'Favorites', items: [
        { label: 'Google', action: () => navigateTo('https://google.com') },
        { label: 'GitHub', action: () => navigateTo('https://github.com') },
        { label: 'Wikipedia', action: () => navigateTo('https://wikipedia.org') },
      ]},
      { label: 'Help', items: [
        { label: 'About Internet Explorer', action: showAbout },
      ]},
    ];

    function navigateTo(url) {
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
      }
      currentUrl = url;
      const iframe = qs(`#ie-${winId}-iframe`);
      const addr = qs(`#ie-${winId}-addr`);
      if (addr) addr.value = url;
      if (iframe) {
        iframe.src = url;
        const status = qs(`#ie-${winId}-status`);
        if (status) status.textContent = 'Opening page...';
      }
      // Add to history (truncate forward history first)
      history = history.slice(0, historyIdx + 1);
      history.push(url);
      historyIdx = history.length - 1;
      updateNavButtons();
    }

    function stopLoad() {
      const iframe = qs(`#ie-${winId}-iframe`);
      if (iframe) iframe.src = iframe.src; // Stop loading
      const status = qs(`#ie-${winId}-status`);
      if (status) status.textContent = 'Done';
    }

    function goBack() {
      if (historyIdx > 0) {
        historyIdx--;
        const url = history[historyIdx];
        currentUrl = url;
        const iframe = qs(`#ie-${winId}-iframe`);
        const addr = qs(`#ie-${winId}-addr`);
        if (addr) addr.value = url;
        if (iframe) iframe.src = url;
        updateNavButtons();
      }
    }

    function goForward() {
      if (historyIdx < history.length - 1) {
        historyIdx++;
        const url = history[historyIdx];
        currentUrl = url;
        const iframe = qs(`#ie-${winId}-iframe`);
        const addr = qs(`#ie-${winId}-addr`);
        if (addr) addr.value = url;
        if (iframe) iframe.src = url;
        updateNavButtons();
      }
    }

    function updateNavButtons() {
      const back = qs(`#ie-${winId}-back`);
      const fwd = qs(`#ie-${winId}-fwd`);
      if (back) back.style.opacity = historyIdx > 0 ? '1' : '0.4';
      if (fwd) fwd.style.opacity = historyIdx < history.length - 1 ? '1' : '0.4';
    }

    const toolbarHTML = `
      <div style="display:flex;align-items:center;gap:2px;padding:2px 4px;background:var(--bg-window);border-bottom:1px solid var(--border-shadow);">
        <button class="ie-btn" id="ie-${0}-back" data-action="back" title="Back" style="font-size:14px;padding:1px 6px;">←</button>
        <button class="ie-btn" id="ie-${0}-fwd" data-action="forward" title="Forward" style="font-size:14px;padding:1px 6px;">→</button>
        <button class="ie-btn" data-action="stop" title="Stop" style="font-size:12px;padding:1px 6px;">✕</button>
        <button class="ie-btn" data-action="refresh" title="Refresh" style="font-size:14px;padding:1px 6px;">↻</button>
        <button class="ie-btn" data-action="home" title="Home" style="font-size:14px;padding:1px 6px;">🏠</button>
        <span style="margin:0 4px;font-size:11px;white-space:nowrap;">Address:</span>
        <input type="text" id="ie-${0}-addr" value="https://google.com"
          style="flex:1;font-family:'Courier New',monospace;font-size:11px;border:2px solid;border-color:var(--border-darkshadow) var(--border-raise) var(--border-raise) var(--border-darkshadow);padding:1px 3px;outline:none;">
      </div>
    `;

    let winId;
    winId = createWindow({
      title: 'Internet Explorer',
      icon: '🌐',
      width: 800, height: 520,
      menus,
      content: toolbarHTML + `<iframe id="ie-${0}-iframe" src="about:blank"
        style="width:100%;flex:1;border:none;background:#FFFFFF;"></iframe>`,
      sunken: false,
      statusbar: '<span id="ie-' + 0 + '-status">Done</span>',
      oncreate(id) {
        const win = getWindow(id);
        if (!win) return;
        const winId = id;

        // Fix IDs
        const addr = qs('.window-content input', win.el);
        const iframe = qs('.window-content iframe', win.el);
        const back = qs('.ie-btn[data-action="back"]', win.el);
        const fwd = qs('.ie-btn[data-action="forward"]', win.el);
        const stop = qs('.ie-btn[data-action="stop"]', win.el);
        const refresh = qs('.ie-btn[data-action="refresh"]', win.el);
        const home = qs('.ie-btn[data-action="home"]', win.el);
        const status = qs('.window-statusbar span', win.el);

        if (addr) addr.id = `ie-${winId}-addr`;
        if (iframe) iframe.id = `ie-${winId}-iframe`;
        if (back) back.id = `ie-${winId}-back`;
        if (fwd) fwd.id = `ie-${winId}-fwd`;
        if (status) status.id = `ie-${winId}-status`;

        // Navigate on Enter in address bar
        if (addr) {
          on(addr, 'keydown', (e) => {
            if (e.key === 'Enter') {
              navigateTo(addr.value);
            }
          });
        }

        // Toolbar buttons
        if (back) on(back, 'click', goBack);
        if (fwd) on(fwd, 'click', goForward);
        if (stop) on(stop, 'click', stopLoad);
        if (refresh) on(refresh, 'click', () => navigateTo(currentUrl));
        if (home) on(home, 'click', () => navigateTo('https://google.com'));

        // Iframe load events
        if (iframe) {
          on(iframe, 'load', () => {
            if (status) status.textContent = 'Done';
            updateNavButtons();
          });
          on(iframe, 'error', () => {
            if (status) status.textContent = 'Error loading page';
          });
        }

        // Navigate to home on first load
        // Use a small delay to ensure iframe is ready
        setTimeout(() => {
          navigateTo('https://google.com');
        }, 100);
      },
    });
  }

  // ===================== INIT =====================
  on(document, 'DOMContentLoaded', boot);

})();

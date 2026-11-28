// options.js - 設定画面の読み書き

const DEFAULT_SETTINGS = {
  pattern: '{username}_{tweetId}_{index}',
  saveDir: 'X-Images',
  askBeforeSave: false,
  showOverlay: true,
  preferFormat: 'orig',
  skipSavedImages: false,
  hideSavedPosts: false,
};

const form = document.getElementById('settings-form');
const savedMsg = document.getElementById('saved-msg');

// 設定をフォームに反映する
async function loadSettings() {
  const settings = await chrome.storage.sync.get({ ...DEFAULT_SETTINGS, language: DEFAULT_LANG });

  document.getElementById('pattern').value = settings.pattern;
  document.getElementById('saveDir').value = settings.saveDir;
  document.getElementById('preferFormat').value = settings.preferFormat;
  document.getElementById('showOverlay').checked = settings.showOverlay;
  document.getElementById('askBeforeSave').checked = settings.askBeforeSave;
  document.getElementById('skipSavedImages').checked = settings.skipSavedImages;
  document.getElementById('hideSavedPosts').checked = settings.hideSavedPosts;
  document.getElementById('language').value = SUPPORTED_LANGS.includes(settings.language)
    ? settings.language
    : DEFAULT_LANG;
}

// フォームの値を保存する
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const settings = {
    pattern: document.getElementById('pattern').value.trim() || DEFAULT_SETTINGS.pattern,
    saveDir: document.getElementById('saveDir').value.trim() || DEFAULT_SETTINGS.saveDir,
    preferFormat: document.getElementById('preferFormat').value,
    showOverlay: document.getElementById('showOverlay').checked,
    askBeforeSave: document.getElementById('askBeforeSave').checked,
    skipSavedImages: document.getElementById('skipSavedImages').checked,
    hideSavedPosts: document.getElementById('hideSavedPosts').checked,
    language: document.getElementById('language').value,
  };

  await chrome.storage.sync.set(settings);

  // アクティブなタブの content_script に設定更新を通知
  const tabs = await chrome.tabs.query({ url: ['https://x.com/*', 'https://twitter.com/*'] });
  for (const tab of tabs) {
    chrome.tabs.sendMessage(tab.id, { type: 'SETTINGS_UPDATED' }).catch(() => {});
  }

  // 保存完了メッセージを表示
  savedMsg.hidden = false;
  setTimeout(() => { savedMsg.hidden = true; }, 2000);
});

// 言語セレクタ変更時に即時リロードして反映
document.getElementById('language').addEventListener('change', async (e) => {
  await chrome.storage.sync.set({ language: e.target.value });
  location.reload();
});

// トークンクリックでカーソル位置に挿入する
document.querySelectorAll('.token').forEach((token) => {
  token.addEventListener('click', () => {
    const input = document.getElementById('pattern');
    const val = token.dataset.token;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    input.value = input.value.slice(0, start) + val + input.value.slice(end);
    input.selectionStart = input.selectionEnd = start + val.length;
    input.focus();
  });
});

// ショートカットで切り替えたとき、開いている設定画面のチェックも合わせる
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes.hideSavedPosts) return;
  document.getElementById('hideSavedPosts').checked = Boolean(changes.hideSavedPosts.newValue);
});

// 拡張のコマンドは割り当て中のキーを表示する (chrome://extensions/shortcuts で変更できるため)
async function renderCommandShortcuts() {
  const commands = await chrome.commands.getAll();
  document.querySelectorAll('[data-command]').forEach((cell) => {
    const shortcut = commands.find((command) => command.name === cell.dataset.command)?.shortcut;
    cell.replaceChildren();
    if (!shortcut) {
      cell.textContent = t('shortcutNotSet');
      return;
    }
    // Windows は "Alt+Shift+H"、Mac は "⌥⇧H" の形で返る
    const keys = shortcut.includes('+') ? shortcut.split('+') : [...shortcut];
    keys.forEach((key, idx) => {
      if (idx > 0) cell.append(' + ');
      const kbd = document.createElement('kbd');
      kbd.textContent = key;
      cell.append(kbd);
    });
  });
}

// i18n 初期化後に描画・設定ロード
(async () => {
  await i18nInit();
  applyI18n();
  await loadSettings();
  await renderCommandShortcuts();
})();

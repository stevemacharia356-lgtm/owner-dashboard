(function () {
  'use strict';

  const DISMISS_KEY = 'ke_owner_install_dismissed_at';
  const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

  let deferredPrompt = null;
  let wasOffline = !navigator.onLine;

  function isStandalone() {
    try {
      return (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
      );
    } catch (e) {
      return false;
    }
  }

  function isIosDevice() {
    const ua = navigator.userAgent || '';
    return /iphone|ipad|ipod/i.test(ua) && !window.MSStream;
  }

  function isDismissedRecently() {
    try {
      const ts = Number(localStorage.getItem(DISMISS_KEY) || 0);
      return ts > 0 && Date.now() - ts < DISMISS_TTL_MS;
    } catch (e) {
      return false;
    }
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
        console.warn('SW registration failed:', err && err.message ? err.message : err);
      });
    });
  }

  function injectStyles() {
    if (document.getElementById('keOwnerPwaStyles')) return;
    const style = document.createElement('style');
    style.id = 'keOwnerPwaStyles';
    style.textContent = `
      .ke-offline-banner {
        display: none;
        position: sticky;
        top: 0;
        z-index: 9999;
        background: #fffbeb;
        color: #92400e;
        border-bottom: 1px solid #fcd34d;
        padding: 9px 14px;
        font-size: 13px;
        font-weight: 600;
        line-height: 1.4;
        text-align: center;
        box-shadow: 0 2px 6px rgba(146, 64, 14, 0.08);
      }
      .ke-offline-banner.visible { display: block; }

      .ke-online-toast {
        display: none;
        position: fixed;
        bottom: 18px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 10010;
        background: #166534;
        color: #ffffff;
        padding: 9px 16px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 700;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.2);
        white-space: nowrap;
      }
      .ke-online-toast.visible { display: block; }

      .ke-install-wrap {
        max-width: 1120px;
        width: 100%;
        margin: 12px auto 0;
        padding: 0 16px;
      }
      .ke-install-card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        background: linear-gradient(135deg, #ea580c 0%, #c2410c 100%);
        color: #ffffff;
        border: 1px solid #9a3412;
        border-radius: 14px;
        padding: 12px 15px;
        box-shadow: 0 6px 18px rgba(234, 88, 12, 0.22);
      }
      .ke-install-left {
        display: flex;
        align-items: center;
        gap: 11px;
        flex: 1 1 220px;
        min-width: 0;
      }
      .ke-install-icon {
        width: 42px;
        height: 42px;
        border-radius: 10px;
        flex-shrink: 0;
        background: #ffffff;
        border: 2px solid rgba(255,255,255,0.45);
      }
      .ke-install-title {
        font-size: 14.5px;
        font-weight: 800;
        line-height: 1.25;
        color: #ffffff;
      }
      .ke-install-sub {
        font-size: 12px;
        color: #ffedd5;
        line-height: 1.35;
        margin-top: 2px;
      }
      .ke-install-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .ke-install-btn {
        background: #0f172a;
        color: #ffffff;
        border: none;
        border-radius: 9px;
        padding: 9px 15px;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.3);
      }
      .ke-install-btn:hover { background: #1e293b; }
      .ke-install-close {
        background: rgba(255, 255, 255, 0.18);
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.32);
        border-radius: 8px;
        width: 32px;
        height: 32px;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        line-height: 1;
      }
      .ke-install-guide {
        display: none;
        width: 100%;
        background: rgba(15, 23, 42, 0.25);
        border: 1px solid rgba(255, 255, 255, 0.35);
        border-radius: 10px;
        padding: 10px 12px;
        font-size: 12.5px;
        color: #ffffff;
        line-height: 1.45;
      }
      .ke-install-guide.show { display: block; }
      .ke-install-guide strong { color: #fef08a; }

      [data-ke-offline-paused="1"] {
        opacity: 0.55 !important;
        cursor: not-allowed !important;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureConnectionElements() {
    let banner = document.getElementById('keOfflineBanner');
    if (!banner && document.body) {
      banner = document.createElement('div');
      banner.id = 'keOfflineBanner';
      banner.className = 'ke-offline-banner';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-live', 'polite');
      banner.textContent = 'You are offline — showing saved info. Turn on mobile data or Wi-Fi to load latest updates or send orders.';
      document.body.insertBefore(banner, document.body.firstChild);
    }

    let toast = document.getElementById('keOnlineToast');
    if (!toast && document.body) {
      toast = document.createElement('div');
      toast.id = 'keOnlineToast';
      toast.className = 'ke-online-toast';
      toast.setAttribute('role', 'status');
      toast.textContent = 'Back online — refreshing latest updates...';
      document.body.appendChild(toast);
    }
    return { banner, toast };
  }

  function renderInstallPrompt() {
    if (isStandalone() || isDismissedRecently()) return;
    if (document.getElementById('keOwnerInstallWrap')) return;
    if (!document.body) return;

    const header = document.querySelector('header');
    const wrap = document.createElement('div');
    wrap.id = 'keOwnerInstallWrap';
    wrap.className = 'ke-install-wrap';

    const ios = isIosDevice();
    wrap.innerHTML = `
      <div class="ke-install-card" role="region" aria-label="Install KE Owner App">
        <div class="ke-install-left">
          <img src="/icons/icon-192.png" alt="KE Owner" class="ke-install-icon" width="42" height="42" />
          <div>
            <div class="ke-install-title">📲 Install KE Owner App (&lt; 1 MB)</div>
            <div class="ke-install-sub">${
              ios
                ? 'Save to your iPhone home screen to manage your shop &amp; orders in 1 tap.'
                : 'Put your shop manager on your phone — fast, tiny (&lt; 1 MB), works on weak data.'
            }</div>
          </div>
        </div>
        <div class="ke-install-actions">
          <button type="button" id="keOwnerInstallBtn" class="ke-install-btn">${
            ios ? 'How to Install' : 'Install App (< 1 MB)'
          }</button>
          <button type="button" id="keOwnerInstallClose" class="ke-install-close" aria-label="Hide install banner">&times;</button>
        </div>
        <div id="keOwnerInstallGuide" class="ke-install-guide"></div>
      </div>
    `;

    if (header && header.parentNode) {
      header.parentNode.insertBefore(wrap, header.nextSibling);
    } else {
      document.body.insertBefore(wrap, document.body.firstChild);
    }

    const btn = document.getElementById('keOwnerInstallBtn');
    const closeBtn = document.getElementById('keOwnerInstallClose');
    const guide = document.getElementById('keOwnerInstallGuide');

    btn.addEventListener('click', async () => {
      if (deferredPrompt) {
        try {
          deferredPrompt.prompt();
          const choice = await deferredPrompt.userChoice;
          if (choice && choice.outcome === 'accepted') {
            wrap.remove();
          }
          deferredPrompt = null;
          return;
        } catch (e) {
          // Fall through to manual guide
        }
      }

      if (ios) {
        guide.innerHTML = '<strong>On iPhone / iPad Safari:</strong> 1. Tap the <strong>Share (↑)</strong> icon at the bottom of Safari &rarr; 2. Scroll and tap <strong>Add to Home Screen</strong> &rarr; 3. Tap <strong>Add</strong>.';
      } else {
        guide.innerHTML = '<strong>Quick Install:</strong> Tap your browser menu (<strong>⋮</strong> in Chrome) &rarr; tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.';
      }
      guide.classList.toggle('show');
    });

    closeBtn.addEventListener('click', () => {
      try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
      wrap.remove();
    });
  }

  function isLiveSubmitButton(btn) {
    if (!btn || btn.tagName !== 'BUTTON') return false;
    if (btn.hasAttribute('data-offline-pause')) return true;
    if (btn.type === 'submit') return true;
    const onclickAttr = (btn.getAttribute('onclick') || '').toLowerCase();
    const id = (btn.id || '').toLowerCase();
    if (
      onclickAttr.includes('save') ||
      onclickAttr.includes('submit') ||
      onclickAttr.includes('respond') ||
      onclickAttr.includes('toggle') ||
      onclickAttr.includes('upload') ||
      onclickAttr.includes('delete') ||
      onclickAttr.includes('import') ||
      onclickAttr.includes('confirm') ||
      onclickAttr.includes('decline') ||
      onclickAttr.includes('pay') ||
      onclickAttr.includes('topup') ||
      onclickAttr.includes('markall')
    ) {
      return true;
    }
    return (
      id.includes('submit') ||
      id.includes('save') ||
      id.includes('upload') ||
      id.includes('aiextract') ||
      id.includes('aibuild') ||
      id.includes('importbtn') ||
      id.includes('magicbtn')
    );
  }

  function setOfflineButtons(offline) {
    document.querySelectorAll('button').forEach((btn) => {
      if (offline) {
        if (!btn.disabled && isLiveSubmitButton(btn)) {
          btn.disabled = true;
          btn.setAttribute('data-ke-offline-paused', '1');
          btn.setAttribute('data-ke-orig-title', btn.title || '');
          btn.title = 'Paused while offline — turn on mobile data or Wi-Fi to continue.';
        }
      } else if (btn.getAttribute('data-ke-offline-paused') === '1') {
        btn.disabled = false;
        btn.removeAttribute('data-ke-offline-paused');
        btn.title = btn.getAttribute('data-ke-orig-title') || '';
        btn.removeAttribute('data-ke-orig-title');
      }
    });
  }

  function syncConnectionUI() {
    injectStyles();
    const { banner, toast } = ensureConnectionElements();
    const offline = !navigator.onLine;

    if (banner) banner.classList.toggle('visible', offline);
    if (document.body) document.body.classList.toggle('ke-is-offline', offline);
    setOfflineButtons(offline);

    if (offline) {
      wasOffline = true;
    } else if (wasOffline) {
      wasOffline = false;
      if (toast) {
        toast.classList.add('visible');
        setTimeout(() => toast.classList.remove('visible'), 2500);
      }
      window.dispatchEvent(new CustomEvent('ke-back-online'));
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    injectStyles();
    renderInstallPrompt();
    const btn = document.getElementById('keOwnerInstallBtn');
    if (btn) btn.textContent = 'Install App (< 1 MB)';
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    const wrap = document.getElementById('keOwnerInstallWrap');
    if (wrap) wrap.remove();
  });

  registerServiceWorker();

  document.addEventListener('DOMContentLoaded', () => {
    syncConnectionUI();
    renderInstallPrompt();
    if (typeof MutationObserver !== 'undefined' && document.body) {
      const obs = new MutationObserver(() => {
        if (!navigator.onLine) setOfflineButtons(true);
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  });
  window.addEventListener('online', syncConnectionUI);
  window.addEventListener('offline', syncConnectionUI);
})();
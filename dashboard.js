'use strict';

const firebaseConfig = {
  apiKey: 'AIzaSyAhCSuSWNX3cgBf8RCzpXr8zvf6IGrJIho',
  authDomain: 'directory-engine-7a41f.firebaseapp.com',
  projectId: 'directory-engine-7a41f',
  storageBucket: 'directory-engine-7a41f.firebasestorage.app',
  messagingSenderId: '411515509449',
  appId: '1:411515509449:web:d148091695d5830b760b18'
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const functions = firebase.functions();

let currentUser = null;
let cachedListings = [];
let cachedClaims = [];
let cachedSubmissions = [];
let cachedBookings = [];
let cachedWallet = { balanceKES: 0, smsPriceKES: 1.0, smsSentThisMonth: 0 };
let cachedTransactions = [];
let cachedTopUps = [];
let cachedOwnerNotifications = [];
let ownerNotifUnreadCount = 0;
let ownerNotifPollTimer = null;

let activeBizKey = '';
let currentOwnerTab = 'today';
let ordersSubTab = 'inbox';
let bookingFilter = 'all';
let selectedPayListing = null;
let pendingBookingActionContext = null;
let paidDoneBooking = null;

let ownerAnalyticsDays = 30;
let cachedOwnerAnalytics = null;
let analyticsExpanded = false;
let activeSharePayload = null;

let activeMonthKey = getEatToday().slice(0, 7);
let cachedCashbook = null;
let cachedRegulars = null;
let cachedMktItems = [];
let mktItemsLoadedForKey = '';
let mktItemsLoading = false;
let moneySubTab = 'all';
let valueReportMonthKey = getEatToday().slice(0, 7);
const valueReportCache = {};

function getEatToday() {
  return new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 10);
}

function escapeHtml(str) {
  return String(str === null || str === undefined ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function safeOwnerHref(raw) {
  const s = String(raw || '').trim();
  if (!s || /^(javascript|data|vbscript):/i.test(s)) return '#';
  return s;
}

function fmtKES(n) {
  const val = Number(n || 0);
  return 'KES ' + Math.round(val).toLocaleString('en-KE');
}

function monthLabel(mk) {
  const [y, m] = String(mk || getEatToday().slice(0, 7)).split('-').map(Number);
  if (!y || !m) return mk;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-KE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function shiftMonth(mk, delta) {
  const [y, m] = String(mk || getEatToday().slice(0, 7)).split('-').map(Number);
  const d = new Date(Date.UTC(y, (m - 1) + delta, 1));
  return d.toISOString().slice(0, 7);
}

function copyTextSafe(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text);
  }
  return new Promise((resolve, reject) => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) resolve(); else reject(new Error('Copy failed'));
    } catch (err) { reject(err); }
  });
}

function bizKeyOf(l) {
  return l ? `${l.directoryId}::${l.id || l.slug}` : '';
}

function getActiveBiz() {
  if (!cachedListings.length) return null;
  return cachedListings.find(l => bizKeyOf(l) === activeBizKey) || cachedListings[0];
}

function selectActiveBusiness(key) {
  activeBizKey = key;
  mktItemsLoadedForKey = '';
  renderTodayTab();
  renderMarketplaceTab(true);
}

function renderBizSwitcher() {
  const bar = document.getElementById('bizSwitcherBar');
  const sel = document.getElementById('bizSwitcherSelect');
  if (!bar || !sel) return;
  if (cachedListings.length <= 1) {
    bar.style.display = 'none';
    if (cachedListings[0]) activeBizKey = bizKeyOf(cachedListings[0]);
    return;
  }
  if (!cachedListings.some(l => bizKeyOf(l) === activeBizKey)) {
    activeBizKey = bizKeyOf(cachedListings[0]);
  }
  bar.style.display = 'flex';
  sel.innerHTML = cachedListings.map(l => {
    const k = bizKeyOf(l);
    return `<option value="${escapeHtml(k)}" ${k === activeBizKey ? 'selected' : ''}>${escapeHtml(l.name || 'My Shop')}</option>`;
  }).join('');
}

function getListingStanding(listing) {
  const nowMs = Date.now();
  const rawLock = listing.actionsLocked;
  if (rawLock === true) return { isLocked: true, mode: 'locked', label: '🔒 Locked — Subscription paused' };
  if (rawLock === false) {
    if (listing.actionsUnlockedUntil) {
      const unlockMs = new Date(listing.actionsUnlockedUntil).getTime();
      const dateStr = new Date(listing.actionsUnlockedUntil).toLocaleDateString('en-KE');
      if (Number.isFinite(unlockMs) && nowMs > unlockMs) {
        return { isLocked: true, mode: 'locked', label: `🔒 Locked — Plan expired (${dateStr})` };
      }
      return { isLocked: false, mode: 'paid', label: `✅ Active until ${dateStr}` };
    }
    return { isLocked: false, mode: 'paid', label: '✅ Active & Verified' };
  }
  if (listing.trialEndsAt) {
    const trialMs = new Date(listing.trialEndsAt).getTime();
    if (Number.isFinite(trialMs)) {
      const diffMs = trialMs - nowMs;
      if (diffMs <= 0) return { isLocked: true, mode: 'locked', label: '🔒 Locked — 45-day trial ended' };
      const daysLeft = Math.max(1, Math.ceil(diffMs / 86400000));
      return { isLocked: false, mode: 'trial', daysLeft, label: `⏳ 45-Day Trial · ${daysLeft}d left` };
    }
  }
  return { isLocked: false, mode: 'paid', label: '✅ Verified Owner' };
}

function computeSetupProgress(listing) {
  const eff = listing.draft ? { ...listing, ...listing.draft } : listing;
  const hasContacts = Boolean((eff.phone || eff.whatsapp) && (eff.hours || eff.openingHours));
  const sumText = eff.summary || eff.description || eff.tagline || '';
  const hasStory = Boolean(String(sumText).trim().length > 10 || (eff.ownerStory && eff.ownerStory.trim().length > 10));
  const hasPhotos = Boolean(listing.thumbnail || listing.heroImage || (Array.isArray(eff.gallery) && eff.gallery.some(g => Array.isArray(g.photos) && g.photos.length > 0)));
  const hasShop = Boolean(listing.bookingsEnabled && Array.isArray(listing.bookingItems) && listing.bookingItems.length > 0);
  const lid = listing.id || listing.slug;
  const editBase = `edit-listing.html?dir=${encodeURIComponent(listing.directoryId)}&id=${encodeURIComponent(lid)}`;
  const steps = [
    { key: 'contacts', label: 'Contacts & Hours', done: hasContacts, url: `${editBase}&step=1` },
    { key: 'story', label: 'Story & Summary', done: hasStory, url: `${editBase}&step=2` },
    { key: 'photos', label: 'Photos & Cover', done: hasPhotos, url: `${editBase}&step=4` },
    { key: 'shop', label: 'Shop & Prices', done: hasShop, url: `booking-setup.html?dir=${encodeURIComponent(listing.directoryId)}&id=${encodeURIComponent(lid)}` }
  ];
  const doneCount = steps.filter(s => s.done).length;
  return { steps, doneCount, total: steps.length, pct: Math.round((doneCount / steps.length) * 100), next: steps.find(s => !s.done) || null };
}

auth.onAuthStateChanged(user => {
  if (!user) { window.location.href = 'index.html'; return; }
  currentUser = user;
  const emailEl = document.getElementById('userEmail');
  if (emailEl) emailEl.textContent = user.email;
  loadAllOwnerData(user.uid);
  if (!ownerNotifPollTimer) {
    ownerNotifPollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && currentUser) loadOwnerNotifications();
    }, 60000);
  }
});

async function loadAllOwnerData(uid) {
  try {
    await Promise.all([
      loadMyListings(uid),
      loadMyClaims(uid),
      loadMySubmissions(uid),
      loadWalletAndStatement(uid),
      loadOwnerBookings(uid),
      loadOwnerNotifications()
    ]);
    renderBizSwitcher();
    renderTopStatusBanner();
    renderPendingClaims();
    renderTodayTab();
    renderBusinessTab();
    renderAccountBilling();
    document.getElementById('loading').style.display = 'none';
    document.getElementById('dashboardContent').style.display = 'block';

    const rawTab = (new URLSearchParams(window.location.search).get('tab') || window.location.hash.replace('#', '')).toLowerCase();
    const tabMap = { listings: 'business', analytics: 'today', bookings: 'orders', orders: 'orders', today: 'today', business: 'business', marketplace: 'marketplace', shop: 'marketplace', money: 'money' };
    if (rawTab === 'wallet') {
      openAccountModal();
    } else if (tabMap[rawTab]) {
      switchOwnerTab(tabMap[rawTab]);
    }

    loadOwnerAnalytics(ownerAnalyticsDays, true);
    loadCashbookSummary(activeMonthKey, true);
  } catch (err) {
    console.error('Dashboard load error:', err);
    document.getElementById('loading').textContent = 'Could not load your shop. Please refresh.';
  }
}

async function refreshOrdersMoneyAndAlerts() {
  if (!currentUser) return;
  await Promise.all([
    loadOwnerBookings(currentUser.uid),
    loadWalletAndStatement(currentUser.uid),
    loadOwnerNotifications(),
    loadCashbookSummary(activeMonthKey, true)
  ]);
  renderTodayTab();
}

function switchOwnerTab(tab) {
  currentOwnerTab = tab;
  const map = { today: 'tabToday', business: 'tabBusiness', marketplace: 'tabMarketplace', orders: 'tabOrders', money: 'tabMoney' };
  Object.keys(map).forEach(k => {
    const el = document.getElementById(map[k]);
    if (el) el.style.display = k === tab ? 'block' : 'none';
  });
  document.querySelectorAll('.bnav-btn, .dtab').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
  });
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (tab === 'marketplace') renderMarketplaceTab(false);
  if (tab === 'money') loadCashbookSummary(activeMonthKey, false);
  if (tab === 'orders' && ordersSubTab === 'regulars' && !cachedRegulars) loadRegularsList();
}

function switchOrdersSubTab(sub) {
  ordersSubTab = sub;
  document.getElementById('ordSubInbox').classList.toggle('active', sub === 'inbox');
  document.getElementById('ordSubRegulars').classList.toggle('active', sub === 'regulars');
  document.getElementById('ordersInboxPane').style.display = sub === 'inbox' ? 'block' : 'none';
  document.getElementById('ordersRegularsPane').style.display = sub === 'regulars' ? 'block' : 'none';
  if (sub === 'regulars') loadRegularsList();
}

function updateOrdersBadges() {
  const pending = cachedBookings.filter(b => b.status === 'pending').length;
  ['dOrdersBadge', 'mOrdersBadge'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = String(pending);
    el.style.display = pending > 0 ? 'inline-flex' : 'none';
  });
}

async function loadMyClaims(uid) {
  try {
    const snap = await db.collection('claims').where('ownerUid', '==', uid).get();
    cachedClaims = [];
    snap.forEach(d => cachedClaims.push({ id: d.id, ...d.data() }));
    cachedClaims.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  } catch (_) { cachedClaims = []; }
}

async function loadMySubmissions(uid) {
  try {
    const snap = await db.collection('listingSubmissions').where('ownerUid', '==', uid).get();
    cachedSubmissions = [];
    snap.forEach(d => cachedSubmissions.push({ id: d.id, ...d.data() }));
    cachedSubmissions.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  } catch (_) { cachedSubmissions = []; }
}

async function loadMyListings(uid) {
  const [dirsSnap, bizSnap] = await Promise.all([
    db.collection('directories').get(),
    db.collection('businesses').where('ownerUid', '==', uid).get()
  ]);
  const list = [];
  dirsSnap.forEach(doc => {
    const d = doc.data();
    (d.listings || []).forEach(l => {
      if (l.ownerUid === uid) {
        list.push({ isBusiness: false, directoryId: doc.id, directorySlug: d.directory || doc.id, directoryName: `${d.nicheDisplay || ''} in ${d.locationDisplay || ''}`.trim(), ...l });
      }
    });
  });
  bizSnap.forEach(doc => {
    const b = doc.data();
    const dirSlug = (b.routeType === 'niche_location' && b.routeDirectory) ? b.routeDirectory : 'business';
    list.push({
      ...b, id: doc.id, slug: b.slug || doc.id, isBusiness: true, directoryId: '__business__', directorySlug: dirSlug,
      directoryName: `${b.nicheDisplay || b.category || 'Business'} in ${b.locationDisplay || b.location || 'Kenya'}`,
      thumbnail: b.thumbnail || b.heroImage || '', summary: b.summary || b.description || b.tagline || '', hours: b.hours || b.openingHours || ''
    });
  });
  let reqByKey = {};
  try {
    const rs = await db.collection('paymentRequests').where('ownerUid', '==', uid).get();
    const arr = []; rs.forEach(d => arr.push({ id: d.id, ...d.data() }));
    arr.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    arr.forEach(r => { const k = `${r.directoryId || '__business__'}::${r.businessId || r.listingId}`; if (!reqByKey[k]) reqByKey[k] = r; });
  } catch (_) {}
  cachedListings = list.map(l => ({ ...l, standing: getListingStanding(l), latestRequest: reqByKey[bizKeyOf(l)] || reqByKey[`${l.directoryId}::${l.slug}`] || null }));
}

async function loadWalletAndStatement(uid) {
  try {
    const [wDoc, txSnap, topSnap] = await Promise.all([
      db.collection('wallets').doc(uid).get(),
      db.collection('walletTransactions').where('ownerUid', '==', uid).limit(60).get(),
      db.collection('walletTopUpRequests').where('ownerUid', '==', uid).limit(20).get()
    ]);
    cachedWallet = wDoc.exists ? wDoc.data() : { balanceKES: 0, smsPriceKES: 1.0, smsSentThisMonth: 0 };
    cachedTransactions = []; txSnap.forEach(d => cachedTransactions.push({ id: d.id, ...d.data() }));
    cachedTransactions.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    cachedTopUps = []; topSnap.forEach(d => cachedTopUps.push({ id: d.id, ...d.data() }));
    cachedTopUps.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  } catch (_) {}
  renderAccountBilling();
}

async function loadOwnerBookings(uid) {
  try {
    const snap = await db.collection('bookings').where('ownerUid', '==', uid).limit(150).get();
    cachedBookings = [];
    snap.forEach(d => cachedBookings.push({ id: d.id, ...d.data() }));
    cachedBookings.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  } catch (_) {}
  updateOrdersBadges();
  renderBookingsTab();
}

function renderTopStatusBanner() {
  const el = document.getElementById('topStatusBanner');
  if (!el) return;
  const locked = cachedListings.filter(l => l.standing.isLocked);
  if (locked.length) {
    const b = locked[0];
    el.innerHTML = `<div class="banner danger"><span>🔒 <strong>${escapeHtml(b.name)}</strong> is paused. Renew to restore Calls, WhatsApp &amp; Orders.</span><button type="button" class="btn-pay btn-sm" onclick="openPayModal('${escapeHtml(b.directoryId)}','${escapeHtml(b.id || b.slug)}')">Pay Now</button></div>`;
    return;
  }
  const missed = cachedBookings.filter(b => b.status === 'pending' && b.smsOwnerStatus === 'no_wallet').length;
  if (missed > 0 && Number(cachedWallet.balanceKES || 0) < Number(cachedWallet.smsPriceKES || 1)) {
    el.innerHTML = `<div class="banner warn"><span>🔔 ${missed} new order${missed === 1 ? '' : 's'} had no SMS alert (wallet empty).</span><button type="button" class="btn-book btn-sm" onclick="openWalletTopUpModal()">Top Up</button></div>`;
    return;
  }
  el.innerHTML = '';
}

// =========================================================================
// PART 2: TODAY, BUSINESS, MARKETPLACE, ORDERS, REGULARS, MONEY & MODALS
// =========================================================================
function renderPendingClaims() {
  const box = document.getElementById('pendingClaimsContainer');
  if (!box) return;
  const owned = new Set(cachedListings.map(bizKeyOf));
  const pClaims = cachedClaims.filter(c => c.status === 'pending' && !owned.has(`${c.directoryId}::${c.listingId}`));
  const pSubs = cachedSubmissions.filter(s => s.status === 'pending');
  const rSubs = cachedSubmissions.filter(s => s.status === 'rejected').slice(0, 2);
  let html = '';
  if (pSubs.length) html += `<div class="banner info"><span>📝 <strong>${pSubs.length}</strong> new business submission${pSubs.length > 1 ? 's' : ''} awaiting review (within 24 hrs).</span></div>`;
  if (pClaims.length) html += `<div class="banner warn"><span>⏳ <strong>${pClaims.length}</strong> ownership claim${pClaims.length > 1 ? 's' : ''} pending review.</span></div>`;
  if (rSubs.length) html += `<div class="banner danger"><span>⚠️ ${rSubs.map(s => `${escapeHtml(s.name)}: ${escapeHtml(s.rejectionReason || 'Not approved')}`).join(' · ')}</span></div>`;
  box.innerHTML = html;
}

function getActiveShareUrl(b) {
  if (!b) return '';
  const slug = b.slug || b.id;
  const base = `https://kedirectory.co.ke/${encodeURIComponent(b.directorySlug || b.directoryId)}/${encodeURIComponent(slug)}/`;
  return b.bookingsEnabled ? `${base}#shop` : base;
}

function copyBizPaymentInfo() {
  const b = getActiveBiz();
  if (!b) return;
  const pc = b.bookingPaymentConfig || {};
  const parts = [];
  if (pc.tillNumber) parts.push(`Till: ${pc.tillNumber}`);
  if (pc.paybillNumber) parts.push(`Paybill: ${pc.paybillNumber}${pc.paybillAccount ? ' Acc: ' + pc.paybillAccount : ''}`);
  if (pc.mpesaPhone) parts.push(`M-Pesa: ${pc.mpesaPhone}`);
  if (pc.accountName) parts.push(`Name: ${pc.accountName}`);
  if (!parts.length) {
    if (confirm('No M-Pesa / Till details saved yet. Open Shop Payments setup now?')) {
      window.location.href = `booking-setup.html?dir=${encodeURIComponent(b.directoryId)}&id=${encodeURIComponent(b.id || b.slug)}&step=2`;
    }
    return;
  }
  const txt = `${b.name}\n${parts.join('\n')}`;
  copyTextSafe(txt).then(() => alert('Payment details copied:\n' + txt)).catch(() => prompt('Copy:', txt));
}

function renderTodayTab() {
  const el = document.getElementById('todayContent');
  if (!el) return;
  if (!cachedListings.length) {
    el.innerHTML = `<div class="card" style="text-align:center;padding:2rem 1rem;"><h3>Welcome to Kedirectory!</h3><p style="color:var(--muted);font-size:0.86rem;margin:0.4rem 0 1rem;">Create your free business page in 2 minutes and start getting customers directly.</p><a href="create-listing.html" class="btn-book">+ Create My Business Page</a></div>`;
    return;
  }
  const biz = getActiveBiz();
  const setup = computeSetupProgress(biz);
  const pendingOrders = cachedBookings.filter(b => b.status === 'pending').length;
  const moneyIn = cachedCashbook && cachedCashbook.summary ? Number(cachedCashbook.summary.moneyInKES || 0) : 0;
  const leads30 = cachedOwnerAnalytics && cachedOwnerAnalytics.overview ? Number(cachedOwnerAnalytics.overview.totalLeadsPeriod || 0) : 0;
  const lastConf = biz.pricesConfirmedAt || biz.priceConfirmedAt || biz.bookingCatalogUpdatedAt || '';
  const daysSinceConf = lastConf ? Math.floor((Date.now() - new Date(lastConf).getTime()) / 86400000) : null;
  const stalePrices = Boolean(biz.bookingsEnabled && (daysSinceConf === null || daysSinceConf >= 14));

  let nextTitle = 'Share your #shop link today';
  let nextDesc = 'Post it on WhatsApp Status or Facebook so local buyers see your prices instantly (0% fees).';
  let nextBtn = `<button type="button" class="btn-book btn-sm" onclick="openShareModal('${escapeHtml(biz.directoryId)}','${escapeHtml(biz.id || biz.slug)}')">📤 Share #shop</button>`;
  if (pendingOrders > 0) {
    nextTitle = `Reply to ${pendingOrders} new order${pendingOrders > 1 ? 's' : ''}`;
    nextDesc = 'Fast replies close more sales. Tap Orders to confirm or message your buyer on WhatsApp.';
    nextBtn = `<button type="button" class="btn-book btn-sm" onclick="switchOwnerTab('orders')">Open Orders →</button>`;
  } else if (biz.standing.isLocked) {
    nextTitle = 'Renew to unlock Calls & Orders';
    nextDesc = 'Your page is still visible, but contact and checkout buttons are paused.';
    nextBtn = `<button type="button" class="btn-pay btn-sm" onclick="openPayModal('${escapeHtml(biz.directoryId)}','${escapeHtml(biz.id || biz.slug)}')">Pay KES ${Number(biz.annualPriceKES || 2000).toLocaleString('en-KE')}/yr</button>`;
  } else if (setup.next) {
    nextTitle = `Next step: ${setup.next.label}`;
    nextDesc = `You are ${setup.doneCount} of ${setup.total} steps done (${setup.pct}%). Finish this to attract more buyers.`;
    nextBtn = `<a href="${setup.next.url}" class="btn-book btn-sm">Finish Step →</a>`;
  } else if (stalePrices) {
    nextTitle = 'Confirm your prices are current';
    nextDesc = daysSinceConf === null ? 'Let shoppers know your prices are up to date with 1 tap.' : `Last confirmed ${daysSinceConf} days ago. Fresh prices get more clicks.`;
    nextBtn = `<button type="button" class="btn-pay btn-sm" onclick="confirmAllPricesCurrent(this)">✅ Confirm All Prices Current</button>`;
  }

  const addItemUrl = `booking-setup.html?dir=${encodeURIComponent(biz.directoryId)}&id=${encodeURIComponent(biz.id || biz.slug)}`;
  el.innerHTML = `
    <div class="today-nums">
      <div class="stat-tile" onclick="switchOwnerTab('orders')"><div class="lbl">New Orders</div><div class="val" style="color:${pendingOrders ? 'var(--booking)' : 'var(--primary)'};">${pendingOrders}</div></div>
      <div class="stat-tile" onclick="switchOwnerTab('money')"><div class="lbl">Money In</div><div class="val" style="color:var(--success);font-size:1.05rem;">${fmtKES(moneyIn)}</div></div>
      <div class="stat-tile" onclick="toggleAnalyticsExpanded()"><div class="lbl">Clicks (30d)</div><div class="val" style="color:var(--accent);">${leads30}</div></div>
    </div>
    <div class="next-action"><h3>${escapeHtml(nextTitle)}</h3><p>${escapeHtml(nextDesc)}</p>${nextBtn}</div>
    <div class="quick-grid">
      <button type="button" class="quick-btn primary" onclick="openCashbookModal('money_in')">+ Sale (5 sec)</button>
      <a href="${addItemUrl}" class="quick-btn">+ Add Item</a>
      <button type="button" class="quick-btn" onclick="openShareModal('${escapeHtml(biz.directoryId)}','${escapeHtml(biz.id || biz.slug)}')">📤 Share #shop</button>
      <button type="button" class="quick-btn" onclick="copyBizPaymentInfo()">📲 Copy M-Pesa</button>
    </div>
    ${biz.bookingsEnabled ? `
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:0.6rem;flex-wrap:wrap;padding:0.75rem 0.9rem;">
        <div style="font-size:0.82rem;"><strong>🔄 Price Heartbeat</strong><div style="color:var(--muted);font-size:0.75rem;">${daysSinceConf !== null ? `Confirmed ${daysSinceConf === 0 ? 'today' : daysSinceConf + 'd ago'}` : 'Not confirmed yet'}</div></div>
        <button type="button" class="btn-pay btn-sm" onclick="confirmAllPricesCurrent(this)">Confirm Prices Current</button>
      </div>` : ''}
  `;
  renderTodayAnalyticsWrap();
}

function toggleAnalyticsExpanded() {
  analyticsExpanded = !analyticsExpanded;
  renderTodayAnalyticsWrap();
}

function renderTodayAnalyticsWrap() {
  const wrap = document.getElementById('todayAnalyticsWrap');
  if (!wrap || !cachedListings.length) return;
  if (!cachedOwnerAnalytics) {
    wrap.innerHTML = `<div class="card" style="font-size:0.84rem;color:var(--muted);text-align:center;">Loading page health &amp; clicks...</div>`;
    return;
  }
  const ov = cachedOwnerAnalytics.overview || {};
  const sc = Number(ov.avgHealthScore || 0);
  const ringCls = sc >= 85 ? 'excellent' : sc >= 65 ? 'good' : sc >= 45 ? 'fair' : 'low';
  const businesses = Array.isArray(cachedOwnerAnalytics.businesses) ? cachedOwnerAnalytics.businesses : [];
  const channels = [
    { label: 'Phone Calls', val: ov.totalCallsPeriod || 0, color: '#0066cc' },
    { label: 'WhatsApp', val: ov.totalWhatsappPeriod || 0, color: '#16a34a' },
    { label: 'Map Pins', val: ov.totalMapsPeriod || 0, color: '#0ea5e9' },
    { label: 'Shop / Book', val: ov.totalBookClicksPeriod || 0, color: '#ea580c' },
    { label: 'AI Chats', val: ov.totalChatOpensPeriod || 0, color: '#0f172a' }
  ];
  const maxCh = Math.max(1, ...channels.map(c => c.val));
  wrap.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
        <div style="display:flex;align-items:center;gap:0.7rem;">
          <div class="score-ring ${ringCls}"><strong style="font-size:1.1rem;">${sc}</strong><span style="font-size:0.6rem;">/100</span></div>
          <div><strong style="font-size:0.9rem;">Page Health &amp; Growth</strong><div style="font-size:0.78rem;color:var(--muted);">${Number(ov.totalViewsPeriod || 0)} views · ${Number(ov.totalLeadsPeriod || 0)} clicks (${ownerAnalyticsDays}d)</div></div>
        </div>
        <button type="button" class="btn-out btn-sm" onclick="toggleAnalyticsExpanded()">${analyticsExpanded ? 'Hide' : 'Details'}</button>
      </div>
      ${analyticsExpanded ? `
        <div style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid var(--border);">
          <div class="pills">
            ${[7, 30, 90].map(d => `<button type="button" class="pill ${ownerAnalyticsDays === d ? 'active' : ''}" onclick="loadOwnerAnalytics(${d},false)">${d}d</button>`).join('')}
          </div>
          <div class="an-bars">${channels.map(c => `<div><div class="an-bar-head"><span>${c.label}</span><strong>${c.val}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${Math.round((c.val / maxCh) * 100)}%;background:${c.color};"></div></div></div>`).join('')}</div>
          ${businesses.map(b => `<div style="margin-top:0.75rem;padding-top:0.6rem;border-top:1px dashed var(--border);font-size:0.8rem;"><strong>${escapeHtml(b.name)}</strong> (${b.healthScore}/100) — ${(b.period?.views || 0)} views, ${(b.period?.leads || 0)} clicks${(b.missingTips || []).slice(0, 2).map(t => `<div style="display:flex;justify-content:space-between;gap:0.5rem;margin-top:0.3rem;"><span>+${t.points}pts: ${escapeHtml(t.tip)}</span>${t.url ? `<a href="${escapeHtml(safeOwnerHref(t.url))}" style="color:var(--accent);font-weight:700;white-space:nowrap;">Fix →</a>` : ''}</div>`).join('')}</div>`).join('')}
        </div>` : ''}
    </div>
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:0.7rem;flex-wrap:wrap;background:linear-gradient(135deg,#eff6ff 0%,#ffffff 100%);border-color:#bfdbfe;">
      <div style="min-width:0;flex:1;">
        <strong style="font-size:0.92rem;color:var(--primary);">📊 Monthly Shop Value Report</strong>
        <div style="font-size:0.78rem;color:var(--muted);">See views, calls, WhatsApp, orders &amp; sales in 1 shareable report (0% commission).</div>
      </div>
      <button type="button" class="btn btn-sm" onclick="openValueReportModal()">Open Report →</button>
    </div>
  `;
}

async function loadOwnerAnalytics(days = 30, silent = false) {
  ownerAnalyticsDays = Number(days) || 30;
  try {
    const res = await functions.httpsCallable('ownerGetAnalytics')({ days: ownerAnalyticsDays });
    if (res?.data?.success) {
      cachedOwnerAnalytics = res.data;
      if (!silent) analyticsExpanded = true;
      renderTodayTab();
    }
  } catch (err) { console.warn('Analytics load:', err.message); }
}

function renderBusinessTab() {
  const el = document.getElementById('businessTabContainer');
  if (!el) return;
  if (!cachedListings.length) {
    el.innerHTML = `<div class="card" style="text-align:center;padding:2rem 1rem;"><p style="color:var(--muted);margin-bottom:0.85rem;">No approved business pages yet.</p><a href="create-listing.html" class="btn">+ Create Business Page</a></div>`;
    return;
  }
  el.innerHTML = cachedListings.map(l => {
    const lid = l.id || l.slug;
    const slug = l.slug || lid;
    const liveUrl = `https://kedirectory.co.ke/${encodeURIComponent(l.directorySlug || l.directoryId)}/${encodeURIComponent(slug)}/`;
    const editBase = `edit-listing.html?dir=${encodeURIComponent(l.directoryId)}&id=${encodeURIComponent(lid)}`;
    const thumb = l.thumbnail ? `<img src="${escapeHtml(l.thumbnail)}" alt="" class="biz-thumb">` : `<div class="biz-thumb-empty">🏢</div>`;
    const stCls = l.standing.isLocked ? 'b-red' : (l.standing.mode === 'trial' ? 'b-amber' : 'b-green');
    return `
      <div class="card">
        <div class="biz-head">${thumb}<div style="min-width:0;flex:1;"><h3 style="font-size:1.05rem;">${escapeHtml(l.name)}</h3><div style="font-size:0.78rem;color:var(--muted);">${escapeHtml(l.directoryName)}</div><div style="margin-top:0.25rem;display:flex;gap:0.35rem;flex-wrap:wrap;"><span class="badge ${stCls}">${escapeHtml(l.standing.label)}</span>${l.draft ? `<span class="badge b-blue">📝 Draft saved</span>` : ''}</div></div></div>
        <div class="tap-list">
          <a class="tap-row" href="${editBase}&step=1"><span>📞 Contacts &amp; Hours<small>Phone, WhatsApp, email, opening hours</small></span><span>›</span></a>
          <a class="tap-row" href="${editBase}&step=2"><span>📝 Story &amp; Summary<small>About your business &amp; what makes you stand out</small></span><span>›</span></a>
          <a class="tap-row" href="${editBase}&step=3"><span>📍 Location &amp; Map Pin<small>Written directions, Google Maps pin &amp; details</small></span><span>›</span></a>
          <a class="tap-row" href="${editBase}&step=4"><span>📷 Photos &amp; Cover<small>Main cover banner &amp; categorized gallery</small></span><span>›</span></a>
          <a class="tap-row" href="${editBase}&step=5"><span>✅ Review &amp; Save<small>Check completeness &amp; publish updates</small></span><span>›</span></a>
        </div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-top:0.8rem;">
          <button type="button" class="btn btn-sm" onclick="openShareModal('${escapeHtml(l.directoryId)}','${escapeHtml(lid)}')">📤 Share &amp; Link</button>
          <a href="${liveUrl}" target="_blank" rel="noopener" class="btn-out btn-sm">🌐 Live Page ↗</a>
          <button type="button" class="${l.standing.isLocked ? 'btn-pay' : 'btn-out'} btn-sm" onclick="openPayModal('${escapeHtml(l.directoryId)}','${escapeHtml(lid)}')">${l.standing.mode === 'paid' ? 'Renew' : 'Pay Now'}</button>
        </div>
      </div>`;
  }).join('');
}

async function loadActiveMktItems(force = false) {
  const biz = getActiveBiz();
  if (!biz) return;
  const k = bizKeyOf(biz);
  if (!force && mktItemsLoadedForKey === k) return;
  mktItemsLoading = true;
  renderMarketplaceTabInner();
  try {
    const res = await functions.httpsCallable('getEntityMarketplaceItems')({
      directoryId: biz.directoryId,
      listingId: biz.id || biz.slug,
      businessId: biz.isBusiness ? biz.id : null,
      targetType: biz.isBusiness ? 'business' : 'listing'
    });
    const d = res.data || {};
    cachedMktItems = Array.isArray(d.items) ? d.items : (Array.isArray(biz.bookingItems) ? biz.bookingItems : []);
  } catch (err) {
    console.warn('getEntityMarketplaceItems fallback:', err.message);
    cachedMktItems = Array.isArray(biz.bookingItems) ? biz.bookingItems : [];
  }
  mktItemsLoadedForKey = k;
  mktItemsLoading = false;
  renderMarketplaceTabInner();
}

function renderMarketplaceTab(forceReload = false) {
  loadActiveMktItems(forceReload);
}

function renderMarketplaceTabInner() {
  const el = document.getElementById('marketplaceTabContainer');
  if (!el) return;
  const biz = getActiveBiz();
  if (!biz) { el.innerHTML = `<div class="card"><p style="color:var(--muted);">Create or claim a business first to open your #shop.</p></div>`; return; }
  const lid = biz.id || biz.slug;
  const setupUrl = `booking-setup.html?dir=${encodeURIComponent(biz.directoryId)}&id=${encodeURIComponent(lid)}`;
  const shopUrl = getActiveShareUrl(biz);
  const items = cachedMktItems || [];
  const activeCount = items.filter(i => i.status !== 'sold' && i.status !== 'archived' && i.available !== false).length;
  const seoReady = items.filter(i => Boolean(i.seoEligible)).length;
  const seoPct = items.length ? Math.round((seoReady / items.length) * 100) : 0;

  const rowsHtml = mktItemsLoading ? `<p style="color:var(--muted);font-size:0.86rem;">Loading items...</p>` : (!items.length ? `<div style="text-align:center;padding:1.25rem 0.5rem;"><p style="color:var(--muted);font-size:0.86rem;margin-bottom:0.75rem;">No items in your shop yet. Upload a price-list photo, CSV, or paste WhatsApp text to fill up to 50 items fast!</p><a href="${setupUrl}" class="btn-book">+ Add / Import Items</a></div>` : items.map(it => {
    const id = it.itemId || it.localId || it.id || '';
    const isSold = it.status === 'sold';
    const isOut = it.status === 'out_of_stock' || (!isSold && it.available === false);
    const photo = it.primaryPhoto || (Array.isArray(it.photos) && it.photos[0] ? (typeof it.photos[0] === 'string' ? it.photos[0] : it.photos[0].src || it.photos[0].url) : '');
    const stBadge = isSold ? `<span class="badge b-red">Sold</span>` : (isOut ? `<span class="badge b-amber">Out of Stock</span>` : `<span class="badge b-green">In Stock</span>`);
    const seoBadge = it.seoEligible ? `<span class="badge b-blue">Google Ready</span>` : `<span class="badge b-gray">+ Photo/Specs for Google</span>`;
    return `
      <div class="mkt-row">
        <div class="mkt-row-top">
          ${photo ? `<img src="${escapeHtml(photo)}" alt="" class="mkt-img">` : `<div class="mkt-img-empty">📷</div>`}
          <div style="flex:1;min-width:0;">
            <strong style="font-size:0.92rem;display:block;">${escapeHtml(it.name || 'Item')}</strong>
            <div style="font-size:0.84rem;font-weight:800;color:var(--booking);">${Number(it.priceKES) > 0 ? fmtKES(it.priceKES) : 'Price on request'}${it.priceUnit ? ' ' + escapeHtml(it.priceUnit) : ''} ${Number(it.originalPriceKES) > Number(it.priceKES) ? `<span style="text-decoration:line-through;color:var(--muted);font-weight:500;font-size:0.75rem;">${fmtKES(it.originalPriceKES)}</span>` : ''}</div>
            <div style="display:flex;gap:0.3rem;flex-wrap:wrap;margin-top:0.2rem;">${stBadge}${seoBadge}</div>
          </div>
        </div>
        <div class="mkt-actions">
          ${isOut || isSold
            ? `<button type="button" class="btn-pay btn-sm" onclick="quickItemAction('${escapeHtml(id)}','mark_in_stock')">Back in Stock</button>`
            : `<button type="button" class="btn-out btn-sm" onclick="quickItemAction('${escapeHtml(id)}','mark_out_of_stock')">Out of Stock</button>
               <button type="button" class="btn-out btn-sm" onclick="quickItemAction('${escapeHtml(id)}','mark_sold')">Mark Sold</button>`}
          <button type="button" class="btn-out btn-sm" onclick="quickItemAction('${escapeHtml(id)}','drop_price')">Drop Price</button>
          <a href="${setupUrl}" class="btn-out btn-sm">Edit</a>
        </div>
      </div>`;
  }).join(''));

  const pc = biz.bookingPaymentConfig || {};
  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.7rem;">
      <div><h2 style="font-size:1.18rem;">🛍️ ${escapeHtml(biz.name)} Shop</h2><span class="badge ${biz.bookingsEnabled ? 'b-green' : 'b-gray'}">${biz.bookingsEnabled ? 'Shop LIVE' : 'Shop OFF'} · ${activeCount} Active</span></div>
      <a href="${setupUrl}" class="btn-book btn-sm">+ Add / Import</a>
    </div>
    <div style="display:flex;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.75rem;">
      <button type="button" class="btn btn-sm" onclick="copyTextSafe('${escapeHtml(shopUrl)}').then(()=>alert('#shop link copied!'))">🔗 Copy #shop</button>
      <a href="${escapeHtml(shopUrl)}" target="_blank" rel="noopener" class="btn-out btn-sm">View Live ↗</a>
      <button type="button" class="btn-pay btn-sm" onclick="confirmAllPricesCurrent(this)">✅ All Prices Current</button>
    </div>
    <div class="card">
      <div style="display:flex;justify-content:space-between;font-size:0.82rem;font-weight:700;margin-bottom:0.35rem;"><span>🌟 Ready for Google Search Page!</span><span>${seoReady}/${items.length}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${seoPct}%;"></div></div>
      <p style="font-size:0.75rem;color:var(--muted);margin-top:0.35rem;">Add a real photo + short specs/notes to unlock dedicated Google item pages.</p>
    </div>
    <div class="card">${rowsHtml}</div>
    <div class="card">
      <details class="calm-details">
        <summary>⚙️ Shop Settings <span>▾</span></summary>
        <div class="tap-list" style="margin-top:0;">
          <a class="tap-row" href="${setupUrl}&step=1"><span>Catalog &amp; AI Importer<small>Add up to 50 items from Photo / CSV / WhatsApp</small></span><span>›</span></a>
          <a class="tap-row" href="${setupUrl}&step=2"><span>Direct M-Pesa Payments<small>${pc.tillNumber ? 'Till ' + escapeHtml(pc.tillNumber) : (pc.paybillNumber ? 'Paybill ' + escapeHtml(pc.paybillNumber) : (pc.mpesaPhone ? 'M-Pesa ' + escapeHtml(pc.mpesaPhone) : 'Set Till / Paybill / Phone (0% fee)'))}</small></span><span>›</span></a>
          <a class="tap-row" href="${setupUrl}&step=3"><span>Rules &amp; Delivery<small>Pickup, delivery area &amp; buyer rules</small></span><span>›</span></a>
          <a class="tap-row" href="${setupUrl}&step=4"><span>Preview &amp; Shop ON/OFF<small>Check how buyers see your #shop</small></span><span>›</span></a>
        </div>
      </details>
    </div>
  `;
}

async function quickItemAction(itemId, action) {
  const biz = getActiveBiz();
  if (!biz || !itemId) return;
  const payload = { directoryId: biz.directoryId, listingId: biz.id || biz.slug, businessId: biz.isBusiness ? biz.id : null, targetType: biz.isBusiness ? 'business' : 'listing', itemId, action };
  if (action === 'mark_sold') {
    const perm = confirm('Press OK if this is a ONE-OF-A-KIND item (sold permanently).\nPress Cancel if you restock it later.');
    payload.restockable = !perm;
  } else if (action === 'drop_price') {
    const np = prompt('Enter the new lower KES price:');
    if (np === null) return;
    const num = Number(np);
    if (!Number.isFinite(num) || num <= 0) { alert('Please enter a valid price.'); return; }
    payload.newPriceKES = num;
  }
  try {
    await functions.httpsCallable('updateMarketplaceItemQuickStatus')(payload);
    await loadActiveMktItems(true);
  } catch (err) { alert('Could not update item: ' + err.message); }
}

async function confirmAllPricesCurrent(btn) {
  const biz = getActiveBiz();
  if (!biz) return;
  const old = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  try {
    await functions.httpsCallable('updateMarketplaceItemQuickStatus')({
      directoryId: biz.directoryId, listingId: biz.id || biz.slug,
      businessId: biz.isBusiness ? biz.id : null, targetType: biz.isBusiness ? 'business' : 'listing',
      action: 'confirm_prices_current'
    });
    const nowIso = new Date().toISOString(); biz.pricesConfirmedAt = nowIso; biz.bookingCatalogUpdatedAt = nowIso;
    renderTodayTab();
    if (currentOwnerTab === 'marketplace') renderMarketplaceTabInner();
    alert('✅ All prices confirmed current!');
  } catch (err) { alert('Could not confirm prices: ' + err.message); }
  finally { if (btn) { btn.disabled = false; btn.textContent = old; } }
}

function renderBookingsTab() {
  const counts = {
    all: cachedBookings.length,
    pending: cachedBookings.filter(b => b.status === 'pending').length,
    confirmed: cachedBookings.filter(b => b.status === 'confirmed').length,
    completed: cachedBookings.filter(b => b.status === 'completed').length,
    cancelled: cachedBookings.filter(b => b.status === 'declined' || b.status === 'cancelled').length
  };
  const labels = { all: 'All', pending: 'New', confirmed: 'Confirmed', completed: 'Paid & Done', cancelled: 'Cancelled' };
  const bar = document.getElementById('bookingFiltersBar');
  if (bar) bar.innerHTML = Object.keys(labels).map(k => `<button type="button" class="pill ${bookingFilter === k ? 'active' : ''}" onclick="bookingFilter='${k}';renderBookingsTab();">${labels[k]} (${counts[k]})</button>`).join('');
  const box = document.getElementById('bookingsListContainer');
  if (!box) return;
  const list = cachedBookings.filter(b => {
    if (bookingFilter === 'all') return true;
    if (bookingFilter === 'cancelled') return b.status === 'declined' || b.status === 'cancelled';
    return b.status === bookingFilter;
  });
  if (!list.length) { box.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);padding:1.75rem 1rem;">No orders here yet. Share your #shop link to start receiving direct orders!</div>`; return; }
  const stMap = { pending: '<span class="badge b-amber">New</span>', confirmed: '<span class="badge b-blue">Confirmed</span>', completed: '<span class="badge b-green">Paid &amp; Done</span>', declined: '<span class="badge b-red">Cancelled</span>', cancelled: '<span class="badge b-gray">Cancelled</span>' };
  box.innerHTML = list.map(b => {
    const items = Array.isArray(b.selectedItems) ? b.selectedItems : [];
    const total = Number(b.estimatedTotalKES || 0);
    const waNum = String(b.customerPhone || '').replace(/[^0-9]/g, '');
    const waTxt = encodeURIComponent(`Hello ${b.customerName || ''}, regarding order ${b.bookingRef || ''} at ${b.businessName || ''}: `);
    return `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.3rem;">
          <strong>${escapeHtml(b.bookingRef || b.id)}</strong>${stMap[b.status] || stMap.pending}
        </div>
        <div style="font-size:0.88rem;font-weight:700;">👤 ${escapeHtml(b.customerName || 'Customer')} · <a href="tel:${escapeHtml(b.customerPhone || '')}" style="color:var(--accent);text-decoration:none;">${escapeHtml(b.customerPhoneDisplay || b.customerPhone || '')}</a></div>
        <div style="font-size:0.78rem;color:var(--muted);">${escapeHtml(b.businessName || '')} · ${b.createdAt ? new Date(b.createdAt).toLocaleString('en-KE') : ''}</div>
        ${b.customerMpesaCode ? `<div style="margin-top:0.3rem;"><span class="badge b-green">M-Pesa Ref: ${escapeHtml(b.customerMpesaCode)}</span></div>` : ''}
        ${items.length ? `<div class="sel-items">${items.map(it => `<div class="sel-item-row"><span>${Number(it.quantity) || 1}× ${escapeHtml(it.name || 'Item')}</span><strong>${Number(it.lineTotalKES) > 0 ? fmtKES(it.lineTotalKES) : ''}</strong></div>`).join('')}${total > 0 ? `<div class="sel-item-row"><strong>Total</strong><strong>${fmtKES(total)}</strong></div>` : ''}</div>` : ''}
        ${b.notes ? `<p style="font-size:0.8rem;color:var(--muted);margin-top:0.4rem;">Note: ${escapeHtml(b.notes)}</p>` : ''}
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-top:0.7rem;">
          ${b.status === 'pending' ? `<button type="button" class="btn btn-sm" onclick="respondToBooking('${escapeHtml(b.id)}','confirm')">Confirmed</button><button type="button" class="btn-danger btn-sm" onclick="respondToBooking('${escapeHtml(b.id)}','decline')">Cancel</button>` : ''}
          ${b.status === 'confirmed' ? `<button type="button" class="btn-pay btn-sm" onclick="openPaidDoneModal('${escapeHtml(b.id)}')">✅ Paid &amp; Done</button>` : ''}
          ${b.status === 'completed' ? `<button type="button" class="btn-out btn-sm" onclick="printOrderReceipt('${escapeHtml(b.id)}')">🧾 Receipt</button>` : ''}
          ${waNum ? `<a href="https://wa.me/${escapeHtml(waNum)}?text=${waTxt}" target="_blank" rel="noopener" class="btn-out btn-sm">💬 WhatsApp</a>` : ''}
        </div>
      </div>`;
  }).join('');
}

async function respondToBooking(bookingId, action, skipSms = false, presetReason = null) {
  let declineReason = presetReason || '';
  if (action === 'decline' && presetReason === null) {
    const r = prompt('Reason for cancelling (optional):', 'Out of stock');
    if (r === null) return;
    declineReason = r.trim();
  }
  try {
    const res = await functions.httpsCallable('ownerRespondBooking')({ bookingId, action, declineReason, skipSms });
    const d = res.data || {};
    if (d.needsTopUp) {
      pendingBookingActionContext = { bookingId, action, declineReason, booking: cachedBookings.find(b => b.id === bookingId) };
      document.getElementById('lowWalletBookingText').textContent = `${d.message} Reply free on WhatsApp or update without SMS.`;
      document.getElementById('lowWalletBookingModal').style.display = 'flex';
      return;
    }
    await refreshOrdersMoneyAndAlerts();
  } catch (err) { alert('Error: ' + err.message); }
}

function closeLowWalletBookingModal() { document.getElementById('lowWalletBookingModal').style.display = 'none'; pendingBookingActionContext = null; }
async function proceedBookingWithoutSms() { const c = pendingBookingActionContext; if (!c) return; closeLowWalletBookingModal(); await respondToBooking(c.bookingId, c.action, true, c.declineReason); }
async function proceedBookingViaWhatsApp() {
  const c = pendingBookingActionContext; if (!c) return; const b = c.booking || {};
  const wa = String(b.customerPhone || '').replace(/[^0-9]/g, '');
  const txt = c.action === 'confirm' ? `Hello ${b.customerName || ''}, your order ${b.bookingRef || ''} at ${b.businessName || ''} is CONFIRMED!` : `Hello ${b.customerName || ''}, sorry we had to cancel order ${b.bookingRef || ''}.`;
  if (wa) window.open(`https://wa.me/${wa}?text=${encodeURIComponent(txt)}`, '_blank');
  closeLowWalletBookingModal();
  await respondToBooking(c.bookingId, c.action, true, c.declineReason);
}

function openPaidDoneModal(bookingId) {
  const b = cachedBookings.find(x => x.id === bookingId);
  if (!b) return;
  paidDoneBooking = b;
  document.getElementById('pdSummary').textContent = `${b.bookingRef || b.id} · ${b.customerName || 'Customer'}`;
  document.getElementById('pdAmount').value = Number(b.estimatedTotalKES) > 0 ? String(b.estimatedTotalKES) : '';
  document.getElementById('pdMpesaRef').value = b.customerMpesaCode || '';
  document.getElementById('paidDoneModal').style.display = 'flex';
}
function closePaidDoneModal() { document.getElementById('paidDoneModal').style.display = 'none'; paidDoneBooking = null; }

async function confirmOrderPaidAndDone() {
  if (!paidDoneBooking) return;
  const b = paidDoneBooking;
  const amt = Number(document.getElementById('pdAmount').value);
  const method = document.getElementById('pdMethod').value;
  const mpesaRef = document.getElementById('pdMpesaRef').value.trim();
  if (!Number.isFinite(amt) || amt <= 0) { alert('Enter the actual KES amount received.'); return; }
  const btn = document.getElementById('pdConfirmBtn'); btn.disabled = true; btn.textContent = 'Saving...';
  try {
    await functions.httpsCallable('ownerRespondBooking')({ bookingId: b.id, action: 'complete', skipSms: true });
    await functions.httpsCallable('ownerCashbookAddEntry')({
      type: 'money_in', status: 'paid', amountKES: amt, paymentMethod: method, mpesaRef,
      bookingId: b.id, bookingRef: b.bookingRef || '', customerName: b.customerName || '',
      customerPhone: b.customerPhoneDisplay || b.customerPhone || '', businessName: b.businessName || '',
      note: 'Completed order auto-saved'
    });
    closePaidDoneModal();
    await refreshOrdersMoneyAndAlerts();
    alert('✅ Marked Paid & Done and saved into Money!');
  } catch (err) { alert('Could not complete: ' + err.message); }
  finally { btn.disabled = false; btn.textContent = 'Complete & Save to Money'; }
}

async function loadRegularsList() {
  const box = document.getElementById('regularsListContainer');
  if (!box) return;
  try {
    const res = await functions.httpsCallable('ownerGetRegulars')({});
    cachedRegulars = Array.isArray(res.data?.regulars) ? res.data.regulars : [];
    if (!cachedRegulars.length) { box.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);">Repeat customers appear here automatically once orders come in.</div>`; return; }
    box.innerHTML = cachedRegulars.map(r => {
      const msg = encodeURIComponent(`Hi ${r.name || 'friend'}, thank you for shopping with ${r.lastBusinessName || 'us'}! Let us know anytime you need a restock.`);
      return `<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:0.6rem;flex-wrap:wrap;"><div><strong>${escapeHtml(r.name)}</strong><div style="font-size:0.78rem;color:var(--muted);">${escapeHtml(r.phoneDisplay)} · ${r.orderCount} order${r.orderCount > 1 ? 's' : ''}${r.totalSpentKES > 0 ? ' · ' + fmtKES(r.totalSpentKES) : ''}</div>${r.lastItems ? `<div style="font-size:0.74rem;color:var(--muted);">Last: ${escapeHtml(r.lastItems)}</div>` : ''}</div><a href="https://wa.me/${escapeHtml(r.whatsapp)}?text=${msg}" target="_blank" rel="noopener" class="btn-pay btn-sm">💬 Re-Engage</a></div>`;
    }).join('');
  } catch (err) { box.innerHTML = `<div class="card" style="color:var(--danger);">Could not load regulars: ${escapeHtml(err.message)}</div>`; }
}

async function loadCashbookSummary(mk = activeMonthKey, silent = false) {
  activeMonthKey = mk;
  const el = document.getElementById('moneyTabContainer');
  if (el && !silent && !cachedCashbook) el.innerHTML = `<div class="card" style="text-align:center;color:var(--muted);">Loading Money...</div>`;
  try {
    const res = await functions.httpsCallable('ownerCashbookGetSummary')({ monthKey: activeMonthKey });
    if (res.data?.success) {
      cachedCashbook = res.data;
      if (currentOwnerTab === 'today') renderTodayTab();
      renderMoneyTab();
    }
  } catch (err) { if (el && !silent) el.innerHTML = `<div class="card" style="color:var(--danger);">Error: ${escapeHtml(err.message)}</div>`; }
}

function renderMoneyTab() {
  const el = document.getElementById('moneyTabContainer');
  if (!el) return;
  const d = cachedCashbook || { summary: {}, entries: [], unpaidEntries: [] };
  const s = d.summary || {};
  const entries = d.entries || [];
  const unpaid = d.unpaidEntries || [];
  const filtered = moneySubTab === 'deni' ? unpaid : entries.filter(e => moneySubTab === 'all' || (moneySubTab === 'in' && e.type === 'money_in') || (moneySubTab === 'out' && e.type === 'money_out'));
  el.innerHTML = `
    <div class="month-bar">
      <button type="button" class="btn-out btn-sm" onclick="loadCashbookSummary(shiftMonth(activeMonthKey,-1))">‹ Prev</button>
      <strong style="font-size:0.96rem;">${escapeHtml(monthLabel(activeMonthKey))}</strong>
      <button type="button" class="btn-out btn-sm" onclick="loadCashbookSummary(shiftMonth(activeMonthKey,1))">Next ›</button>
    </div>
    <div class="money-hero">
      <div class="money-tile"><div class="lbl">Money In</div><div class="val" style="color:var(--success);">${fmtKES(s.moneyInKES)}</div></div>
      <div class="money-tile"><div class="lbl">Money Out</div><div class="val" style="color:var(--danger);">${fmtKES(s.moneyOutKES)}</div></div>
      <div class="money-tile"><div class="lbl">Est. Profit</div><div class="val" style="color:${Number(s.estProfitKES) < 0 ? 'var(--danger)' : 'var(--accent)'};">${fmtKES(s.estProfitKES)}</div></div>
    </div>
    <div class="quick-grid" style="grid-template-columns:1fr 1fr;">
      <button type="button" class="quick-btn primary" onclick="openCashbookModal('money_in')">+ Sale (5 sec)</button>
      <button type="button" class="quick-btn" onclick="openCashbookModal('money_out')">+ Expense</button>
    </div>
    <div class="card" style="padding:0.7rem 0.85rem;font-size:0.8rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.4rem;">
      <span><strong>M-Pesa:</strong> ${fmtKES(s.mpesaInKES)}</span>
      <span><strong>Cash:</strong> ${fmtKES(s.cashInKES)}</span>
      <span><strong>Bank:</strong> ${fmtKES(s.bankInKES)}</span>
    </div>
    <div class="pills">
      <button type="button" class="pill ${moneySubTab === 'all' ? 'active' : ''}" onclick="moneySubTab='all';renderMoneyTab();">All (${entries.length})</button>
      <button type="button" class="pill ${moneySubTab === 'in' ? 'active' : ''}" onclick="moneySubTab='in';renderMoneyTab();">Sales</button>
      <button type="button" class="pill ${moneySubTab === 'out' ? 'active' : ''}" onclick="moneySubTab='out';renderMoneyTab();">Expenses</button>
      <button type="button" class="pill ${moneySubTab === 'deni' ? 'active' : ''}" onclick="moneySubTab='deni';renderMoneyTab();">Deni / Unpaid (${unpaid.length})</button>
    </div>
    ${moneySubTab === 'deni' ? `<div class="banner warn"><span>Owed to you: <strong>${fmtKES(s.deniOwedToYouKES)}</strong></span><span>You owe: <strong>${fmtKES(s.deniYouOweKES)}</strong></span></div>` : ''}
    <div class="card">
      ${!filtered.length ? `<p style="color:var(--muted);text-align:center;font-size:0.86rem;padding:1rem 0;">No records yet for this view.</p>` : filtered.map(e => {
        const isIn = e.type === 'money_in';
        const phoneDigits = String(e.customerPhone || '').replace(/\D/g, '');
        const waReceipt = isIn && phoneDigits ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(e.status === 'unpaid' ? `Hi ${e.customerName || ''}, friendly reminder of balance ${fmtKES(e.amountKES)} (${e.itemsSummary || 'shop purchase'}). Thank you!` : `Receipt from ${e.businessName || 'our shop'}\nDate: ${e.entryDate}\nAmount Paid: ${fmtKES(e.amountKES)} (${e.paymentMethod.toUpperCase()})\n${e.itemsSummary || ''}\nThank you!`)}` : '';
        return `
          <div class="entry-row">
            <div style="min-width:0;flex:1;">
              <strong style="color:${isIn ? 'var(--success)' : 'var(--danger)'};">${isIn ? '+' : '-'}${fmtKES(e.amountKES)}</strong>
              <span class="badge b-gray" style="margin-left:4px;">${escapeHtml(e.status === 'unpaid' ? 'DENI' : e.paymentMethod.toUpperCase())}</span>
              <div style="font-weight:700;font-size:0.84rem;">${escapeHtml(e.customerName || e.categoryLabel)}${e.itemsSummary ? ' · ' + escapeHtml(e.itemsSummary) : ''}</div>
              <div style="font-size:0.74rem;color:var(--muted);">${escapeHtml(e.entryDate)}${e.mpesaRef ? ' · ' + escapeHtml(e.mpesaRef) : ''}</div>
            </div>
            <div style="display:flex;gap:0.28rem;flex-wrap:wrap;justify-content:flex-end;">
              ${e.status === 'unpaid' ? `<button type="button" class="btn-pay btn-sm" onclick="markDeniPaid('${escapeHtml(e.id)}')">Mark Paid</button>` : ''}
              ${waReceipt ? `<a href="${waReceipt}" target="_blank" rel="noopener" class="btn-out btn-sm">WA</a>` : ''}
              ${isIn ? `<button type="button" class="btn-out btn-sm" onclick="printCashbookReceipt('${escapeHtml(e.id)}')">🧾</button>` : ''}
              <button type="button" class="btn-out btn-sm" onclick="voidCashbookEntry('${escapeHtml(e.id)}')">✕</button>
            </div>
          </div>`;
      }).join('')}
    </div>
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
      <button type="button" class="btn-out btn-sm" style="flex:1;" onclick="exportCashbookCsv()">⬇ Export CSV</button>
      <button type="button" class="btn-out btn-sm" style="flex:1;" onclick="printCashbookStatement()">🖨 Print Statement</button>
    </div>
    <p class="disclaimer">Private business record — not an eTIMS / KRA tax invoice.</p>
  `;
}

function toggleCbMethodField() {
  document.getElementById('cbMethodWrap').style.display = document.getElementById('cbStatus').value === 'unpaid' ? 'none' : 'block';
}
function openCashbookModal(type = 'money_in') {
  document.getElementById('cbType').value = type;
  document.getElementById('cbModalTitle').textContent = type === 'money_out' ? '📤 Record Expense' : '💵 Record Sale (5 sec)';
  document.getElementById('cbCategoryWrap').style.display = type === 'money_out' ? 'block' : 'none';
  document.getElementById('cbAmount').value = '';
  document.getElementById('cbStatus').value = 'paid';
  document.getElementById('cbMethod').value = 'mpesa';
  document.getElementById('cbDate').value = getEatToday();
  document.getElementById('cbCustomer').value = '';
  document.getElementById('cbPhone').value = '';
  document.getElementById('cbItems').value = '';
  document.getElementById('cbMpesaRef').value = '';
  toggleCbMethodField();
  document.getElementById('cashbookEntryModal').style.display = 'flex';
}
function closeCashbookModal() { document.getElementById('cashbookEntryModal').style.display = 'none'; }

async function saveCashbookEntry() {
  const amt = Number(document.getElementById('cbAmount').value);
  if (!Number.isFinite(amt) || amt <= 0) { alert('Please enter a valid KES amount.'); return; }
  const biz = getActiveBiz();
  const btn = document.getElementById('cbSaveBtn'); btn.disabled = true; btn.textContent = 'Saving...';
  try {
    await functions.httpsCallable('ownerCashbookAddEntry')({
      type: document.getElementById('cbType').value, amountKES: amt,
      category: document.getElementById('cbCategory').value, status: document.getElementById('cbStatus').value,
      paymentMethod: document.getElementById('cbMethod').value, entryDate: document.getElementById('cbDate').value,
      customerName: document.getElementById('cbCustomer').value.trim(), customerPhone: document.getElementById('cbPhone').value.trim(),
      itemsSummary: document.getElementById('cbItems').value.trim(), mpesaRef: document.getElementById('cbMpesaRef').value.trim(),
      businessName: biz ? biz.name : '', businessKey: biz ? bizKeyOf(biz) : ''
    });
    closeCashbookModal();
    await loadCashbookSummary(document.getElementById('cbDate').value.slice(0, 7) || activeMonthKey, false);
  } catch (err) { alert('Could not save: ' + err.message); }
  finally { btn.disabled = false; btn.textContent = 'Save'; }
}

async function markDeniPaid(entryId) {
  const m = prompt('How was it paid? Type mpesa, cash, or bank:', 'mpesa');
  if (!m) return;
  try {
    await functions.httpsCallable('ownerCashbookMarkPaid')({ entryId, paymentMethod: m.trim().toLowerCase() });
    await loadCashbookSummary(activeMonthKey, false);
  } catch (err) { alert('Error: ' + err.message); }
}

async function voidCashbookEntry(entryId) {
  if (!confirm('Remove this entry from your cashbook?')) return;
  try {
    await functions.httpsCallable('ownerCashbookVoidEntry')({ entryId });
    await loadCashbookSummary(activeMonthKey, false);
  } catch (err) { alert('Error: ' + err.message); }
}

async function exportCashbookCsv() {
  try {
    const res = await functions.httpsCallable('ownerCashbookExportCsv')({ monthKey: activeMonthKey });
    const blob = new Blob([res.data.csv || ''], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = res.data.filename || 'cashbook.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  } catch (err) { alert('Export failed: ' + err.message); }
}

function triggerPrintHtml(html) {
  const sheet = document.getElementById('printSheet');
  if (!sheet) return;
  sheet.innerHTML = html;
  window.print();
}

function printCashbookReceipt(entryId) {
  const all = [...(cachedCashbook?.entries || []), ...(cachedCashbook?.unpaidEntries || [])];
  const e = all.find(x => x.id === entryId); if (!e) return;
  triggerPrintHtml(`<h2>${escapeHtml(e.businessName || 'Receipt')}</h2><p>Date: ${escapeHtml(e.entryDate)}</p><hr style="margin:12px 0;"><p><strong>Customer:</strong> ${escapeHtml(e.customerName || 'Walk-in')}</p><p><strong>Details:</strong> ${escapeHtml(e.itemsSummary || e.categoryLabel)}</p><p><strong>Amount:</strong> ${fmtKES(e.amountKES)} (${escapeHtml(e.paymentMethod.toUpperCase())})</p>${e.mpesaRef ? `<p><strong>M-Pesa Ref:</strong> ${escapeHtml(e.mpesaRef)}</p>` : ''}<p style="margin-top:20px;font-size:12px;color:#64748b;">Private business receipt — not an eTIMS / KRA tax invoice.</p>`);
}

function printOrderReceipt(bookingId) {
  const b = cachedBookings.find(x => x.id === bookingId); if (!b) return;
  const rows = (b.selectedItems || []).map(i => `<tr><td>${Number(i.quantity) || 1}× ${escapeHtml(i.name)}</td><td style="text-align:right;">${fmtKES(i.lineTotalKES)}</td></tr>`).join('');
  triggerPrintHtml(`<h2>${escapeHtml(b.businessName || 'Receipt')}</h2><p>Order: ${escapeHtml(b.bookingRef || b.id)}</p><p>Customer: ${escapeHtml(b.customerName || '')}</p><hr style="margin:12px 0;"><table style="width:100%;border-collapse:collapse;">${rows}<tr><td><strong>Total</strong></td><td style="text-align:right;"><strong>${fmtKES(b.estimatedTotalKES)}</strong></td></tr></table><p style="margin-top:20px;font-size:12px;color:#64748b;">Private business receipt — not an eTIMS / KRA tax invoice.</p>`);
}

function printCashbookStatement() {
  const d = cachedCashbook || { summary: {}, entries: [] };
  const s = d.summary || {};
  const rows = (d.entries || []).map(e => `<tr><td style="padding:4px;border-bottom:1px solid #ddd;">${escapeHtml(e.entryDate)}</td><td style="padding:4px;border-bottom:1px solid #ddd;">${escapeHtml(e.customerName || e.categoryLabel)}</td><td style="padding:4px;border-bottom:1px solid #ddd;">${escapeHtml(e.paymentMethod.toUpperCase())}</td><td style="padding:4px;border-bottom:1px solid #ddd;text-align:right;">${e.type === 'money_in' ? '+' : '-'}${fmtKES(e.amountKES)}</td></tr>`).join('');
  triggerPrintHtml(`<h2>Cashbook Statement — ${escapeHtml(monthLabel(activeMonthKey))}</h2><p>Money In: <strong>${fmtKES(s.moneyInKES)}</strong> · Money Out: <strong>${fmtKES(s.moneyOutKES)}</strong> · Est. Profit: <strong>${fmtKES(s.estProfitKES)}</strong></p><table style="width:100%;border-collapse:collapse;margin-top:12px;font-size:13px;">${rows}</table><p style="margin-top:20px;font-size:12px;color:#64748b;">Private business record — not an eTIMS / KRA tax invoice.</p>`);
}

function openAccountModal() { renderAccountBilling(); document.getElementById('accountModal').style.display = 'flex'; }
function closeAccountModal() { document.getElementById('accountModal').style.display = 'none'; }
function renderAccountBilling() {
  const bal = Number(cachedWallet.balanceKES || 0);
  const price = Number(cachedWallet.smsPriceKES || 1) > 0 ? Number(cachedWallet.smsPriceKES || 1) : 1;
  const curMonth = new Date().toISOString().slice(0, 7);
  const sent = cachedWallet.monthKey === curMonth ? Number(cachedWallet.smsSentThisMonth || 0) : 0;
  const bEl = document.getElementById('accWalletBal'); if (bEl) bEl.textContent = 'KES ' + bal.toFixed(2);
  const lEl = document.getElementById('accSmsLeft'); if (lEl) lEl.textContent = String(Math.floor(bal / price));
  const mEl = document.getElementById('accSmsMonth'); if (mEl) mEl.textContent = String(sent);
  const rEl = document.getElementById('modalSmsRateText'); if (rEl) rEl.textContent = 'KES ' + price.toFixed(2) + ' / SMS';
  const body = document.getElementById('accountBillingBody'); if (!body) return;
  const pTop = cachedTopUps.filter(t => t.status === 'pending').map(t => `<div class="banner warn"><span>⏳ Top-up pending: KES ${Number(t.amountKES).toFixed(0)}</span></div>`).join('');
  const plans = cachedListings.map(l => `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.45rem 0;border-bottom:1px solid var(--border);font-size:0.82rem;"><div><strong>${escapeHtml(l.name)}</strong><div style="color:var(--muted);">${escapeHtml(l.standing.label)}</div></div><button type="button" class="btn-pay btn-sm" onclick="closeAccountModal();openPayModal('${escapeHtml(l.directoryId)}','${escapeHtml(l.id || l.slug)}');">Pay / Renew</button></div>`).join('');
  const txs = cachedTransactions.slice(0, 10).map(t => `<div style="display:flex;justify-content:space-between;font-size:0.76rem;padding:0.3rem 0;border-bottom:1px dashed var(--border);"><span>${t.type === 'credit' ? '+' : '-'}${Number(t.amountKES).toFixed(1)} · ${escapeHtml(t.description || '')}</span><strong>KES ${Number(t.balanceAfterKES || 0).toFixed(1)}</strong></div>`).join('');
  body.innerHTML = `${pTop}<div style="margin:0.65rem 0;"><strong style="font-size:0.82rem;">Annual Plans (KES 2,000/yr default)</strong>${plans || '<p style="font-size:0.8rem;color:var(--muted);">No businesses yet.</p>'}</div><details class="calm-details"><summary>SMS Statement (${cachedTransactions.length}) <span>▾</span></summary>${txs || '<p style="font-size:0.78rem;color:var(--muted);">No SMS transactions yet.</p>'}</details>`;
}

async function loadOwnerNotifications() {
  if (!currentUser) return;
  try {
    const res = await functions.httpsCallable('ownerListNotifications')({ limit: 40 });
    const d = res.data || {};
    cachedOwnerNotifications = Array.isArray(d.notifications) ? d.notifications : (Array.isArray(d.items) ? d.items : []);
    ownerNotifUnreadCount = typeof d.unreadCount === 'number' ? d.unreadCount : cachedOwnerNotifications.filter(n => !n.read).length;
    const badge = document.getElementById('ownerAlertBadge');
    if (badge) { badge.textContent = ownerNotifUnreadCount > 99 ? '99+' : String(ownerNotifUnreadCount); badge.style.display = ownerNotifUnreadCount > 0 ? 'inline-flex' : 'none'; }
    const body = document.getElementById('ownerAlertsBody'); if (!body) return;
    body.innerHTML = cachedOwnerNotifications.length ? cachedOwnerNotifications.map(n => `<div class="notif-card ${n.read ? '' : 'unread'}"><p style="font-size:0.84rem;margin-bottom:0.3rem;">${escapeHtml(n.message || '')}</p>${!n.read ? `<button type="button" class="btn-out btn-sm" onclick="markOwnerNotifRead('${escapeHtml(n.id)}')">Mark read</button>` : '<span style="font-size:0.72rem;color:var(--muted);">Read</span>'}</div>`).join('') : '<p style="color:var(--muted);text-align:center;padding:1.5rem 0;">No alerts yet.</p>';
  } catch (_) {}
}
function openOwnerAlertsDrawer() { document.getElementById('ownerAlertsBackdrop').style.display = 'block'; document.getElementById('ownerAlertsDrawer').classList.add('open'); loadOwnerNotifications(); }
function closeOwnerAlertsDrawer() { document.getElementById('ownerAlertsBackdrop').style.display = 'none'; document.getElementById('ownerAlertsDrawer').classList.remove('open'); }
async function markOwnerNotifRead(id) { try { await functions.httpsCallable('ownerMarkNotificationRead')({ notificationId: id }); loadOwnerNotifications(); } catch (_) {} }
async function markAllOwnerNotificationsRead() { try { await functions.httpsCallable('ownerMarkNotificationRead')({ markAll: true, all: true }); loadOwnerNotifications(); } catch (_) {} }

function openPayModal(directoryId, listingId) {
  const l = cachedListings.find(x => x.directoryId === directoryId && (x.id === listingId || x.slug === listingId)); if (!l) return;
  selectedPayListing = l;
  document.getElementById('payModalListingName').textContent = l.name || 'Your Business';
  document.getElementById('payAmountText').textContent = 'KES ' + (Number(l.annualPriceKES) > 0 ? Number(l.annualPriceKES) : 2000).toLocaleString('en-KE') + ' / year';
  document.getElementById('mpesaRefInput').value = '';
  document.getElementById('payModal').style.display = 'flex';
}
function closePayModal() { document.getElementById('payModal').style.display = 'none'; selectedPayListing = null; }
function openWalletTopUpModal() { document.getElementById('walletTopUpAmtInput').value = '100'; document.getElementById('walletMpesaRefInput').value = ''; document.getElementById('walletTopUpModal').style.display = 'flex'; }
function closeWalletTopUpModal() { document.getElementById('walletTopUpModal').style.display = 'none'; }
function setWalletTopUpAmount(amt) { document.getElementById('walletTopUpAmtInput').value = String(amt); }
function copyMpesaNumber(btnId) { copyTextSafe('0741986556').then(() => { const b = document.getElementById(btnId); if (b) { b.textContent = 'Copied!'; setTimeout(() => { b.textContent = 'Copy'; }, 1800); } }); }

async function submitPaymentNotification() {
  if (!selectedPayListing) return;
  const btn = document.getElementById('confirmPaidBtn'); btn.disabled = true; btn.textContent = 'Sending...';
  try {
    const res = await functions.httpsCallable('submitPaymentRequest')({ directoryId: selectedPayListing.directoryId, listingId: selectedPayListing.id || selectedPayListing.slug, businessId: selectedPayListing.isBusiness ? selectedPayListing.id : null, targetType: selectedPayListing.isBusiness ? 'business' : 'listing', mpesaReference: document.getElementById('mpesaRefInput').value.trim() });
    closePayModal(); alert(res.data?.message || 'Payment notice sent!');
  } catch (err) { alert('Error: ' + err.message); }
  finally { btn.disabled = false; btn.textContent = 'I have paid'; }
}

async function submitWalletTopUpNotification() {
  const amountKES = Number(document.getElementById('walletTopUpAmtInput').value);
  const mpesaReference = document.getElementById('walletMpesaRefInput').value.trim();
  if (!amountKES || amountKES < 10 || mpesaReference.length < 4) { alert('Enter amount (min 10) and M-Pesa code.'); return; }
  const btn = document.getElementById('confirmWalletTopUpBtn'); btn.disabled = true; btn.textContent = 'Sending...';
  try {
    const res = await functions.httpsCallable('submitWalletTopUp')({ amountKES, mpesaReference });
    closeWalletTopUpModal(); alert(res.data?.message || 'Top-up submitted!');
    if (currentUser) loadWalletAndStatement(currentUser.uid);
  } catch (err) { alert('Error: ' + err.message); }
  finally { btn.disabled = false; btn.textContent = 'Submit Top-Up'; }
}

function openShareModal(directoryId, listingId) {
  const l = cachedListings.find(x => x.directoryId === directoryId && (x.id === listingId || x.slug === listingId)); if (!l) return;
  const slug = l.slug || l.id;
  const liveUrl = `https://kedirectory.co.ke/${encodeURIComponent(l.directorySlug || l.directoryId)}/${encodeURIComponent(slug)}/`;
  const shopUrl = l.bookingsEnabled ? `${liveUrl}#shop` : '';
  const primary = shopUrl || liveUrl;
  const msg = l.bookingsEnabled ? `Check out ${l.name} (${l.directoryName}) — see prices & order direct (0% fees): ${shopUrl}` : `Find ${l.name} (${l.directoryName}) on Kedirectory: ${liveUrl}`;
  activeSharePayload = { name: l.name, liveUrl, bookingUrl: shopUrl, maps: primary, bio: `${l.name} — ${l.directoryName}\n${primary}`, html: `<a href="${liveUrl}" target="_blank" rel="noopener">${escapeHtml(l.name)} on Kedirectory</a>`, shareMsg: msg };
  document.getElementById('shareModalBizName').textContent = l.name;
  document.getElementById('shareLiveUrlText').textContent = liveUrl;
  document.getElementById('shareBookingLinkWrap').style.display = l.bookingsEnabled ? 'block' : 'none';
  if (shopUrl) document.getElementById('shareBookingUrlText').textContent = shopUrl;
  document.getElementById('shareWaBtn').href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  document.getElementById('shareFbBtn').href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(primary)}`;
  document.getElementById('shareXBtn').href = `https://twitter.com/intent/tweet?text=${encodeURIComponent(l.name)}&url=${encodeURIComponent(primary)}`;
  document.getElementById('shareHtmlSnippet').textContent = activeSharePayload.html;
  document.getElementById('shareNativeBtn').style.display = typeof navigator.share === 'function' ? 'block' : 'none';
  document.getElementById('shareFeedbackToast').textContent = '';
  document.getElementById('shareModal').style.display = 'flex';
}
function closeShareModal() { document.getElementById('shareModal').style.display = 'none'; activeSharePayload = null; }
function copyShareField(kind, btn) {
  if (!activeSharePayload) return;
  const val = activeSharePayload[kind === 'live' ? 'liveUrl' : (kind === 'booking' ? 'bookingUrl' : kind)] || activeSharePayload.liveUrl;
  copyTextSafe(val).then(() => { document.getElementById('shareFeedbackToast').textContent = '✅ Copied!'; if (btn) { const o = btn.textContent; btn.textContent = 'Copied!'; setTimeout(() => { btn.textContent = o; }, 1600); } });
}
function nativeShareBusiness() { if (activeSharePayload && navigator.share) navigator.share({ title: activeSharePayload.name, text: activeSharePayload.shareMsg, url: activeSharePayload.bookingUrl || activeSharePayload.liveUrl }).catch(() => {}); }
function logout() { auth.signOut().then(() => { window.location.href = 'index.html'; }); }

function openValueReportModal(mk) {
  if (mk) valueReportMonthKey = mk;
  else valueReportMonthKey = getEatToday().slice(0, 7);
  document.getElementById('valueReportModal').style.display = 'flex';
  loadMonthlyValueReport(valueReportMonthKey);
}

function closeValueReportModal() {
  const m = document.getElementById('valueReportModal');
  if (m) m.style.display = 'none';
}

async function loadMonthlyValueReport(mk) {
  valueReportMonthKey = mk || getEatToday().slice(0, 7);
  const body = document.getElementById('valueReportBody');
  if (!body) return;
  if (valueReportCache[valueReportMonthKey]) {
    renderMonthlyValueReport(valueReportCache[valueReportMonthKey]);
    return;
  }
  body.innerHTML = '<p style="color:var(--muted);font-size:0.86rem;padding:1rem 0;">Building your ' + escapeHtml(monthLabel(valueReportMonthKey)) + ' report...</p>';
  try {
    const res = await functions.httpsCallable('ownerGetMonthlyValueReport')({ monthKey: valueReportMonthKey });
    if (res && res.data && res.data.success) {
      valueReportCache[valueReportMonthKey] = res.data;
      renderMonthlyValueReport(res.data);
    } else {
      throw new Error('Empty report response');
    }
  } catch (err) {
    body.innerHTML = '<div class="banner danger"><span>Could not load report: ' + escapeHtml(err.message || err) + '</span></div>';
  }
}

function buildValueReportShareText(rep) {
  const t = rep.totals || {};
  const lines = [
    '📊 Monthly Shop Value Report — ' + monthLabel(rep.monthKey),
    '• Page Views: ' + Number(t.views || 0).toLocaleString('en-KE'),
    '• Customer Clicks: ' + Number(t.totalClicks || 0).toLocaleString('en-KE') + ' (Calls: ' + Number(t.callClicks || 0) + ', WA: ' + Number(t.whatsappClicks || 0) + ', Maps: ' + Number(t.mapClicks || 0) + ', Shop: ' + Number(t.bookClicks || 0) + ')',
    '• Orders Received: ' + Number(t.ordersReceived || 0) + ' (' + fmtKES(t.ordersConfirmedKES || 0) + ' confirmed)',
    '• Cashbook Sales: ' + fmtKES(t.cashbookMoneyInKES || 0),
    '• Kedirectory Fee: KES 0 commission (you keep 100%)'
  ];
  return lines.join('\n');
}

function shareValueReportWhatsApp() {
  const rep = valueReportCache[valueReportMonthKey];
  if (!rep) return;
  const txt = buildValueReportShareText(rep);
  window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
}

function printValueReport() {
  const rep = valueReportCache[valueReportMonthKey];
  if (!rep) return;
  const t = rep.totals || {};
  const bizRows = (rep.businesses || []).map(b =>
    '<tr>' +
      '<td style="padding:6px;border-bottom:1px solid #e2e8f0;"><strong>' + escapeHtml(b.name) + '</strong><br><span style="font-size:11px;color:#64748b;">' + escapeHtml(b.locationDisplay) + '</span></td>' +
      '<td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">' + Number(b.views || 0) + '</td>' +
      '<td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">' + Number(b.totalClicks || 0) + '</td>' +
      '<td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">' + Number(b.ordersReceived || 0) + '</td>' +
      '<td style="padding:6px;border-bottom:1px solid #e2e8f0;text-align:right;">' + fmtKES(b.cashbookSalesKES || b.ordersConfirmedKES || 0) + '</td>' +
    '</tr>'
  ).join('');
  triggerPrintHtml(
    '<h2>📊 Monthly Shop Value Report — ' + escapeHtml(monthLabel(rep.monthKey)) + '</h2>' +
    '<p style="color:#475569;margin-bottom:12px;">Generated from Kedirectory · 0% Commission</p>' +
    '<p><strong>Views:</strong> ' + Number(t.views || 0) + ' · <strong>Clicks:</strong> ' + Number(t.totalClicks || 0) + ' · <strong>Orders:</strong> ' + Number(t.ordersReceived || 0) + ' · <strong>Cashbook Sales:</strong> ' + fmtKES(t.cashbookMoneyInKES || 0) + '</p>' +
    '<table style="width:100%;border-collapse:collapse;margin-top:12px;font-size:13px;">' +
      '<thead><tr style="background:#f8fafc;"><th style="text-align:left;padding:6px;">Business</th><th style="text-align:right;padding:6px;">Views</th><th style="text-align:right;padding:6px;">Clicks</th><th style="text-align:right;padding:6px;">Orders</th><th style="text-align:right;padding:6px;">Sales</th></tr></thead>' +
      '<tbody>' + bizRows + '</tbody>' +
    '</table>' +
    '<p style="margin-top:16px;"><strong>Top Tip:</strong> ' + escapeHtml(rep.topSuggestion || '') + '</p>' +
    '<p style="margin-top:16px;font-size:12px;color:#64748b;">Kedirectory Annual Plan: KES 2,000/yr (~KES 167/mo) · 0% Commission</p>'
  );
}

function renderMonthlyValueReport(rep) {
  const body = document.getElementById('valueReportBody');
  if (!body || !rep) return;
  const t = rep.totals || {};
  const businesses = Array.isArray(rep.businesses) ? rep.businesses : [];
  const salesShown = Number(t.cashbookMoneyInKES || 0) > 0 ? t.cashbookMoneyInKES : t.ordersConfirmedKES;
  const prevMk = shiftMonth(rep.monthKey, -1);
  const nextMk = shiftMonth(rep.monthKey, 1);
  const isFutureNext = nextMk > getEatToday().slice(0, 7);

  body.innerHTML =
    '<div class="month-bar">' +
      '<button type="button" class="btn-out btn-sm" onclick="loadMonthlyValueReport(\'' + escapeHtml(prevMk) + '\')">‹ Prev</button>' +
      '<strong style="font-size:0.94rem;">' + escapeHtml(monthLabel(rep.monthKey)) + '</strong>' +
      '<button type="button" class="btn-out btn-sm" ' + (isFutureNext ? 'disabled' : '') + ' onclick="loadMonthlyValueReport(\'' + escapeHtml(nextMk) + '\')">Next ›</button>' +
    '</div>' +
    '<div class="today-nums" style="grid-template-columns:repeat(2,1fr);">' +
      '<div class="stat-tile"><div class="lbl">Page Views</div><div class="val" style="color:var(--primary);">' + Number(t.views || 0).toLocaleString('en-KE') + '</div></div>' +
      '<div class="stat-tile"><div class="lbl">Customer Clicks</div><div class="val" style="color:var(--accent);">' + Number(t.totalClicks || 0).toLocaleString('en-KE') + '</div></div>' +
      '<div class="stat-tile"><div class="lbl">Orders Received</div><div class="val" style="color:var(--booking);">' + Number(t.ordersReceived || 0) + '</div></div>' +
      '<div class="stat-tile"><div class="lbl">Sales Tracked</div><div class="val" style="color:var(--success);font-size:1.02rem;">' + fmtKES(salesShown) + '</div></div>' +
    '</div>' +
    '<div class="card" style="padding:0.7rem 0.85rem;font-size:0.79rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.4rem;">' +
      '<span>📞 Calls: <strong>' + Number(t.callClicks || 0) + '</strong></span>' +
      '<span>💬 WA: <strong>' + Number(t.whatsappClicks || 0) + '</strong></span>' +
      '<span>📍 Maps: <strong>' + Number(t.mapClicks || 0) + '</strong></span>' +
      '<span>🛍️ Shop: <strong>' + Number(t.bookClicks || 0) + '</strong></span>' +
    '</div>' +
    '<div class="banner ok" style="font-size:0.8rem;"><span>✅ <strong>0% Commission Kept:</strong> All clicks &amp; sales went straight to you (plan works out to ~KES 167/mo).</span></div>' +
    '<div class="card" style="background:#fffbeb;border-color:#fde68a;">' +
      '<strong style="font-size:0.82rem;color:#92400e;">💡 Top Next Suggestion</strong>' +
      '<p style="font-size:0.82rem;color:#78350f;margin:0.25rem 0 0;">' + escapeHtml(rep.topSuggestion || '') + '</p>' +
    '</div>' +
    businesses.map(b =>
      '<div class="card" style="padding:0.75rem 0.85rem;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;">' +
          '<strong style="font-size:0.88rem;">' + escapeHtml(b.name) + '</strong>' +
          (b.reviewCount > 0 ? '<span class="badge b-amber">★ ' + Number(b.avgRating || 0).toFixed(1) + ' (' + b.reviewCount + ')</span>' : '<span class="badge b-gray">Health ' + b.healthScore + '/100</span>') +
        '</div>' +
        '<div style="font-size:0.76rem;color:var(--muted);margin-top:0.25rem;">' +
          b.views + ' views · ' + b.totalClicks + ' clicks (📞 ' + b.callClicks + ' · 💬 ' + b.whatsappClicks + ' · 📍 ' + b.mapClicks + ' · 🛍️ ' + b.bookClicks + ') · ' + b.ordersReceived + ' orders' +
        '</div>' +
      '</div>'
    ).join('') +
    '<div class="modal-actions">' +
      '<button type="button" class="btn-pay" onclick="shareValueReportWhatsApp()">💬 Share WhatsApp</button>' +
      '<button type="button" class="btn-out" onclick="printValueReport()">🖨 Print / PDF</button>' +
    '</div>';
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeOwnerAlertsDrawer(); closeShareModal(); closeAccountModal(); closeCashbookModal(); closePaidDoneModal(); closeValueReportModal(); } });
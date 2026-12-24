import './styles/dashboard.css';
import { CHANNEL_COLORS, DATE_RANGES, getDefaultState } from './data/demo.js';
import { loadState, saveState } from './data/storage.js';
import { destroyAllCharts, renderChart, verticalCrosshairPlugin } from './ui/charts.js';
import { renderIcons } from './ui/icons.js';

window.AVATAR_FALLBACK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' rx='40' fill='%23EEF2FF'/%3E%3Ccircle cx='40' cy='31' r='13' fill='%23818CF8'/%3E%3Cpath d='M16 70c4-14 14-21 24-21s20 7 24 21' fill='%234F46E5'/%3E%3C/svg%3E";
window.THUMB_FALLBACK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'%3E%3Crect width='80' height='80' rx='12' fill='%23EEF2FF'/%3E%3Cpath d='M22 54l12-16 10 12 8-10 10 14H22z' fill='%234F46E5'/%3E%3Ccircle cx='30' cy='28' r='6' fill='%23F59E0B'/%3E%3C/svg%3E";

let state = loadState();

// UI Runtime State (non-persisted)
const ui = {
  activeTab: 'overview',
  dateRange: 'sep2026',
  revenueView: 'monthly', // monthly | weekly | quarterly
  channelMetric: 'leads', // leads | revenue | budget
  overviewFilterOpen: false,
  crossFilterChannel: null, // e.g. 'Paid Search' from donut click
  drilldownNote: null,
  tables: {
    overviewCampaigns: { search: '', status: 'all', channel: 'all', sortBy: 'createdAt', sortDir: 'desc', page: 1, pageSize: 4, selected: new Set() },
    campaigns: { search: '', status: 'all', channel: 'all', sortBy: 'createdAt', sortDir: 'desc', page: 1, pageSize: 8, selected: new Set() },
    analytics: { search: '', status: 'all', channel: 'all', sortBy: 'revenue', sortDir: 'desc', page: 1, pageSize: 6, selected: new Set() },
    leads: { search: '', stage: 'all', channel: 'all', sortBy: 'score', sortDir: 'desc', page: 1, pageSize: 6, selected: new Set() },
    audience: { search: '', status: 'all', sortBy: 'size', sortDir: 'desc', page: 1, pageSize: 6, selected: new Set() },
  },
  revenueSeriesVisible: { revenue: true, spend: true },
  donutHiddenIndices: new Set(),
};

// Formatting and feedback
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCurrency(num) {
  return '$' + Math.round(num).toLocaleString('en-US');
}

function formatCompactCurrency(num) {
  if (num >= 1000) {
    const val = (num / 1000).toFixed(1).replace(/\.0$/, '');
    return '$' + val + 'K';
  }
  return '$' + Math.round(num);
}

function formatNumber(num) {
  return Math.round(num).toLocaleString('en-US');
}

function getStatusBadge(status) {
  const map = {
    Active: 'bg-[#ECFDF5] text-[#059669]',
    Won: 'bg-[#ECFDF5] text-[#059669]',
    Published: 'bg-[#ECFDF5] text-[#059669]',
    Scheduled: 'bg-[#F5F3FF] text-[#6D28D9]',
    Proposal: 'bg-[#F5F3FF] text-[#6D28D9]',
    Qualified: 'bg-[#EEF2FF] text-[#4F46E5]',
    Contacted: 'bg-[#FFFBEB] text-[#D97706]',
    Draft: 'bg-[#FFFBEB] text-[#D97706]',
    Pending: 'bg-[#FFFBEB] text-[#D97706]',
    Paused: 'bg-[#FEF2F2] text-[#DC2626]',
  };
  const cls = map[status] || 'bg-slate-100 text-slate-600';
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${cls}">${escapeHtml(status)}</span>`;
}

function getChannelIcon(channel) {
  const c = (channel || '').toLowerCase();
  if (c.includes('meta') || c.includes('ads')) return 'layers';
  if (c.includes('search') || c.includes('organic')) return 'search';
  if (c.includes('email')) return 'mail';
  return 'users';
}

function animateCountUp(el, target, formatter, duration = 520) {
  if (!el) return;
  const startVal = 0;
  const startTime = performance.now();
  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = startVal + (target - startVal) * eased;
    el.textContent = formatter(current);
    if (progress < 1) requestAnimationFrame(step);
    else el.textContent = formatter(target);
  }
  requestAnimationFrame(step);
}

window.showToast = function (message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const colors = {
    success: 'border-[#C7D2FE] bg-white text-[#0F172A]',
    info: 'border-[#E5E7F0] bg-white text-[#0F172A]',
    warning: 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]',
    error: 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]',
  };
  const iconMap = {
    success: '<i data-lucide="check-circle-2" class="w-4 h-4 text-[#059669] shrink-0"></i>',
    info: '<i data-lucide="info" class="w-4 h-4 text-[#4F46E5] shrink-0"></i>',
    warning: '<i data-lucide="alert-triangle" class="w-4 h-4 text-[#F59E0B] shrink-0"></i>',
    error: '<i data-lucide="x-circle" class="w-4 h-4 text-[#DC2626] shrink-0"></i>',
  };
  const toast = document.createElement('div');
  toast.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-dropdown text-[13px] font-medium animate-modal ${colors[type] || colors.info}`;
  toast.innerHTML = `${iconMap[type] || iconMap.info}<span class="flex-1">${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  renderIcons(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-6px)';
    toast.style.transition = 'all 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 3200);
};

// Overview metrics
function computeOverviewKPIs() {
  const range = DATE_RANGES[ui.dateRange] || DATE_RANGES.sep2026;
  const totalRev = state.campaigns.reduce((s, c) => s + Number(c.revenue || 0), 0);
  const totalLeads = state.campaigns.reduce((s, c) => s + Number(c.leads || 0), 0);
  const avgConv = state.campaigns.length
    ? state.campaigns.reduce((s, c) => s + Number(c.conversion || 0), 0) / state.campaigns.length
    : 0;
  return {
    revenue: Math.round(totalRev * range.revMult),
    leads: Math.round(totalLeads * range.leadMult),
    conversion: Math.max(0, Number((avgConv + range.convDelta).toFixed(2))),
    range,
  };
}

function computeChannelMix(metric = 'leads') {
  const groups = ['Organic Search', 'Paid Search', 'Social Media', 'Email'];
  const totals = { 'Organic Search': 0, 'Paid Search': 0, 'Social Media': 0, 'Email': 0 };
  state.campaigns.forEach((c) => {
    const g = groups.includes(c.mixGroup) ? c.mixGroup : 'Paid Search';
    if (metric === 'revenue') totals[g] += Number(c.revenue || 0);
    else if (metric === 'budget') totals[g] += Number(c.budget || 0);
    else totals[g] += Number(c.leads || 0);
  });
  const grand = Object.values(totals).reduce((a, b) => a + b, 0) || 1;
  return {
    labels: groups,
    values: groups.map((g) => totals[g]),
    percentages: groups.map((g) => Math.round((totals[g] / grand) * 100)),
    grandTotal: grand,
  };
}

// Navigation and overlays
window.navigateTo = function (tab) {
  ui.activeTab = tab;
  closeAllDropdowns();
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-nav') === tab);
  });
  document.querySelectorAll('[data-mobile-nav]').forEach((btn) => {
    const isActive = btn.getAttribute('data-mobile-nav') === tab;
    btn.classList.toggle('bg-[#EEF2FF]', isActive);
    btn.classList.toggle('text-[#3730A3]', isActive);
    btn.classList.toggle('font-semibold', isActive);
  });
  renderCurrentView();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.toggleDropdown = function (id) {
  const el = document.getElementById(id);
  if (!el) return;
  const wasHidden = el.classList.contains('hidden');
  closeAllDropdowns();
  if (wasHidden) {
    el.classList.remove('hidden');
    if (id === 'notifDropdown') renderNotifications();
  }
};

window.closeAllDropdowns = function () {
  ['notifDropdown', 'profileDropdown', 'dateRangeDropdown'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
};

window.openMobileDrawer = function () {
  const el = document.getElementById('mobileDrawer');
  if (el) el.classList.remove('hidden');
};

window.closeMobileDrawer = function () {
  const el = document.getElementById('mobileDrawer');
  if (el) el.classList.add('hidden');
};

function openModal(html, maxWidth = 'max-w-lg') {
  const overlay = document.getElementById('modalOverlay');
  const content = document.getElementById('modalContent');
  if (!overlay || !content) return;
  content.className = `relative w-full ${maxWidth} bg-white rounded-2xl border border-[#E5E7F0] shadow-2xl z-10 overflow-hidden animate-modal max-h-[90vh] flex flex-col`;
  content.innerHTML = html;
  overlay.classList.remove('hidden');
  renderIcons(content);
}

window.closeModal = function () {
  const overlay = document.getElementById('modalOverlay');
  if (overlay) overlay.classList.add('hidden');
};

function openDrawer(html) {
  const overlay = document.getElementById('drawerOverlay');
  const content = document.getElementById('drawerContent');
  if (!overlay || !content) return;
  content.innerHTML = html;
  overlay.classList.remove('hidden');
  renderIcons(content);
}

window.closeDrawer = function () {
  const overlay = document.getElementById('drawerOverlay');
  if (overlay) overlay.classList.add('hidden');
};

// Global Escape key & outside click
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    closeDrawer();
    closeMobileDrawer();
    closeAllDropdowns();
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openGlobalSearch();
  }
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('#notifWrapper') && !e.target.closest('#profileWrapper') && !e.target.closest('#dateRangeWrapper')) {
    closeAllDropdowns();
  }
});

// Notifications and search
function renderNotifications() {
  const list = document.getElementById('notifList');
  const badge = document.getElementById('notifUnreadBadge');
  const dot = document.getElementById('notifDot');
  const unread = state.notifications.filter((n) => !n.read).length;
  if (badge) badge.textContent = unread > 0 ? `${unread} baru` : 'Semua dibaca';
  if (dot) dot.classList.toggle('hidden', unread === 0);
  if (!list) return;

  list.innerHTML = state.notifications.map((n) => `
    <button onclick="toggleNotificationRead('${n.id}')" class="w-full text-left px-4 py-3 hover:bg-[#F8FAFC] transition-colors flex items-start gap-3 ${n.read ? 'opacity-65' : 'bg-[#EEF2FF]/35'}">
      <span class="mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-slate-300' : 'bg-[#F59E0B]'}"></span>
      <div class="flex-1 min-w-0">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[13px] font-semibold text-[#0F172A] truncate">${escapeHtml(n.title)}</p>
          <span class="text-[11px] text-[#64748B] shrink-0">${escapeHtml(n.time)}</span>
        </div>
        <p class="text-[12px] text-[#475569] mt-0.5 leading-snug">${escapeHtml(n.desc)}</p>
      </div>
    </button>
  `).join('');
}

window.toggleNotificationRead = function (id) {
  const item = state.notifications.find((n) => n.id === id);
  if (item) {
    item.read = !item.read;
    saveState(state);
    renderNotifications();
  }
};

window.markAllNotificationsRead = function () {
  state.notifications.forEach((n) => { n.read = true; });
  saveState(state);
  renderNotifications();
  showToast('Semua notifikasi ditandai sudah dibaca', 'success');
};

window.openGlobalSearch = function () {
  openModal(`
    <div class="p-4 border-b border-[#E5E7F0] flex items-center gap-3">
      <i data-lucide="search" class="w-4 h-4 text-[#4F46E5]"></i>
      <input id="globalSearchInput" type="text" placeholder="Cari campaign, lead, atau segmen audience..." oninput="renderGlobalSearchResults(this.value)" class="flex-1 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none" autofocus />
      <button aria-label="Tutup dialog" onclick="closeModal()" class="p-1 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <div id="globalSearchResults" class="p-3 max-h-80 overflow-y-auto space-y-1.5"></div>
  `, 'max-w-xl');
  setTimeout(() => {
    const inp = document.getElementById('globalSearchInput');
    if (inp) inp.focus();
    renderGlobalSearchResults('');
  }, 40);
};

window.renderGlobalSearchResults = function (query) {
  const box = document.getElementById('globalSearchResults');
  if (!box) return;
  const q = (query || '').trim().toLowerCase();
  const cmpHits = state.campaigns.filter((c) => !q || c.name.toLowerCase().includes(q) || c.channel.toLowerCase().includes(q)).slice(0, 4);
  const leadHits = state.leads.filter((l) => !q || l.name.toLowerCase().includes(q) || l.company.toLowerCase().includes(q)).slice(0, 3);
  const audHits = state.audience.filter((a) => !q || a.name.toLowerCase().includes(q)).slice(0, 3);

  if (!cmpHits.length && !leadHits.length && !audHits.length) {
    box.innerHTML = `<div class="py-8 text-center text-sm text-[#64748B]">Tidak ada hasil untuk "${escapeHtml(query)}"</div>`;
    return;
  }

  let html = '';
  if (cmpHits.length) {
    html += `<div class="px-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Campaigns</div>`;
    html += cmpHits.map((c) => `
      <button onclick="closeModal(); navigateTo('campaigns'); openCampaignDetail('${c.id}')" class="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EEF2FF] text-left transition-colors">
        <div><div class="text-[13px] font-semibold text-[#0F172A]">${escapeHtml(c.name)}</div><div class="text-[11.5px] text-[#64748B]">${escapeHtml(c.channel)} · ${formatCompactCurrency(c.budget)}</div></div>
        ${getStatusBadge(c.status)}
      </button>
    `).join('');
  }
  if (leadHits.length) {
    html += `<div class="px-2 pt-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Leads</div>`;
    html += leadHits.map((l) => `
      <button onclick="closeModal(); navigateTo('leads'); openLeadDetail('${l.id}')" class="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EEF2FF] text-left transition-colors">
        <div><div class="text-[13px] font-semibold text-[#0F172A]">${escapeHtml(l.name)}</div><div class="text-[11.5px] text-[#64748B]">${escapeHtml(l.company)} · Score ${l.score}</div></div>
        ${getStatusBadge(l.stage)}
      </button>
    `).join('');
  }
  if (audHits.length) {
    html += `<div class="px-2 pt-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Audience Segments</div>`;
    html += audHits.map((a) => `
      <button onclick="closeModal(); navigateTo('audience');" class="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#EEF2FF] text-left transition-colors">
        <div><div class="text-[13px] font-semibold text-[#0F172A]">${escapeHtml(a.name)}</div><div class="text-[11.5px] text-[#64748B]">${formatNumber(a.size)} contacts</div></div>
        ${getStatusBadge(a.status)}
      </button>
    `).join('');
  }
  box.innerHTML = html;
};

// Overview charts
function renderRevenueBarChart(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const kpi = computeOverviewKPIs();
  const totalRev = kpi.revenue;
  const totalSpend = Math.round(state.campaigns.reduce((s, c) => s + Number(c.budget || 0), 0) * kpi.range.revMult * 1.9);

  let labels, revData, spendData;
  if (ui.revenueView === 'weekly') {
    labels = [['Mon', 'Sep 21'], ['Tue', 'Sep 22'], ['Wed', 'Sep 23'], ['Thu', 'Sep 24'], ['Fri', 'Sep 25'], ['Sat', 'Sep 26']];
    revData = [0.14, 0.19, 0.16, 0.22, 0.18, 0.11].map((p) => Math.round(totalRev * p));
    spendData = [0.13, 0.18, 0.15, 0.20, 0.19, 0.15].map((p) => Math.round(totalSpend * p));
  } else if (ui.revenueView === 'quarterly') {
    labels = [['Q1', 'Jan–Mar'], ['Q2', 'Apr–Jun'], ['Q3', 'Jul–Sep'], ['Q4', 'Est. Oct–Dec']];
    revData = [0.68, 0.84, 1.0, 1.18].map((p) => Math.round(totalRev * p));
    spendData = [0.62, 0.74, 0.82, 0.94].map((p) => Math.round(totalSpend * p));
  } else {
    // Exact 1:1 screenshot Monthly view: 4 weeks
    labels = [['Week 1', 'Sep 1 – 7'], ['Week 2', 'Sep 8 – 14'], ['Week 3', 'Sep 15 – 21'], ['Week 4', 'Sep 22 – 30']];
    const baseScale = totalRev / 128420;
    revData = [84000, 128000, 106000, 145000].map((v) => Math.round(v * Math.max(0.35, baseScale)));
    spendData = [41000, 78000, 65000, 89000].map((v) => Math.round(v * Math.max(0.35, baseScale)));
  }

  renderChart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Revenue',
          data: revData,
          backgroundColor: '#3730A3',
          hoverBackgroundColor: '#4F46E5',
          borderRadius: { topLeft: 6, topRight: 6 },
          borderSkipped: 'bottom',
          barPercentage: 0.78,
          categoryPercentage: 0.56,
          hidden: !ui.revenueSeriesVisible.revenue,
        },
        {
          label: 'Marketing Spend',
          data: spendData,
          backgroundColor: '#A5B4FC',
          hoverBackgroundColor: '#818CF8',
          borderRadius: { topLeft: 6, topRight: 6 },
          borderSkipped: 'bottom',
          barPercentage: 0.78,
          categoryPercentage: 0.56,
          hidden: !ui.revenueSeriesVisible.spend,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      onClick: (evt, elements) => {
        if (elements && elements.length) {
          const idx = elements[0].index;
          const periodLabel = Array.isArray(labels[idx]) ? labels[idx].join(' · ') : labels[idx];
          const rev = revData[idx] || 0;
          const sp = spendData[idx] || 1;
          const roi = (rev / sp).toFixed(2);
          ui.drilldownNote = `${periodLabel}: Revenue ${formatCurrency(rev)} vs Spend ${formatCurrency(sp)} (ROAS ${roi}x)`;
          const banner = document.getElementById('revenueDrilldownBanner');
          if (banner) {
            banner.innerHTML = `
              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] text-[12px] text-[#3730A3] mt-3">
                <span class="font-medium">${escapeHtml(ui.drilldownNote)}</span>
                <button onclick="document.getElementById('revenueDrilldownBanner').innerHTML=''" class="text-[#4F46E5] hover:underline font-semibold">Tutup</button>
              </div>`;
          }
          showToast(`Drill-down: ${periodLabel} (ROAS ${roi}x)`, 'info');
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A',
          titleColor: '#F8FAFC',
          bodyColor: '#E2E8F0',
          padding: 12,
          cornerRadius: 10,
          displayColors: true,
          callbacks: {
            title: (items) => {
              const lbl = items[0]?.label || '';
              return lbl.replace(',', ' · ');
            },
            label: (ctx) => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`,
            afterBody: (items) => {
              if (items.length >= 2 && items[1].parsed.y > 0) {
                const ratio = (items[0].parsed.y / items[1].parsed.y).toFixed(2);
                return `\n ROAS: ${ratio}x`;
              }
              return '';
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: '#64748B',
            font: { family: 'Inter', size: 11.5, weight: 500 },
            padding: 6,
          }
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: {
            color: '#F1F5F9',
            tickBorderDash: [4, 4],
          },
          ticks: {
            color: '#94A3B8',
            font: { family: 'Inter', size: 11 },
            maxTicksLimit: 5,
            callback: (val) => val === 0 ? '$0' : '$' + Math.round(val / 1000) + 'K',
          }
        }
      }
    },
    plugins: [verticalCrosshairPlugin]
  });
}

function renderChannelDonutChart(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const mix = computeChannelMix(ui.channelMetric);
  const bgColors = mix.labels.map((l) => CHANNEL_COLORS[l]);

  renderChart(canvas, {
    type: 'doughnut',
    data: {
      labels: mix.labels,
      datasets: [{
        data: mix.values.map((v, i) => ui.donutHiddenIndices.has(i) ? 0 : v),
        backgroundColor: bgColors,
        hoverOffset: 5,
        borderWidth: 2,
        borderColor: '#FFFFFF',
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '68%',
      onClick: (evt, elements) => {
        if (elements && elements.length) {
          const idx = elements[0].index;
          const clickedChannel = mix.labels[idx];
          setOverviewChannel(ui.crossFilterChannel === clickedChannel ? null : clickedChannel);
          showToast(
            ui.crossFilterChannel ? `Filter aktif: ${ui.crossFilterChannel}` : 'Cross-filter channel direset',
            'info'
          );
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A',
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (ctx) => {
              const val = ctx.parsed;
              const formatted = ui.channelMetric === 'leads' ? `${formatNumber(val)} leads` : formatCurrency(val);
              return ` ${ctx.label}: ${formatted} (${mix.percentages[ctx.dataIndex]}%)`;
            }
          }
        }
      }
    }
  });
}

// View router
function renderCurrentView() {
  destroyAllCharts();
  const root = document.getElementById('appRoot');
  if (!root) return;

  if (ui.activeTab === 'overview') renderOverviewPage(root);
  else if (ui.activeTab === 'campaigns') renderCampaignsPage(root);
  else if (ui.activeTab === 'analytics') renderAnalyticsPage(root);
  else if (ui.activeTab === 'leads') renderLeadsPage(root);
  else if (ui.activeTab === 'audience') renderAudiencePage(root);

  renderIcons();
}

// Overview
function renderOverviewPage(root) {
  const kpi = computeOverviewKPIs();
  const mix = computeChannelMix(ui.channelMetric);
  const metricLabel = ui.channelMetric === 'revenue' ? 'Total Revenue' : ui.channelMetric === 'budget' ? 'Total Budget' : 'Total Leads';
  const centerDisplay = ui.channelMetric === 'leads' ? formatNumber(mix.grandTotal) : formatCompactCurrency(mix.grandTotal);

  root.innerHTML = `
    <!-- Page Header Row -->
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5 animate-fade-up">
      <div>
        <h1 class="text-[24px] font-semibold tracking-tight text-[#0F172A] leading-tight">Marketing overview</h1>
        <p class="text-[13px] text-[#64748B] mt-0.5">Track performance, optimize campaigns, and grow your audience.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2.5">
        <!-- Date Range Selector -->
        <div class="relative" id="dateRangeWrapper">
          <button onclick="toggleDropdown('dateRangeDropdown')" class="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-[#E5E7F0] rounded-lg shadow-xs transition-colors">
            <i data-lucide="calendar" class="w-4 h-4 text-[#64748B]"></i>
            <span>${escapeHtml(kpi.range.label)}</span>
            <i data-lucide="chevron-down" class="w-3.5 h-3.5 text-[#64748B]"></i>
          </button>
          <div id="dateRangeDropdown" class="hidden absolute right-0 mt-1.5 w-52 bg-white rounded-xl border border-[#E5E7F0] shadow-dropdown z-40 py-1 animate-modal">
            ${Object.entries(DATE_RANGES).map(([key, obj]) => `
              <button onclick="setDateRange('${key}')" class="w-full px-3.5 py-2 text-left text-[13px] flex items-center justify-between hover:bg-[#EEF2FF] ${ui.dateRange === key ? 'text-[#4F46E5] font-semibold bg-[#EEF2FF]/60' : 'text-[#475569]'}">
                <span>${escapeHtml(obj.label)}</span>
                ${ui.dateRange === key ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ''}
              </button>
            `).join('')}
          </div>
        </div>

        <!-- Filter Button -->
        <button onclick="toggleOverviewFilter()" class="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-medium ${ui.overviewFilterOpen ? 'text-[#4F46E5] bg-[#EEF2FF] border-[#C7D2FE]' : 'text-[#0F172A] bg-white hover:bg-[#F8FAFC] border-[#E5E7F0]'} border rounded-lg shadow-xs transition-colors">
          <i data-lucide="filter" class="w-3.5 h-3.5"></i>
          <span>Filter</span>
        </button>

        <!-- + Create campaign -->
        <button onclick="openCampaignFormModal()" class="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg shadow-sm transition-colors">
          <i data-lucide="plus" class="w-4 h-4"></i>
          <span>Create campaign</span>
        </button>
      </div>
    </div>

    <!-- Optional Inline Filter Bar -->
    <div id="overviewFilterBar" class="${ui.overviewFilterOpen ? '' : 'hidden'} mb-5 p-3.5 bg-white rounded-2xl border border-[#E5E7F0] shadow-card flex flex-wrap items-center gap-3 animate-fade-up">
      <span class="text-[12px] font-semibold text-[#475569] uppercase tracking-wider">Quick Filter:</span>
      <select onchange="updateTableFilter('overviewCampaigns', 'status', this.value)" class="text-[13px] px-3 py-1.5 rounded-lg border border-[#E5E7F0] bg-[#F8FAFC] text-[#0F172A] focus:outline-none focus:border-[#4F46E5]">
        <option value="all" ${ui.tables.overviewCampaigns.status === 'all' ? 'selected' : ''}>All Statuses</option>
        <option value="Active" ${ui.tables.overviewCampaigns.status === 'Active' ? 'selected' : ''}>Active</option>
        <option value="Scheduled" ${ui.tables.overviewCampaigns.status === 'Scheduled' ? 'selected' : ''}>Scheduled</option>
        <option value="Paused" ${ui.tables.overviewCampaigns.status === 'Paused' ? 'selected' : ''}>Paused</option>
      </select>
      <select onchange="updateTableFilter('overviewCampaigns', 'channel', this.value)" class="text-[13px] px-3 py-1.5 rounded-lg border border-[#E5E7F0] bg-[#F8FAFC] text-[#0F172A] focus:outline-none focus:border-[#4F46E5]">
        <option value="all" ${ui.tables.overviewCampaigns.channel === 'all' ? 'selected' : ''}>All Channels</option>
        <option value="Meta Ads" ${ui.tables.overviewCampaigns.channel === 'Meta Ads' ? 'selected' : ''}>Meta Ads</option>
        <option value="Search" ${ui.tables.overviewCampaigns.channel === 'Search' ? 'selected' : ''}>Search</option>
        <option value="Email" ${ui.tables.overviewCampaigns.channel === 'Email' ? 'selected' : ''}>Email</option>
        <option value="Social" ${ui.tables.overviewCampaigns.channel === 'Social' ? 'selected' : ''}>Social</option>
        <option value="Organic" ${ui.tables.overviewCampaigns.channel === 'Organic' ? 'selected' : ''}>Organic</option>
      </select>
      <button onclick="resetOverviewFilters()" class="ml-auto text-[12.5px] font-medium text-[#4F46E5] hover:underline">Reset Filter</button>
    </div>

    <!-- ROW 1: Unified 3-Column KPI Strip -->
    <section class="saas-card rounded-2xl grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E7F0] mb-5 animate-fade-up stagger-1">
      <!-- KPI 1 -->
      <div class="p-5 flex items-start gap-4">
        <div class="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
          <i data-lucide="bar-chart-3" class="w-5 h-5"></i>
        </div>
        <div>
          <div class="text-[12.5px] font-medium text-[#64748B]">Total Revenue</div>
          <div id="kpiRevVal" class="text-[28px] font-bold tracking-tight text-[#0F172A] leading-tight mt-0.5">${formatCurrency(kpi.revenue)}</div>
          <div class="flex items-center gap-1.5 mt-1.5 text-[12px]">
            <span class="font-semibold text-[#059669]">↗ ${kpi.range.revTrend}</span>
            <span class="text-[#94A3B8]">vs previous period</span>
          </div>
        </div>
      </div>
      <!-- KPI 2 -->
      <div class="p-5 flex items-start gap-4">
        <div class="w-10 h-10 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
          <i data-lucide="users" class="w-5 h-5"></i>
        </div>
        <div>
          <div class="text-[12.5px] font-medium text-[#64748B]">Qualified Leads</div>
          <div id="kpiLeadsVal" class="text-[28px] font-bold tracking-tight text-[#0F172A] leading-tight mt-0.5">${formatNumber(kpi.leads)}</div>
          <div class="flex items-center gap-1.5 mt-1.5 text-[12px]">
            <span class="font-semibold text-[#059669]">↗ ${kpi.range.leadTrend}</span>
            <span class="text-[#94A3B8]">vs previous period</span>
          </div>
        </div>
      </div>
      <!-- KPI 3 -->
      <div class="p-5 flex items-start gap-4">
        <div class="w-10 h-10 rounded-xl bg-[#FEF3C7]/70 text-[#D97706] flex items-center justify-center shrink-0">
          <i data-lucide="target" class="w-5 h-5"></i>
        </div>
        <div>
          <div class="text-[12.5px] font-medium text-[#64748B]">Conversion Rate</div>
          <div id="kpiConvVal" class="text-[28px] font-bold tracking-tight text-[#0F172A] leading-tight mt-0.5">${kpi.conversion}%</div>
          <div class="flex items-center gap-1.5 mt-1.5 text-[12px]">
            <span class="font-semibold text-[#059669]">↗ ${kpi.range.convTrend}</span>
            <span class="text-[#94A3B8]">vs previous period</span>
          </div>
        </div>
      </div>
    </section>

    <!-- ROW 2: Asymmetric 2-Column Main Grid (8 / 4) -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">

      <!-- LEFT COLUMN (lg:col-span-8) -->
      <div class="lg:col-span-8 flex flex-col gap-5">

        <!-- Card 1: Campaign performance -->
        <section class="saas-card rounded-2xl p-5 animate-fade-up stagger-2">
          <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-4">
            <div>
              <h2 class="text-[16px] font-semibold text-[#0F172A]">Campaign performance</h2>
              <p class="text-[12.5px] text-[#64748B]">Detailed performance of your active marketing campaigns.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="relative">
                <i data-lucide="search" class="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"></i>
                <input
                  type="text"
                  value="${escapeHtml(ui.tables.overviewCampaigns.search)}"
                  oninput="updateTableSearch('overviewCampaigns', this.value)"
                  placeholder="Search campaigns..."
                  class="w-44 sm:w-48 pl-8 pr-3 py-1.5 text-[12.5px] bg-[#F8FAFC] border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5] focus:bg-white transition-colors"
                />
              </div>
              <select onchange="updateCampaignSort('overviewCampaigns', this.value)" class="px-2.5 py-1.5 text-[12.5px] font-medium text-[#475569] bg-white border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]">
                <option value="createdAt:desc" ${ui.tables.overviewCampaigns.sortBy === 'createdAt' ? 'selected' : ''}>Sort: Latest</option>
                <option value="budget:desc" ${ui.tables.overviewCampaigns.sortBy === 'budget' ? 'selected' : ''}>Sort: Budget</option>
                <option value="leads:desc" ${ui.tables.overviewCampaigns.sortBy === 'leads' ? 'selected' : ''}>Sort: Leads</option>
                <option value="conversion:desc" ${ui.tables.overviewCampaigns.sortBy === 'conversion' ? 'selected' : ''}>Sort: Conversion</option>
              </select>
              <button onclick="toggleOverviewFilter()" class="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12.5px] font-medium text-[#475569] bg-white hover:bg-[#F8FAFC] border border-[#E5E7F0] rounded-lg">
                <i data-lucide="filter" class="w-3.5 h-3.5"></i>
                <span>Filter</span>
              </button>
            </div>
          </div>

          <!-- Dynamic Cross-Filter / Bulk Actions Bar -->
          <div id="overviewTableBanner"></div>

          <!-- Responsive Table -->
          <div class="overflow-x-auto -mx-5 px-5">
            <table class="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr class="border-y border-[#F1F5F9] bg-[#F8FAFC]/80 text-[11.5px] font-semibold text-[#64748B]">
                  <th class="py-2.5 pl-3 pr-2 w-9">
                    <input aria-label="Pilih semua kampanye di halaman ini" type="checkbox" id="overviewSelectAll" onchange="toggleSelectAll('overviewCampaigns', this.checked)" class="rounded" />
                  </th>
                  <th class="py-2.5 px-2 cursor-pointer hover:text-[#0F172A]" onclick="toggleSortColumn('overviewCampaigns', 'name')">Campaign ↕</th>
                  <th class="py-2.5 px-2 cursor-pointer hover:text-[#0F172A]" onclick="toggleSortColumn('overviewCampaigns', 'channel')">Channel ↕</th>
                  <th class="py-2.5 px-2 cursor-pointer hover:text-[#0F172A]" onclick="toggleSortColumn('overviewCampaigns', 'budget')">Budget ↕</th>
                  <th class="py-2.5 px-2 cursor-pointer hover:text-[#0F172A]" onclick="toggleSortColumn('overviewCampaigns', 'leads')">Leads ↕</th>
                  <th class="py-2.5 px-2 cursor-pointer hover:text-[#0F172A]" onclick="toggleSortColumn('overviewCampaigns', 'conversion')">Conversion ↕</th>
                  <th class="py-2.5 px-2 cursor-pointer hover:text-[#0F172A]" onclick="toggleSortColumn('overviewCampaigns', 'status')">Status ↕</th>
                  <th class="py-2.5 pl-2 pr-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody id="overviewCampaignTbody" class="divide-y divide-[#F1F5F9] text-[13px]"></tbody>
            </table>
          </div>

          <!-- Pagination Footer -->
          <div id="overviewCampaignPagination" class="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[#64748B]"></div>
        </section>

        <!-- Card 2: Revenue Overview -->
        <section class="saas-card rounded-2xl p-5 animate-fade-up stagger-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 class="text-[16px] font-semibold text-[#0F172A]">Revenue Overview</h2>
              <p class="text-[12.5px] text-[#64748B]">Compare revenue and marketing spend over time.</p>
            </div>
            <div class="flex flex-wrap items-center gap-3">
              <!-- Interactive Clickable Legend -->
              <div class="flex items-center gap-3 text-[12px] font-medium">
                <button onclick="toggleRevenueSeries('revenue')" class="inline-flex items-center gap-1.5 transition-opacity ${ui.revenueSeriesVisible.revenue ? 'opacity-100 text-[#0F172A]' : 'opacity-40 line-through text-[#64748B]'}">
                  <span class="w-2.5 h-2.5 rounded-full bg-[#3730A3]"></span> Revenue
                </button>
                <button onclick="toggleRevenueSeries('spend')" class="inline-flex items-center gap-1.5 transition-opacity ${ui.revenueSeriesVisible.spend ? 'opacity-100 text-[#0F172A]' : 'opacity-40 line-through text-[#64748B]'}">
                  <span class="w-2.5 h-2.5 rounded-full bg-[#A5B4FC]"></span> Marketing Spend
                </button>
              </div>
              <!-- View Switcher -->
              <select onchange="setRevenueView(this.value)" class="px-3 py-1.5 text-[12.5px] font-medium text-[#0F172A] bg-white border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]">
                <option value="monthly" ${ui.revenueView === 'monthly' ? 'selected' : ''}>Monthly view</option>
                <option value="weekly" ${ui.revenueView === 'weekly' ? 'selected' : ''}>Weekly view</option>
                <option value="quarterly" ${ui.revenueView === 'quarterly' ? 'selected' : ''}>Quarterly view</option>
              </select>
            </div>
          </div>
          <div class="relative h-[255px] w-full">
            <canvas id="overviewRevenueChart"></canvas>
          </div>
          <div id="revenueDrilldownBanner"></div>
        </section>
      </div>

      <!-- RIGHT COLUMN (lg:col-span-4) -->
      <div class="lg:col-span-4 flex flex-col gap-5">

        <!-- Card 1: Channel mix -->
        <section class="saas-card rounded-2xl p-5 animate-fade-up stagger-2">
          <div class="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 class="text-[16px] font-semibold text-[#0F172A]">Channel mix</h2>
              <p class="text-[12.5px] text-[#64748B]">Share of total ${escapeHtml(ui.channelMetric)} by channel.</p>
            </div>
            <select onchange="setChannelMetric(this.value)" class="px-2.5 py-1 text-[12px] font-medium text-[#0F172A] bg-white border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]">
              <option value="leads" ${ui.channelMetric === 'leads' ? 'selected' : ''}>Leads</option>
              <option value="revenue" ${ui.channelMetric === 'revenue' ? 'selected' : ''}>Revenue</option>
              <option value="budget" ${ui.channelMetric === 'budget' ? 'selected' : ''}>Budget</option>
            </select>
          </div>

          <div class="flex flex-col sm:flex-row lg:flex-row items-center gap-4">
            <!-- Donut Canvas with Center Label -->
            <div class="relative w-[152px] h-[152px] shrink-0">
              <canvas id="overviewChannelDonut"></canvas>
              <div class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span class="text-[20px] font-bold text-[#0F172A] leading-none">${centerDisplay}</span>
                <span class="text-[11px] text-[#64748B] mt-1">${metricLabel}</span>
              </div>
            </div>

            <!-- 4-Row Interactive Legend -->
            <div class="flex-1 w-full space-y-2.5">
              ${mix.labels.map((label, idx) => {
                const isHidden = ui.donutHiddenIndices.has(idx);
                const subVal = ui.channelMetric === 'leads'
                  ? `${formatNumber(mix.values[idx])} leads`
                  : formatCompactCurrency(mix.values[idx]);
                return `
                  <button onclick="toggleDonutSlice(${idx})" class="w-full flex items-center justify-between text-left group transition-opacity ${isHidden ? 'opacity-40 line-through' : ''}">
                    <div class="flex items-start gap-2 min-w-0">
                      <span class="w-2.5 h-2.5 rounded-full mt-1 shrink-0" style="background:${CHANNEL_COLORS[label]}"></span>
                      <div class="min-w-0">
                        <div class="text-[12.5px] font-medium text-[#0F172A] group-hover:text-[#4F46E5] truncate">${escapeHtml(label)}</div>
                        <div class="text-[11px] text-[#94A3B8]">${subVal}</div>
                      </div>
                    </div>
                    <span class="text-[12.5px] font-semibold text-[#0F172A] ml-2">${mix.percentages[idx]}%</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </section>

        <!-- Card 2: AI Recommendation Callout Card -->
        <section class="bg-[#EEF2FF] border border-[#C7D2FE] rounded-2xl p-5 flex items-start gap-3.5 animate-fade-up stagger-3">
          <div class="w-10 h-10 rounded-xl bg-white/90 text-[#4F46E5] border border-[#C7D2FE]/70 flex items-center justify-center shrink-0 shadow-xs">
            <i data-lucide="bar-chart-2" class="w-5 h-5"></i>
          </div>
          <div class="flex-1">
            <h3 class="text-[14px] font-semibold text-[#0F172A] leading-snug">Paid Search is outperforming other channels by 24%</h3>
            <p class="text-[12.5px] text-[#475569] mt-1 leading-relaxed">Conversion increased 18% this week while acquisition cost remained stable.</p>
            <button onclick="openRecommendationDrawer()" class="mt-3.5 inline-flex items-center gap-1.5 px-3.5 py-2 text-[12.5px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg shadow-xs transition-colors">
              <span>View recommendation</span>
              <i data-lucide="arrow-right" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </section>

        <!-- Card 3: Quick access -->
        <section class="saas-card rounded-2xl p-5 animate-fade-up stagger-4">
          <h2 class="text-[16px] font-semibold text-[#0F172A]">Quick access</h2>
          <p class="text-[12.5px] text-[#64748B] mb-3.5">Jump to key marketing tools.</p>
          <div class="space-y-2.5">
            <button onclick="openQuickToolDrawer('content')" class="w-full p-3 rounded-xl border border-[#E5E7F0] hover:border-[#C7D2FE] hover:bg-[#EEF2FF]/40 flex items-center justify-between gap-3 transition-all text-left group">
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-lg bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                  <i data-lucide="file-text" class="w-4 h-4"></i>
                </div>
                <div>
                  <div class="text-[13.5px] font-semibold text-[#0F172A] group-hover:text-[#3730A3]">Content</div>
                  <div class="text-[11.5px] text-[#64748B]">Create and manage content</div>
                </div>
              </div>
              <i data-lucide="chevron-right" class="w-4 h-4 text-[#94A3B8] group-hover:text-[#4F46E5] group-hover:translate-x-0.5 transition-all"></i>
            </button>

            <button onclick="openQuickToolDrawer('automations')" class="w-full p-3 rounded-xl border border-[#E5E7F0] hover:border-[#C7D2FE] hover:bg-[#EEF2FF]/40 flex items-center justify-between gap-3 transition-all text-left group">
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-lg bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                  <i data-lucide="workflow" class="w-4 h-4"></i>
                </div>
                <div>
                  <div class="text-[13.5px] font-semibold text-[#0F172A] group-hover:text-[#3730A3]">Automations</div>
                  <div class="text-[11.5px] text-[#64748B]">Build automated workflows</div>
                </div>
              </div>
              <i data-lucide="chevron-right" class="w-4 h-4 text-[#94A3B8] group-hover:text-[#4F46E5] group-hover:translate-x-0.5 transition-all"></i>
            </button>

            <button onclick="openQuickToolDrawer('promotions')" class="w-full p-3 rounded-xl border border-[#E5E7F0] hover:border-[#C7D2FE] hover:bg-[#EEF2FF]/40 flex items-center justify-between gap-3 transition-all text-left group">
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-lg bg-[#FEF3C7]/70 text-[#D97706] flex items-center justify-center shrink-0">
                  <i data-lucide="gift" class="w-4 h-4"></i>
                </div>
                <div>
                  <div class="text-[13.5px] font-semibold text-[#0F172A] group-hover:text-[#3730A3]">Promotions</div>
                  <div class="text-[11.5px] text-[#64748B]">Manage offers and discounts</div>
                </div>
              </div>
              <i data-lucide="chevron-right" class="w-4 h-4 text-[#94A3B8] group-hover:text-[#4F46E5] group-hover:translate-x-0.5 transition-all"></i>
            </button>
          </div>
        </section>

      </div>
    </div>
  `;

  // Count-up KPIs
  animateCountUp(document.getElementById('kpiRevVal'), kpi.revenue, formatCurrency);
  animateCountUp(document.getElementById('kpiLeadsVal'), kpi.leads, formatNumber);
  animateCountUp(document.getElementById('kpiConvVal'), kpi.conversion, (v) => v.toFixed(2) + '%');

  renderOverviewCampaignTable();
  renderRevenueBarChart('overviewRevenueChart');
  renderChannelDonutChart('overviewChannelDonut');
}

// Campaign tables
function getFilteredCampaigns(tableKey) {
  const cfg = ui.tables[tableKey];
  const q = (cfg.search || '').trim().toLowerCase();
  let list = state.campaigns.filter((c) => {
    if (q && !c.name.toLowerCase().includes(q) && !c.category.toLowerCase().includes(q) && !c.channel.toLowerCase().includes(q)) return false;
    if (cfg.status !== 'all' && c.status !== cfg.status) return false;
    if (cfg.channel !== 'all' && c.channel !== cfg.channel) return false;
    if (tableKey === 'overviewCampaigns' && ui.crossFilterChannel && c.mixGroup !== ui.crossFilterChannel) return false;
    return true;
  });

  list.sort((a, b) => {
    const dir = cfg.sortDir === 'asc' ? 1 : -1;
    const valA = a[cfg.sortBy];
    const valB = b[cfg.sortBy];
    if (typeof valA === 'number') return (valA - valB) * dir;
    return String(valA || '').localeCompare(String(valB || '')) * dir;
  });
  return list;
}

function renderCampaignTableFor(tableKey, tbodyId, paginationId, bannerId, selectAllId) {
  const cfg = ui.tables[tableKey];
  const tbody = document.getElementById(tbodyId);
  const pagEl = document.getElementById(paginationId);
  const bannerEl = document.getElementById(bannerId);
  if (!tbody) return;

  const filtered = getFilteredCampaigns(tableKey);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / cfg.pageSize));
  if (cfg.page > totalPages) cfg.page = totalPages;
  const startIdx = (cfg.page - 1) * cfg.pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + cfg.pageSize);

  // Banner: Cross-filter or Bulk Actions
  if (bannerEl) {
    let bannerHtml = '';
    if (tableKey === 'overviewCampaigns' && ui.crossFilterChannel) {
      bannerHtml += `
        <div class="mb-3 px-3 py-2 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE] flex items-center justify-between text-[12.5px] text-[#3730A3]">
          <span>Menampilkan campaign untuk channel: <strong>${escapeHtml(ui.crossFilterChannel)}</strong></span>
          <button onclick="clearOverviewChannel()" class="font-semibold hover:underline">Reset Filter</button>
        </div>`;
    }
    if (cfg.selected.size > 0) {
      bannerHtml += `
        <div class="mb-3 px-3.5 py-2 rounded-xl bg-[#0F172A] text-white flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <span class="font-medium">${cfg.selected.size} campaign terpilih</span>
          <div class="flex items-center gap-2">
            <button onclick="bulkUpdateCampaignStatus('${tableKey}', 'Active')" class="px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-[11.5px] font-semibold">Set Active</button>
            <button onclick="bulkUpdateCampaignStatus('${tableKey}', 'Paused')" class="px-2.5 py-1 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] text-[11.5px] font-semibold">Set Paused</button>
            <button onclick="bulkDeleteCampaigns('${tableKey}')" class="px-2.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-[11.5px] font-semibold">Hapus Terpilih</button>
          </div>
        </div>`;
    }
    bannerEl.innerHTML = bannerHtml;
  }

  const selectAllEl = document.getElementById(selectAllId);
  if (selectAllEl) {
    selectAllEl.checked = pageItems.length > 0 && pageItems.every((c) => cfg.selected.has(c.id));
  }

  if (!pageItems.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="py-10 text-center">
          <div class="flex flex-col items-center justify-center gap-2">
            <div class="w-10 h-10 rounded-full bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center">
              <i data-lucide="search-x" class="w-5 h-5"></i>
            </div>
            <p class="text-[13.5px] font-semibold text-[#0F172A]">Tidak ada campaign ditemukan</p>
            <p class="text-[12px] text-[#64748B]">Coba ubah kata kunci pencarian atau reset filter aktif.</p>
            <button onclick="resetOverviewFilters()" class="mt-1 px-3 py-1.5 rounded-lg bg-[#EEF2FF] text-[#4F46E5] text-[12px] font-semibold hover:bg-[#C7D2FE]/60">Reset Filter</button>
          </div>
        </td>
      </tr>`;
  } else {
    tbody.innerHTML = pageItems.map((c) => `
      <tr class="hover:bg-[#F8FAFC] transition-colors group">
        <td class="py-3 pl-3 pr-2">
          <input aria-label="Pilih kampanye ${escapeHtml(c.name)}" type="checkbox" ${cfg.selected.has(c.id) ? 'checked' : ''} onchange="toggleRowSelect('${tableKey}', '${c.id}', this.checked)" class="rounded" />
        </td>
        <td class="py-3 px-2">
          <div class="flex items-center gap-3 cursor-pointer" onclick="openCampaignDetail('${c.id}')">
            <img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" onerror="this.onerror=null;this.src=window.THUMB_FALLBACK;" class="w-9 h-9 rounded-lg object-cover border border-[#E5E7F0] shrink-0" />
            <div class="min-w-0">
              <div class="font-semibold text-[#0F172A] group-hover:text-[#4F46E5] transition-colors truncate">${escapeHtml(c.name)}</div>
              <div class="text-[11.5px] text-[#94A3B8] truncate">${escapeHtml(c.category)}</div>
            </div>
          </div>
        </td>
        <td class="py-3 px-2 text-[#475569]">
          <div class="inline-flex items-center gap-1.5">
            <i data-lucide="${getChannelIcon(c.channel)}" class="w-3.5 h-3.5 text-[#64748B]"></i>
            <span>${escapeHtml(c.channel)}</span>
          </div>
        </td>
        <td class="py-3 px-2 font-medium text-[#0F172A]">${formatCompactCurrency(c.budget)}</td>
        <td class="py-3 px-2 text-[#0F172A]">${formatNumber(c.leads)}</td>
        <td class="py-3 px-2 font-medium text-[#0F172A]">${Number(c.conversion).toFixed(1)}%</td>
        <td class="py-3 px-2">
          <button onclick="cycleCampaignStatus('${c.id}')" data-tooltip="Klik untuk ubah status" class="focus:outline-none hover:opacity-85 transition-opacity">
            ${getStatusBadge(c.status)}
          </button>
        </td>
        <td class="py-3 pl-2 pr-3 text-right">
          <div class="inline-flex items-center gap-1">
            <button aria-label="Lihat detail kampanye ${escapeHtml(c.name)}" onclick="openCampaignDetail('${c.id}')" data-tooltip="Lihat Detail" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#4F46E5] hover:bg-[#EEF2FF] transition-colors"><i data-lucide="eye" class="w-3.5 h-3.5"></i></button>
            <button aria-label="Edit kampanye ${escapeHtml(c.name)}" onclick="openCampaignFormModal('${c.id}')" data-tooltip="Edit" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#4F46E5] hover:bg-[#EEF2FF] transition-colors"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
            <button aria-label="Hapus kampanye ${escapeHtml(c.name)}" onclick="confirmDeleteItem('campaign', '${c.id}', '${escapeHtml(c.name)}')" data-tooltip="Hapus" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] transition-colors"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  // Pagination
  if (pagEl) {
    const from = total === 0 ? 0 : startIdx + 1;
    const to = Math.min(startIdx + cfg.pageSize, total);
    pagEl.innerHTML = `
      <div class="flex items-center gap-2.5">
        <span>Menampilkan <strong>${from}–${to}</strong> dari <strong>${total}</strong> data</span>
        <select onchange="changePageSize('${tableKey}', this.value)" class="px-2 py-1 rounded-lg border border-[#E5E7F0] bg-white text-[12px] text-[#0F172A]">
          <option value="4" ${cfg.pageSize === 4 ? 'selected' : ''}>4 / hal</option>
          <option value="6" ${cfg.pageSize === 6 ? 'selected' : ''}>6 / hal</option>
          <option value="8" ${cfg.pageSize === 8 ? 'selected' : ''}>8 / hal</option>
          <option value="10" ${cfg.pageSize === 10 ? 'selected' : ''}>10 / hal</option>
        </select>
      </div>
      <div class="flex items-center gap-1">
        <button ${cfg.page <= 1 ? 'disabled' : ''} onclick="changeTablePage('${tableKey}', ${cfg.page - 1})" class="px-2.5 py-1 rounded-lg border border-[#E5E7F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-[12px] font-medium">Prev</button>
        ${Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => `
          <button onclick="changeTablePage('${tableKey}', ${p})" class="w-7 h-7 rounded-lg text-[12px] font-semibold ${p === cfg.page ? 'bg-[#4F46E5] text-white' : 'border border-[#E5E7F0] bg-white hover:bg-[#EEF2FF] text-[#475569]'}">${p}</button>
        `).join('')}
        <button ${cfg.page >= totalPages ? 'disabled' : ''} onclick="changeTablePage('${tableKey}', ${cfg.page + 1})" class="px-2.5 py-1 rounded-lg border border-[#E5E7F0] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-[12px] font-medium">Next</button>
      </div>
    `;
  }

  renderIcons();
}

window.renderOverviewCampaignTable = function () {
  renderCampaignTableFor('overviewCampaigns', 'overviewCampaignTbody', 'overviewCampaignPagination', 'overviewTableBanner', 'overviewSelectAll');
};

// Campaigns
function renderCampaignsPage(root) {
  const totalBudget = state.campaigns.reduce((s, c) => s + Number(c.budget || 0), 0);
  const totalLeads = state.campaigns.reduce((s, c) => s + Number(c.leads || 0), 0);
  const activeCount = state.campaigns.filter((c) => c.status === 'Active').length;
  const avgConv = state.campaigns.length ? (state.campaigns.reduce((s, c) => s + Number(c.conversion || 0), 0) / state.campaigns.length).toFixed(1) : '0.0';

  root.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 animate-fade-up">
      <div>
        <h1 class="text-[24px] font-semibold tracking-tight text-[#0F172A]">Campaigns</h1>
        <p class="text-[13px] text-[#64748B] mt-0.5">Kelola seluruh campaign pemasaran, anggaran, dan performa konversi.</p>
      </div>
      <div class="flex items-center gap-2.5">
        <button onclick="exportCampaignsCSV()" class="inline-flex items-center gap-1.5 px-3.5 py-2 text-[13px] font-medium text-[#0F172A] bg-white hover:bg-[#F8FAFC] border border-[#E5E7F0] rounded-lg">
          <i data-lucide="download" class="w-4 h-4 text-[#64748B]"></i> Export CSV
        </button>
        <button onclick="openCampaignFormModal()" class="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg shadow-sm">
          <i data-lucide="plus" class="w-4 h-4"></i> Create campaign
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5 animate-fade-up stagger-1">
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Active Campaigns</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${activeCount} <span class="text-xs font-medium text-[#64748B]">/ ${state.campaigns.length}</span></div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Total Budget</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${formatCurrency(totalBudget)}</div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Total Leads</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${formatNumber(totalLeads)}</div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Avg. Conversion</div><div class="text-2xl font-bold text-[#4F46E5] mt-1">${avgConv}%</div></div>
    </div>

    <section class="saas-card rounded-2xl p-5 mb-5 animate-fade-up stagger-2">
      <h2 class="text-[15.5px] font-semibold text-[#0F172A]">Campaign Revenue vs Budget Comparison</h2>
      <p class="text-[12.5px] text-[#64748B] mb-4">Perbandingan real-time antara pendapatan dan anggaran tiap campaign.</p>
      <div class="relative h-[230px] w-full"><canvas id="campaignsCompareChart"></canvas></div>
    </section>

    <section class="saas-card rounded-2xl p-5 animate-fade-up stagger-3">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div class="flex flex-wrap items-center gap-2">
          <div class="relative">
            <i data-lucide="search" class="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"></i>
            <input type="text" value="${escapeHtml(ui.tables.campaigns.search)}" oninput="updateTableSearch('campaigns', this.value)" placeholder="Cari campaign..." class="w-56 pl-8 pr-3 py-1.5 text-[12.5px] bg-[#F8FAFC] border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]" />
          </div>
          <select onchange="updateTableFilter('campaigns', 'status', this.value)" class="px-2.5 py-1.5 text-[12.5px] border border-[#E5E7F0] rounded-lg bg-white">
            <option value="all">All Status</option>
            <option value="Active" ${ui.tables.campaigns.status === 'Active' ? 'selected' : ''}>Active</option>
            <option value="Scheduled" ${ui.tables.campaigns.status === 'Scheduled' ? 'selected' : ''}>Scheduled</option>
            <option value="Paused" ${ui.tables.campaigns.status === 'Paused' ? 'selected' : ''}>Paused</option>
          </select>
        </div>
      </div>
      <div id="campaignsTableBanner"></div>
      <div class="overflow-x-auto -mx-5 px-5">
        <table class="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr class="border-y border-[#F1F5F9] bg-[#F8FAFC]/80 text-[11.5px] font-semibold text-[#64748B]">
              <th class="py-2.5 pl-3 pr-2 w-9"><input aria-label="Pilih semua kampanye di halaman ini" type="checkbox" id="campaignsSelectAll" onchange="toggleSelectAll('campaigns', this.checked)" /></th>
              <th class="py-2.5 px-2 cursor-pointer" onclick="toggleSortColumn('campaigns', 'name')">Campaign ↕</th>
              <th class="py-2.5 px-2 cursor-pointer" onclick="toggleSortColumn('campaigns', 'channel')">Channel ↕</th>
              <th class="py-2.5 px-2 cursor-pointer" onclick="toggleSortColumn('campaigns', 'budget')">Budget ↕</th>
              <th class="py-2.5 px-2 cursor-pointer" onclick="toggleSortColumn('campaigns', 'leads')">Leads ↕</th>
              <th class="py-2.5 px-2 cursor-pointer" onclick="toggleSortColumn('campaigns', 'conversion')">Conversion ↕</th>
              <th class="py-2.5 px-2 cursor-pointer" onclick="toggleSortColumn('campaigns', 'status')">Status ↕</th>
              <th class="py-2.5 pl-2 pr-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="campaignsTbody" class="divide-y divide-[#F1F5F9] text-[13px]"></tbody>
        </table>
      </div>
      <div id="campaignsPagination" class="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12px] text-[#64748B]"></div>
    </section>
  `;

  renderCampaignTableFor('campaigns', 'campaignsTbody', 'campaignsPagination', 'campaignsTableBanner', 'campaignsSelectAll');

  // Render Comparison Chart
  const canvas = document.getElementById('campaignsCompareChart');
  if (canvas) {
    renderChart(canvas, {
      type: 'bar',
      data: {
        labels: state.campaigns.map((c) => c.name),
        datasets: [
          { label: 'Revenue', data: state.campaigns.map((c) => c.revenue), backgroundColor: '#4F46E5', borderRadius: 6 },
          { label: 'Budget', data: state.campaigns.map((c) => c.budget), backgroundColor: '#C7D2FE', borderRadius: 6 },
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', align: 'end' } },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: '#F1F5F9' }, ticks: { callback: (v) => '$' + (v / 1000) + 'K' } }
        }
      }
    });
  }
}

// Analytics
function renderAnalyticsPage(root) {
  const totalRev = state.analyticsEvents.reduce((s, e) => s + Number(e.revenue || 0), 0);
  const totalConv = state.analyticsEvents.reduce((s, e) => s + Number(e.conversions || 0), 0);
  const avgRoi = state.analyticsEvents.length ? (state.analyticsEvents.reduce((s, e) => s + Number(e.roi || 0), 0) / state.analyticsEvents.length).toFixed(1) : '0.0';

  root.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 animate-fade-up">
      <div>
        <h1 class="text-[24px] font-semibold tracking-tight text-[#0F172A]">Analytics</h1>
        <p class="text-[13px] text-[#64748B] mt-0.5">Analisis atribusi multi-channel, ROI, dan tren konversi real-time.</p>
      </div>
      <button onclick="openAnalyticsEventModal()" class="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg shadow-sm">
        <i data-lucide="plus" class="w-4 h-4"></i> Add Conversion Event
      </button>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 animate-fade-up stagger-1">
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Attributed Revenue</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${formatCurrency(totalRev)}</div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Tracked Conversions</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${formatNumber(totalConv)}</div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Blended ROAS</div><div class="text-2xl font-bold text-[#4F46E5] mt-1">${avgRoi}x</div></div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-5">
      <section class="lg:col-span-8 saas-card rounded-2xl p-5 animate-fade-up stagger-2">
        <h2 class="text-[15.5px] font-semibold text-[#0F172A]">Revenue & Spend Trend</h2>
        <p class="text-[12.5px] text-[#64748B] mb-4">Pertumbuhan kumulatif 6 bulan terakhir.</p>
        <div class="relative h-[250px] w-full"><canvas id="analyticsTrendChart"></canvas></div>
      </section>
      <section class="lg:col-span-4 saas-card rounded-2xl p-5 animate-fade-up stagger-3">
        <h2 class="text-[15.5px] font-semibold text-[#0F172A]">Channel ROI (ROAS)</h2>
        <p class="text-[12.5px] text-[#64748B] mb-4">Efisiensi pengembalian per channel.</p>
        <div class="relative h-[250px] w-full"><canvas id="analyticsRoiChart"></canvas></div>
      </section>
    </div>

    <section class="saas-card rounded-2xl p-5 animate-fade-up stagger-4">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 class="text-[15.5px] font-semibold text-[#0F172A]">Attribution & Conversion Events</h2>
        <input type="text" value="${escapeHtml(ui.tables.analytics.search)}" oninput="updateTableSearch('analytics', this.value)" placeholder="Cari event..." class="w-52 px-3 py-1.5 text-[12.5px] bg-[#F8FAFC] border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]" />
      </div>
      <div class="overflow-x-auto -mx-5 px-5">
        <table class="w-full text-left border-collapse min-w-[640px]">
          <thead>
            <tr class="border-y border-[#F1F5F9] bg-[#F8FAFC]/80 text-[11.5px] font-semibold text-[#64748B]">
              <th class="py-2.5 px-3">Event Name</th>
              <th class="py-2.5 px-2">Channel</th>
              <th class="py-2.5 px-2">Conversions</th>
              <th class="py-2.5 px-2">Revenue</th>
              <th class="py-2.5 px-2">CPA</th>
              <th class="py-2.5 px-2">ROAS</th>
              <th class="py-2.5 px-2">Status</th>
              <th class="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="analyticsTbody" class="divide-y divide-[#F1F5F9] text-[13px]"></tbody>
        </table>
      </div>
    </section>
  `;

  renderAnalyticsTable();

  // Area Trend Chart
  const tCanvas = document.getElementById('analyticsTrendChart');
  if (tCanvas) {
    const ctx = tCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 240);
    grad.addColorStop(0, 'rgba(79, 70, 229, 0.22)');
    grad.addColorStop(1, 'rgba(79, 70, 229, 0.0)');
    renderChart(tCanvas, {
      type: 'line',
      data: {
        labels: ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'],
        datasets: [
          { label: 'Revenue', data: [72000, 84000, 91000, 104000, 115000, computeOverviewKPIs().revenue], borderColor: '#4F46E5', backgroundColor: grad, fill: true, tension: 0.35, pointRadius: 4, pointBackgroundColor: '#4F46E5' },
          { label: 'Spend', data: [31000, 34000, 36000, 41000, 44000, 48000], borderColor: '#F59E0B', backgroundColor: 'transparent', borderDash: [5, 4], tension: 0.35, pointRadius: 3 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        scales: { x: { grid: { display: false } }, y: { grid: { color: '#F1F5F9' }, ticks: { callback: (v) => '$' + (v / 1000) + 'K' } } }
      },
      plugins: [verticalCrosshairPlugin]
    });
  }

  // Horizontal ROI Bar Chart
  const rCanvas = document.getElementById('analyticsRoiChart');
  if (rCanvas) {
    renderChart(rCanvas, {
      type: 'bar',
      data: {
        labels: ['Organic', 'Email', 'Paid Search', 'Social'],
        datasets: [{ label: 'ROAS (x)', data: [6.2, 5.4, 4.8, 3.1], backgroundColor: ['#312E81', '#4F46E5', '#818CF8', '#C7D2FE'], borderRadius: 6 }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { grid: { color: '#F1F5F9' } }, y: { grid: { display: false } } }
      }
    });
  }
}

window.renderAnalyticsTable = function () {
  const tbody = document.getElementById('analyticsTbody');
  if (!tbody) return;
  const q = (ui.tables.analytics.search || '').trim().toLowerCase();
  const rows = state.analyticsEvents.filter((e) => !q || e.name.toLowerCase().includes(q) || e.channel.toLowerCase().includes(q));
  tbody.innerHTML = rows.map((e) => `
    <tr class="hover:bg-[#F8FAFC]">
      <td class="py-3 px-3 font-semibold text-[#0F172A]">${escapeHtml(e.name)}</td>
      <td class="py-3 px-2 text-[#475569]">${escapeHtml(e.channel)}</td>
      <td class="py-3 px-2">${formatNumber(e.conversions)}</td>
      <td class="py-3 px-2 font-medium">${formatCurrency(e.revenue)}</td>
      <td class="py-3 px-2">$${Number(e.cpa).toFixed(1)}</td>
      <td class="py-3 px-2 font-semibold text-[#4F46E5]">${Number(e.roi).toFixed(1)}x</td>
      <td class="py-3 px-2">${getStatusBadge(e.status)}</td>
      <td class="py-3 px-3 text-right">
        <button aria-label="Edit acara ${escapeHtml(e.name)}" onclick="openAnalyticsEventModal('${e.id}')" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#4F46E5] hover:bg-[#EEF2FF]"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
        <button aria-label="Hapus acara ${escapeHtml(e.name)}" onclick="confirmDeleteItem('event', '${e.id}', '${escapeHtml(e.name)}')" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
      </td>
    </tr>
  `).join('');
  renderIcons();
};

// Leads
function renderLeadsPage(root) {
  const pipelineVal = state.leads.reduce((s, l) => s + Number(l.value || 0), 0);
  const wonCount = state.leads.filter((l) => l.stage === 'Won').length;
  const avgScore = state.leads.length ? Math.round(state.leads.reduce((s, l) => s + Number(l.score || 0), 0) / state.leads.length) : 0;

  root.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 animate-fade-up">
      <div>
        <h1 class="text-[24px] font-semibold tracking-tight text-[#0F172A]">Leads</h1>
        <p class="text-[13px] text-[#64748B] mt-0.5">Kelola prospek berkualitas, skor lead, dan tahapan pipeline penjualan.</p>
      </div>
      <button onclick="openLeadFormModal()" class="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg shadow-sm">
        <i data-lucide="user-plus" class="w-4 h-4"></i> Add Lead
      </button>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 animate-fade-up stagger-1">
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Total Leads</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${state.leads.length}</div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Pipeline Value</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${formatCurrency(pipelineVal)}</div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Avg Lead Score / Won</div><div class="text-2xl font-bold text-[#4F46E5] mt-1">${avgScore} <span class="text-xs text-[#059669] font-semibold">(${wonCount} Won)</span></div></div>
    </div>

    <section class="saas-card rounded-2xl p-5 animate-fade-up stagger-2">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div class="flex items-center gap-2">
          <input type="text" value="${escapeHtml(ui.tables.leads.search)}" oninput="updateTableSearch('leads', this.value)" placeholder="Cari nama atau perusahaan..." class="w-56 px-3 py-1.5 text-[12.5px] bg-[#F8FAFC] border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]" />
          <select onchange="updateTableFilter('leads', 'stage', this.value)" class="px-2.5 py-1.5 text-[12.5px] border border-[#E5E7F0] rounded-lg bg-white">
            <option value="all">All Stages</option>
            <option value="Qualified">Qualified</option>
            <option value="Contacted">Contacted</option>
            <option value="Proposal">Proposal</option>
            <option value="Won">Won</option>
          </select>
        </div>
      </div>
      <div class="overflow-x-auto -mx-5 px-5">
        <table class="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr class="border-y border-[#F1F5F9] bg-[#F8FAFC]/80 text-[11.5px] font-semibold text-[#64748B]">
              <th class="py-2.5 px-3">Lead</th>
              <th class="py-2.5 px-2">Company</th>
              <th class="py-2.5 px-2">Channel</th>
              <th class="py-2.5 px-2">Score</th>
              <th class="py-2.5 px-2">Est. Value</th>
              <th class="py-2.5 px-2">Stage</th>
              <th class="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="leadsTbody" class="divide-y divide-[#F1F5F9] text-[13px]"></tbody>
        </table>
      </div>
    </section>
  `;
  renderLeadsTable();
}

window.renderLeadsTable = function () {
  const tbody = document.getElementById('leadsTbody');
  if (!tbody) return;
  const q = (ui.tables.leads.search || '').trim().toLowerCase();
  const st = ui.tables.leads.stage;
  const rows = state.leads.filter((l) => {
    if (q && !l.name.toLowerCase().includes(q) && !l.company.toLowerCase().includes(q)) return false;
    if (st !== 'all' && l.stage !== st) return false;
    return true;
  });

  tbody.innerHTML = rows.map((l) => `
    <tr class="hover:bg-[#F8FAFC]">
      <td class="py-3 px-3">
        <div class="flex items-center gap-2.5 cursor-pointer" onclick="openLeadDetail('${l.id}')">
          <img src="${escapeHtml(l.avatar)}" alt="${escapeHtml(l.name)}" onerror="this.onerror=null;this.src=window.AVATAR_FALLBACK;" class="w-8 h-8 rounded-full object-cover border border-[#E5E7F0]" />
          <div>
            <div class="font-semibold text-[#0F172A] hover:text-[#4F46E5]">${escapeHtml(l.name)}</div>
            <div class="text-[11.5px] text-[#94A3B8]">${escapeHtml(l.email)}</div>
          </div>
        </div>
      </td>
      <td class="py-3 px-2 font-medium text-[#475569]">${escapeHtml(l.company)}</td>
      <td class="py-3 px-2 text-[#475569]">${escapeHtml(l.channel)}</td>
      <td class="py-3 px-2">
        <div class="flex items-center gap-2">
          <div class="w-16 h-1.5 rounded-full bg-[#EEF2FF] overflow-hidden"><div class="h-full bg-[#4F46E5]" style="width:${Math.min(100, l.score)}%"></div></div>
          <span class="text-[12px] font-semibold">${l.score}</span>
        </div>
      </td>
      <td class="py-3 px-2 font-semibold text-[#0F172A]">${formatCurrency(l.value)}</td>
      <td class="py-3 px-2">
        <button onclick="cycleLeadStage('${l.id}')" data-tooltip="Klik untuk ubah stage">${getStatusBadge(l.stage)}</button>
      </td>
      <td class="py-3 px-3 text-right">
        <button onclick="openLeadDetail('${l.id}')" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#4F46E5] hover:bg-[#EEF2FF]"><i data-lucide="eye" class="w-3.5 h-3.5"></i></button>
        <button aria-label="Edit prospek ${escapeHtml(l.name)}" onclick="openLeadFormModal('${l.id}')" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#4F46E5] hover:bg-[#EEF2FF]"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
        <button aria-label="Hapus prospek ${escapeHtml(l.name)}" onclick="confirmDeleteItem('lead', '${l.id}', '${escapeHtml(l.name)}')" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
      </td>
    </tr>
  `).join('');
  renderIcons();
};

// Audience
function renderAudiencePage(root) {
  const totalContacts = state.audience.reduce((s, a) => s + Number(a.size || 0), 0);
  const avgEng = state.audience.length ? (state.audience.reduce((s, a) => s + Number(a.engagement || 0), 0) / state.audience.length).toFixed(1) : '0.0';

  root.innerHTML = `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 animate-fade-up">
      <div>
        <h1 class="text-[24px] font-semibold tracking-tight text-[#0F172A]">Audience</h1>
        <p class="text-[13px] text-[#64748B] mt-0.5">Segmentasi audiens, tingkat keterlibatan, dan estimasi nilai LTV.</p>
      </div>
      <button onclick="openAudienceFormModal()" class="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg shadow-sm">
        <i data-lucide="plus" class="w-4 h-4"></i> New Segment
      </button>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5 animate-fade-up stagger-1">
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Total Reachable Contacts</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${formatNumber(totalContacts)}</div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Active Segments</div><div class="text-2xl font-bold text-[#0F172A] mt-1">${state.audience.filter((a) => a.status === 'Active').length}</div></div>
      <div class="saas-card rounded-2xl p-4"><div class="text-[12px] text-[#64748B]">Avg. Engagement Rate</div><div class="text-2xl font-bold text-[#4F46E5] mt-1">${avgEng}%</div></div>
    </div>

    <section class="saas-card rounded-2xl p-5 animate-fade-up stagger-2">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 class="text-[15.5px] font-semibold text-[#0F172A]">Audience Segments</h2>
        <input type="text" value="${escapeHtml(ui.tables.audience.search)}" oninput="updateTableSearch('audience', this.value)" placeholder="Cari segmen..." class="w-56 px-3 py-1.5 text-[12.5px] bg-[#F8FAFC] border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]" />
      </div>
      <div class="overflow-x-auto -mx-5 px-5">
        <table class="w-full text-left border-collapse min-w-[640px]">
          <thead>
            <tr class="border-y border-[#F1F5F9] bg-[#F8FAFC]/80 text-[11.5px] font-semibold text-[#64748B]">
              <th class="py-2.5 px-3">Segment Name</th>
              <th class="py-2.5 px-2">Size</th>
              <th class="py-2.5 px-2">Engagement</th>
              <th class="py-2.5 px-2">Avg. LTV</th>
              <th class="py-2.5 px-2">Status</th>
              <th class="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="audienceTbody" class="divide-y divide-[#F1F5F9] text-[13px]"></tbody>
        </table>
      </div>
    </section>
  `;
  renderAudienceTable();
}

window.renderAudienceTable = function () {
  const tbody = document.getElementById('audienceTbody');
  if (!tbody) return;
  const q = (ui.tables.audience.search || '').trim().toLowerCase();
  const rows = state.audience.filter((a) => !q || a.name.toLowerCase().includes(q) || a.description.toLowerCase().includes(q));
  tbody.innerHTML = rows.map((a) => `
    <tr class="hover:bg-[#F8FAFC]">
      <td class="py-3 px-3">
        <div class="font-semibold text-[#0F172A]">${escapeHtml(a.name)}</div>
        <div class="text-[11.5px] text-[#94A3B8]">${escapeHtml(a.description)}</div>
      </td>
      <td class="py-3 px-2 font-medium">${formatNumber(a.size)}</td>
      <td class="py-3 px-2 font-semibold text-[#4F46E5]">${Number(a.engagement).toFixed(1)}%</td>
      <td class="py-3 px-2 font-medium">${formatCurrency(a.ltv)}</td>
      <td class="py-3 px-2">${getStatusBadge(a.status)}</td>
      <td class="py-3 px-3 text-right">
        <button aria-label="Edit audiens ${escapeHtml(a.name)}" onclick="openAudienceFormModal('${a.id}')" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#4F46E5] hover:bg-[#EEF2FF]"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
        <button aria-label="Hapus audiens ${escapeHtml(a.name)}" onclick="confirmDeleteItem('audience', '${a.id}', '${escapeHtml(a.name)}')" class="p-1.5 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
      </td>
    </tr>
  `).join('');
  renderIcons();
};

// Table and chart actions
window.setDateRange = function (key) {
  ui.dateRange = key;
  closeAllDropdowns();
  renderCurrentView();
  showToast(`Periode diubah ke ${DATE_RANGES[key].label}`, 'info');
};

window.toggleOverviewFilter = function () {
  ui.overviewFilterOpen = !ui.overviewFilterOpen;
  const bar = document.getElementById('overviewFilterBar');
  if (bar) bar.classList.toggle('hidden', !ui.overviewFilterOpen);
};

window.resetOverviewFilters = function () {
  ui.tables.overviewCampaigns.search = '';
  ui.tables.overviewCampaigns.status = 'all';
  ui.tables.overviewCampaigns.channel = 'all';
  ui.tables.overviewCampaigns.page = 1;
  ui.crossFilterChannel = null;
  renderCurrentView();
  showToast('Filter direset', 'info');
};

function setOverviewChannel(channel) {
  ui.crossFilterChannel = channel;
  ui.tables.overviewCampaigns.page = 1;
  renderOverviewCampaignTable();
}

window.clearOverviewChannel = function () {
  setOverviewChannel(null);
};

const tableRenderers = {
  overviewCampaigns: renderOverviewCampaignTable,
  campaigns: () => renderCampaignTableFor('campaigns', 'campaignsTbody', 'campaignsPagination', 'campaignsTableBanner', 'campaignsSelectAll'),
  analytics: renderAnalyticsTable,
  leads: renderLeadsTable,
  audience: renderAudienceTable,
};

window.updateTableSearch = function (key, value) {
  updateTableFilter(key, 'search', value);
};

window.updateTableFilter = function (key, field, value) {
  ui.tables[key][field] = value;
  ui.tables[key].page = 1;
  tableRenderers[key]();
};

window.updateCampaignSort = function (key, combined) {
  const [field, dir] = combined.split(':');
  ui.tables[key].sortBy = field;
  ui.tables[key].sortDir = dir;
  if (key === 'overviewCampaigns') renderOverviewCampaignTable();
  else renderCampaignTableFor('campaigns', 'campaignsTbody', 'campaignsPagination', 'campaignsTableBanner', 'campaignsSelectAll');
};

window.toggleSortColumn = function (key, field) {
  const cfg = ui.tables[key];
  if (cfg.sortBy === field) cfg.sortDir = cfg.sortDir === 'asc' ? 'desc' : 'asc';
  else { cfg.sortBy = field; cfg.sortDir = 'desc'; }
  if (key === 'overviewCampaigns') renderOverviewCampaignTable();
  else renderCampaignTableFor('campaigns', 'campaignsTbody', 'campaignsPagination', 'campaignsTableBanner', 'campaignsSelectAll');
};

window.changeTablePage = function (key, page) {
  ui.tables[key].page = page;
  if (key === 'overviewCampaigns') renderOverviewCampaignTable();
  else renderCampaignTableFor('campaigns', 'campaignsTbody', 'campaignsPagination', 'campaignsTableBanner', 'campaignsSelectAll');
};

window.changePageSize = function (key, size) {
  ui.tables[key].pageSize = Number(size) || 4;
  ui.tables[key].page = 1;
  if (key === 'overviewCampaigns') renderOverviewCampaignTable();
  else renderCampaignTableFor('campaigns', 'campaignsTbody', 'campaignsPagination', 'campaignsTableBanner', 'campaignsSelectAll');
};

window.toggleRowSelect = function (key, id, checked) {
  if (checked) ui.tables[key].selected.add(id);
  else ui.tables[key].selected.delete(id);
  if (key === 'overviewCampaigns') renderOverviewCampaignTable();
  else renderCampaignTableFor('campaigns', 'campaignsTbody', 'campaignsPagination', 'campaignsTableBanner', 'campaignsSelectAll');
};

window.toggleSelectAll = function (key, checked) {
  const cfg = ui.tables[key];
  const filtered = getFilteredCampaigns(key);
  const startIdx = (cfg.page - 1) * cfg.pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + cfg.pageSize);
  pageItems.forEach((c) => {
    if (checked) cfg.selected.add(c.id);
    else cfg.selected.delete(c.id);
  });
  if (key === 'overviewCampaigns') renderOverviewCampaignTable();
  else renderCampaignTableFor('campaigns', 'campaignsTbody', 'campaignsPagination', 'campaignsTableBanner', 'campaignsSelectAll');
};

window.bulkUpdateCampaignStatus = function (key, status) {
  const ids = ui.tables[key].selected;
  state.campaigns.forEach((c) => { if (ids.has(c.id)) c.status = status; });
  ids.clear();
  saveState(state);
  renderCurrentView();
  showToast(`Status campaign terpilih diubah ke ${status}`, 'success');
};

window.bulkDeleteCampaigns = function (key) {
  const ids = ui.tables[key].selected;
  const count = ids.size;
  state.campaigns = state.campaigns.filter((c) => !ids.has(c.id));
  ids.clear();
  saveState(state);
  renderCurrentView();
  showToast(`${count} campaign berhasil dihapus`, 'success');
};

window.toggleRevenueSeries = function (series) {
  ui.revenueSeriesVisible[series] = !ui.revenueSeriesVisible[series];
  renderCurrentView();
};

window.setRevenueView = function (view) {
  ui.revenueView = view;
  renderRevenueBarChart('overviewRevenueChart');
};

window.setChannelMetric = function (metric) {
  ui.channelMetric = metric;
  ui.donutHiddenIndices.clear();
  renderCurrentView();
};

window.toggleDonutSlice = function (idx) {
  if (ui.donutHiddenIndices.has(idx)) ui.donutHiddenIndices.delete(idx);
  else ui.donutHiddenIndices.add(idx);
  renderCurrentView();
};

// Editing and detail views
window.cycleCampaignStatus = function (id) {
  const order = ['Active', 'Scheduled', 'Paused'];
  const cmp = state.campaigns.find((c) => c.id === id);
  if (!cmp) return;
  cmp.status = order[(order.indexOf(cmp.status) + 1) % order.length];
  saveState(state);
  renderCurrentView();
  showToast(`Status "${cmp.name}" diubah ke ${cmp.status}`, 'success');
};

window.openCampaignDetail = function (id) {
  const c = state.campaigns.find((x) => x.id === id);
  if (!c) return;
  const roas = c.budget > 0 ? (c.revenue / c.budget).toFixed(2) : '0.00';
  openDrawer(`
    <div class="p-5 border-b border-[#E5E7F0] flex items-center justify-between">
      <div class="flex items-center gap-3">
        <img src="${escapeHtml(c.image)}" onerror="this.onerror=null;this.src=window.THUMB_FALLBACK;" class="w-10 h-10 rounded-xl object-cover border border-[#E5E7F0]" />
        <div>
          <h3 class="text-[16px] font-semibold text-[#0F172A]">${escapeHtml(c.name)}</h3>
          <p class="text-[12px] text-[#64748B]">${escapeHtml(c.category)}</p>
        </div>
      </div>
      <button aria-label="Tutup panel detail" onclick="closeDrawer()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-5 h-5"></i></button>
    </div>
    <div class="p-5 space-y-5 flex-1 overflow-y-auto">
      <div class="flex items-center justify-between">
        <span class="text-[12.5px] text-[#64748B]">Status Campaign</span>
        ${getStatusBadge(c.status)}
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div class="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7F0]"><div class="text-[11.5px] text-[#64748B]">Budget</div><div class="text-[18px] font-bold text-[#0F172A] mt-0.5">${formatCurrency(c.budget)}</div></div>
        <div class="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7F0]"><div class="text-[11.5px] text-[#64748B]">Attributed Revenue</div><div class="text-[18px] font-bold text-[#4F46E5] mt-0.5">${formatCurrency(c.revenue)}</div></div>
        <div class="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7F0]"><div class="text-[11.5px] text-[#64748B]">Qualified Leads</div><div class="text-[18px] font-bold text-[#0F172A] mt-0.5">${formatNumber(c.leads)}</div></div>
        <div class="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7F0]"><div class="text-[11.5px] text-[#64748B]">Conversion / ROAS</div><div class="text-[18px] font-bold text-[#059669] mt-0.5">${c.conversion}% · ${roas}x</div></div>
      </div>
      <div>
        <div class="text-[12px] font-semibold text-[#475569] uppercase tracking-wider mb-1.5">Catatan Strategi</div>
        <p class="text-[13px] text-[#475569] leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E5E7F0]">${escapeHtml(c.notes || 'Tidak ada catatan tambahan.')}</p>
      </div>
    </div>
    <div class="p-4 border-t border-[#E5E7F0] flex items-center justify-end gap-2 bg-[#F8FAFC]">
      <button onclick="closeDrawer(); openCampaignFormModal('${c.id}')" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#3730A3] text-white text-[13px] font-medium">Edit Campaign</button>
    </div>
  `);
};

window.openCampaignFormModal = function (id = null) {
  const existing = id ? state.campaigns.find((c) => c.id === id) : null;
  openModal(`
    <div class="px-5 py-4 border-b border-[#E5E7F0] flex items-center justify-between">
      <h3 class="text-[16px] font-semibold text-[#0F172A]">${existing ? 'Edit Campaign' : 'Create New Campaign'}</h3>
      <button aria-label="Tutup dialog" onclick="closeModal()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveCampaignForm(event, '${existing ? existing.id : ''}')" class="p-5 space-y-4 overflow-y-auto">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label class="block text-[12px] font-semibold text-[#475569] mb-1">Campaign Name *</label>
          <input name="name" value="${escapeHtml(existing?.name || '')}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]" placeholder="e.g. Q4 Enterprise Push" />
          <p id="err-name" class="text-[11px] text-[#DC2626] mt-1 hidden"></p>
        </div>
        <div>
          <label class="block text-[12px] font-semibold text-[#475569] mb-1">Category *</label>
          <input name="category" value="${escapeHtml(existing?.category || 'Growth Campaign')}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg focus:outline-none focus:border-[#4F46E5]" />
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label class="block text-[12px] font-semibold text-[#475569] mb-1">Channel</label>
          <select name="channel" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg bg-white">
            ${['Meta Ads', 'Search', 'Email', 'Social', 'Organic'].map((ch) => `<option value="${ch}" ${existing?.channel === ch ? 'selected' : ''}>${ch}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-[12px] font-semibold text-[#475569] mb-1">Status</label>
          <select name="status" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg bg-white">
            ${['Active', 'Scheduled', 'Paused'].map((st) => `<option value="${st}" ${existing?.status === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div>
          <label class="block text-[12px] font-semibold text-[#475569] mb-1">Budget ($) *</label>
          <input type="number" name="budget" value="${existing?.budget ?? 5000}" min="100" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" />
        </div>
        <div>
          <label class="block text-[12px] font-semibold text-[#475569] mb-1">Leads *</label>
          <input type="number" name="leads" value="${existing?.leads ?? 250}" min="0" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" />
        </div>
        <div>
          <label class="block text-[12px] font-semibold text-[#475569] mb-1">Conv. (%) *</label>
          <input type="number" step="0.1" name="conversion" value="${existing?.conversion ?? 8.5}" min="0" max="100" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" />
        </div>
      </div>
      <div>
        <label class="block text-[12px] font-semibold text-[#475569] mb-1">Thumbnail URL</label>
        <div class="flex items-center gap-3">
          <img id="cmpThumbPreview" src="${escapeHtml(existing?.image || './images/retargeting.jpg')}" onerror="this.onerror=null;this.src=window.THUMB_FALLBACK;" class="w-10 h-10 rounded-lg object-cover border border-[#E5E7F0]" />
          <input name="image" value="${escapeHtml(existing?.image || './images/retargeting.jpg')}" oninput="document.getElementById('cmpThumbPreview').src=this.value || window.THUMB_FALLBACK" class="flex-1 px-3 py-2 text-[12.5px] border border-[#E5E7F0] rounded-lg" />
        </div>
      </div>
      <div class="flex items-center justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
        <button type="button" onclick="closeModal()" class="px-4 py-2 text-[13px] font-medium text-[#475569] hover:bg-[#F4F5FA] rounded-lg">Batal</button>
        <button type="submit" class="px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg">${existing ? 'Simpan Perubahan' : 'Buat Campaign'}</button>
      </div>
    </form>
  `);
};

window.saveCampaignForm = function (e, id) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const name = (fd.get('name') || '').trim();
  const errName = document.getElementById('err-name');
  if (!name) {
    if (errName) { errName.textContent = 'Nama campaign wajib diisi.'; errName.classList.remove('hidden'); }
    return;
  }
  const channel = fd.get('channel') || 'Search';
  const mixMap = { 'Organic': 'Organic Search', 'Search': 'Paid Search', 'Meta Ads': 'Social Media', 'Social': 'Social Media', 'Email': 'Email' };
  const budget = Math.max(0, Number(fd.get('budget')) || 0);
  const leads = Math.max(0, Number(fd.get('leads')) || 0);
  const conversion = Math.max(0, Number(fd.get('conversion')) || 0);

  if (id) {
    const idx = state.campaigns.findIndex((c) => c.id === id);
    if (idx !== -1) {
      state.campaigns[idx] = {
        ...state.campaigns[idx],
        name,
        category: (fd.get('category') || 'Growth Campaign').trim(),
        channel,
        mixGroup: mixMap[channel] || 'Paid Search',
        budget,
        revenue: Math.round(budget * 2.65),
        leads,
        conversion,
        status: fd.get('status') || 'Active',
        image: (fd.get('image') || '').trim() || window.THUMB_FALLBACK,
      };
    }
    showToast(`Campaign "${name}" diperbarui`, 'success');
  } else {
    state.campaigns.unshift({
      id: 'cmp-' + Date.now(),
      name,
      category: (fd.get('category') || 'Growth Campaign').trim(),
      channel,
      mixGroup: mixMap[channel] || 'Paid Search',
      budget,
      revenue: Math.round(budget * 2.7),
      leads,
      conversion,
      status: fd.get('status') || 'Active',
      createdAt: new Date().toISOString().slice(0, 10),
      image: (fd.get('image') || '').trim() || window.THUMB_FALLBACK,
      notes: 'Created via HEROES Marketing Intelligence Dashboard.'
    });
    showToast(`Campaign "${name}" berhasil ditambahkan`, 'success');
  }
  saveState(state);
  closeModal();
  renderCurrentView();
};

// Leads CRUD
window.cycleLeadStage = function (id) {
  const stages = ['Qualified', 'Contacted', 'Proposal', 'Won'];
  const lead = state.leads.find((l) => l.id === id);
  if (!lead) return;
  lead.stage = stages[(stages.indexOf(lead.stage) + 1) % stages.length];
  saveState(state);
  renderCurrentView();
  showToast(`Stage ${lead.name} diubah ke ${lead.stage}`, 'success');
};

window.openLeadDetail = function (id) {
  const l = state.leads.find((x) => x.id === id);
  if (!l) return;
  openDrawer(`
    <div class="p-5 border-b border-[#E5E7F0] flex items-center justify-between">
      <div class="flex items-center gap-3">
        <img src="${escapeHtml(l.avatar)}" onerror="this.onerror=null;this.src=window.AVATAR_FALLBACK;" class="w-11 h-11 rounded-full object-cover border border-[#E5E7F0]" />
        <div>
          <h3 class="text-[16px] font-semibold text-[#0F172A]">${escapeHtml(l.name)}</h3>
          <p class="text-[12px] text-[#64748B]">${escapeHtml(l.company)} · ${escapeHtml(l.email)}</p>
        </div>
      </div>
      <button aria-label="Tutup panel detail" onclick="closeDrawer()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-5 h-5"></i></button>
    </div>
    <div class="p-5 space-y-4 flex-1 overflow-y-auto">
      <div class="grid grid-cols-2 gap-3">
        <div class="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7F0]"><div class="text-[11.5px] text-[#64748B]">Lead Score</div><div class="text-xl font-bold text-[#4F46E5] mt-0.5">${l.score} / 100</div></div>
        <div class="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7F0]"><div class="text-[11.5px] text-[#64748B]">Est. Value</div><div class="text-xl font-bold text-[#0F172A] mt-0.5">${formatCurrency(l.value)}</div></div>
      </div>
      <div class="p-3.5 rounded-xl bg-[#EEF2FF]/60 border border-[#C7D2FE] text-[13px] text-[#3730A3]">
        Sumber Akuisisi: <strong>${escapeHtml(l.channel)}</strong> · Stage saat ini: <strong>${escapeHtml(l.stage)}</strong>
      </div>
    </div>
  `);
};

window.openLeadFormModal = function (id = null) {
  const ex = id ? state.leads.find((l) => l.id === id) : null;
  openModal(`
    <div class="px-5 py-4 border-b border-[#E5E7F0] flex items-center justify-between">
      <h3 class="text-[16px] font-semibold text-[#0F172A]">${ex ? 'Edit Lead' : 'Add New Lead'}</h3>
      <button aria-label="Tutup dialog" onclick="closeModal()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveLeadForm(event, '${ex ? ex.id : ''}')" class="p-5 space-y-3.5">
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Full Name *</label><input name="name" required value="${escapeHtml(ex?.name || '')}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Company *</label><input name="company" required value="${escapeHtml(ex?.company || '')}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Email *</label><input type="email" name="email" required value="${escapeHtml(ex?.email || '')}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Channel</label><select name="channel" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg bg-white">${['Organic Search', 'Paid Search', 'Social Media', 'Email'].map((c) => `<option ${ex?.channel === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <div class="grid grid-cols-3 gap-3">
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Score (0-100)</label><input type="number" name="score" min="0" max="100" value="${ex?.score ?? 80}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Value ($)</label><input type="number" name="value" min="0" value="${ex?.value ?? 12000}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Stage</label><select name="stage" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg bg-white">${['Qualified', 'Contacted', 'Proposal', 'Won'].map((s) => `<option ${ex?.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 text-[13px] text-[#475569] hover:bg-[#F4F5FA] rounded-lg">Batal</button>
        <button type="submit" class="px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg">Simpan</button>
      </div>
    </form>
  `);
};

window.saveLeadForm = function (e, id) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    name: fd.get('name').trim(),
    company: fd.get('company').trim(),
    email: fd.get('email').trim(),
    channel: fd.get('channel'),
    score: Number(fd.get('score')) || 75,
    value: Number(fd.get('value')) || 5000,
    stage: fd.get('stage'),
    avatar: './images/lead-default.jpg',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  if (id) {
    const i = state.leads.findIndex((l) => l.id === id);
    if (i !== -1) state.leads[i] = { ...state.leads[i], ...payload, avatar: state.leads[i].avatar };
  } else {
    state.leads.unshift({ id: 'ld-' + Date.now(), ...payload });
  }
  saveState(state);
  closeModal();
  renderCurrentView();
  showToast(`Lead "${payload.name}" berhasil disimpan`, 'success');
};

// Audience CRUD
window.openAudienceFormModal = function (id = null) {
  const ex = id ? state.audience.find((a) => a.id === id) : null;
  openModal(`
    <div class="px-5 py-4 border-b border-[#E5E7F0] flex items-center justify-between">
      <h3 class="text-[16px] font-semibold text-[#0F172A]">${ex ? 'Edit Segment' : 'New Audience Segment'}</h3>
      <button aria-label="Tutup dialog" onclick="closeModal()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveAudienceForm(event, '${ex ? ex.id : ''}')" class="p-5 space-y-3.5">
      <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Segment Name *</label><input name="name" required value="${escapeHtml(ex?.name || '')}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
      <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Description</label><input name="description" value="${escapeHtml(ex?.description || '')}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
      <div class="grid grid-cols-3 gap-3">
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Size</label><input type="number" name="size" value="${ex?.size ?? 3500}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Engagement (%)</label><input type="number" step="0.1" name="engagement" value="${ex?.engagement ?? 62.5}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Avg LTV ($)</label><input type="number" name="ltv" value="${ex?.ltv ?? 2100}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 text-[13px] text-[#475569] hover:bg-[#F4F5FA] rounded-lg">Batal</button>
        <button type="submit" class="px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg">Simpan</button>
      </div>
    </form>
  `);
};

window.saveAudienceForm = function (e, id) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    name: fd.get('name').trim(),
    description: fd.get('description').trim(),
    size: Number(fd.get('size')) || 1000,
    engagement: Number(fd.get('engagement')) || 50,
    ltv: Number(fd.get('ltv')) || 1200,
    status: 'Active',
  };
  if (id) {
    const i = state.audience.findIndex((a) => a.id === id);
    if (i !== -1) state.audience[i] = { ...state.audience[i], ...payload };
  } else {
    state.audience.unshift({ id: 'aud-' + Date.now(), ...payload });
  }
  saveState(state);
  closeModal();
  renderCurrentView();
  showToast(`Segmen "${payload.name}" disimpan`, 'success');
};

// Analytics Event CRUD
window.openAnalyticsEventModal = function (id = null) {
  const ex = id ? state.analyticsEvents.find((x) => x.id === id) : null;
  openModal(`
    <div class="px-5 py-4 border-b border-[#E5E7F0] flex items-center justify-between">
      <h3 class="text-[16px] font-semibold text-[#0F172A]">${ex ? 'Edit Conversion Event' : 'Add Conversion Event'}</h3>
      <button aria-label="Tutup dialog" onclick="closeModal()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <form onsubmit="saveAnalyticsEvent(event, '${ex ? ex.id : ''}')" class="p-5 space-y-3.5">
      <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Event Name *</label><input name="name" required value="${escapeHtml(ex?.name || '')}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Channel</label><select name="channel" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg bg-white">${['Organic Search', 'Paid Search', 'Social Media', 'Email'].map((c) => `<option ${ex?.channel === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Conversions</label><input type="number" name="conversions" value="${ex?.conversions ?? 120}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">Revenue ($)</label><input type="number" name="revenue" value="${ex?.revenue ?? 14000}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
        <div><label class="block text-[12px] font-semibold text-[#475569] mb-1">ROAS (x)</label><input type="number" step="0.1" name="roi" value="${ex?.roi ?? 4.5}" class="w-full px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" /></div>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 text-[13px] text-[#475569] hover:bg-[#F4F5FA] rounded-lg">Batal</button>
        <button type="submit" class="px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg">Simpan</button>
      </div>
    </form>
  `);
};

window.saveAnalyticsEvent = function (e, id) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const payload = {
    name: fd.get('name').trim(),
    channel: fd.get('channel'),
    conversions: Number(fd.get('conversions')) || 0,
    revenue: Number(fd.get('revenue')) || 0,
    cpa: 28.5,
    roi: Number(fd.get('roi')) || 3.5,
    status: 'Active',
  };
  if (id) {
    const i = state.analyticsEvents.findIndex((x) => x.id === id);
    if (i !== -1) state.analyticsEvents[i] = { ...state.analyticsEvents[i], ...payload };
  } else {
    state.analyticsEvents.unshift({ id: 'evt-' + Date.now(), ...payload });
  }
  saveState(state);
  closeModal();
  renderCurrentView();
  showToast('Event atribusi disimpan', 'success');
};

// Universal Delete Confirmation Modal (No native confirm())
window.confirmDeleteItem = function (type, id, name) {
  openModal(`
    <div class="p-6 text-center">
      <div class="w-12 h-12 rounded-full bg-[#FEF2F2] text-[#DC2626] mx-auto flex items-center justify-center mb-3">
        <i data-lucide="trash-2" class="w-6 h-6"></i>
      </div>
      <h3 class="text-[16px] font-semibold text-[#0F172A]">Hapus "${escapeHtml(name)}"?</h3>
      <p class="text-[13px] text-[#64748B] mt-1">Tindakan ini akan memperbarui KPI dan grafik secara real-time.</p>
      <div class="mt-5 flex items-center justify-center gap-2.5">
        <button onclick="closeModal()" class="px-4 py-2 rounded-lg border border-[#E5E7F0] text-[13px] font-medium text-[#475569] hover:bg-[#F8FAFC]">Batal</button>
        <button onclick="executeDeleteItem('${type}', '${id}')" class="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[13px] font-medium">Ya, Hapus</button>
      </div>
    </div>
  `, 'max-w-sm');
};

window.executeDeleteItem = function (type, id) {
  if (type === 'campaign') state.campaigns = state.campaigns.filter((c) => c.id !== id);
  else if (type === 'lead') state.leads = state.leads.filter((l) => l.id !== id);
  else if (type === 'audience') state.audience = state.audience.filter((a) => a.id !== id);
  else if (type === 'event') state.analyticsEvents = state.analyticsEvents.filter((e) => e.id !== id);
  saveState(state);
  closeModal();
  renderCurrentView();
  showToast('Data berhasil dihapus', 'success');
};

// Quick tools and settings
window.openRecommendationDrawer = function () {
  openDrawer(`
    <div class="p-5 border-b border-[#E5E7F0] flex items-center justify-between bg-[#EEF2FF]/60">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center"><i data-lucide="sparkles" class="w-4 h-4"></i></div>
        <div>
          <h3 class="text-[15.5px] font-semibold text-[#0F172A]">AI Budget Optimization</h3>
          <p class="text-[12px] text-[#475569]">HEROES Intelligence Engine</p>
        </div>
      </div>
      <button aria-label="Tutup panel detail" onclick="closeDrawer()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-white"><i data-lucide="x" class="w-5 h-5"></i></button>
    </div>
    <div class="p-5 space-y-4 flex-1 overflow-y-auto">
      <div class="p-4 rounded-xl bg-[#EEF2FF] border border-[#C7D2FE]">
        <p class="text-[13.5px] font-semibold text-[#312E81]">Paid Search unggul +24% dibanding channel lain</p>
        <p class="text-[12.5px] text-[#475569] mt-1">Realokasi +$2,000 dari campaign berstatus Paused ke Paid Search diproyeksikan menambah <strong>+145 Qualified Leads</strong> dan <strong>+$14,800 Revenue</strong>.</p>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div class="p-3.5 rounded-xl border border-[#E5E7F0]"><div class="text-[11.5px] text-[#64748B]">Projected ROI Lift</div><div class="text-xl font-bold text-[#059669] mt-0.5">+18.6%</div></div>
        <div class="p-3.5 rounded-xl border border-[#E5E7F0]"><div class="text-[11.5px] text-[#64748B]">Est. Extra Revenue</div><div class="text-xl font-bold text-[#4F46E5] mt-0.5">+$14,800</div></div>
      </div>
    </div>
    <div class="p-4 border-t border-[#E5E7F0] flex justify-end gap-2 bg-[#F8FAFC]">
      <button onclick="closeDrawer()" class="px-4 py-2 text-[13px] text-[#475569] hover:bg-white rounded-lg">Nanti Saja</button>
      <button onclick="applyAiOptimization()" class="px-4 py-2 text-[13px] font-medium text-white bg-[#4F46E5] hover:bg-[#3730A3] rounded-lg">Apply Optimization</button>
    </div>
  `);
};

window.applyAiOptimization = function () {
  const target = state.campaigns.find((c) => c.mixGroup === 'Paid Search');
  if (target) {
    target.budget += 2000;
    target.revenue += 14800;
    target.leads += 145;
    target.conversion = Number((target.conversion + 0.6).toFixed(1));
  }
  saveState(state);
  closeDrawer();
  renderCurrentView();
  showToast('Optimasi AI diterapkan! Revenue & Leads diperbarui.', 'success');
};

window.openQuickToolDrawer = function (tool) {
  if (tool === 'content') {
    openDrawer(`
      <div class="p-5 border-b border-[#E5E7F0] flex items-center justify-between">
        <div><h3 class="text-[16px] font-semibold text-[#0F172A]">Content Manager</h3><p class="text-[12px] text-[#64748B]">Create and manage marketing assets</p></div>
        <button aria-label="Tutup panel detail" onclick="closeDrawer()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div class="p-5 space-y-3 flex-1 overflow-y-auto">
        ${state.quickTools.content.map((c) => `
          <div class="p-3.5 rounded-xl border border-[#E5E7F0] flex items-center justify-between gap-3">
            <div><div class="text-[13.5px] font-semibold text-[#0F172A]">${escapeHtml(c.title)}</div><div class="text-[11.5px] text-[#64748B]">${escapeHtml(c.type)} · ${escapeHtml(c.views)} views</div></div>
            <div class="flex items-center gap-2">${getStatusBadge(c.status)}<button onclick="deleteQuickItem('content','${c.id}')" class="p-1 text-[#94A3B8] hover:text-[#DC2626]"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button></div>
          </div>
        `).join('')}
        <form onsubmit="addQuickContent(event)" class="pt-3 border-t border-[#E5E7F0] flex gap-2">
          <input name="title" required placeholder="Judul konten baru..." class="flex-1 px-3 py-2 text-[13px] border border-[#E5E7F0] rounded-lg" />
          <button class="px-3.5 py-2 bg-[#4F46E5] text-white text-[12.5px] font-medium rounded-lg">Add</button>
        </form>
      </div>
    `);
  } else if (tool === 'automations') {
    openDrawer(`
      <div class="p-5 border-b border-[#E5E7F0] flex items-center justify-between">
        <div><h3 class="text-[16px] font-semibold text-[#0F172A]">Automations</h3><p class="text-[12px] text-[#64748B]">Toggle & manage automated workflows</p></div>
        <button aria-label="Tutup panel detail" onclick="closeDrawer()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div class="p-5 space-y-3 flex-1 overflow-y-auto">
        ${state.quickTools.automations.map((a) => `
          <div class="p-3.5 rounded-xl border border-[#E5E7F0] flex items-center justify-between gap-3">
            <div><div class="text-[13.5px] font-semibold text-[#0F172A]">${escapeHtml(a.name)}</div><div class="text-[11.5px] text-[#64748B]">Trigger: ${escapeHtml(a.trigger)} · ${formatNumber(a.runs)} runs</div></div>
            <button onclick="toggleAutomation('${a.id}')" class="px-3 py-1 rounded-full text-[11.5px] font-semibold ${a.active ? 'bg-[#ECFDF5] text-[#059669]' : 'bg-slate-100 text-slate-500'}">${a.active ? 'ON' : 'OFF'}</button>
          </div>
        `).join('')}
      </div>
    `);
  } else {
    openDrawer(`
      <div class="p-5 border-b border-[#E5E7F0] flex items-center justify-between">
        <div><h3 class="text-[16px] font-semibold text-[#0F172A]">Promotions</h3><p class="text-[12px] text-[#64748B]">Manage active promo codes & discounts</p></div>
        <button aria-label="Tutup panel detail" onclick="closeDrawer()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-5 h-5"></i></button>
      </div>
      <div class="p-5 space-y-3 flex-1 overflow-y-auto">
        ${state.quickTools.promotions.map((p) => `
          <div class="p-3.5 rounded-xl border border-[#E5E7F0] flex items-center justify-between gap-3">
            <div><div class="text-[13.5px] font-bold font-mono text-[#4F46E5]">${escapeHtml(p.code)}</div><div class="text-[11.5px] text-[#64748B]">${escapeHtml(p.discount)} · Used ${escapeHtml(p.usage)}</div></div>
            <div class="flex items-center gap-2">
              <button onclick="copyPromoCode('${escapeHtml(p.code)}')" class="px-2.5 py-1 rounded-lg bg-[#EEF2FF] text-[#4F46E5] text-[11.5px] font-semibold hover:bg-[#C7D2FE]/60">Copy</button>
              ${getStatusBadge(p.status)}
            </div>
          </div>
        `).join('')}
      </div>
    `);
  }
};

window.addQuickContent = function (e) {
  e.preventDefault();
  const title = e.target.title.value.trim();
  if (!title) return;
  state.quickTools.content.unshift({ id: 'cnt-' + Date.now(), title, type: 'Article', status: 'Draft', views: '0' });
  saveState(state);
  openQuickToolDrawer('content');
  showToast('Konten baru ditambahkan', 'success');
};

window.deleteQuickItem = function (group, id) {
  state.quickTools[group] = state.quickTools[group].filter((x) => x.id !== id);
  saveState(state);
  openQuickToolDrawer(group);
  showToast('Item dihapus', 'info');
};

window.toggleAutomation = function (id) {
  const a = state.quickTools.automations.find((x) => x.id === id);
  if (a) { a.active = !a.active; saveState(state); openQuickToolDrawer('automations'); showToast(`Workflow ${a.active ? 'diaktifkan' : 'dinonaktifkan'}`, 'info'); }
};

window.copyPromoCode = function (code) {
  const ta = document.createElement('textarea');
  ta.value = code;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  ta.remove();
  showToast(`Kode promo "${code}" disalin ke clipboard`, 'success');
};

window.exportCampaignsCSV = function () {
  const headers = ['Name,Category,Channel,Budget,Revenue,Leads,Conversion,Status'];
  const rows = state.campaigns.map((c) => `"${c.name}","${c.category}","${c.channel}",${c.budget},${c.revenue},${c.leads},${c.conversion},"${c.status}"`);
  const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'heroes-campaigns.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Data campaign diekspor ke CSV', 'success');
};

window.openWorkspaceSettings = function () {
  openModal(`
    <div class="px-5 py-4 border-b border-[#E5E7F0] flex items-center justify-between">
      <h3 class="text-[16px] font-semibold text-[#0F172A]">Workspace Settings</h3>
      <button aria-label="Tutup dialog" onclick="closeModal()" class="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F4F5FA]"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
    <div class="p-5 space-y-4 text-[13px] text-[#475569]">
      <div class="flex items-center justify-between py-2 border-b border-[#F1F5F9]"><span>Brand Workspace</span><strong class="text-[#0F172A]">HEROES Intelligence</strong></div>
      <div class="flex items-center justify-between py-2 border-b border-[#F1F5F9]"><span>Theme Palette</span><strong class="text-[#4F46E5]">Royal Indigo + Amber Gold</strong></div>
      <div class="flex items-center justify-between py-2"><span>Local Persistence</span><strong class="text-[#059669]">Active (localStorage)</strong></div>
    </div>
  `, 'max-w-md');
};

window.confirmResetData = function () {
  openModal(`
    <div class="p-6 text-center">
      <div class="w-12 h-12 rounded-full bg-[#EEF2FF] text-[#4F46E5] mx-auto flex items-center justify-center mb-3"><i data-lucide="rotate-ccw" class="w-6 h-6"></i></div>
      <h3 class="text-[16px] font-semibold text-[#0F172A]">Reset Data Default?</h3>
      <p class="text-[13px] text-[#64748B] mt-1">Seluruh perubahan CRUD akan dikembalikan ke dataset awal HEROES.</p>
      <div class="mt-5 flex justify-center gap-2.5">
        <button onclick="closeModal()" class="px-4 py-2 rounded-lg border border-[#E5E7F0] text-[13px] font-medium">Batal</button>
        <button onclick="executeResetData()" class="px-4 py-2 rounded-lg bg-[#4F46E5] hover:bg-[#3730A3] text-white text-[13px] font-medium">Ya, Reset</button>
      </div>
    </div>
  `, 'max-w-sm');
};

window.executeResetData = function () {
  state = getDefaultState();
  saveState(state);
  closeModal();
  renderCurrentView();
  renderNotifications();
  showToast('Seluruh data berhasil direset ke default', 'success');
};

renderNotifications();
renderCurrentView();

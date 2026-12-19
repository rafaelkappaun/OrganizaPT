window.OrganizaPT = window.OrganizaPT || {};

window.OrganizaPT.App = (() => {
  let currentRoute = 'dashboard';
  let currentParam = null;

  const ROUTE_META = {
    dashboard: {
      title: 'Dashboard Principal & Alertas',
      subtitle: 'Visão geral dos clientes em Portugal, prazos fiscais e faturamento'
    },
    clients: {
      title: 'Clientes & Execução Passo a Passo',
      subtitle: 'Cadastro fiscal, segurança RGPD, checklist mensal e mini tutoriais'
    },
    catalog: {
      title: 'Catálogo de Planos & Serviços',
      subtitle: 'Tabela editável de preços padrão em Euros (€) para propostas e planos'
    },
    finance: {
      title: 'Controle Financeiro (Declaração no Brasil)',
      subtitle: 'Registro em € → R$, previsão vs. realizado e exportação CSV para Carnê-Leão / IRPF'
    }
  };

  function init() {
    window.OrganizaPT.Tooltips.init();
    setupNavigation();
    setupMobileSidebar();
    setupSidebarEurRate();
    setupModalBackdrop();
    navigate('dashboard');
    if (window.OrganizaPT.Auth?.init) {
      window.OrganizaPT.Auth.init();
    }
  }

  function setupNavigation() {
    document.querySelectorAll('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const route = btn.getAttribute('data-route');
        navigate(route);
        closeMobileSidebar();
      });
    });
  }

  function setupMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobile-overlay');
    const openBtn = document.getElementById('mobile-menu-btn');
    const closeBtn = document.getElementById('close-sidebar-btn');

    const open = () => {
      sidebar?.classList.remove('-translate-x-full');
      overlay?.classList.remove('hidden');
    };

    const close = () => {
      sidebar?.classList.add('-translate-x-full');
      overlay?.classList.add('hidden');
    };

    openBtn?.addEventListener('click', open);
    closeBtn?.addEventListener('click', close);
    overlay?.addEventListener('click', close);
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar')?.classList.add('-translate-x-full');
    document.getElementById('mobile-overlay')?.classList.add('hidden');
  }

  function setupSidebarEurRate() {
    const input = document.getElementById('sidebar-eur-rate');
    if (!input) return;
    input.value = window.OrganizaPT.Store.getEurRate();
    input.addEventListener('change', (e) => {
      const val = parseFloat(e.target.value);
      if (!isNaN(val) && val > 0) {
        window.OrganizaPT.Store.setEurRate(val);
        syncEurInputs();
        toast(`Cotação atualizada para €1 = R$ ${val.toFixed(2)}`);
        refreshCurrentView();
      }
    });
  }

  function syncEurInputs() {
    const rate = window.OrganizaPT.Store.getEurRate();
    const sidebarInput = document.getElementById('sidebar-eur-rate');
    if (sidebarInput) sidebarInput.value = rate;
    const dashInput = document.getElementById('dash-eur-rate');
    if (dashInput) dashInput.value = rate;
  }

  async function fetchLiveEurRate(updateGlobal = true) {
    let rate = null;
    try {
      const res = await fetch('https://economia.awesomeapi.com.br/json/last/EUR-BRL');
      if (res.ok) {
        const data = await res.json();
        const bid = parseFloat(data?.EURBRL?.bid);
        if (!isNaN(bid) && bid > 0) rate = bid;
      }
    } catch (_) {}

    if (!rate) {
      try {
        const res2 = await fetch('https://api.frankfurter.app/latest?from=EUR&to=BRL');
        if (res2.ok) {
          const data2 = await res2.json();
          const val = parseFloat(data2?.rates?.BRL);
          if (!isNaN(val) && val > 0) rate = val;
        }
      } catch (_) {}
    }

    if (!rate) {
      toast('Não foi possível buscar a cotação online agora. Digite manualmente.');
      return null;
    }

    const rounded = Number(rate.toFixed(2));
    if (updateGlobal) {
      window.OrganizaPT.Store.setEurRate(rounded);
      syncEurInputs();
      refreshCurrentView();
    }
    toast(`Cotação atualizada online: €1 = R$ ${rounded.toFixed(2)}`);
    return rounded;
  }

  function setupModalBackdrop() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.addEventListener('click', (e) => {
      if (e.target === root) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !root.classList.contains('hidden')) {
        closeModal();
      }
    });
  }

  function navigate(route, param = null) {
    currentRoute = route;
    currentParam = param;

    // Update active nav styles
    document.querySelectorAll('[data-route]').forEach((btn) => {
      const isActive = btn.getAttribute('data-route') === route;
      btn.classList.toggle('active', isActive);
    });

    // Update desktop header
    const meta = ROUTE_META[route] || ROUTE_META.dashboard;
    const titleEl = document.getElementById('page-title');
    const subEl = document.getElementById('page-subtitle');
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;

    window.OrganizaPT.Tooltips.hide();
    refreshCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function refreshCurrentView() {
    const container = document.getElementById('app-view');
    if (!container) return;

    const Views = window.OrganizaPT.Views;
    if (currentRoute === 'dashboard') Views.Dashboard.render(container);
    else if (currentRoute === 'clients') {
      Views.Clients.render(container, currentParam);
      currentParam = null; // consume one-shot param
    } else if (currentRoute === 'catalog') Views.Catalog.render(container);
    else if (currentRoute === 'finance') Views.Finance.render(container);
  }

  // ==================== MODAL HELPERS ====================
  function openModal(html) {
    const root = document.getElementById('modal-root');
    const dialog = document.getElementById('modal-dialog');
    if (!root || !dialog) return;
    dialog.innerHTML = html;
    root.classList.remove('hidden');
    root.classList.add('flex');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.classList.add('hidden');
    root.classList.remove('flex');
    document.body.style.overflow = '';
  }

  // ==================== GLOSSARY MODAL ====================
  function openGlossary() {
    const glossary = window.OrganizaPT.Data.GLOSSARY;
    const T = window.OrganizaPT.Tooltips;
    const entries = Object.entries(glossary);

    const renderList = (query = '') => {
      const q = query.toLowerCase().trim();
      const filtered = entries.filter(
        ([key, item]) =>
          !q ||
          key.toLowerCase().includes(q) ||
          item.pt.toLowerCase().includes(q) ||
          item.br.toLowerCase().includes(q) ||
          item.desc.toLowerCase().includes(q)
      );

      if (!filtered.length) {
        return `<p class="text-center text-sm text-slate-500 py-8">Nenhum termo encontrado para "${T.escapeHtml(query)}".</p>`;
      }

      return filtered
        .map(
          ([key, item]) => `
        <div class="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="font-bold text-slate-900 text-sm">🇵🇹 ${T.escapeHtml(item.pt)}</div>
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">🇧🇷 ${T.escapeHtml(item.br)}</span>
          </div>
          <p class="text-xs text-slate-600 leading-relaxed">${T.escapeHtml(item.desc)}</p>
          ${
            item.url
              ? `<a href="${item.url}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline pt-0.5">
                  Acessar site oficial (${T.escapeHtml(item.url.replace('https://', ''))}) ↗
                </a>`
              : ''
          }
        </div>
      `
        )
        .join('');
    };

    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">📖 Dicionário Fiscal Portugal ↔ Brasil</h3>
          <p class="text-xs text-slate-500">Tradução prática dos principais termos do Portal das Finanças e Segurança Social</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>
      <div class="p-4 sm:p-6 overflow-y-auto space-y-4">
        <input id="glossary-search" type="text" placeholder="Pesquisar termo (ex.: IRS, e-Fatura, Art. 53, SSD, Recibo Verde)..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
        <div id="glossary-list" class="space-y-2.5">
          ${renderList('')}
        </div>
      </div>
    `;

    openModal(html);
    document.getElementById('glossary-search')?.addEventListener('input', (e) => {
      const listEl = document.getElementById('glossary-list');
      if (listEl) listEl.innerHTML = renderList(e.target.value);
    });
  }

  // ==================== BACKUP / JSON DATA MODAL ====================
  function openDataModal() {
    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">💾 Backup JSON &amp; Dados Locais</h3>
          <p class="text-xs text-slate-500">Seus dados ficam salvos localmente em JSON estruturado (pronto para migrar para SQLite/Firebase/Django)</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>
      <div class="p-5 sm:p-6 space-y-4 text-sm">
        <div class="p-4 rounded-xl bg-teal-50 border border-teal-200 space-y-2">
          <div class="font-bold text-teal-900">Exportar Backup Completo (.json)</div>
          <p class="text-xs text-teal-800">Baixe todos os clientes, checklists, serviços e lançamentos financeiros em um arquivo JSON limpo.</p>
          <button type="button" onclick="OrganizaPT.App.downloadJSON()" class="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold">
            ⬇ Baixar Backup JSON
          </button>
        </div>

        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div class="font-bold text-slate-900">Importar Backup (.json)</div>
          <p class="text-xs text-slate-600">Restaure dados de um arquivo JSON exportado anteriormente.</p>
          <input id="import-json-file" type="file" accept="application/json,.json" class="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-200 file:text-slate-700 hover:file:bg-slate-300" />
        </div>

        <div class="p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div class="font-bold text-rose-900">Restaurar Dados de Demonstração</div>
            <p class="text-xs text-rose-700">Volta aos 3 clientes fictícios iniciais (Particular, Isento Art. 53 e Com IVA).</p>
          </div>
          <button type="button" onclick="OrganizaPT.App.resetDemo()" class="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0">
            ↺ Restaurar Demo
          </button>
        </div>
      </div>
    `;

    openModal(html);

    document.getElementById('import-json-file')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          window.OrganizaPT.Store.importJSON(reader.result);
          syncEurInputs();
          closeModal();
          refreshCurrentView();
          toast('Backup JSON restaurado com sucesso!');
        } catch (err) {
          alert(err.message || 'Erro ao importar JSON.');
        }
      };
      reader.readAsText(file);
    });
  }

  function downloadJSON() {
    const json = window.OrganizaPT.Store.exportJSON();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OrganizaPT_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('Backup JSON baixado!');
  }

  function resetDemo() {
    if (!confirm('Isso substituirá os dados atuais pelos 3 clientes de exemplo. Continuar?')) return;
    window.OrganizaPT.Store.resetDemoData();
    syncEurInputs();
    closeModal();
    navigate('dashboard');
    toast('Dados de demonstração restaurados!');
  }

  // ==================== TOASTS ====================
  function toast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className =
      'toast-item pointer-events-auto bg-slate-900 text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-center gap-2 max-w-sm';
    el.innerHTML = `<span class="text-teal-400">✓</span><span>${window.OrganizaPT.Tooltips.escapeHtml(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    navigate,
    refreshCurrentView,
    syncEurInputs,
    fetchLiveEurRate,
    openModal,
    closeModal,
    openGlossary,
    openDataModal,
    downloadJSON,
    resetDemo,
    toast
  };
})();

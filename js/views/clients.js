window.OrganizaPT = window.OrganizaPT || {};
window.OrganizaPT.Views = window.OrganizaPT.Views || {};

window.OrganizaPT.Views.Clients = (() => {
  let selectedClientId = null;
  let activeTab = 'checklist'; // 'checklist' | 'profile' | 'payments'
  let searchQuery = '';
  let typeFilter = 'all';
  let expandedTutorials = new Set();

  function render(container, paramClientId) {
    if (paramClientId) {
      selectedClientId = paramClientId;
      activeTab = 'checklist';
    }

    const Store = window.OrganizaPT.Store;
    if (selectedClientId && !Store.getClientById(selectedClientId)) {
      selectedClientId = null;
    }

    if (selectedClientId) {
      renderClientDetail(container, Store.getClientById(selectedClientId));
    } else {
      renderClientList(container);
    }
  }

  function renderClientList(container) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const T = window.OrganizaPT.Tooltips;

    const allClients = Store.getClients();
    const filtered = allClients.filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      const matchText =
        !q ||
        c.name.toLowerCase().includes(q) ||
        String(c.nif || '').includes(q) ||
        String(c.email || '').toLowerCase().includes(q);
      const matchType = typeFilter === 'all' || c.type === typeFilter;
      return matchText && matchType;
    });

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Toolbar -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div class="flex flex-col sm:flex-row gap-2.5 flex-1">
            <div class="relative flex-1 max-w-md">
              <svg class="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
              <input id="client-search-input" type="text" value="${T.escapeHtml(searchQuery)}" placeholder="Buscar por nome, NIF (9 dígitos) ou e-mail..." class="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500" />
            </div>
            <select id="client-type-filter" class="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="all" ${typeFilter === 'all' ? 'selected' : ''}>Todos os perfis (${allClients.length})</option>
              <option value="particular" ${typeFilter === 'particular' ? 'selected' : ''}>Particular / Assalariado</option>
              <option value="independente_isento" ${typeFilter === 'independente_isento' ? 'selected' : ''}>Independente Isento (Art. 53)</option>
              <option value="independente_iva" ${typeFilter === 'independente_iva' ? 'selected' : ''}>Independente com IVA</option>
            </select>
          </div>
          <button type="button" onclick="OrganizaPT.Views.Clients.openClientModal()" class="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow-xs transition-colors flex items-center justify-center gap-1.5 shrink-0">
            <span>+</span> Cadastrar Cliente
          </button>
        </div>

        <!-- Client Cards Grid -->
        ${
          filtered.length === 0
            ? `<div class="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                <p class="text-slate-600 font-medium">Nenhum cliente encontrado.</p>
                <button onclick="OrganizaPT.Views.Clients.openClientModal()" class="mt-3 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold">Cadastrar primeiro cliente</button>
              </div>`
            : `<div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                ${filtered.map((c) => renderClientCard(c)).join('')}
              </div>`
        }
      </div>
    `;

    document.getElementById('client-search-input')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderClientList(container);
    });
    document.getElementById('client-type-filter')?.addEventListener('change', (e) => {
      typeFilter = e.target.value;
      renderClientList(container);
    });
  }

  function renderClientCard(client) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const T = window.OrganizaPT.Tooltips;

    const typeMeta = Data.CLIENT_TYPES[client.type] || Data.CLIENT_TYPES.particular;
    const accessMeta = Data.ACCESS_STATUS[client.accessStatus] || Data.ACCESS_STATUS.senha_pendente;
    const health = Store.getClientHealth(client);
    const done = client.checklist.filter((s) => s.completed).length;
    const total = client.checklist.length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const monthlyFee = Store.getClientMonthlyFee(client);
    const planSrv = client.planId ? Store.getServiceById(client.planId) : null;

    const art53Warning =
      client.type === 'independente_isento' && client.annualRevenueEur >= Data.ART53_LIMIT * 0.8;

    return `
      <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs card-interactive flex flex-col justify-between">
        <div>
          <!-- Top Row -->
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <button type="button" onclick="OrganizaPT.Views.Clients.selectClient('${client.id}')" class="text-left font-bold text-slate-900 hover:text-teal-700 text-base truncate block w-full">
                ${T.escapeHtml(client.name)}
              </button>
              <div class="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>${T.term('NIF')}: <strong class="text-slate-700 font-mono">${T.escapeHtml(client.nif || '—')}</strong></span>
              </div>
            </div>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${health.badgeClass}">
              ${health.label}
            </span>
          </div>

          <!-- Profile Badge & Security Badges -->
          <div class="mt-3 flex flex-wrap gap-1.5">
            <span class="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold border ${typeMeta.badgeClass}">
              ${T.escapeHtml(typeMeta.shortLabel)}
            </span>
            <span class="px-2 py-0.5 rounded-lg text-[11px] font-semibold ${client.rgpdSigned ? 'semaforo-verde' : 'semaforo-vermelho'}">
              ${client.rgpdSigned ? '✓ RGPD OK' : '⚠ RGPD Pendente'}
            </span>
            <span class="px-2 py-0.5 rounded-lg text-[11px] font-semibold semaforo-${accessMeta.semaforo}">
              ${T.escapeHtml(accessMeta.label)}
            </span>
          </div>

          ${
            art53Warning
              ? `<div class="mt-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium">
                  ⚠️ <strong>Alerta Art. 53:</strong> ${Store.formatEur(client.annualRevenueEur)} / ${Store.formatEur(Data.ART53_LIMIT)} (${Math.round((client.annualRevenueEur / Data.ART53_LIMIT) * 100)}%)
                </div>`
              : ''
          }

          <!-- Plan & Fee -->
          <div class="mt-3.5 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-slate-500">Plano / Mensalidade:</span>
              <strong class="text-slate-900">${Store.formatEur(monthlyFee)}/mês</strong>
            </div>
            <div class="text-[11px] text-slate-500 truncate">
              ${client.customMonthlyEur !== null ? 'Valor personalizado' : planSrv ? T.escapeHtml(planSrv.name) : 'Sem plano fixo'}
              ${client.extraServices?.length ? ` · +${client.extraServices.length} extra(s)` : ''}
            </div>
          </div>

          <!-- Checklist Progress -->
          <div class="mt-3.5">
            <div class="flex items-center justify-between text-xs mb-1">
              <span class="text-slate-600 font-medium">Passo a Passo do Mês</span>
              <span class="font-bold ${pct === 100 ? 'text-emerald-700' : 'text-slate-700'}">${done}/${total} (${pct}%)</span>
            </div>
            <div class="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div class="${pct === 100 ? 'bg-emerald-500' : 'bg-teal-600'} h-2 rounded-full transition-all" style="width: ${pct}%"></div>
            </div>
          </div>
        </div>

        <!-- Actions Footer -->
        <div class="mt-4 pt-3.5 border-t border-slate-100 flex items-center gap-2">
          <button type="button" onclick="OrganizaPT.Views.Clients.selectClient('${client.id}')" class="flex-1 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors text-center">
            Abrir Passo a Passo
          </button>
          <button type="button" onclick="OrganizaPT.RGPD.openRgpdModal('${client.id}')" title="Gerar link do Contrato + Termo RGPD ou ver PDF assinado" class="px-2.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold transition-colors flex items-center gap-1">
            <span>📄</span> RGPD
          </button>
          ${
            client.driveFolderUrl
              ? `<a href="${T.escapeHtml(client.driveFolderUrl)}" target="_blank" rel="noopener noreferrer" title="Abrir pasta privada de recibos no Google Drive" class="px-2.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold transition-colors flex items-center gap-1">
                  <span>📁</span>
                </a>`
              : ''
          }
          <button type="button" onclick="OrganizaPT.Views.Clients.copyWhatsApp('${client.id}')" title="Copiar mensagem de WhatsApp pedindo documentos pendentes" class="px-2.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition-colors flex items-center gap-1">
            <span>💬</span> Docs
          </button>
          <button type="button" onclick="OrganizaPT.Views.Clients.openClientModal('${client.id}')" title="Editar cliente" class="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
          </button>
        </div>
      </div>
    `;
  }

  // ==================== CLIENT DETAIL + MODULE 4 ====================
  function renderClientDetail(container, client) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const T = window.OrganizaPT.Tooltips;

    const typeMeta = Data.CLIENT_TYPES[client.type] || Data.CLIENT_TYPES.particular;
    const accessMeta = Data.ACCESS_STATUS[client.accessStatus] || Data.ACCESS_STATUS.senha_pendente;
    const health = Store.getClientHealth(client);
    const done = client.checklist.filter((s) => s.completed).length;
    const total = client.checklist.length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Back & Actions -->
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="OrganizaPT.Views.Clients.backToList()" class="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-teal-700 transition-colors">
            ← Voltar para Clientes
          </button>
          <div class="flex flex-wrap items-center gap-2">
            ${
              client.driveFolderUrl
                ? `<a href="${T.escapeHtml(client.driveFolderUrl)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5">
                    <span>📁</span> Abrir Pasta Drive
                  </a>`
                : `<button type="button" onclick="OrganizaPT.Views.Clients.setTab('profile')" class="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold transition-colors flex items-center gap-1.5">
                    <span>📁</span> Vincular Google Drive
                  </button>`
            }
            <button type="button" onclick="OrganizaPT.RGPD.openRgpdModal('${client.id}')" class="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5">
              <span>📄</span> Termo RGPD / Link &amp; PDF
            </button>
            <button type="button" onclick="OrganizaPT.Views.Clients.copyWhatsApp('${client.id}')" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5">
              <span>💬</span> Copiar WhatsApp (Pedir Docs)
            </button>
            <button type="button" onclick="OrganizaPT.Views.Clients.openClientModal('${client.id}')" class="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors">
              Editar Cliente
            </button>
            <button type="button" onclick="OrganizaPT.Views.Clients.confirmDeleteClient('${client.id}')" class="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold transition-colors">
              Excluir
            </button>
          </div>
        </div>

        <!-- Client Header Summary Card -->
        <div class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-xl font-extrabold text-slate-900">${T.escapeHtml(client.name)}</h3>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${health.badgeClass}">${health.label}</span>
              </div>
              <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                <span>${T.term('NIF')}: <strong class="font-mono text-slate-900">${T.escapeHtml(client.nif)}</strong></span>
                <span>📱 ${T.escapeHtml(client.phone || 'Sem telefone')}</span>
                <span>✉️ ${T.escapeHtml(client.email || 'Sem e-mail')}</span>
              </div>
              <div class="mt-3 flex flex-wrap gap-2">
                <span class="px-2.5 py-1 rounded-lg text-xs font-semibold border ${typeMeta.badgeClass}">${T.escapeHtml(typeMeta.label)}</span>
                <span class="px-2.5 py-1 rounded-lg text-xs font-semibold ${client.rgpdSigned ? 'semaforo-verde' : 'semaforo-vermelho'}">
                  ${client.rgpdSigned ? '✓ Termo RGPD Assinado' : '⚠ Termo RGPD Pendente'} ${T.icon('RGPD')}
                </span>
                <span class="px-2.5 py-1 rounded-lg text-xs font-semibold semaforo-${accessMeta.semaforo}">
                  Acesso: ${T.escapeHtml(accessMeta.label)} ${T.icon('Subutilizador')}
                </span>
              </div>
            </div>

            <div class="bg-slate-50 border border-slate-200 rounded-xl p-3.5 min-w-[200px]">
              <div class="text-[11px] font-semibold uppercase text-slate-500">Progresso do Mês</div>
              <div class="flex items-baseline justify-between mt-1">
                <span class="text-2xl font-extrabold text-teal-700">${pct}%</span>
                <span class="text-xs text-slate-600">${done} de ${total} etapas</span>
              </div>
              <div class="w-full bg-slate-200 rounded-full h-2 mt-2 overflow-hidden">
                <div class="${pct === 100 ? 'bg-emerald-500' : 'bg-teal-600'} h-2 rounded-full transition-all" style="width: ${pct}%"></div>
              </div>
            </div>
          </div>

          ${
            client.pendingNewContract
              ? `<div class="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div class="text-xs text-amber-950">
                    <div class="font-bold text-amber-900">🔄 Plano alterado — Novo Contrato Pendente de Assinatura!</div>
                    <div>De <strong>${T.escapeHtml(client.pendingNewContract.previousPlan)}</strong> → Para <strong>${T.escapeHtml(client.pendingNewContract.newPlan)}</strong>. O contrato anterior foi arquivado.</div>
                  </div>
                  <button type="button" onclick="OrganizaPT.RGPD.openRgpdModal('${client.id}')" class="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0">
                    📄 Enviar Novo Contrato p/ Assinatura
                  </button>
                </div>`
              : ''
          }

          <!-- Sub-Tabs -->
          <div class="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
            <button type="button" onclick="OrganizaPT.Views.Clients.setTab('checklist')" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'checklist' ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }">
              ✅ Execução Passo a Passo
            </button>
            <button type="button" onclick="OrganizaPT.Views.Clients.setTab('ai')" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'ai'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100'
            }">
              🤖 Consultor IA (Otimização Fiscal)
            </button>
            <button type="button" onclick="OrganizaPT.Views.Clients.setTab('profile')" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'profile' ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }">
              🛡️ Perfil Fiscal &amp; Segurança
            </button>
            <button type="button" onclick="OrganizaPT.Views.Clients.setTab('payments')" class="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              activeTab === 'payments' ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }">
              💶 Pagamentos
            </button>
          </div>
        </div>

        <!-- Tab Body -->
        <div id="client-tab-body">
          ${
            activeTab === 'checklist'
              ? renderChecklistTab(client)
              : activeTab === 'ai'
              ? window.OrganizaPT.Views.AiAdvisor.renderTab(client)
              : activeTab === 'profile'
              ? renderProfileTab(client)
              : renderClientPaymentsTab(client)
          }
        </div>
      </div>
    `;
  }

  function renderChecklistTab(client) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const T = window.OrganizaPT.Tooltips;

    // Art. 53 tracker for Independente Isento
    let art53Html = '';
    if (client.type === 'independente_isento') {
      const rev = Number(client.annualRevenueEur || 0);
      const pct = Math.min(100, Math.round((rev / Data.ART53_LIMIT) * 100));
      const isDanger = rev >= Data.ART53_LIMIT * 0.95;
      const isWarn = rev >= Data.ART53_LIMIT * 0.8 && !isDanger;

      art53Html = `
        <div class="rounded-2xl border p-4 sm:p-5 ${
          isDanger
            ? 'bg-rose-50 border-rose-200'
            : isWarn
            ? 'bg-amber-50 border-amber-200'
            : 'bg-violet-50/60 border-violet-200'
        }">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <span>📊</span> Termômetro de Isenção ${T.term('Art. 53')} (${Store.formatEur(Data.ART53_LIMIT)}/ano)
              </div>
              <p class="text-xs text-slate-600 mt-0.5">
                ${
                  isDanger
                    ? '🚨 Crítico! Faturamento atingiu ou está quase ultrapassando o teto de isenção de IVA.'
                    : isWarn
                    ? '⚠️ Atenção! Passou de 80% do limite. Avise o cliente sobre possível enquadramento em IVA.'
                    : 'Dentro da faixa segura de isenção do Art. 53.º do CIVA.'
                }
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <label class="text-xs font-medium text-slate-600">Acumulado (€):</label>
              <input id="quick-art53-input" type="number" step="50" min="0" value="${rev}" class="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500" />
              <button type="button" onclick="OrganizaPT.Views.Clients.saveQuickRevenue('${client.id}')" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
                Atualizar
              </button>
            </div>
          </div>
          <div class="mt-3">
            <div class="flex justify-between text-xs font-semibold mb-1">
              <span>${Store.formatEur(rev)} faturados</span>
              <span>${pct}% do limite</span>
            </div>
            <div class="w-full bg-white/80 rounded-full h-2.5 overflow-hidden border border-slate-200">
              <div class="${isDanger ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-violet-600'} h-2.5 rounded-full transition-all" style="width: ${pct}%"></div>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="space-y-4">
        ${art53Html}

        <!-- Checklist Header -->
        <div class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h4 class="text-base font-bold text-slate-900">Guia Interativo — Execução Passo a Passo</h4>
              <p class="text-xs text-slate-500 mt-0.5">Marque cada etapa concluída e clique em <strong>"Ver Mini Tutorial"</strong> para ver exatamente onde clicar no ${T.term('Portal das Finanças')} ou ${T.term('SSD')}.</p>
            </div>
            <button type="button" onclick="OrganizaPT.Views.Clients.resetChecklist('${client.id}')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold self-start sm:self-auto">
              ↺ Reiniciar Checklist (Novo Mês)
            </button>
          </div>

          <div class="space-y-3">
            ${client.checklist
              .map((step, idx) => {
                const isOpen = expandedTutorials.has(step.id);
                return `
                  <div class="rounded-xl border transition-colors ${
                    step.completed ? 'border-emerald-200 bg-emerald-50/30' : 'border-slate-200 bg-white'
                  }">
                    <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label class="flex items-start gap-3 cursor-pointer flex-1">
                        <input type="checkbox" class="step-checkbox w-5 h-5 mt-0.5 rounded border-slate-300 cursor-pointer" ${step.completed ? 'checked' : ''} onchange="OrganizaPT.Views.Clients.toggleStep('${client.id}', '${step.id}')" />
                        <div>
                          <div class="flex flex-wrap items-center gap-2">
                            <span class="text-xs font-bold text-slate-400">#${idx + 1}</span>
                            <span class="text-sm font-semibold ${step.completed ? 'line-through text-slate-500' : 'text-slate-900'}">
                              ${T.escapeHtml(step.title)}
                            </span>
                            <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">${T.escapeHtml(step.category)}</span>
                          </div>
                          <div class="text-[11px] mt-1 ${step.completed ? 'text-emerald-700 font-medium' : 'text-slate-400'}">
                            ${step.completed ? `✓ Concluído em ${Store.formatDateBR(step.completedAt)}` : 'Pendente neste ciclo'}
                          </div>
                        </div>
                      </label>

                      <button type="button" onclick="OrganizaPT.Views.Clients.toggleTutorial('${step.id}')" class="px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors shrink-0 flex items-center gap-1.5 self-start sm:self-center ${
                        isOpen
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-200'
                      }">
                        <span>📖</span> ${isOpen ? 'Ocultar Tutorial' : 'Ver Mini Tutorial'}
                      </button>
                    </div>

                    ${
                      isOpen && step.tutorial
                        ? `
                      <div class="px-4 pb-4 pt-1 border-t border-slate-100 bg-slate-50/80 rounded-b-xl">
                        <div class="flex flex-wrap items-center justify-between gap-2 py-2.5">
                          <span class="text-xs font-bold text-teal-800 flex items-center gap-1.5">
                            🧭 Onde clicar: ${T.escapeHtml(step.tutorial.portalName)}
                          </span>
                          ${
                            step.tutorial.portalUrl
                              ? `<a href="${step.tutorial.portalUrl}" target="_blank" rel="noopener noreferrer" class="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1">
                                  Abrir ${T.escapeHtml(step.tutorial.portalUrl.replace('https://', ''))} ↗
                                </a>`
                              : ''
                          }
                        </div>

                        <ol class="space-y-2 text-xs text-slate-700 list-decimal list-inside bg-white p-3.5 rounded-xl border border-slate-200">
                          ${step.tutorial.steps.map((s) => `<li class="leading-relaxed">${T.escapeHtml(s)}</li>`).join('')}
                        </ol>

                        ${
                          step.tutorial.tips?.length
                            ? `<div class="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                                <div class="font-bold text-amber-800">💡 Dicas de Conferência (não esquecer):</div>
                                <ul class="list-disc list-inside space-y-0.5">
                                  ${step.tutorial.tips.map((tip) => `<li>${T.escapeHtml(tip)}</li>`).join('')}
                                </ul>
                              </div>`
                            : ''
                        }
                      </div>
                    `
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>

          <!-- Add Custom Step -->
          <form onsubmit="OrganizaPT.Views.Clients.addCustomStep(event, '${client.id}')" class="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
            <input id="custom-step-title" type="text" required placeholder="Adicionar etapa personalizada para este cliente (ex.: Conferir Anexo J do Brasil)..." class="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500" />
            <button type="submit" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold shrink-0">
              + Adicionar Etapa
            </button>
          </form>

          ${
            client.checklistHistory?.length
              ? `
            <div class="mt-6 pt-5 border-t border-slate-200 space-y-2.5">
              <div class="text-xs font-bold uppercase tracking-wide text-slate-500">🗓 Histórico de Fechamentos Mensais (${client.checklistHistory.length})</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${client.checklistHistory
                  .slice(0, 6)
                  .map(
                    (h) => `
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2">
                    <div>
                      <div class="font-bold text-slate-800 capitalize">${T.escapeHtml(h.monthLabel)}</div>
                      <div class="text-[11px] text-slate-500">Arquivado em ${Store.formatDateBR(h.archivedAt)}</div>
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      h.completedCount >= h.totalCount ? 'semaforo-verde' : 'semaforo-amarelo'
                    }">${h.completedCount}/${h.totalCount} ✓</span>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
              : ''
          }
        </div>
      </div>
    `;
  }

  function renderProfileTab(client) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const T = window.OrganizaPT.Tooltips;
    const Vault = window.OrganizaPT.Vault;

    const planSrv = client.planId ? Store.getServiceById(client.planId) : null;
    const monthlyFee = Store.getClientMonthlyFee(client);
    const eurRate = Store.getEurRate();
    const hasVaultData = Boolean(client.vaultEncrypted && client.vaultEncrypted.ct);
    const unlocked = Vault.isUnlocked();
    const cachedCreds = unlocked ? Vault.getCached(client.id) : null;

    // If unlocked globally but not yet decrypted for this client, trigger async decrypt and re-render
    if (unlocked && !cachedCreds) {
      Vault.getDecryptedForClient(client)
        .then(() => window.OrganizaPT.App.refreshCurrentView())
        .catch(() => {
          Vault.lock();
          window.OrganizaPT.App.refreshCurrentView();
        });
    }

    const creds = cachedCreds || { portalCode: '', portalPassword: '', niss: '', ssdPassword: '', accessNotes: '' };

    return `
      <div class="space-y-5">
        <!-- Encrypted Credential Vault (Portal das Finanças & SSD) -->
        <div class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 class="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>🔐</span> Cofre Seguro de Acessos (${T.term('Portal das Finanças')} &amp; ${T.term('SSD')})
              </h4>
              <p class="text-xs text-slate-500 mt-0.5">
                Criptografia local <strong>AES-256-GCM</strong> protegida pelo seu PIN Mestre (senhas nunca ficam em texto puro). Prefira sempre ${T.term('Subutilizador')}.
              </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <button type="button" onclick="OrganizaPT.Views.Clients.copyField('${T.escapeHtml(client.nif)}', 'NIF')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold font-mono">
                📋 NIF: ${T.escapeHtml(client.nif)}
              </button>
              ${
                unlocked
                  ? `<button type="button" onclick="OrganizaPT.Views.Clients.lockVault()" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
                      🔒 Bloquear Cofre
                    </button>`
                  : ''
              }
            </div>
          </div>

          ${
            !unlocked
              ? `
                <form onsubmit="OrganizaPT.Views.Clients.unlockVault(event, '${client.id}')" class="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-end gap-3">
                  <div class="flex-1">
                    <label class="block text-xs font-semibold text-slate-700 mb-1">
                      ${
                        hasVaultData
                          ? '🔒 Credenciais salvas e criptografadas — Digite seu PIN Mestre para visualizar/editar:'
                          : '🔑 Crie um PIN Mestre (mín. 4 dígitos/caracteres) para salvar o Código de Cadastro e Senha com criptografia:'
                      }
                    </label>
                    <input id="vault-pin-input" type="password" required minlength="4" autocomplete="off" placeholder="Digite seu PIN Mestre..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" />
                  </div>
                  <button type="submit" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold shrink-0">
                    ${hasVaultData ? '🔓 Desbloquear Cofre' : '🔓 Ativar Cofre'}
                  </button>
                </form>
              `
              : `
                <form onsubmit="OrganizaPT.Views.Clients.saveVault(event, '${client.id}')" class="space-y-4">
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <!-- Portal das Finanças -->
                    <div class="p-4 rounded-xl bg-teal-50/40 border border-teal-200 space-y-3">
                      <div class="text-xs font-bold text-teal-900 uppercase">🇵🇹 Portal das Finanças</div>
                      <div>
                        <label class="block text-xs font-medium text-slate-700 mb-1">Código de Subutilizador / Cadastro</label>
                        <div class="flex gap-1.5">
                          <input id="v-portal-code" name="portalCode" type="text" value="${T.escapeHtml(creds.portalCode)}" placeholder="Ex.: NIF/1 ou código subutilizador" class="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono" />
                          <button type="button" onclick="OrganizaPT.Views.Clients.copyInput('v-portal-code', 'Código de Cadastro')" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs hover:bg-slate-50" title="Copiar">📋</button>
                        </div>
                      </div>
                      <div>
                        <label class="block text-xs font-medium text-slate-700 mb-1">Senha de Acesso (Portal das Finanças)</label>
                        <div class="flex gap-1.5">
                          <input id="v-portal-pass" name="portalPassword" type="password" value="${T.escapeHtml(creds.portalPassword)}" placeholder="••••••••" class="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono" />
                          <button type="button" onclick="const e=document.getElementById('v-portal-pass'); e.type=e.type==='password'?'text':'password';" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs hover:bg-slate-50" title="Ver/Ocultar">👁</button>
                          <button type="button" onclick="OrganizaPT.Views.Clients.copyInput('v-portal-pass', 'Senha Finanças')" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs hover:bg-slate-50" title="Copiar">📋</button>
                        </div>
                      </div>
                    </div>

                    <!-- Segurança Social Direta -->
                    <div class="p-4 rounded-xl bg-sky-50/40 border border-sky-200 space-y-3">
                      <div class="text-xs font-bold text-sky-900 uppercase">🛡️ Segurança Social Direta (SSD)</div>
                      <div>
                        <label class="block text-xs font-medium text-slate-700 mb-1">NISS (11 dígitos)</label>
                        <div class="flex gap-1.5">
                          <input id="v-niss" name="niss" type="text" value="${T.escapeHtml(creds.niss)}" placeholder="Ex.: 12034567890" class="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono" />
                          <button type="button" onclick="OrganizaPT.Views.Clients.copyInput('v-niss', 'NISS')" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs hover:bg-slate-50" title="Copiar">📋</button>
                        </div>
                      </div>
                      <div>
                        <label class="block text-xs font-medium text-slate-700 mb-1">Senha de Acesso (SSD)</label>
                        <div class="flex gap-1.5">
                          <input id="v-ssd-pass" name="ssdPassword" type="password" value="${T.escapeHtml(creds.ssdPassword)}" placeholder="••••••••" class="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono" />
                          <button type="button" onclick="const e=document.getElementById('v-ssd-pass'); e.type=e.type==='password'?'text':'password';" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs hover:bg-slate-50" title="Ver/Ocultar">👁</button>
                          <button type="button" onclick="OrganizaPT.Views.Clients.copyInput('v-ssd-pass', 'Senha SSD')" class="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs hover:bg-slate-50" title="Copiar">📋</button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-[11px] text-slate-500">
                      ${hasVaultData ? `Última atualização criptografada: ${Store.formatDateBR(client.vaultEncrypted.updatedAt)}` : 'Ainda não salvo neste cliente.'}
                    </span>
                    <div class="flex items-center gap-2">
                      ${
                        hasVaultData
                          ? `<button type="button" onclick="OrganizaPT.Views.Clients.clearVault('${client.id}')" class="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">🗑 Limpar Cofre</button>`
                          : ''
                      }
                      <button type="submit" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs">
                        🔐 Salvar Credenciais Criptografadas
                      </button>
                    </div>
                  </div>
                </form>
              `
          }
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <!-- RGPD Automatic Term & Compliance Card -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-base font-bold text-slate-900">📄 Termo de Confidencialidade &amp; ${T.term('RGPD')}</h4>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${client.rgpdSigned ? 'semaforo-verde' : 'semaforo-vermelho'}">
                ${client.rgpdSigned ? '✓ Assinado' : '⚠ Pendente'}
              </span>
            </div>

            ${
              client.rgpdSignature
                ? `<div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
                    <div><strong>Assinado em:</strong> ${Store.formatDateBR(client.rgpdSignature.signedAt)} · <strong>Método:</strong> ${T.escapeHtml(client.rgpdSignature.method)}</div>
                    <div class="font-mono"><strong>Código/Hash:</strong> ${T.escapeHtml(client.rgpdSignature.hash)}</div>
                  </div>`
                : `<div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                    Gere o <strong>Termo de Confidencialidade &amp; RGPD preenchido automaticamente</strong> com o nome e NIF deste cliente e envie o link direto pelo WhatsApp para assinatura eletrónica válida em Portugal (eIDAS / opção PDF para Chave Móvel Digital).
                  </div>`
            }

            ${
              client.rgpdPdf
                ? `<div class="p-3 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between gap-2 text-xs">
                    <span class="font-semibold text-teal-900 truncate">📎 ${T.escapeHtml(client.rgpdPdf.fileName)}</span>
                    <button type="button" onclick="OrganizaPT.RGPD.downloadSignedPdf('${client.id}')" class="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold shrink-0">
                      ⬇ Baixar PDF
                    </button>
                  </div>`
                : ''
            }

            <div class="flex flex-wrap gap-2">
              <button type="button" onclick="OrganizaPT.RGPD.openRgpdModal('${client.id}')" class="flex-1 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-xs transition-colors">
                📄 Gerar Link / Anexar PDF RGPD
              </button>
              <button type="button" onclick="OrganizaPT.RGPD.copyWhatsAppInvite('${client.id}')" class="px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors">
                💬 Enviar Link WhatsApp
              </button>
            </div>

            <div class="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/50 text-sm">
              <span class="text-slate-600">Status do Acesso Fiscal</span>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-bold semaforo-${(Data.ACCESS_STATUS[client.accessStatus] || Data.ACCESS_STATUS.senha_pendente).semaforo}">
                ${T.escapeHtml((Data.ACCESS_STATUS[client.accessStatus] || Data.ACCESS_STATUS.senha_pendente).label)}
              </span>
            </div>

            <div>
              <div class="text-xs font-semibold text-slate-500 uppercase mb-1.5">Observações do Cliente</div>
              <p class="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-100 whitespace-pre-line">${T.escapeHtml(client.notes || 'Sem observações cadastradas.')}</p>
            </div>
          </div>

          <!-- Plan & Services Card -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-base font-bold text-slate-900">📦 Plano &amp; Serviços Contratados</h4>
              <button type="button" onclick="OrganizaPT.Views.Clients.openChangePlanModal('${client.id}')" class="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors">
                🔄 Alterar Plano
              </button>
            </div>

            <div class="p-4 rounded-xl bg-teal-50/70 border border-teal-200">
              <div class="text-xs font-semibold text-teal-800 uppercase">Valor Mensal Acordado</div>
              <div class="text-2xl font-extrabold text-teal-900 mt-1">${Store.formatEur(monthlyFee)} <span class="text-xs font-normal text-teal-700">(≈ ${Store.formatBrl(monthlyFee * eurRate)})</span></div>
              <div class="text-xs text-teal-700 mt-1">
                ${client.customMonthlyEur !== null ? 'Valor personalizado definido para este cliente' : planSrv ? `Baseado no plano: ${T.escapeHtml(planSrv.name)}` : 'Sem plano mensal vinculado'}
              </div>
            </div>

            <div>
              <div class="text-xs font-semibold text-slate-500 uppercase mb-2">Serviços Extras Vinculados</div>
              ${
                client.extraServices?.length
                  ? `<ul class="space-y-2">
                      ${client.extraServices
                        .map(
                          (ex) => `
                        <li class="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm">
                          <span class="font-medium text-slate-800">${T.escapeHtml(ex.name)}</span>
                          <span class="font-bold text-slate-900">${Store.formatEur(ex.priceEur)}</span>
                        </li>
                      `
                        )
                        .join('')}
                    </ul>`
                  : `<p class="text-xs text-slate-500 italic">Nenhum serviço extra vinculado. Clique em "Editar Cliente" para adicionar.</p>`
              }
            </div>

            <div class="pt-2 border-t border-slate-100">
              <button type="button" onclick="OrganizaPT.Views.Clients.copyWhatsApp('${client.id}')" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors">
                💬 Copiar Mensagem de WhatsApp (Solicitar Documentos do Mês)
              </button>
            </div>
          </div>
        </div>

        <!-- Google Drive Private Folder & Receipt Naming Helper -->
        <div class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 class="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>📁</span> Pasta Privada no Google Drive &amp; Padronizador de Recibos
              </h4>
              <p class="text-xs text-slate-500 mt-0.5">
                Fluxo recomendado: o cliente envia os recibos pelo <strong>WhatsApp</strong> e você sobe na pasta privada dele no seu Google Drive (100% organizado e sob seu controle).
              </p>
            </div>
            <button type="button" onclick="OrganizaPT.Views.Clients.copyField('${T.escapeHtml(client.nif)} - ${T.escapeHtml(client.name)}', 'Nome da pasta')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold shrink-0 self-start sm:self-auto">
              📋 Copiar Nome da Pasta: ${T.escapeHtml(client.nif)} - ${T.escapeHtml(client.name.split(' ')[0])}
            </button>
          </div>

          <form onsubmit="OrganizaPT.Views.Clients.saveDriveUrl(event, '${client.id}')" class="flex flex-col sm:flex-row gap-2">
            <input name="driveFolderUrl" type="url" value="${T.escapeHtml(client.driveFolderUrl || '')}" placeholder="Cole o link da pasta do cliente no Google Drive (https://drive.google.com/drive/folders/...)" class="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500" />
            <div class="flex gap-2 shrink-0">
              <button type="submit" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">
                Salvar Link
              </button>
              ${
                client.driveFolderUrl
                  ? `<a href="${T.escapeHtml(client.driveFolderUrl)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1">
                      Abrir Drive ↗
                    </a>`
                  : ''
              }
            </div>
          </form>

          <!-- Quick Receipt File Name Standardizer -->
          <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div class="text-xs font-bold text-slate-800">🏷️ Padronizador Rápido de Nome de Arquivo (WhatsApp → Drive)</div>
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
              <input id="rn-date" type="date" value="${new Date().toISOString().slice(0, 10)}" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white" />
              <select id="rn-cat" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white">
                <option value="Atividade">Atividade Profissional</option>
                <option value="Saude">Saúde / Receita</option>
                <option value="Educacao">Educação</option>
                <option value="Habitacao">Habitação / Renda</option>
                <option value="BeneficioIVA">Restauração / Oficina / Ginásio</option>
                <option value="ReciboVerde">Recibo Verde Emitido</option>
                <option value="SSD">Segurança Social (SSD)</option>
                <option value="IVA">Declaração / Guia IVA</option>
                <option value="IRS">IRS Modelo 3</option>
              </select>
              <input id="rn-desc" type="text" placeholder="Fornecedor/Origem (ex.: Farmacia)" class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white" />
              <div class="flex gap-1.5">
                <input id="rn-val" type="number" step="0.01" min="0" placeholder="Valor €" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white" />
                <button type="button" onclick="OrganizaPT.Views.Clients.copyStandardFileName()" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold shrink-0">
                  📋 Copiar
                </button>
              </div>
            </div>
            <div class="text-[11px] text-slate-500">
              Padrão gerado: <code class="bg-white px-1.5 py-0.5 rounded border border-slate-200">AAAA-MM-DD_Categoria_Fornecedor_ValorEUR</code> (ordena automaticamente no Google Drive).
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderClientPaymentsTab(client) {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;
    const payments = Store.getPayments()
      .filter((p) => p.clientId === client.id)
      .sort((a, b) => b.date.localeCompare(a.date));

    const totalPaidEur = payments.filter((p) => p.status === 'pago').reduce((s, p) => s + Number(p.amountEur), 0);
    const totalPendingEur = payments.filter((p) => p.status !== 'pago').reduce((s, p) => s + Number(p.amountEur), 0);

    return `
      <div class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 class="text-base font-bold text-slate-900">Histórico Financeiro — ${T.escapeHtml(client.name)}</h4>
            <p class="text-xs text-slate-500">Pago: <strong class="text-emerald-700">${Store.formatEur(totalPaidEur)}</strong> · Previsto em aberto: <strong class="text-amber-700">${Store.formatEur(totalPendingEur)}</strong></p>
          </div>
          <button type="button" onclick="OrganizaPT.Views.Finance.openPaymentModal(null, '${client.id}')" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold self-start sm:self-auto">
            + Registrar Pagamento
          </button>
        </div>

        ${
          payments.length === 0
            ? `<p class="text-sm text-slate-500 py-6 text-center">Nenhum lançamento financeiro registrado para este cliente ainda.</p>`
            : `<div class="overflow-x-auto">
                <table class="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr class="border-b border-slate-200 text-slate-500 text-xs uppercase">
                      <th class="py-2.5 pr-3">Data</th>
                      <th class="py-2.5 pr-3">Serviço</th>
                      <th class="py-2.5 pr-3 text-right">Valor (€)</th>
                      <th class="py-2.5 pr-3 text-right">Valor (R$)</th>
                      <th class="py-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    ${payments
                      .map(
                        (p) => `
                      <tr>
                        <td class="py-3 pr-3 whitespace-nowrap text-slate-600">${Store.formatDateBR(p.date)}</td>
                        <td class="py-3 pr-3 font-medium text-slate-900">${T.escapeHtml(p.serviceName)}</td>
                        <td class="py-3 pr-3 text-right font-semibold text-slate-900">${Store.formatEur(p.amountEur)}</td>
                        <td class="py-3 pr-3 text-right text-slate-600">${Store.formatBrl(p.amountBrl)}</td>
                        <td class="py-3 text-center">
                          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${p.status === 'pago' ? 'semaforo-verde' : 'semaforo-amarelo'}">
                            ${p.status === 'pago' ? 'Pago' : 'Previsto'}
                          </span>
                        </td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </div>
    `;
  }

  // ==================== ADD / EDIT CLIENT MODAL ====================
  function openClientModal(clientId = null) {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;
    const services = Store.getServices();
    const monthlyPlans = services.filter((s) => s.category === 'mensal');
    const extraServicesCatalog = services.filter((s) => s.category === 'pontual');

    const client = clientId ? Store.getClientById(clientId) : null;
    const isEdit = Boolean(client);
    const selectedExtraIds = new Set((client?.extraServices || []).map((e) => e.serviceId));

    const modalHtml = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">${isEdit ? 'Editar Cliente' : 'Cadastrar Novo Cliente'}</h3>
          <p class="text-xs text-slate-500">Preencha o perfil fiscal em Portugal e o status de segurança RGPD</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>

      <form id="client-form" class="p-5 sm:p-6 overflow-y-auto space-y-4 text-sm">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="sm:col-span-2">
            <label class="block text-xs font-semibold text-slate-700 mb-1">Nome Completo *</label>
            <input name="name" type="text" required value="${T.escapeHtml(client?.name || '')}" placeholder="Ex.: João Pedro Almeida" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">${T.term('NIF')} (9 dígitos) *</label>
            <input id="client-nif-input" name="nif" type="text" required pattern="[0-9]{9}" maxlength="9" value="${T.escapeHtml(client?.nif || '')}" placeholder="284910376" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 font-mono focus:outline-none focus:ring-2 focus:ring-teal-500" />
            <div id="nif-validation-msg" class="text-[11px] mt-1 font-medium"></div>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Telefone / WhatsApp</label>
            <input name="phone" type="text" value="${T.escapeHtml(client?.phone || '')}" placeholder="+351 912 345 678" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
            <input name="email" type="email" value="${T.escapeHtml(client?.email || '')}" placeholder="cliente@email.com" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Tipo de Cliente (Perfil Fiscal) *</label>
            <select name="type" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="particular" ${client?.type === 'particular' ? 'selected' : ''}>Particular / Assalariado</option>
              <option value="independente_isento" ${client?.type === 'independente_isento' ? 'selected' : ''}>Independente Isento (Art. 53)</option>
              <option value="independente_iva" ${client?.type === 'independente_iva' ? 'selected' : ''}>Independente com IVA</option>
            </select>
          </div>
        </div>

        <!-- Security Status -->
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs font-bold text-slate-800 uppercase tracking-wide">Status de Segurança (Cofre Criptografado &amp; RGPD)</div>
            ${
              isEdit
                ? `<button type="button" onclick="OrganizaPT.RGPD.openRgpdModal('${client.id}')" class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold">
                    📄 Enviar Link Termo RGPD / Anexar PDF
                  </button>`
                : `<span class="text-[11px] text-slate-500">Salve o cliente para gerar o link do Termo RGPD</span>`
            }
          </div>
          <label class="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm text-slate-700">
            <input name="rgpdSigned" type="checkbox" class="w-4 h-4 rounded accent-teal-600" ${client?.rgpdSigned ? 'checked' : ''} />
            <span>Termo de Confidencialidade / ${T.term('RGPD')} assinado ${client?.rgpdPdf ? '(PDF anexado ✓)' : ''}</span>
          </label>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Status do Acesso (${T.term('Portal das Finanças')})</label>
            <select name="accessStatus" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="subutilizador" ${client?.accessStatus === 'subutilizador' ? 'selected' : ''}>Subutilizador criado</option>
              <option value="acesso_ok" ${client?.accessStatus === 'acesso_ok' ? 'selected' : ''}>Acesso ok</option>
              <option value="senha_pendente" ${!client || client?.accessStatus === 'senha_pendente' ? 'selected' : ''}>Senha principal pendente</option>
            </select>
          </div>
        </div>

        <!-- Plan & Pricing -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Plano Mensal Base</label>
            <select name="planId" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="">Nenhum plano mensal</option>
              ${monthlyPlans
                .map(
                  (s) =>
                    `<option value="${s.id}" ${client?.planId === s.id ? 'selected' : ''}>${T.escapeHtml(s.name)} (€${s.priceEur}/mês)</option>`
                )
                .join('')}
            </select>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">OU Valor Mensal Personalizado (€)</label>
            <input name="customMonthlyEur" type="number" step="0.01" min="0" value="${client?.customMonthlyEur !== null && client?.customMonthlyEur !== undefined ? client.customMonthlyEur : ''}" placeholder="Deixe vazio para usar o plano" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>

        <!-- Extra Services -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Serviços Extras Vinculados (Pontuais)</label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${extraServicesCatalog
              .map(
                (s) => `
              <label class="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                <span class="flex items-center gap-2">
                  <input type="checkbox" name="extraService" value="${s.id}" class="accent-teal-600" ${selectedExtraIds.has(s.id) ? 'checked' : ''} />
                  <span class="font-medium text-slate-800">${T.escapeHtml(s.name)}</span>
                </span>
                <span class="font-bold text-teal-700">€${s.priceEur}</span>
              </label>
            `
              )
              .join('')}
          </div>
        </div>

        <!-- Annual Revenue for Art 53 -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Faturamento Acumulado no Ano (€) — Controle ${T.term('Art. 53')}</label>
            <input name="annualRevenueEur" type="number" step="0.01" min="0" value="${client?.annualRevenueEur || 0}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">📁 Link da Pasta Google Drive (Privada)</label>
            <input name="driveFolderUrl" type="url" value="${T.escapeHtml(client?.driveFolderUrl || '')}" placeholder="https://drive.google.com/drive/folders/..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500" />
          </div>
        </div>

        <!-- Notes -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Observações Gerais</label>
          <textarea name="notes" rows="2" placeholder="Ex.: Possui conta no Brasil (Anexo J), preferência de contato..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500">${T.escapeHtml(client?.notes || '')}</textarea>
        </div>

        <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onclick="OrganizaPT.App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm">Cancelar</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow-xs">
            ${isEdit ? 'Salvar Alterações' : 'Cadastrar Cliente'}
          </button>
        </div>
      </form>
    `;

    window.OrganizaPT.App.openModal(modalHtml);

    const nifInput = document.getElementById('client-nif-input');
    const nifMsg = document.getElementById('nif-validation-msg');
    const checkNifUI = () => {
      const val = (nifInput?.value || '').replace(/\D/g, '');
      if (!val) {
        if (nifMsg) nifMsg.innerHTML = '';
        return;
      }
      const res = Store.validatePortugueseNIF(val);
      if (nifMsg) {
        nifMsg.className = `text-[11px] mt-1 font-semibold ${res.valid ? 'text-emerald-700' : 'text-rose-600'}`;
        nifMsg.textContent = res.valid ? `✓ ${res.reason}` : `⚠ ${res.reason}`;
      }
    };
    nifInput?.addEventListener('input', checkNifUI);
    checkNifUI();

    document.getElementById('client-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nifCheck = Store.validatePortugueseNIF(fd.get('nif'));
      if (!nifCheck.valid) {
        if (!confirm(`⚠️ Atenção: ${nifCheck.reason}\n\nDeseja salvar mesmo assim? (Clique em Cancelar para corrigir o NIF)`)) {
          nifInput?.focus();
          return;
        }
      }
      const checkedExtras = Array.from(e.target.querySelectorAll('input[name="extraService"]:checked')).map((el) => {
        const srv = Store.getServiceById(el.value);
        return { serviceId: srv.id, name: srv.name, priceEur: srv.priceEur };
      });

      const payload = {
        name: fd.get('name'),
        nif: fd.get('nif'),
        phone: fd.get('phone'),
        email: fd.get('email'),
        type: fd.get('type'),
        rgpdSigned: fd.get('rgpdSigned') === 'on',
        accessStatus: fd.get('accessStatus'),
        planId: fd.get('planId'),
        customMonthlyEur: fd.get('customMonthlyEur'),
        extraServices: checkedExtras,
        annualRevenueEur: fd.get('annualRevenueEur'),
        driveFolderUrl: fd.get('driveFolderUrl'),
        notes: fd.get('notes')
      };

      if (isEdit) {
        const res = Store.updateClient(client.id, payload);
        window.OrganizaPT.App.closeModal();
        window.OrganizaPT.App.refreshCurrentView();
        if (res?.planChanged) {
          window.OrganizaPT.App.toast('Plano alterado! Contrato anterior arquivado — envie o novo contrato para assinatura.');
          window.OrganizaPT.RGPD.openRgpdModal(client.id);
        } else {
          window.OrganizaPT.App.toast('Cliente atualizado com sucesso!');
        }
      } else {
        const created = Store.addClient(payload);
        selectedClientId = created.id;
        window.OrganizaPT.App.closeModal();
        window.OrganizaPT.App.refreshCurrentView();
        window.OrganizaPT.App.toast('Novo cliente cadastrado!');
      }
    });
  }

  // ==================== CHANGE PLAN MODAL (TRIGGERS NEW CONTRACT) ====================
  function openChangePlanModal(clientId) {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;
    const client = Store.getClientById(clientId);
    if (!client) return;

    const services = Store.getServices();
    const monthlyPlans = services.filter((s) => s.category === 'mensal');
    const extraServicesCatalog = services.filter((s) => s.category === 'pontual');
    const selectedExtraIds = new Set((client.extraServices || []).map((e) => e.serviceId));

    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">🔄 Alterar Plano / Serviços — ${T.escapeHtml(client.name)}</h3>
          <p class="text-xs text-slate-500">Ao alterar o plano, o contrato atual será arquivado e um Novo Contrato será gerado</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>

      <form id="change-plan-form" class="p-5 sm:p-6 overflow-y-auto space-y-4 text-sm">
        <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
          <strong>⚠️ Regra de Segurança Jurídica:</strong> Alterar o plano, o valor ou o regime fiscal gera automaticamente um <strong>Novo Contrato + Termo RGPD</strong> com o novo escopo fechado (incluídos vs. excluídos) para o cliente assinar novamente. O contrato anterior fica salvo no histórico.
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Perfil Fiscal em Portugal</label>
          <select name="type" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
            <option value="particular" ${client.type === 'particular' ? 'selected' : ''}>Particular / Assalariado</option>
            <option value="independente_isento" ${client.type === 'independente_isento' ? 'selected' : ''}>Independente Isento (Art. 53)</option>
            <option value="independente_iva" ${client.type === 'independente_iva' ? 'selected' : ''}>Independente com IVA</option>
          </select>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Novo Plano Mensal</label>
            <select name="planId" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="">Sem plano mensal (só pontuais)</option>
              ${monthlyPlans
                .map(
                  (s) =>
                    `<option value="${s.id}" ${client.planId === s.id ? 'selected' : ''}>${T.escapeHtml(s.name)} (€${s.priceEur}/mês)</option>`
                )
                .join('')}
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">OU Valor Mensal Personalizado (€)</label>
            <input name="customMonthlyEur" type="number" step="0.01" min="0" value="${client.customMonthlyEur !== null && client.customMonthlyEur !== undefined ? client.customMonthlyEur : ''}" placeholder="Vazio = valor padrão do plano" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1.5">Serviços Extras Vinculados</label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${extraServicesCatalog
              .map(
                (s) => `
              <label class="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
                <span class="flex items-center gap-2">
                  <input type="checkbox" name="extraService" value="${s.id}" class="accent-teal-600" ${selectedExtraIds.has(s.id) ? 'checked' : ''} />
                  <span class="font-medium text-slate-800">${T.escapeHtml(s.name)}</span>
                </span>
                <span class="font-bold text-teal-700">€${s.priceEur}</span>
              </label>
            `
              )
              .join('')}
          </div>
        </div>

        <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onclick="OrganizaPT.App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm">Cancelar</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-xs">
            🔄 Confirmar Alteração &amp; Gerar Novo Contrato
          </button>
        </div>
      </form>
    `;

    window.OrganizaPT.App.openModal(html);

    document.getElementById('change-plan-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const checkedExtras = Array.from(e.target.querySelectorAll('input[name="extraService"]:checked')).map((el) => {
        const srv = Store.getServiceById(el.value);
        return { serviceId: srv.id, name: srv.name, priceEur: srv.priceEur };
      });

      const res = Store.changeClientPlan(client.id, {
        type: fd.get('type'),
        planId: fd.get('planId'),
        customMonthlyEur: fd.get('customMonthlyEur'),
        extraServices: checkedExtras
      });

      window.OrganizaPT.App.closeModal();
      window.OrganizaPT.App.refreshCurrentView();

      if (res?.planChanged) {
        window.OrganizaPT.App.toast('Plano alterado! Novo contrato pronto para envio e assinatura.');
        window.OrganizaPT.RGPD.openRgpdModal(client.id);
      } else {
        window.OrganizaPT.App.toast('Nenhuma alteração de plano detectada.');
      }
    });
  }

  // ==================== WHATSAPP MESSAGE COPY ====================
  function copyWhatsApp(clientId) {
    const Store = window.OrganizaPT.Store;
    const client = Store.getClientById(clientId);
    if (!client) return;

    const firstName = client.name.split(' ')[0];
    const monthName = new Date().toLocaleDateString('pt-BR', { month: 'long' });
    const pendingSteps = client.checklist.filter((s) => !s.completed);

    const docsByType = {
      particular: [
        '• Comprovativos de despesas com NIF (Saúde, Educação, Renda/Habitação) caso algo não esteja no e-Fatura',
        '• Confirmação se houve alguma mudança de morada ou IBAN'
      ],
      independente_isento: [
        '• Confirmação dos Recibos Verdes emitidos neste mês',
        '• Faturas de despesas da atividade profissional com seu NIF',
        '• Confirmação de rendimentos para controle do limite do Art. 53 e Segurança Social Direta (SSD)'
      ],
      independente_iva: [
        '• Relação dos Recibos Verdes emitidos com IVA neste mês',
        '• Faturas de despesas dedutíveis da atividade (com NIF)',
        '• Comprovativos de pagamento das guias anteriores de IVA / Segurança Social'
      ]
    };

    const extraAlerts = [];
    if (!client.rgpdSigned) extraAlerts.push('• Assinatura do Termo de Confidencialidade / RGPD');
    if (client.accessStatus === 'senha_pendente') extraAlerts.push('• Liberação do acesso (Subutilizador) no Portal das Finanças');

    const msg = [
      `Olá, ${firstName}! Tudo bem? 😊`,
      ``,
      `Estou iniciando a organização fiscal do mês de *${monthName}* (NIF ${client.nif}). Para mantermos tudo em dia no Portal das Finanças, pode me confirmar/enviar os itens abaixo?`,
      ``,
      ...(docsByType[client.type] || docsByType.particular),
      ...extraAlerts,
      pendingSteps.length ? `\n📌 Pendências atuais no nosso checklist: ${pendingSteps.length} etapa(s).` : '',
      ``,
      `Assim que finalizar, envio o resumo e os comprovativos organizados por aqui. Obrigado(a)!`
    ]
      .filter((line) => line !== undefined)
      .join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(msg).then(() => {
        window.OrganizaPT.App.toast('Mensagem de WhatsApp copiada! Cole na conversa do cliente.');
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = msg;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      window.OrganizaPT.App.toast('Mensagem de WhatsApp copiada!');
    }
  }

  // ==================== ACTIONS ====================
  function selectClient(id) {
    selectedClientId = id;
    activeTab = 'checklist';
    window.OrganizaPT.App.refreshCurrentView();
  }

  function backToList() {
    selectedClientId = null;
    window.OrganizaPT.App.refreshCurrentView();
  }

  function setTab(tab) {
    activeTab = tab;
    window.OrganizaPT.App.refreshCurrentView();
  }

  function toggleStep(clientId, stepId) {
    window.OrganizaPT.Store.toggleChecklistStep(clientId, stepId);
    window.OrganizaPT.App.refreshCurrentView();
  }

  function toggleTutorial(stepId) {
    if (expandedTutorials.has(stepId)) expandedTutorials.delete(stepId);
    else expandedTutorials.add(stepId);
    window.OrganizaPT.App.refreshCurrentView();
  }

  function resetChecklist(clientId) {
    if (!confirm('Deseja desmarcar todas as etapas deste cliente para iniciar um novo mês?')) return;
    window.OrganizaPT.Store.resetClientChecklist(clientId);
    window.OrganizaPT.App.toast('Checklist reiniciado para o novo ciclo!');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function addCustomStep(e, clientId) {
    e.preventDefault();
    const input = document.getElementById('custom-step-title');
    if (!input || !input.value.trim()) return;
    window.OrganizaPT.Store.addCustomChecklistStep(clientId, input.value.trim(), 'Personalizado');
    window.OrganizaPT.App.toast('Etapa personalizada adicionada!');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function saveQuickRevenue(clientId) {
    const input = document.getElementById('quick-art53-input');
    if (!input) return;
    window.OrganizaPT.Store.updateClient(clientId, { annualRevenueEur: parseFloat(input.value) || 0 });
    window.OrganizaPT.App.toast('Faturamento acumulado atualizado!');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function confirmDeleteClient(clientId) {
    const cli = window.OrganizaPT.Store.getClientById(clientId);
    if (!cli) return;
    if (!confirm(`Tem certeza que deseja excluir "${cli.name}" e seus pagamentos vinculados?`)) return;
    window.OrganizaPT.Store.deleteClient(clientId);
    selectedClientId = null;
    window.OrganizaPT.App.toast('Cliente excluído.');
    window.OrganizaPT.App.refreshCurrentView();
  }

  // ==================== VAULT HANDLERS ====================
  async function unlockVault(e, clientId) {
    e.preventDefault();
    const pinInput = document.getElementById('vault-pin-input');
    const client = window.OrganizaPT.Store.getClientById(clientId);
    if (!pinInput || !client) return;
    try {
      await window.OrganizaPT.Vault.unlockWithPin(pinInput.value, client);
      window.OrganizaPT.App.toast('Cofre desbloqueado para esta sessão!');
      window.OrganizaPT.App.refreshCurrentView();
    } catch (err) {
      alert(err.message || 'Não foi possível desbloquear o cofre.');
    }
  }

  async function saveVault(e, clientId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const plain = {
      portalCode: String(fd.get('portalCode') || '').trim(),
      portalPassword: String(fd.get('portalPassword') || ''),
      niss: String(fd.get('niss') || '').trim(),
      ssdPassword: String(fd.get('ssdPassword') || '')
    };
    try {
      await window.OrganizaPT.Vault.saveForClient(clientId, plain);
      window.OrganizaPT.App.toast('Credenciais criptografadas (AES-256-GCM) e salvas com segurança!');
      window.OrganizaPT.App.refreshCurrentView();
    } catch (err) {
      alert(err.message || 'Erro ao criptografar credenciais.');
    }
  }

  function lockVault() {
    window.OrganizaPT.Vault.lock();
    window.OrganizaPT.App.toast('Cofre bloqueado.');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function clearVault(clientId) {
    if (!confirm('Deseja apagar as credenciais salvas no cofre deste cliente?')) return;
    window.OrganizaPT.Vault.clearForClient(clientId);
    window.OrganizaPT.App.toast('Credenciais removidas do cofre.');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function copyField(value, label) {
    if (!value) {
      window.OrganizaPT.App.toast(`${label} está vazio.`);
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(() => window.OrganizaPT.App.toast(`${label} copiado!`));
    }
  }

  function copyInput(inputId, label) {
    const el = document.getElementById(inputId);
    if (el) copyField(el.value, label);
  }

  function saveDriveUrl(e, clientId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const url = String(fd.get('driveFolderUrl') || '').trim();
    window.OrganizaPT.Store.updateClient(clientId, { driveFolderUrl: url });
    window.OrganizaPT.App.toast(url ? 'Link da pasta do Google Drive salvo!' : 'Link do Google Drive removido.');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function copyStandardFileName() {
    const date = document.getElementById('rn-date')?.value || new Date().toISOString().slice(0, 10);
    const cat = document.getElementById('rn-cat')?.value || 'Recibo';
    const rawDesc = (document.getElementById('rn-desc')?.value || 'Documento')
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const rawVal = document.getElementById('rn-val')?.value;
    const valPart = rawVal ? `_${String(rawVal).replace('.', ',')}EUR` : '';
    const fileName = `${date}_${cat}_${rawDesc || 'Documento'}${valPart}`;
    copyField(fileName, `Nome "${fileName}"`);
  }

  return {
    render,
    selectClient,
    backToList,
    setTab,
    toggleStep,
    toggleTutorial,
    resetChecklist,
    addCustomStep,
    saveQuickRevenue,
    openClientModal,
    openChangePlanModal,
    confirmDeleteClient,
    copyWhatsApp,
    unlockVault,
    saveVault,
    lockVault,
    clearVault,
    copyField,
    copyInput,
    saveDriveUrl,
    copyStandardFileName
  };
})();

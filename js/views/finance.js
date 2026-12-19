window.OrganizaPT = window.OrganizaPT || {};
window.OrganizaPT.Views = window.OrganizaPT.Views || {};

window.OrganizaPT.Views.Finance = (() => {
  const now = new Date();
  let filterYear = String(now.getFullYear());
  let filterMonth = 'all'; // 'all' or '01'..'12'
  let filterStatus = 'all'; // 'all' | 'pago' | 'previsto'

  const MONTHS = [
    { val: '01', label: 'Janeiro' },
    { val: '02', label: 'Fevereiro' },
    { val: '03', label: 'Março' },
    { val: '04', label: 'Abril' },
    { val: '05', label: 'Maio' },
    { val: '06', label: 'Junho' },
    { val: '07', label: 'Julho' },
    { val: '08', label: 'Agosto' },
    { val: '09', label: 'Setembro' },
    { val: '10', label: 'Outubro' },
    { val: '11', label: 'Novembro' },
    { val: '12', label: 'Dezembro' }
  ];

  function render(container) {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;

    const allPayments = Store.getPayments();
    const clients = Store.getClients();

    // Available years from payments + current year
    const yearsSet = new Set([String(now.getFullYear())]);
    allPayments.forEach((p) => {
      if (p.date && p.date.length >= 4) yearsSet.add(p.date.slice(0, 4));
    });
    const years = Array.from(yearsSet).sort().reverse();

    // Filtered payments
    const filtered = allPayments
      .filter((p) => {
        const y = String(p.date || '').slice(0, 4);
        const m = String(p.date || '').slice(5, 7);
        const matchYear = filterYear === 'all' || y === filterYear;
        const matchMonth = filterMonth === 'all' || m === filterMonth;
        const matchStatus = filterStatus === 'all' || p.status === filterStatus;
        return matchYear && matchMonth && matchStatus;
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    // Totals (Forecast vs Realized)
    const totalForecastEur = filtered.reduce((s, p) => s + Number(p.amountEur || 0), 0);
    const totalForecastBrl = filtered.reduce((s, p) => s + Number(p.amountBrl || 0), 0);
    const paidList = filtered.filter((p) => p.status === 'pago');
    const pendingList = filtered.filter((p) => p.status !== 'pago');

    const totalPaidEur = paidList.reduce((s, p) => s + Number(p.amountEur || 0), 0);
    const totalPaidBrl = paidList.reduce((s, p) => s + Number(p.amountBrl || 0), 0);
    const totalPendingEur = pendingList.reduce((s, p) => s + Number(p.amountEur || 0), 0);
    const totalPendingBrl = pendingList.reduce((s, p) => s + Number(p.amountBrl || 0), 0);

    // Per-client Previsão vs Realizado breakdown
    const clientBreakdown = clients
      .map((c) => {
        const cPays = filtered.filter((p) => p.clientId === c.id);
        const prevEur = cPays.reduce((s, p) => s + Number(p.amountEur || 0), 0);
        const prevBrl = cPays.reduce((s, p) => s + Number(p.amountBrl || 0), 0);
        const realEur = cPays.filter((p) => p.status === 'pago').reduce((s, p) => s + Number(p.amountEur || 0), 0);
        const realBrl = cPays.filter((p) => p.status === 'pago').reduce((s, p) => s + Number(p.amountBrl || 0), 0);
        const pct = prevEur > 0 ? Math.round((realEur / prevEur) * 100) : 0;
        return { client: c, prevEur, prevBrl, realEur, realBrl, pct, count: cPays.length };
      })
      .filter((row) => row.count > 0);

    const exportYear = filterYear === 'all' ? now.getFullYear() : filterYear;

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Info Banner for Brazil Tax Declaration -->
        <div class="bg-gradient-to-r from-emerald-800 to-teal-800 rounded-2xl p-5 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="text-xs font-semibold text-emerald-200 uppercase tracking-wider">🇧🇷 Controle para Declaração no Brasil</div>
            <h3 class="text-lg font-bold mt-0.5">Honorários Recebidos em Euro (€ → R$) — Carnê-Leão &amp; IRPF</h3>
            <p class="text-xs text-emerald-100/90 mt-1 max-w-2xl">
              Registre a cotação do Euro no dia de cada recebimento e exporte o relatório anual em CSV com os totais mensais prontos para conferência fiscal no Brasil.
            </p>
          </div>
          <div class="flex flex-wrap gap-2 shrink-0">
            <button type="button" onclick="OrganizaPT.Views.Finance.generateMonthly()" class="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm shadow-xs transition-colors flex items-center gap-1.5">
              <span>⚡</span> Gerar Mensalidades do Mês
            </button>
            <button type="button" onclick="OrganizaPT.Views.Finance.exportCSV('${exportYear}')" class="px-3.5 py-2.5 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 font-bold text-xs sm:text-sm shadow-xs transition-colors flex items-center gap-1.5">
              <span>📥</span> Exportar CSV
            </button>
            <button type="button" onclick="OrganizaPT.Views.Finance.openPaymentModal()" class="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/40 text-white font-semibold text-xs sm:text-sm transition-colors">
              + Novo Lançamento
            </button>
          </div>
        </div>

        <!-- Filters -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-2">
            <label class="text-xs font-semibold text-slate-500">Ano:</label>
            <select id="fin-year-filter" class="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="all" ${filterYear === 'all' ? 'selected' : ''}>Todos</option>
              ${years.map((y) => `<option value="${y}" ${filterYear === y ? 'selected' : ''}>${y}</option>`).join('')}
            </select>
          </div>

          <div class="flex items-center gap-2">
            <label class="text-xs font-semibold text-slate-500">Mês:</label>
            <select id="fin-month-filter" class="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="all" ${filterMonth === 'all' ? 'selected' : ''}>Todos os meses</option>
              ${MONTHS.map((m) => `<option value="${m.val}" ${filterMonth === m.val ? 'selected' : ''}>${m.label}</option>`).join('')}
            </select>
          </div>

          <div class="flex items-center gap-2">
            <label class="text-xs font-semibold text-slate-500">Status:</label>
            <select id="fin-status-filter" class="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>Todos</option>
              <option value="pago" ${filterStatus === 'pago' ? 'selected' : ''}>Pago (Realizado)</option>
              <option value="previsto" ${filterStatus === 'previsto' ? 'selected' : ''}>Previsto (Em aberto)</option>
            </select>
          </div>

          <div class="ml-auto text-xs text-slate-500">
            Exibindo <strong>${filtered.length}</strong> lançamento(s)
          </div>
        </div>

        <!-- Summary KPIs: Previsão vs Realizado -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div class="text-xs font-semibold text-slate-500 uppercase">Previsão Total (Filtro)</div>
            <div class="text-2xl font-extrabold text-slate-900 mt-1.5">${Store.formatEur(totalForecastEur)}</div>
            <div class="text-xs font-semibold text-slate-500 mt-0.5">${Store.formatBrl(totalForecastBrl)}</div>
          </div>

          <div class="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs bg-emerald-50/20">
            <div class="text-xs font-semibold text-emerald-700 uppercase">Realizado / Recebido (Pago)</div>
            <div class="text-2xl font-extrabold text-emerald-700 mt-1.5">${Store.formatEur(totalPaidEur)}</div>
            <div class="text-xs font-semibold text-emerald-800 mt-0.5">${Store.formatBrl(totalPaidBrl)} (base IR Brasil)</div>
          </div>

          <div class="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs bg-amber-50/20">
            <div class="text-xs font-semibold text-amber-700 uppercase">A Receber (Previsto)</div>
            <div class="text-2xl font-extrabold text-amber-700 mt-1.5">${Store.formatEur(totalPendingEur)}</div>
            <div class="text-xs font-semibold text-amber-800 mt-0.5">${Store.formatBrl(totalPendingBrl)}</div>
          </div>
        </div>

        <!-- Previsão vs Realizado por Cliente -->
        <section class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <h4 class="text-sm font-bold text-slate-900 mb-3">📊 Resumo: Previsão vs. Realizado por Cliente</h4>
          ${
            clientBreakdown.length === 0
              ? `<p class="text-xs text-slate-500 py-3">Sem lançamentos neste período para exibir o resumo por cliente.</p>`
              : `<div class="overflow-x-auto">
                  <table class="w-full text-left text-xs sm:text-sm">
                    <thead class="border-b border-slate-200 text-slate-500 text-xs uppercase">
                      <tr>
                        <th class="py-2.5 pr-3">Cliente</th>
                        <th class="py-2.5 pr-3 text-right">Previsto (€)</th>
                        <th class="py-2.5 pr-3 text-right">Realizado (€)</th>
                        <th class="py-2.5 pr-3 text-right">Realizado (R$)</th>
                        <th class="py-2.5 text-right">% Recebido</th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                      ${clientBreakdown
                        .map(
                          (row) => `
                        <tr>
                          <td class="py-3 pr-3 font-semibold text-slate-900">${T.escapeHtml(row.client.name)}</td>
                          <td class="py-3 pr-3 text-right text-slate-600">${Store.formatEur(row.prevEur)}</td>
                          <td class="py-3 pr-3 text-right font-bold text-emerald-700">${Store.formatEur(row.realEur)}</td>
                          <td class="py-3 pr-3 text-right font-semibold text-slate-800">${Store.formatBrl(row.realBrl)}</td>
                          <td class="py-3 text-right">
                            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              row.pct === 100 ? 'semaforo-verde' : row.pct > 0 ? 'semaforo-amarelo' : 'semaforo-vermelho'
                            }">${row.pct}%</span>
                          </td>
                        </tr>
                      `
                        )
                        .join('')}
                    </tbody>
                  </table>
                </div>`
          }
        </section>

        <!-- Full Payments Table -->
        <section class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h4 class="text-sm font-bold text-slate-900">Lançamentos Financeiros</h4>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs sm:text-sm">
              <thead class="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-3 font-semibold">Data</th>
                  <th class="px-4 py-3 font-semibold">Cliente</th>
                  <th class="px-4 py-3 font-semibold">Serviço</th>
                  <th class="px-4 py-3 font-semibold text-right">Valor (€)</th>
                  <th class="px-4 py-3 font-semibold text-right">Cotação</th>
                  <th class="px-4 py-3 font-semibold text-right">Valor (R$)</th>
                  <th class="px-4 py-3 font-semibold text-center">Status</th>
                  <th class="px-4 py-3 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${
                  filtered.length === 0
                    ? `<tr><td colspan="8" class="px-5 py-10 text-center text-slate-500">Nenhum pagamento encontrado com os filtros atuais.</td></tr>`
                    : filtered
                        .map((p) => {
                          const cli = Store.getClientById(p.clientId);
                          return `
                          <tr class="hover:bg-slate-50/70 transition-colors">
                            <td class="px-4 py-3.5 whitespace-nowrap text-slate-600">${Store.formatDateBR(p.date)}</td>
                            <td class="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">${T.escapeHtml(cli ? cli.name : 'Cliente removido')}</td>
                            <td class="px-4 py-3.5 text-slate-700">${T.escapeHtml(p.serviceName)}</td>
                            <td class="px-4 py-3.5 text-right font-bold text-slate-900 whitespace-nowrap">${Store.formatEur(p.amountEur)}</td>
                            <td class="px-4 py-3.5 text-right text-slate-500 whitespace-nowrap">R$ ${Number(p.eurRate).toFixed(2)}</td>
                            <td class="px-4 py-3.5 text-right font-semibold text-emerald-700 whitespace-nowrap">${Store.formatBrl(p.amountBrl)}</td>
                            <td class="px-4 py-3.5 text-center whitespace-nowrap">
                              <button type="button" onclick="OrganizaPT.Views.Finance.toggleStatus('${p.id}')" title="Clique para alternar Pago / Previsto" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                                p.status === 'pago' ? 'semaforo-verde' : 'semaforo-amarelo'
                              }">
                                ${p.status === 'pago' ? '✓ Pago' : '⏳ Previsto'}
                              </button>
                            </td>
                            <td class="px-4 py-3.5 text-right whitespace-nowrap">
                              <div class="inline-flex items-center gap-1.5">
                                <button type="button" onclick="OrganizaPT.Views.Finance.openPaymentModal('${p.id}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">Editar</button>
                                <button type="button" onclick="OrganizaPT.Views.Finance.confirmDelete('${p.id}')" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">Excluir</button>
                              </div>
                            </td>
                          </tr>
                        `;
                        })
                        .join('')
                }
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;

    document.getElementById('fin-year-filter')?.addEventListener('change', (e) => {
      filterYear = e.target.value;
      render(container);
    });
    document.getElementById('fin-month-filter')?.addEventListener('change', (e) => {
      filterMonth = e.target.value;
      render(container);
    });
    document.getElementById('fin-status-filter')?.addEventListener('change', (e) => {
      filterStatus = e.target.value;
      render(container);
    });
  }

  function openPaymentModal(paymentId = null, preselectedClientId = null) {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;

    const clients = Store.getClients();
    const services = Store.getServices();
    const pay = paymentId ? Store.getPayments().find((p) => p.id === paymentId) : null;
    const isEdit = Boolean(pay);
    const defaultRate = pay ? pay.eurRate : Store.getEurRate();
    const defaultDate = pay ? pay.date : new Date().toISOString().slice(0, 10);
    const chosenClientId = pay ? pay.clientId : preselectedClientId || clients[0]?.id || '';

    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">${isEdit ? 'Editar Lançamento Financeiro' : 'Registrar Pagamento / Previsão'}</h3>
          <p class="text-xs text-slate-500">Conversão automática de Euro (€) para Real (R$) na cotação do dia</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>

      <form id="payment-form" class="p-5 sm:p-6 space-y-4 text-sm">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Data *</label>
            <input name="date" type="date" required value="${defaultDate}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Status *</label>
            <select name="status" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="pago" ${!pay || pay.status === 'pago' ? 'selected' : ''}>Pago (Recebido)</option>
              <option value="previsto" ${pay?.status === 'previsto' ? 'selected' : ''}>Previsto (A receber)</option>
            </select>
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Cliente *</label>
          <select name="clientId" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
            ${clients
              .map(
                (c) =>
                  `<option value="${c.id}" ${chosenClientId === c.id ? 'selected' : ''}>${T.escapeHtml(c.name)} (NIF ${c.nif})</option>`
              )
              .join('')}
          </select>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Serviço / Plano *</label>
          <input name="serviceName" id="pay-service-input" list="services-datalist" type="text" required value="${T.escapeHtml(pay?.serviceName || '')}" placeholder="Selecione ou digite o serviço..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          <datalist id="services-datalist">
            ${services.map((s) => `<option value="${T.escapeHtml(s.name)}"></option>`).join('')}
          </datalist>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Valor em € *</label>
            <input id="pay-eur" name="amountEur" type="number" step="0.01" min="0" required value="${pay ? pay.amountEur : ''}" placeholder="50.00" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <div class="flex items-center justify-between mb-1">
              <label class="block text-xs font-semibold text-slate-700">Cotação (€ → R$) *</label>
              <button type="button" id="pay-fetch-rate-btn" class="text-[11px] font-bold text-teal-700 hover:underline">🔄 Hoje</button>
            </div>
            <input id="pay-rate" name="eurRate" type="number" step="0.01" min="0.1" required value="${defaultRate}" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Convertido (R$)</label>
            <div id="pay-brl-preview" class="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 font-extrabold text-emerald-800">
              ${Store.formatBrl((pay?.amountEur || 0) * defaultRate)}
            </div>
          </div>
        </div>

        <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onclick="OrganizaPT.App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm">Cancelar</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow-xs">
            ${isEdit ? 'Salvar Alterações' : 'Salvar Lançamento'}
          </button>
        </div>
      </form>
    `;

    window.OrganizaPT.App.openModal(html);

    const eurInput = document.getElementById('pay-eur');
    const rateInput = document.getElementById('pay-rate');
    const brlPreview = document.getElementById('pay-brl-preview');
    const srvInput = document.getElementById('pay-service-input');

    const updatePreview = () => {
      const eur = parseFloat(eurInput.value) || 0;
      const rate = parseFloat(rateInput.value) || 0;
      brlPreview.textContent = Store.formatBrl(eur * rate);
    };

    eurInput.addEventListener('input', updatePreview);
    rateInput.addEventListener('input', updatePreview);

    document.getElementById('pay-fetch-rate-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.textContent = '⏳...';
      const liveRate = await window.OrganizaPT.App.fetchLiveEurRate(false);
      if (liveRate) {
        rateInput.value = liveRate.toFixed(2);
        updatePreview();
      }
      btn.textContent = '🔄 Hoje';
    });

    // Auto-fill EUR price when picking a service from datalist
    srvInput.addEventListener('change', () => {
      const match = services.find((s) => s.name === srvInput.value);
      if (match && !eurInput.value) {
        eurInput.value = match.priceEur;
        updatePreview();
      }
    });

    document.getElementById('payment-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        date: fd.get('date'),
        status: fd.get('status'),
        clientId: fd.get('clientId'),
        serviceName: fd.get('serviceName'),
        amountEur: fd.get('amountEur'),
        eurRate: fd.get('eurRate')
      };

      if (isEdit) {
        Store.updatePayment(pay.id, payload);
        window.OrganizaPT.App.toast('Lançamento atualizado!');
      } else {
        Store.addPayment(payload);
        window.OrganizaPT.App.toast('Pagamento registrado!');
      }

      window.OrganizaPT.App.closeModal();
      window.OrganizaPT.App.refreshCurrentView();
    });
  }

  function toggleStatus(paymentId) {
    const Store = window.OrganizaPT.Store;
    const pay = Store.getPayments().find((p) => p.id === paymentId);
    if (!pay) return;
    const next = pay.status === 'pago' ? 'previsto' : 'pago';
    Store.updatePayment(paymentId, { status: next });
    window.OrganizaPT.App.toast(next === 'pago' ? 'Marcado como Pago!' : 'Marcado como Previsto.');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function confirmDelete(paymentId) {
    if (!confirm('Deseja excluir este lançamento financeiro?')) return;
    window.OrganizaPT.Store.deletePayment(paymentId);
    window.OrganizaPT.App.toast('Lançamento excluído.');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function exportCSV(year) {
    window.OrganizaPT.Store.exportAnnualCSV(year);
    window.OrganizaPT.App.toast(`Relatório Anual ${year} (CSV) exportado!`);
  }

  function generateMonthly() {
    const targetYear = filterYear === 'all' ? String(now.getFullYear()) : filterYear;
    const targetMonth = filterMonth === 'all' ? String(now.getMonth() + 1).padStart(2, '0') : filterMonth;
    const res = window.OrganizaPT.Store.generateMonthlyPayments(targetYear, targetMonth);
    if (res.createdCount > 0) {
      window.OrganizaPT.App.toast(`⚡ ${res.createdCount} mensalidade(s) gerada(s) como Previsto para ${targetMonth}/${targetYear}!`);
      window.OrganizaPT.App.refreshCurrentView();
    } else {
      window.OrganizaPT.App.toast(`Todas as mensalidades de ${targetMonth}/${targetYear} já estavam lançadas!`);
    }
  }

  return {
    render,
    openPaymentModal,
    toggleStatus,
    confirmDelete,
    exportCSV,
    generateMonthly
  };
})();

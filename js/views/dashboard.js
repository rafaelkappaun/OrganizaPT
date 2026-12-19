window.OrganizaPT = window.OrganizaPT || {};
window.OrganizaPT.Views = window.OrganizaPT.Views || {};

window.OrganizaPT.Views.Dashboard = (() => {
  let revenueChart = null;

  function render(container) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const T = window.OrganizaPT.Tooltips;

    const clients = Store.getClients();
    const payments = Store.getPayments();
    const eurRate = Store.getEurRate();
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonthStr = String(now.getMonth() + 1).padStart(2, '0');
    const curYm = `${curYear}-${curMonthStr}`;

    // KPI 1: Active clients
    const totalClients = clients.length;

    // KPI 2: Pending tasks across all clients
    const totalTasks = clients.reduce((sum, c) => sum + c.checklist.length, 0);
    const pendingTasks = clients.reduce(
      (sum, c) => sum + c.checklist.filter((s) => !s.completed).length,
      0
    );

    // KPI 3: Monthly Revenue Forecast (€) — sum of current month payments (paid + expected) OR fallback to active monthly plans
    const thisMonthPayments = payments.filter((p) => String(p.date || '').startsWith(curYm));
    const monthForecastEur = thisMonthPayments.length
      ? thisMonthPayments.reduce((sum, p) => sum + Number(p.amountEur || 0), 0)
      : clients.reduce((sum, c) => sum + Store.getClientMonthlyFee(c), 0);
    const monthPaidEur = thisMonthPayments
      .filter((p) => p.status === 'pago')
      .reduce((sum, p) => sum + Number(p.amountEur || 0), 0);

    // KPI 4: Total Received in Year (€ and estimated R$)
    const yearPaidPayments = payments.filter(
      (p) => p.status === 'pago' && String(p.date || '').startsWith(String(curYear))
    );
    const yearReceivedEur = yearPaidPayments.reduce((sum, p) => sum + Number(p.amountEur || 0), 0);
    const yearReceivedBrlEst = yearReceivedEur * eurRate;

    // Deadlines sorted by proximity
    const deadlines = Data.FISCAL_DEADLINES.map((dl) => {
      const nextDate = dl.getNextDate(now);
      const diffDays = Math.ceil((nextDate - now) / (1000 * 60 * 60 * 24));
      const inWindow = typeof dl.isActiveWindow === 'function' ? dl.isActiveWindow(now) : diffDays <= 35;

      let semaforo = 'verde';
      let statusLabel = `Em ${diffDays} dias`;
      if (diffDays <= 15 || (inWindow && diffDays <= 20)) {
        semaforo = 'vermelho';
        statusLabel = diffDays <= 0 ? 'Vence hoje!' : `Urgente (${diffDays}d)`;
      } else if (inWindow || diffDays <= 45) {
        semaforo = 'amarelo';
        statusLabel = inWindow ? `Prazo aberto (${diffDays}d)` : `Em breve (${diffDays}d)`;
      }

      const affectedCount = clients.filter((c) => dl.appliesTo.includes(c.type)).length;

      return { ...dl, nextDate, diffDays, semaforo, statusLabel, affectedCount };
    }).sort((a, b) => a.diffDays - b.diffDays);

    // Client alerts
    const alerts = [];
    clients.forEach((c) => {
      if (c.pendingNewContract) {
        alerts.push({
          clientId: c.id,
          clientName: c.name,
          level: 'vermelho',
          title: 'Plano alterado — Novo Contrato pendente de assinatura',
          detail: `Novo plano: ${c.pendingNewContract.newPlan}. Envie o novo link de assinatura.`
        });
      } else if (!c.rgpdSigned) {
        alerts.push({
          clientId: c.id,
          clientName: c.name,
          level: 'vermelho',
          title: 'Termo de Confidencialidade / RGPD pendente',
          detail: 'Solicite a assinatura antes de manusear dados fiscais.'
        });
      }
      if (c.accessStatus === 'senha_pendente') {
        alerts.push({
          clientId: c.id,
          clientName: c.name,
          level: 'vermelho',
          title: 'Acesso ao Portal das Finanças pendente',
          detail: 'Oriente o cliente a criar um Subutilizador ou validar o acesso.'
        });
      }
      if (c.type === 'independente_isento') {
        const ratio = (c.annualRevenueEur || 0) / Data.ART53_LIMIT;
        if (ratio >= 0.8) {
          alerts.push({
            clientId: c.id,
            clientName: c.name,
            level: ratio >= 0.95 ? 'vermelho' : 'amarelo',
            title: `Faturamento próximo do limite Art. 53 (${Math.round(ratio * 100)}%)`,
            detail: `Acumulado: ${Store.formatEur(c.annualRevenueEur)} de ${Store.formatEur(Data.ART53_LIMIT)}. Planeje transição para IVA.`
          });
        }
      }
      const pend = c.checklist.filter((s) => !s.completed).length;
      if (pend > 0) {
        alerts.push({
          clientId: c.id,
          clientName: c.name,
          level: 'amarelo',
          title: `${pend} etapa(s) pendente(s) no Passo a Passo`,
          detail: 'Abra a ficha do cliente para concluir o checklist mensal.'
        });
      }
    });

    // Sort alerts: red first
    alerts.sort((a, b) => (a.level === 'vermelho' ? -1 : 1) - (b.level === 'vermelho' ? -1 : 1));

    const monthName = now.toLocaleDateString('pt-BR', { month: 'long' });

    container.innerHTML = `
      <div class="space-y-6">
        <!-- Welcome & Quick Links Banner -->
        <div class="bg-gradient-to-r from-teal-700 via-teal-800 to-slate-900 rounded-2xl p-5 sm:p-6 text-white shadow-md flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 text-xs font-semibold text-teal-200 bg-white/10 px-2.5 py-1 rounded-full mb-2">
              <span>🇵🇹</span> Calendário Fiscal &amp; Gestão de Clientes — ${curYear}
            </div>
            <h3 class="text-lg sm:text-xl font-bold tracking-tight">Painel do Assistente Financeiro</h3>
            <p class="text-xs sm:text-sm text-teal-100/90 mt-1 max-w-2xl">
              Acompanhe seus clientes no ${T.term('Portal das Finanças')} e na ${T.term('SSD', 'Segurança Social Direta (SSD)')}. Clique nos ícones <strong>"?"</strong> sempre que quiser comparar um termo português com o Brasil.
            </p>
          </div>
          <div class="flex flex-wrap gap-2 shrink-0">
            <button onclick="OrganizaPT.Views.Clients.openClientModal()" class="px-4 py-2.5 rounded-xl bg-white text-teal-800 hover:bg-teal-50 font-semibold text-xs sm:text-sm shadow-sm transition-colors">
              + Novo Cliente
            </button>
            <button onclick="OrganizaPT.App.navigate('clients')" class="px-4 py-2.5 rounded-xl bg-teal-600/40 hover:bg-teal-600/60 border border-teal-400/30 text-white font-semibold text-xs sm:text-sm transition-colors">
              Ver Passo a Passo
            </button>
          </div>
        </div>

        <!-- 4 KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <!-- Card 1 -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs card-interactive">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Clientes Ativos</span>
              <span class="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
              </span>
            </div>
            <div class="mt-3 flex items-baseline gap-2">
              <span class="text-3xl font-extrabold text-slate-900">${totalClients}</span>
              <span class="text-xs text-slate-500">cadastrados</span>
            </div>
            <div class="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>${clients.filter((c) => c.type === 'particular').length} Part. · ${clients.filter((c) => c.type !== 'particular').length} Indep.</span>
              <button onclick="OrganizaPT.App.navigate('clients')" class="text-teal-700 font-semibold hover:underline">Gerenciar →</button>
            </div>
          </div>

          <!-- Card 2 -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs card-interactive">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tarefas Pendentes</span>
              <span class="w-9 h-9 rounded-xl ${pendingTasks > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'} flex items-center justify-center">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/></svg>
              </span>
            </div>
            <div class="mt-3 flex items-baseline gap-2">
              <span class="text-3xl font-extrabold ${pendingTasks > 0 ? 'text-amber-600' : 'text-emerald-600'}">${pendingTasks}</span>
              <span class="text-xs text-slate-500">de ${totalTasks} etapas no mês</span>
            </div>
            <div class="mt-3 pt-3 border-t border-slate-100">
              <div class="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                <div class="bg-teal-600 h-1.5 rounded-full transition-all" style="width: ${totalTasks ? Math.round(((totalTasks - pendingTasks) / totalTasks) * 100) : 100}%"></div>
              </div>
            </div>
          </div>

          <!-- Card 3 -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs card-interactive">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Previsão (${monthName})</span>
              <span class="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center font-bold text-base">€</span>
            </div>
            <div class="mt-3">
              <div class="text-3xl font-extrabold text-slate-900">${Store.formatEur(monthForecastEur)}</div>
              <div class="text-xs text-slate-500 mt-0.5">Recebido no mês: <strong class="text-emerald-700">${Store.formatEur(monthPaidEur)}</strong></div>
            </div>
            <div class="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>≈ ${Store.formatBrl(monthForecastEur * eurRate)}</span>
              <button onclick="OrganizaPT.App.navigate('finance')" class="text-teal-700 font-semibold hover:underline">Lançamentos →</button>
            </div>
          </div>

          <!-- Card 4: Total Received in Year + Manual Euro Rate -->
          <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs card-interactive">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Recebido em ${curYear}</span>
              <span class="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm">R$</span>
            </div>
            <div class="mt-2">
              <div class="text-2xl font-extrabold text-emerald-700">${Store.formatEur(yearReceivedEur)}</div>
              <div class="text-sm font-bold text-slate-800 mt-0.5">≈ ${Store.formatBrl(yearReceivedBrlEst)}</div>
            </div>
            <div class="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
              <label for="dash-eur-rate" class="text-[11px] font-medium text-slate-500 whitespace-nowrap">Cotação €1 = R$</label>
              <input id="dash-eur-rate" type="number" step="0.01" min="0.1" value="${eurRate}" class="w-20 text-right text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-teal-500" />
            </div>
          </div>
        </div>

        <!-- Middle Grid: Fiscal Deadlines + Alerts -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <!-- Portugal Fiscal Deadlines -->
          <section class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h3 class="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>📅</span> Próximos Prazos Fiscais de Portugal
                </h3>
                <p class="text-xs text-slate-500 mt-0.5">Calendário oficial com destaque semafórico automático</p>
              </div>
              <span class="text-[11px] font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full self-start">
                Hoje: ${now.toLocaleDateString('pt-BR')}
              </span>
            </div>

            <div class="space-y-3">
              ${deadlines
                .map(
                  (dl) => `
                <div class="p-4 rounded-xl border ${
                  dl.semaforo === 'vermelho'
                    ? 'border-rose-200 bg-rose-50/40'
                    : dl.semaforo === 'amarelo'
                    ? 'border-amber-200 bg-amber-50/40'
                    : 'border-slate-200 bg-slate-50/50'
                } transition-colors">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="font-semibold text-sm text-slate-900 flex items-center flex-wrap gap-1">
                      <span>${T.escapeHtml(dl.title)}</span>
                      ${T.icon(dl.termKey)}
                    </div>
                    <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold semaforo-${dl.semaforo}">
                      ${dl.statusLabel}
                    </span>
                  </div>
                  <p class="text-xs text-slate-600 mt-1.5 leading-relaxed">${T.escapeHtml(dl.description)}</p>
                  <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span class="font-medium text-slate-700">📌 ${T.escapeHtml(dl.periodLabel)}</span>
                    <span>Próximo limite: <strong>${dl.nextDate.toLocaleDateString('pt-BR')}</strong> · ${dl.affectedCount} cliente(s)</span>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          </section>

          <!-- Smart Client Alerts -->
          <section class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h3 class="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>🚦</span> Radar de Atenção dos Clientes
                </h3>
                <p class="text-xs text-slate-500 mt-0.5">Pendências de ${T.term('RGPD')}, acesso, ${T.term('Art. 53')} e tarefas</p>
              </div>
              <span class="text-xs font-bold px-2.5 py-0.5 rounded-full ${alerts.length ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}">
                ${alerts.length} alerta(s)
              </span>
            </div>

            ${
              alerts.length === 0
                ? `<div class="flex-1 flex flex-col items-center justify-center text-center py-8">
                    <div class="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xl mb-2">✓</div>
                    <p class="text-sm font-semibold text-slate-800">Tudo em dia!</p>
                    <p class="text-xs text-slate-500 mt-1">Nenhum alerta pendente nos clientes cadastrados.</p>
                  </div>`
                : `<div class="space-y-2.5 overflow-y-auto max-h-[380px] pr-1">
                    ${alerts
                      .map(
                        (al) => `
                      <button type="button" onclick="OrganizaPT.App.navigate('clients', '${al.clientId}')" class="w-full text-left p-3.5 rounded-xl border ${
                          al.level === 'vermelho'
                            ? 'border-rose-200 bg-rose-50/50 hover:bg-rose-50'
                            : 'border-amber-200 bg-amber-50/50 hover:bg-amber-50'
                        } transition-colors group">
                        <div class="flex items-center justify-between gap-2">
                          <span class="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <span class="w-2 h-2 rounded-full ${al.level === 'vermelho' ? 'bg-rose-500' : 'bg-amber-400'}"></span>
                            ${T.escapeHtml(al.clientName)}
                          </span>
                          <span class="text-[11px] font-semibold text-teal-700 opacity-0 group-hover:opacity-100 transition-opacity">Abrir →</span>
                        </div>
                        <div class="text-xs font-semibold ${al.level === 'vermelho' ? 'text-rose-800' : 'text-amber-800'} mt-1">${T.escapeHtml(al.title)}</div>
                        <div class="text-[11px] text-slate-600 mt-0.5">${T.escapeHtml(al.detail)}</div>
                      </button>
                    `
                      )
                      .join('')}
                  </div>`
            }
          </section>
        </div>

        <!-- Bottom Chart: Monthly Revenue Forecast vs Realized -->
        <section class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h3 class="text-base font-bold text-slate-900">Evolução Financeira em ${curYear} (Recebido vs. Previsto em €)</h3>
              <p class="text-xs text-slate-500">Resumo mensal dos seus honorários para controle do Carnê-Leão / IRPF no Brasil</p>
            </div>
            <button onclick="OrganizaPT.App.navigate('finance')" class="text-xs font-semibold text-teal-700 hover:underline self-start sm:self-auto">
              Abrir Controle Financeiro Completo →
            </button>
          </div>
          <div class="h-64 w-full">
            <canvas id="dashboard-revenue-chart"></canvas>
          </div>
        </section>
      </div>
    `;

    // Sync Dashboard Euro Rate Input
    const dashRateInput = document.getElementById('dash-eur-rate');
    if (dashRateInput) {
      dashRateInput.addEventListener('change', (e) => {
        const val = parseFloat(e.target.value);
        if (!isNaN(val) && val > 0) {
          Store.setEurRate(val);
          window.OrganizaPT.App.syncEurInputs();
          window.OrganizaPT.App.toast(`Cotação atualizada para €1 = R$ ${val.toFixed(2)}`);
          render(container);
        }
      });
    }

    renderChart(curYear, payments);
  }

  function renderChart(year, payments) {
    const canvas = document.getElementById('dashboard-revenue-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    if (revenueChart) {
      revenueChart.destroy();
      revenueChart = null;
    }

    const labels = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const paidByMonth = new Array(12).fill(0);
    const expectedByMonth = new Array(12).fill(0);

    payments.forEach((p) => {
      if (!String(p.date || '').startsWith(String(year))) return;
      const mIdx = parseInt(p.date.slice(5, 7), 10) - 1;
      if (mIdx < 0 || mIdx > 11) return;
      if (p.status === 'pago') paidByMonth[mIdx] += Number(p.amountEur || 0);
      else expectedByMonth[mIdx] += Number(p.amountEur || 0);
    });

    revenueChart = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Recebido (€)',
            data: paidByMonth,
            backgroundColor: '#0d9488',
            borderRadius: 6
          },
          {
            label: 'Previsto em Aberto (€)',
            data: expectedByMonth,
            backgroundColor: '#fbbf24',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'top',
            labels: { boxWidth: 12, font: { family: 'Inter', size: 12 } }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: € ${Number(ctx.raw).toFixed(2)}`
            }
          }
        },
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: { callback: (v) => `€${v}` },
            grid: { color: '#f1f5f9' }
          }
        }
      }
    });
  }

  return { render };
})();

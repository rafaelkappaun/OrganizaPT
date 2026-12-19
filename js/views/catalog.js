window.OrganizaPT = window.OrganizaPT || {};
window.OrganizaPT.Views = window.OrganizaPT.Views || {};

window.OrganizaPT.Views.Catalog = (() => {
  function render(container) {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;

    const services = Store.getServices();
    const clients = Store.getClients();
    const eurRate = Store.getEurRate();

    const countUsage = (srvId) =>
      clients.filter(
        (c) => c.planId === srvId || (c.extraServices || []).some((e) => e.serviceId === srvId)
      ).length;

    container.innerHTML = `
      <div class="space-y-5">
        <!-- Header Bar -->
        <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 class="text-base font-bold text-slate-900">Catálogo de Planos &amp; Serviços (Tabela Editável)</h3>
            <p class="text-xs text-slate-500 mt-0.5">
              Defina seus valores padrão em Euros (€) para ${T.term('IRS')}, ${T.term('e-Fatura')} e acompanhamento mensal de ${T.term('Recibo Verde', 'Recibos Verdes')} / ${T.term('IVA')}.
            </p>
          </div>
          <button type="button" onclick="OrganizaPT.Views.Catalog.openServiceModal()" class="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow-xs transition-colors shrink-0">
            + Novo Plano / Serviço
          </button>
        </div>

        <!-- Editable Table -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead class="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th class="px-5 py-3.5 font-semibold">Plano / Serviço</th>
                  <th class="px-4 py-3.5 font-semibold">Tipo</th>
                  <th class="px-4 py-3.5 font-semibold text-right">Valor Padrão (€)</th>
                  <th class="px-4 py-3.5 font-semibold text-right">Estimado (R$)</th>
                  <th class="px-4 py-3.5 font-semibold text-center">Clientes</th>
                  <th class="px-5 py-3.5 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${
                  services.length === 0
                    ? `<tr><td colspan="6" class="px-5 py-10 text-center text-slate-500">Nenhum serviço cadastrado.</td></tr>`
                    : services
                        .map((srv) => {
                          const used = countUsage(srv.id);
                          const isMonthly = srv.category === 'mensal';
                          return `
                          <tr class="hover:bg-slate-50/70 transition-colors">
                            <td class="px-5 py-4">
                              <div class="font-bold text-slate-900">${T.escapeHtml(srv.name)}</div>
                              <div class="text-xs text-slate-500 mt-0.5 max-w-md">${T.escapeHtml(srv.description || '—')}</div>
                            </td>
                            <td class="px-4 py-4 whitespace-nowrap">
                              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                isMonthly
                                  ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                  : 'bg-sky-50 text-sky-700 border border-sky-200'
                              }">
                                ${isMonthly ? 'Recorrente (/mês)' : 'Serviço Pontual'}
                              </span>
                            </td>
                            <td class="px-4 py-4 text-right whitespace-nowrap">
                              <span class="font-extrabold text-slate-900">${Store.formatEur(srv.priceEur)}</span>
                              ${isMonthly ? '<span class="text-[11px] text-slate-400">/mês</span>' : ''}
                            </td>
                            <td class="px-4 py-4 text-right whitespace-nowrap text-xs font-medium text-slate-600">
                              ≈ ${Store.formatBrl(srv.priceEur * eurRate)}
                            </td>
                            <td class="px-4 py-4 text-center whitespace-nowrap">
                              <span class="inline-flex items-center justify-center min-w-[26px] px-2 py-0.5 rounded-full text-xs font-bold ${
                                used > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                              }">${used}</span>
                            </td>
                            <td class="px-5 py-4 text-right whitespace-nowrap">
                              <div class="inline-flex items-center gap-1.5">
                                <button type="button" onclick="OrganizaPT.Views.Catalog.openServiceModal('${srv.id}')" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors">
                                  Editar
                                </button>
                                <button type="button" onclick="OrganizaPT.Views.Catalog.confirmDelete('${srv.id}')" class="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors">
                                  Excluir
                                </button>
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
          <div class="px-5 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2">
            <span>Valores em R$ calculados pela cotação manual atual: <strong>€1 = R$ ${eurRate.toFixed(2)}</strong></span>
            <span>Dica: você também pode definir valores personalizados por cliente na aba Clientes.</span>
          </div>
        </div>
      </div>
    `;
  }

  function openServiceModal(serviceId = null) {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;
    const srv = serviceId ? Store.getServiceById(serviceId) : null;
    const isEdit = Boolean(srv);

    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">${isEdit ? 'Editar Plano / Serviço' : 'Novo Plano / Serviço'}</h3>
          <p class="text-xs text-slate-500">Defina nome, recorrência e valor padrão em Euros (€)</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>

      <form id="service-form" class="p-5 sm:p-6 space-y-4 text-sm">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Nome do Plano ou Serviço *</label>
          <input name="name" type="text" required value="${T.escapeHtml(srv?.name || '')}" placeholder="Ex.: Declaração Trimestral SSD Avulsa" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Tipo de Cobrança *</label>
            <select name="category" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-teal-500">
              <option value="pontual" ${srv?.category === 'pontual' ? 'selected' : ''}>Serviço Pontual (Avulso)</option>
              <option value="mensal" ${srv?.category === 'mensal' ? 'selected' : ''}>Plano Mensal (Recorrente)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Valor Padrão em Euros (€) *</label>
            <input name="priceEur" type="number" step="0.01" min="0" required value="${srv ? srv.priceEur : ''}" placeholder="35.00" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Descrição (o que está incluído)</label>
          <textarea name="description" rows="3" placeholder="Explique brevemente o escopo deste serviço..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500">${T.escapeHtml(srv?.description || '')}</textarea>
        </div>

        <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onclick="OrganizaPT.App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm">Cancelar</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow-xs">
            ${isEdit ? 'Salvar Alterações' : 'Adicionar ao Catálogo'}
          </button>
        </div>
      </form>
    `;

    window.OrganizaPT.App.openModal(html);

    document.getElementById('service-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        name: fd.get('name'),
        category: fd.get('category'),
        priceEur: fd.get('priceEur'),
        description: fd.get('description')
      };

      if (isEdit) {
        Store.updateService(srv.id, payload);
        window.OrganizaPT.App.toast('Serviço atualizado!');
      } else {
        Store.addService(payload);
        window.OrganizaPT.App.toast('Novo serviço adicionado ao catálogo!');
      }

      window.OrganizaPT.App.closeModal();
      window.OrganizaPT.App.refreshCurrentView();
    });
  }

  function confirmDelete(serviceId) {
    const srv = window.OrganizaPT.Store.getServiceById(serviceId);
    if (!srv) return;
    if (!confirm(`Deseja excluir "${srv.name}" do catálogo?`)) return;
    window.OrganizaPT.Store.deleteService(serviceId);
    window.OrganizaPT.App.toast('Serviço excluído.');
    window.OrganizaPT.App.refreshCurrentView();
  }

  return {
    render,
    openServiceModal,
    confirmDelete
  };
})();

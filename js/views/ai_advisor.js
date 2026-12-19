window.OrganizaPT = window.OrganizaPT || {};
window.OrganizaPT.Views = window.OrganizaPT.Views || {};

window.OrganizaPT.Views.AiAdvisor = (() => {
  const GUARDRAIL_TEXT =
    'Análise informativa de apoio à organização financeira (Elisão Fiscal). Não substitui parecer jurídico ou certificação de Contabilista Certificado (OCC).';

  let isLoading = false;
  let lastError = '';

  // ==================== TAX MATH / DIAGNOSTIC ENGINE ====================
  function computeDiagnostics(client) {
    const Store = window.OrganizaPT.Store;
    const caps = Store.getIrsCaps();
    const fp = client.fiscalProfile || window.OrganizaPT.Data.createDefaultFiscalProfile();
    const ef = fp.efatura || {};
    const extras = fp.extras || {};
    const grossIncome = Number(fp.grossAnnualIncomeEur ?? client.annualRevenueEur ?? 0);

    // Helper: calculate current deduction vs cap
    const calcCat = (key, spent, customRate) => {
      const capObj = caps[key];
      const rate = customRate !== undefined ? customRate : capObj.rate;
      const maxDed = Number(capObj.maxDeduction || 0);
      const rawDed = Number(spent || 0) * rate;
      const currentDed = Math.min(maxDed, rawDed);
      const missingDed = Math.max(0, maxDed - currentDed);
      const extraSpendNeeded = rate > 0 ? missingDed / rate : 0;
      const pct = maxDed > 0 ? Math.min(100, Math.round((currentDed / maxDed) * 100)) : 100;
      return {
        key,
        label: capObj.label,
        spent: Number(spent || 0),
        rate,
        maxDed,
        currentDed: Number(currentDed.toFixed(2)),
        missingDed: Number(missingDed.toFixed(2)),
        extraSpendNeeded: Number(extraSpendNeeded.toFixed(2)),
        pct
      };
    };

    // Benefício IVA: Restauração/Oficina/Cabeleireiro (~15% do IVA a 23% ≈ 3.45% do gasto, mas no e-Fatura o usuário vê ou o total gasto ou IVA; usamos cálculo conservador sobre despesas informadas + 100% do IVA em ginásios/passes ≈ 18.7% do gasto)
    const ivaSpentTotal = Number(ef.ivaExigencia || 0) + Number(ef.ginasios || 0);
    const ivaDedEst =
      Number(ef.ivaExigencia || 0) * (0.23 / 1.23) * 0.15 +
      Number(ef.ginasios || 0) * (0.23 / 1.23) * 1.0;
    const ivaMax = Number(caps.ivaExigencia.maxDeduction || 250);
    const ivaCurrent = Math.min(ivaMax, ivaDedEst);
    const ivaMissing = Math.max(0, ivaMax - ivaCurrent);

    const categories = [
      calcCat('despesasGerais', ef.despesasGerais),
      calcCat('saude', ef.saude),
      calcCat('educacao', ef.educacao),
      calcCat('habitacao', ef.habitacao),
      calcCat('lares', ef.lares),
      {
        key: 'ivaExigencia',
        label: caps.ivaExigencia.label,
        spent: ivaSpentTotal,
        rate: 0.15,
        maxDed: ivaMax,
        currentDed: Number(ivaCurrent.toFixed(2)),
        missingDed: Number(ivaMissing.toFixed(2)),
        extraSpendNeeded: Number((ivaMissing / 0.18).toFixed(2)),
        pct: ivaMax > 0 ? Math.min(100, Math.round((ivaCurrent / ivaMax) * 100)) : 100
      },
      calcCat('ppr', extras.ppr),
      calcCat('donativos', extras.donativos)
    ];

    const totalCurrentDed = categories.reduce((s, c) => s + c.currentDed, 0);
    // Realistic "money left on the table" focuses on commonly actionable categories (Despesas Gerais, Saúde, Habitação, IVA/Ginásios, PPR)
    const actionableKeys = ['despesasGerais', 'saude', 'habitacao', 'ivaExigencia', 'ppr'];
    const actionableMissing = categories
      .filter((c) => actionableKeys.includes(c.key))
      .reduce((s, c) => s + c.missingDed, 0);

    // Independent worker (Anexo B) specific diagnostics
    const isIndependent = client.type === 'independente_isento' || client.type === 'independente_iva';
    const art53Limit = Number(caps.art53Limit || 15000);
    const art53Ratio = client.type === 'independente_isento' && art53Limit > 0 ? grossIncome / art53Limit : 0;

    // Regime Simplificado (Art. 31.º CIRS): 15% expenses justification rule
    const expRate = Number(caps.anexoBExpenseRate || 0.15);
    const autoDed = Number(caps.anexoBAutomaticDeduction || 4104);
    const required15Pct = isIndependent ? grossIncome * expRate : 0;
    const ssdPaid = Number(fp.ssdPaidAnnualEur || 0);
    const actExpenses = Number(fp.activityExpensesEur || 0);
    // Automatic deduction is max(4104, SSD paid) + justified activity expenses in e-Fatura
    const justifiedTotal = isIndependent ? Math.max(autoDed, ssdPaid) + actExpenses : 0;
    const anexoBMissingJustification = isIndependent ? Math.max(0, required15Pct - justifiedTotal) : 0;
    // Estimated IRS tax impact if those expenses aren't justified (~28% marginal rate estimate)
    const anexoBEstimatedTaxRisk = Number((anexoBMissingJustification * 0.28).toFixed(2));

    return {
      grossIncome,
      categories,
      totalCurrentDed: Number(totalCurrentDed.toFixed(2)),
      actionableMissing: Number(actionableMissing.toFixed(2)),
      isIndependent,
      art53Limit,
      art53Ratio,
      required15Pct: Number(required15Pct.toFixed(2)),
      justifiedTotal: Number(justifiedTotal.toFixed(2)),
      anexoBMissingJustification: Number(anexoBMissingJustification.toFixed(2)),
      anexoBEstimatedTaxRisk
    };
  }

  // ==================== RENDER TAB INSIDE CLIENT DETAIL ====================
  function renderTab(client) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const T = window.OrganizaPT.Tooltips;

    const fp = client.fiscalProfile || Data.createDefaultFiscalProfile();
    const ef = fp.efatura || {};
    const extras = fp.extras || {};
    const diag = computeDiagnostics(client);
    const aiCfg = Store.getAiConfig();
    const hasApiKey = Boolean(aiCfg.apiKey);
    const plan = client.lastAiPlan || null;

    return `
      <div class="space-y-5">
        <!-- Top Bar: AI Status & Settings -->
        <div class="bg-gradient-to-r from-indigo-900 via-slate-900 to-teal-900 rounded-2xl p-5 text-white shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
              hasApiKey ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30' : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
            } mb-2">
              <span class="w-2 h-2 rounded-full ${hasApiKey ? 'bg-emerald-400' : 'bg-amber-400'}"></span>
              ${hasApiKey ? `Gemini API Conectada (${T.escapeHtml(aiCfg.model)})` : 'Modo Simulador Local (Configure sua Gemini API Key para IA nativa)'}
            </div>
            <h4 class="text-lg font-bold tracking-tight flex items-center gap-2">
              <span>🤖</span> Copiloto de ${T.term('Elisão Fiscal')} — Otimização de ${T.term('IRS')}
            </h4>
            <p class="text-xs text-slate-200/90 mt-1 max-w-2xl">
              Analisa automaticamente o perfil fiscal, os gastos acumulados no ${T.term('e-Fatura')}, ${T.term('PPR')} e regras do ${T.term('Anexo B')} para identificar oportunidades 100% legais de redução de imposto.
            </p>
          </div>
          <div class="flex flex-wrap gap-2 shrink-0">
            <button type="button" onclick="OrganizaPT.Views.AiAdvisor.openSettingsModal()" class="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors">
              ⚙️ API Key &amp; Tetos IRS
            </button>
            <button type="button" onclick="OrganizaPT.Views.AiAdvisor.generatePlan('${client.id}')" ${isLoading ? 'disabled' : ''} class="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs sm:text-sm shadow-sm transition-colors flex items-center gap-1.5">
              ${isLoading ? '⏳ Analisando com IA...' : '✨ Gerar Plano de Ação de Elisão Fiscal'}
            </button>
          </div>
        </div>

        ${
          lastError
            ? `<div class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start justify-between gap-3">
                <div><strong>Aviso da API:</strong> ${T.escapeHtml(lastError)}</div>
                <button type="button" onclick="OrganizaPT.Views.AiAdvisor.clearError()" class="text-rose-600 font-bold">✕</button>
              </div>`
            : ''
        }

        <!-- Grid: Structured Input Form (left) + Real-time IRS Caps Diagnostic (right) -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <!-- Left: Structured Fiscal Data Form -->
          <form id="fiscal-profile-form" onsubmit="OrganizaPT.Views.AiAdvisor.saveFiscalForm(event, '${client.id}')" class="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h5 class="text-sm font-bold text-slate-900">📥 Dados Estruturados do Cliente (Base da IA)</h5>
                <p class="text-[11px] text-slate-500">Preencha os totais já visíveis no ${T.term('e-Fatura')} e clique em Salvar.</p>
              </div>
              <button type="submit" class="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0">
                Salvar Dados
              </button>
            </div>

            <!-- Gross Income -->
            <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <label class="block text-xs font-semibold text-slate-700 mb-1">
                Rendimento Bruto Anual Estimado (€) — Perfil: <span class="text-teal-700">${T.escapeHtml((Data.CLIENT_TYPES[client.type] || Data.CLIENT_TYPES.particular).shortLabel)}</span>
              </label>
              <input name="grossAnnualIncomeEur" type="number" step="50" min="0" value="${diag.grossIncome}" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500" />
            </div>

            <!-- e-Fatura Categories -->
            <div>
              <div class="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">Despesas Acumuladas no e-Fatura (€ gastos)</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label class="block font-medium text-slate-600 mb-1">Despesas Gerais Familiares</label>
                  <input name="ef_despesasGerais" type="number" step="10" min="0" value="${ef.despesasGerais || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
                <div>
                  <label class="block font-medium text-slate-600 mb-1">Saúde</label>
                  <input name="ef_saude" type="number" step="10" min="0" value="${ef.saude || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
                <div>
                  <label class="block font-medium text-slate-600 mb-1">Educação</label>
                  <input name="ef_educacao" type="number" step="10" min="0" value="${ef.educacao || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
                <div>
                  <label class="block font-medium text-slate-600 mb-1">Habitação / Renda</label>
                  <input name="ef_habitacao" type="number" step="10" min="0" value="${ef.habitacao || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
                <div>
                  <label class="block font-medium text-slate-600 mb-1">Lares</label>
                  <input name="ef_lares" type="number" step="10" min="0" value="${ef.lares || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
                <div>
                  <label class="block font-medium text-slate-600 mb-1">Restauração / Oficina / Cabeleireiro / Passes</label>
                  <input name="ef_ivaExigencia" type="number" step="10" min="0" value="${ef.ivaExigencia || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
                <div class="sm:col-span-2">
                  <label class="block font-medium text-slate-600 mb-1">Ginásios / Atividades Desportivas (100% do IVA dedutível)</label>
                  <input name="ef_ginasios" type="number" step="10" min="0" value="${ef.ginasios || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
              </div>
            </div>

            <!-- Extras: PPR & Donativos -->
            <div>
              <div class="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">Contribuições Extras Declaradas (€)</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label class="block font-medium text-slate-600 mb-1">${T.term('PPR')} (Aplicado no ano)</label>
                  <input name="ex_ppr" type="number" step="50" min="0" value="${extras.ppr || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
                <div>
                  <label class="block font-medium text-slate-600 mb-1">Donativos (Mecenato)</label>
                  <input name="ex_donativos" type="number" step="10" min="0" value="${extras.donativos || 0}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
                </div>
              </div>
            </div>

            ${
              diag.isIndependent
                ? `
              <div class="p-3.5 rounded-xl bg-violet-50/70 border border-violet-200 space-y-2.5">
                <div class="text-xs font-bold text-violet-900">💼 Independente (${T.term('Anexo B')}) — Comprovação de 15% de Despesas</div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label class="block font-medium text-violet-800 mb-1">Despesas da Atividade no e-Fatura (€)</label>
                    <input name="activityExpensesEur" type="number" step="10" min="0" value="${fp.activityExpensesEur || 0}" class="w-full px-3 py-1.5 rounded-lg border border-violet-300 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500" />
                  </div>
                  <div>
                    <label class="block font-medium text-violet-800 mb-1">${T.term('SSD')} Paga no Ano (€)</label>
                    <input name="ssdPaidAnnualEur" type="number" step="10" min="0" value="${fp.ssdPaidAnnualEur || 0}" class="w-full px-3 py-1.5 rounded-lg border border-violet-300 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500" />
                  </div>
                </div>
              </div>
            `
                : ''
            }
          </form>

          <!-- Right: Live IRS Deduction Caps Diagnostic -->
          <div class="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4">
            <div>
              <div class="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h5 class="text-sm font-bold text-slate-900">📊 Diagnóstico de Tetos (${T.term('Dedução à Coleta')})</h5>
                  <p class="text-[11px] text-slate-500">Cálculo automático do potencial ainda não aproveitado no IRS</p>
                </div>
                <button type="button" onclick="OrganizaPT.Views.AiAdvisor.openSettingsModal()" class="text-[11px] font-semibold text-teal-700 hover:underline">
                  Editar Tetos
                </button>
              </div>

              <!-- Highlight Metrics -->
              <div class="grid grid-cols-2 gap-3 mb-4">
                <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div class="text-[11px] font-semibold text-emerald-700">Dedução Já Garantida</div>
                  <div class="text-xl font-extrabold text-emerald-800 mt-0.5">${Store.formatEur(diag.totalCurrentDed)}</div>
                </div>
                <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div class="text-[11px] font-semibold text-amber-800">Dinheiro Deixado na Mesa*</div>
                  <div class="text-xl font-extrabold text-amber-700 mt-0.5">+ ${Store.formatEur(diag.actionableMissing)}</div>
                </div>
              </div>

              <!-- Category Progress Bars -->
              <div class="space-y-2.5">
                ${diag.categories
                  .map(
                    (cat) => `
                  <div>
                    <div class="flex items-center justify-between text-xs mb-1">
                      <span class="font-medium text-slate-700 truncate pr-2">${T.escapeHtml(cat.label)}</span>
                      <span class="whitespace-nowrap font-semibold ${cat.pct >= 100 ? 'text-emerald-700' : 'text-slate-600'}">
                        ${Store.formatEur(cat.currentDed)} / ${Store.formatEur(cat.maxDed)}
                        ${cat.missingDed > 0 ? `<span class="text-amber-700 text-[11px]">(falta ${Store.formatEur(cat.missingDed)})</span>` : '<span class="text-emerald-600 text-[11px]">✓ Teto</span>'}
                      </span>
                    </div>
                    <div class="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div class="${cat.pct >= 100 ? 'bg-emerald-500' : cat.pct >= 50 ? 'bg-teal-500' : 'bg-amber-400'} h-2 rounded-full transition-all" style="width: ${cat.pct}%"></div>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>

              ${
                diag.isIndependent
                  ? `
                <div class="mt-4 pt-4 border-t border-slate-100 space-y-2">
                  ${
                    client.type === 'independente_isento' && diag.art53Ratio >= 0.8
                      ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                          🚨 <strong>Alerta ${T.term('Art. 53')}:</strong> Faturamento em <strong>${Math.round(diag.art53Ratio * 100)}%</strong> do limite (${Store.formatEur(diag.grossIncome)} / ${Store.formatEur(diag.art53Limit)}).
                        </div>`
                      : ''
                  }
                  <div class="p-3 rounded-xl ${
                    diag.anexoBMissingJustification > 0 ? 'bg-amber-50 border border-amber-200 text-amber-900' : 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                  } text-xs">
                    <strong>Regra dos 15% do Anexo B (Regime Simplificado):</strong><br/>
                    Necessário justificar: <strong>${Store.formatEur(diag.required15Pct)}</strong> · Já coberto (dedução fixa/SSD + atividade): <strong>${Store.formatEur(diag.justifiedTotal)}</strong>.
                    ${
                      diag.anexoBMissingJustification > 0
                        ? `<div class="mt-1 font-bold text-rose-700">⚠️ Faltam ${Store.formatEur(diag.anexoBMissingJustification)} em despesas da atividade no e-Fatura (risco estimado de ~${Store.formatEur(diag.anexoBEstimatedTaxRisk)} de IRS extra!).</div>`
                        : `<div class="mt-1 font-semibold text-emerald-700">✓ Despesas obrigatórias de 15% totalmente justificadas!</div>`
                    }
                  </div>
                </div>
              `
                  : ''
              }
            </div>

            <div class="text-[11px] text-slate-400 pt-2 border-t border-slate-100">
              * Soma do teto restante nas categorias acionáveis (Despesas Gerais, Saúde, Habitação, Benefício IVA/Ginásios e PPR).
            </div>
          </div>
        </div>

        <!-- AI Action Plan Output Section -->
        <section class="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 class="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>🎯</span> Plano de Ação de Elisão Fiscal (Priorizado por Impacto em €)
              </h4>
              ${
                plan
                  ? `<p class="text-xs text-slate-500 mt-0.5">
                      Gerado em ${Store.formatDateBR(plan.generatedAt)} via <strong>${T.escapeHtml(plan.sourceLabel)}</strong> · Economia potencial total estimada: <strong class="text-emerald-700">${Store.formatEur(plan.totalImpactEur)}</strong>
                    </p>`
                  : `<p class="text-xs text-slate-500 mt-0.5">Clique em "Gerar Plano de Ação de Elisão Fiscal" para receber 3 a 5 recomendações personalizadas.</p>`
              }
            </div>
            <div class="flex flex-wrap gap-2">
              ${
                plan
                  ? `<button type="button" onclick="OrganizaPT.Views.AiAdvisor.copyWhatsAppSummary('${client.id}')" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5">
                      <span>💬</span> Gerar Resumo para Enviar no WhatsApp
                    </button>`
                  : ''
              }
              <button type="button" onclick="OrganizaPT.Views.AiAdvisor.generatePlan('${client.id}')" ${isLoading ? 'disabled' : ''} class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition-colors">
                ${isLoading ? '⏳ Gerando...' : plan ? '↻ Atualizar Análise' : '✨ Gerar Plano de Ação'}
              </button>
            </div>
          </div>

          ${
            !plan
              ? `<div class="py-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-2">
                  <div class="text-3xl">🤖</div>
                  <p class="text-sm font-semibold text-slate-700">Nenhum plano de elisão gerado ainda para ${T.escapeHtml(client.name)}.</p>
                  <p class="text-xs text-slate-500 max-w-md mx-auto">Confira os valores do e-Fatura acima e clique no botão <strong>"Gerar Plano de Ação de Elisão Fiscal"</strong>.</p>
                </div>`
              : `
                ${
                  plan.summary
                    ? `<div class="p-4 rounded-xl bg-teal-50/70 border border-teal-200 text-xs sm:text-sm text-teal-950 leading-relaxed">
                        <strong>Resumo Executivo:</strong> ${T.escapeHtml(plan.summary)}
                      </div>`
                    : ''
                }

                <div class="space-y-3">
                  ${plan.recommendations
                    .map(
                      (rec, i) => `
                    <div class="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white transition-colors">
                      <div class="flex flex-wrap items-start justify-between gap-2 mb-2.5">
                        <div class="flex items-center gap-2">
                          <span class="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">${i + 1}</span>
                          <span class="text-sm font-bold text-slate-900">Onde mexer: ${T.escapeHtml(rec.budgetArea)}</span>
                        </div>
                        <span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold">
                          Impacto est.: +${Store.formatEur(rec.estimatedImpactEur)}
                        </span>
                      </div>

                      <div class="space-y-2 text-xs sm:text-sm">
                        <div class="text-slate-800">
                          <strong class="text-teal-800">Ação sugerida:</strong> ${T.escapeHtml(rec.action)}
                        </div>
                        <div class="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 leading-relaxed">
                          <strong class="text-slate-800">⚖️ Fundamento legal simplificado (100% legal):</strong> ${T.escapeHtml(rec.legalBasis)}
                        </div>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              `
          }

          <!-- Mandatory Legal Guardrail Footer -->
          <div class="pt-3 border-t border-slate-200">
            <div class="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] sm:text-xs text-slate-600 flex items-start gap-2.5">
              <span class="text-amber-600 text-sm shrink-0">⚖️</span>
              <span><strong>Aviso de Conformidade:</strong> ${GUARDRAIL_TEXT}</span>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  // ==================== SAVE FISCAL FORM ====================
  function saveFiscalForm(e, clientId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const num = (k) => Number(parseFloat(fd.get(k) || 0).toFixed(2));

    const fiscalProfile = {
      grossAnnualIncomeEur: num('grossAnnualIncomeEur'),
      efatura: {
        despesasGerais: num('ef_despesasGerais'),
        saude: num('ef_saude'),
        educacao: num('ef_educacao'),
        habitacao: num('ef_habitacao'),
        lares: num('ef_lares'),
        ivaExigencia: num('ef_ivaExigencia'),
        ginasios: num('ef_ginasios')
      },
      extras: {
        ppr: num('ex_ppr'),
        donativos: num('ex_donativos')
      },
      activityExpensesEur: num('activityExpensesEur'),
      ssdPaidAnnualEur: num('ssdPaidAnnualEur')
    };

    window.OrganizaPT.Store.updateClientFiscalProfile(clientId, fiscalProfile);
    window.OrganizaPT.App.toast('Dados fiscais atualizados e diagnóstico recalculado!');
    window.OrganizaPT.App.refreshCurrentView();
  }

  // ==================== GENERATE PLAN (GEMINI API OR LOCAL ENGINE) ====================
  async function generatePlan(clientId) {
    const Store = window.OrganizaPT.Store;
    const client = Store.getClientById(clientId);
    if (!client) return;

    // Auto-save form if currently visible in DOM
    const formEl = document.getElementById('fiscal-profile-form');
    if (formEl) {
      const fd = new FormData(formEl);
      const num = (k) => Number(parseFloat(fd.get(k) || 0).toFixed(2));
      Store.updateClientFiscalProfile(clientId, {
        grossAnnualIncomeEur: num('grossAnnualIncomeEur'),
        efatura: {
          despesasGerais: num('ef_despesasGerais'),
          saude: num('ef_saude'),
          educacao: num('ef_educacao'),
          habitacao: num('ef_habitacao'),
          lares: num('ef_lares'),
          ivaExigencia: num('ef_ivaExigencia'),
          ginasios: num('ef_ginasios')
        },
        extras: {
          ppr: num('ex_ppr'),
          donativos: num('ex_donativos')
        },
        activityExpensesEur: num('activityExpensesEur'),
        ssdPaidAnnualEur: num('ssdPaidAnnualEur')
      });
    }

    const updatedClient = Store.getClientById(clientId);
    const diag = computeDiagnostics(updatedClient);
    const aiCfg = Store.getAiConfig();

    isLoading = true;
    lastError = '';
    window.OrganizaPT.App.refreshCurrentView();

    try {
      let plan;
      if (aiCfg.apiKey) {
        plan = await callGeminiAPI(updatedClient, diag, aiCfg);
      } else {
        // Brief visual pause for smooth UX
        await new Promise((r) => setTimeout(r, 350));
        plan = buildLocalSmartPlan(updatedClient, diag);
      }

      Store.saveClientAiPlan(clientId, plan);
      window.OrganizaPT.App.toast(
        aiCfg.apiKey
          ? 'Plano de Elisão Fiscal gerado pela Gemini AI!'
          : 'Plano gerado pelo Simulador Local (configure a API Key para usar Gemini AI).'
      );
    } catch (err) {
      console.error('Erro na chamada Gemini API:', err);
      lastError = `${err.message || 'Falha na conexão com a Gemini API.'} — Aplicado o Simulador Local como alternativa imediata.`;
      const fallbackPlan = buildLocalSmartPlan(updatedClient, diag);
      Store.saveClientAiPlan(clientId, fallbackPlan);
    } finally {
      isLoading = false;
      window.OrganizaPT.App.refreshCurrentView();
    }
  }

  async function callGeminiAPI(client, diag, aiCfg) {
    const Data = window.OrganizaPT.Data;
    const typeLabel = (Data.CLIENT_TYPES[client.type] || Data.CLIENT_TYPES.particular).label;

    const systemInstruction = `Você é um Copiloto especialista em Elisão Fiscal (100% legal) em Portugal para apoiar um assistente financeiro brasileiro que atende residentes em Portugal.
Regras obrigatórias:
- Fale em português claro e acessível, mantendo os nomes oficiais de Portugal (e-Fatura, IRS, PPR, Anexo B, Art. 53.º do CIVA, Dedução à Coleta).
- Nunca sugira evasão fiscal ou nada ilegal. Apenas elisão fiscal prevista na lei portuguesa.
- Retorne EXCLUSIVAMENTE um JSON válido (sem markdown, sem crases) no formato:
{
  "summary": "Resumo executivo em 2 frases diretas sobre a situação fiscal do cliente.",
  "recommendations": [
    {
      "budgetArea": "Onde mexer no orçamento (ex.: Saúde, PPR, Benefício IVA, Despesas da Atividade Anexo B)",
      "action": "Ação prática e específica com prazo (ex.: até 31/12 ou 25/02)",
      "estimatedImpactEur": 250,
      "legalBasis": "Fundamento legal simplificado deixando claro que é 100% legal (elisão fiscal)."
    }
  ]
}
Gere entre 3 e 5 recomendações, ordenadas do MAIOR para o MENOR estimatedImpactEur.`;

    const userPayload = {
      cliente: {
        nome: client.name,
        tipo: typeLabel,
        rendimentoBrutoAnualEur: diag.grossIncome
      },
      diagnosticoTetosIRS: diag.categories.map((c) => ({
        categoria: c.label,
        gastoAtualEur: c.spent,
        deducaoAtualEur: c.currentDed,
        tetoMaximoDeducaoEur: c.maxDed,
        faltaParaTetoEur: c.missingDed
      })),
      independenteAnexoB: diag.isIndependent
        ? {
            limiteArt53Eur: diag.art53Limit,
            percentualUsadoArt53: Math.round(diag.art53Ratio * 100),
            despesas15PctObrigatoriasEur: diag.required15Pct,
            jaJustificadoEur: diag.justifiedTotal,
            faltaJustificarNoEFaturaEur: diag.anexoBMissingJustification,
            riscoIrsExtraEstimadoEur: diag.anexoBEstimatedTaxRisk
          }
        : null
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      aiCfg.model || 'gemini-2.5-flash'
    )}:generateContent?key=${encodeURIComponent(aiCfg.apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Analise os dados fiscais estruturados deste cliente em Portugal e retorne o JSON com 3 a 5 recomendações priorizadas por impacto em Euros:\n${JSON.stringify(
                  userPayload,
                  null,
                  2
                )}`
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`HTTP ${res.status} da Gemini API: ${errBody.slice(0, 180)}`);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    if (!parsed || !Array.isArray(parsed.recommendations) || parsed.recommendations.length === 0) {
      throw new Error('Resposta da IA veio fora do formato esperado.');
    }

    const recs = parsed.recommendations
      .slice(0, 5)
      .map((r) => ({
        budgetArea: String(r.budgetArea || 'Otimização Fiscal'),
        action: String(r.action || ''),
        estimatedImpactEur: Number(parseFloat(r.estimatedImpactEur || 0).toFixed(2)),
        legalBasis: String(r.legalBasis || '')
      }))
      .sort((a, b) => b.estimatedImpactEur - a.estimatedImpactEur);

    return {
      generatedAt: new Date().toISOString().slice(0, 10),
      sourceLabel: `Gemini API (${aiCfg.model})`,
      summary: String(parsed.summary || ''),
      recommendations: recs,
      totalImpactEur: Number(recs.reduce((s, r) => s + r.estimatedImpactEur, 0).toFixed(2)),
      guardrail: GUARDRAIL_TEXT
    };
  }

  // Deterministic Local Smart Simulator (works immediately even without an API Key)
  function buildLocalSmartPlan(client, diag) {
    const Store = window.OrganizaPT.Store;
    const recs = [];
    const byKey = Object.fromEntries(diag.categories.map((c) => [c.key, c]));

    // 1. Independent Anexo B 15% expenses justification gap
    if (diag.isIndependent && diag.anexoBMissingJustification > 0) {
      recs.push({
        budgetArea: 'Despesas da Atividade Profissional (Anexo B)',
        action: `Classificar e comprovar mais ${Store.formatEur(diag.anexoBMissingJustification)} em despesas ligadas à atividade (equipamentos, software, internet, coworking, formação) no e-Fatura até 31/12 e validar até 25/02.`,
        estimatedImpactEur: Math.max(50, diag.anexoBEstimatedTaxRisk),
        legalBasis:
          'Art. 31.º do Código do IRS (Regime Simplificado): 15% do rendimento bruto dependem da comprovação de despesas da atividade ou deduções fixas; justificar corretamente evita pagar IRS sobre parcela que seria isenta (100% legal).'
      });
    }

    // 2. Art. 53 threshold alert for Independente Isento
    if (client.type === 'independente_isento' && diag.art53Ratio >= 0.8) {
      recs.push({
        budgetArea: 'Faturamento & Enquadramento de IVA (Art. 53.º)',
        action: `Monitorar emissões de Recibos Verdes até 31/12 (já em ${Math.round(diag.art53Ratio * 100)}% do teto de ${Store.formatEur(diag.art53Limit)}). Planejar cronograma de faturamento e preparar eventual transição organizada para IVA sem surpresas.`,
        estimatedImpactEur: Number((diag.grossIncome * 0.05).toFixed(2)),
        legalBasis:
          'Art. 53.º do CIVA: planejar legalmente o enquadramento de isenção de IVA evita perda inesperada de margem, multas por atraso na Declaração de Alterações e problemas de fluxo de caixa.'
      });
    }

    // 3. PPR opportunity
    if (byKey.ppr && byKey.ppr.missingDed >= 50) {
      recs.push({
        budgetArea: 'PPR (Plano de Poupança Reforma)',
        action: `Avaliar aporte de até ${Store.formatEur(byKey.ppr.extraSpendNeeded)} em um PPR até 31/12 para capturar o benefício fiscal restante de ${Store.formatEur(byKey.ppr.missingDed)} direto no IRS.`,
        estimatedImpactEur: byKey.ppr.missingDed,
        legalBasis:
          'Art. 21.º do Estatuto dos Benefícios Fiscais (EBF): aplicações em PPR dão direito a dedução à coleta de 20% do valor investido (respeitando o teto por faixa etária) — mecanismo clássico e 100% legal de elisão fiscal.'
      });
    }

    // 4. Benefício IVA (Restauração, Oficina, Cabeleireiro, Passes, Ginásios)
    if (byKey.ivaExigencia && byKey.ivaExigencia.missingDed >= 30) {
      recs.push({
        budgetArea: 'Benefício do IVA (Restauração, Oficina, Passes e Ginásios)',
        action: `Pedir sempre o NIF (${client.nif}) em faturas de restaurantes, oficinas mecânicas, cabeleireiros, passes de transportes e mensalidades de ginásio até 31/12 para recuperar até ${Store.formatEur(byKey.ivaExigencia.missingDed)} adicionais.`,
        estimatedImpactEur: byKey.ivaExigencia.missingDed,
        legalBasis:
          'Art. 78.º-F do Código do IRS: o Estado devolve parte do IVA suportado (15% em restauração/oficinas/cabeleireiros e 100% do IVA em passes mensais e ginásios) até o teto anual de €250 mediante exigência de fatura com NIF.'
      });
    }

    // 5. Despesas Gerais Familiares
    if (byKey.despesasGerais && byKey.despesasGerais.missingDed >= 20) {
      recs.push({
        budgetArea: 'Despesas Gerais Familiares (e-Fatura)',
        action: `Pedir NIF nas compras cotidianas (supermercado, luz, água, telecomunicações) para completar mais ${Store.formatEur(byKey.despesasGerais.extraSpendNeeded)} em faturas e garantir os ${Store.formatEur(byKey.despesasGerais.missingDed)} restantes do teto.`,
        estimatedImpactEur: byKey.despesasGerais.missingDed,
        legalBasis:
          'Art. 78.º-B do Código do IRS: dedução automática de 35% das despesas gerais familiares com NIF até €250 por sujeito passivo — é a dedução mais fácil de atingir sem alterar o orçamento.'
      });
    }

    // 6. Saúde
    if (byKey.saude && byKey.saude.missingDed >= 80) {
      const realisticHealthGain = Number(Math.min(byKey.saude.missingDed, 180).toFixed(2));
      recs.push({
        budgetArea: 'Saúde (Consultas, Farmácia e Seguros de Saúde)',
        action: `Conferir no e-Fatura se todas as consultas, exames, seguros de saúde e receitas médicas (com IVA 23%) estão corretamente classificados em "Saúde" — há espaço de até ${Store.formatEur(byKey.saude.missingDed)} até o teto.`,
        estimatedImpactEur: realisticHealthGain,
        legalBasis:
          'Art. 78.º-C do Código do IRS: dedução de 15% das despesas de saúde isentas ou com IVA a 6% (ou 23% com receita médica associada no e-Fatura) até o limite de €1.000.'
      });
    }

    // Sort by estimatedImpactEur descending and keep top 5 (at least 3)
    const topRecs = recs.sort((a, b) => b.estimatedImpactEur - a.estimatedImpactEur).slice(0, 5);
    if (topRecs.length < 3) {
      topRecs.push({
        budgetArea: 'Validação Completa no e-Fatura',
        action: 'Revisar todas as faturas pendentes no portal faturas.portaldasfinancas.gov.pt antes de 25/02 para garantir que nenhuma dedução fique sem setor.',
        estimatedImpactEur: 75,
        legalBasis:
          'Art. 78.º do Código do IRS: faturas não validadas a tempo podem perder o enquadramento de deduções específicas (Saúde, Educação, Habitação).'
      });
    }

    const totalImpactEur = Number(topRecs.reduce((s, r) => s + r.estimatedImpactEur, 0).toFixed(2));

    return {
      generatedAt: new Date().toISOString().slice(0, 10),
      sourceLabel: 'Simulador Inteligente Local (Regras CIRS/CIVA)',
      summary: `Identificamos ${topRecs.length} ações práticas de elisão fiscal para ${client.name} com potencial estimado de ${Store.formatEur(totalImpactEur)} em otimização de IRS/organização tributária.`,
      recommendations: topRecs,
      totalImpactEur,
      guardrail: GUARDRAIL_TEXT
    };
  }

  // ==================== WHATSAPP CONSULTATIVE SUMMARY ====================
  function copyWhatsAppSummary(clientId) {
    const Store = window.OrganizaPT.Store;
    const client = Store.getClientById(clientId);
    if (!client || !client.lastAiPlan) return;

    const plan = client.lastAiPlan;
    const firstName = client.name.split(' ')[0];

    const lines = [
      `Olá, ${firstName}! Tudo bem? 😊`,
      ``,
      `Fiz uma análise preventiva de *Otimização Fiscal (Elisão Fiscal — 100% dentro da lei)* com base nos seus dados atuais do e-Fatura e IRS em Portugal. Veja as principais oportunidades que encontrei para você não deixar dinheiro na mesa:`,
      ``
    ];

    plan.recommendations.forEach((rec, idx) => {
      lines.push(`*${idx + 1}. ${rec.budgetArea}* (Impacto est.: +${Store.formatEur(rec.estimatedImpactEur)})`);
      lines.push(`👉 ${rec.action}`);
      lines.push(`⚖️ _${rec.legalBasis}_`);
      lines.push(``);
    });

    lines.push(`💰 *Potencial total estimado:* ${Store.formatEur(plan.totalImpactEur)}`);
    lines.push(``);
    lines.push(`Se quiser, podemos alinhar esses pontos ainda esta semana para deixar tudo redondo no Portal das Finanças!`);
    lines.push(``);
    lines.push(`_${GUARDRAIL_TEXT}_`);

    const text = lines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        window.OrganizaPT.App.toast('Resumo consultivo copiado para o WhatsApp!');
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      window.OrganizaPT.App.toast('Resumo consultivo copiado!');
    }
  }

  // ==================== SETTINGS MODAL (GEMINI API KEY & IRS CAPS) ====================
  function openSettingsModal() {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;
    const aiCfg = Store.getAiConfig();
    const caps = Store.getIrsCaps();

    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">⚙️ Configurações de IA &amp; Tetos do IRS (Portugal)</h3>
          <p class="text-xs text-slate-500">Configure sua Gemini API Key com segurança e ajuste os tetos anuais de dedução</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>

      <form id="ai-settings-form" class="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm">
        <!-- Gemini API Key Section -->
        <div class="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-bold text-indigo-950 uppercase tracking-wide">🤖 Integração Gemini API</div>
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" class="text-[11px] font-semibold text-indigo-700 hover:underline">Obter API Key grátis no Google AI Studio ↗</a>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Gemini API Key</label>
            <div class="flex gap-2">
              <input id="ai-api-key-input" name="apiKey" type="password" autocomplete="off" value="${T.escapeHtml(aiCfg.apiKey)}" placeholder="AIzaSy..." class="flex-1 px-3 py-2 rounded-xl border border-indigo-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500" />
              <button type="button" onclick="const el=document.getElementById('ai-api-key-input'); el.type = el.type==='password' ? 'text' : 'password';" class="px-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs font-semibold text-slate-700 hover:bg-indigo-50">
                👁
              </button>
            </div>
            <p class="text-[11px] text-slate-600 mt-1">
              🔒 Sua chave fica salva <strong>apenas neste navegador</strong> e nunca é incluída nos backups JSON.
            </p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Modelo Gemini</label>
              <select name="model" class="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option value="gemini-2.5-flash" ${aiCfg.model === 'gemini-2.5-flash' ? 'selected' : ''}>gemini-2.5-flash (Recomendado)</option>
                <option value="gemini-2.0-flash" ${aiCfg.model === 'gemini-2.0-flash' ? 'selected' : ''}>gemini-2.0-flash</option>
                <option value="gemini-2.5-pro" ${aiCfg.model === 'gemini-2.5-pro' ? 'selected' : ''}>gemini-2.5-pro (Análise profunda)</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Persistência da Chave</label>
              <select name="storage" class="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option value="session" ${aiCfg.storage === 'session' ? 'selected' : ''}>Apenas esta sessão (Mais seguro)</option>
                <option value="local" ${aiCfg.storage === 'local' ? 'selected' : ''}>Lembrar neste navegador</option>
              </select>
            </div>
          </div>

          ${
            aiCfg.apiKey
              ? `<button type="button" onclick="OrganizaPT.Views.AiAdvisor.clearApiKey()" class="text-xs font-semibold text-rose-700 hover:underline">🗑 Remover API Key salva</button>`
              : ''
          }
        </div>

        <!-- Editable Portugal IRS Caps -->
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-bold text-slate-800 uppercase tracking-wide">🇵🇹 Tetos Máximos de Dedução à Coleta do IRS (€)</div>
            <button type="button" onclick="OrganizaPT.Views.AiAdvisor.resetCaps()" class="text-xs font-semibold text-teal-700 hover:underline">↺ Restaurar Padrão PT</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label class="block font-medium text-slate-600 mb-1">Despesas Gerais Familiares (€)</label>
              <input name="cap_despesasGerais" type="number" step="1" min="0" value="${caps.despesasGerais.maxDeduction}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Saúde (€)</label>
              <input name="cap_saude" type="number" step="10" min="0" value="${caps.saude.maxDeduction}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Educação (€)</label>
              <input name="cap_educacao" type="number" step="10" min="0" value="${caps.educacao.maxDeduction}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Habitação / Renda (€)</label>
              <input name="cap_habitacao" type="number" step="10" min="0" value="${caps.habitacao.maxDeduction}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Lares (€)</label>
              <input name="cap_lares" type="number" step="0.25" min="0" value="${caps.lares.maxDeduction}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Benefício IVA / Ginásios / Passes (€)</label>
              <input name="cap_ivaExigencia" type="number" step="5" min="0" value="${caps.ivaExigencia.maxDeduction}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">PPR — Teto Dedução (€)</label>
              <input name="cap_ppr" type="number" step="10" min="0" value="${caps.ppr.maxDeduction}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Limite Isenção Art. 53.º CIVA (€)</label>
              <input name="cap_art53Limit" type="number" step="100" min="0" value="${caps.art53Limit}" class="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
            </div>
          </div>
        </div>

        <div class="pt-3 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onclick="OrganizaPT.App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm">Cancelar</button>
          <button type="submit" class="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm shadow-xs">Salvar Configurações</button>
        </div>
      </form>
    `;

    window.OrganizaPT.App.openModal(html);

    document.getElementById('ai-settings-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);

      Store.saveAiConfig({
        apiKey: fd.get('apiKey'),
        model: fd.get('model'),
        storage: fd.get('storage')
      });

      const cur = Store.getIrsCaps();
      Store.updateIrsCaps({
        despesasGerais: { ...cur.despesasGerais, maxDeduction: Number(fd.get('cap_despesasGerais')) || 250 },
        saude: { ...cur.saude, maxDeduction: Number(fd.get('cap_saude')) || 1000 },
        educacao: { ...cur.educacao, maxDeduction: Number(fd.get('cap_educacao')) || 800 },
        habitacao: { ...cur.habitacao, maxDeduction: Number(fd.get('cap_habitacao')) || 700 },
        lares: { ...cur.lares, maxDeduction: Number(fd.get('cap_lares')) || 403.75 },
        ivaExigencia: { ...cur.ivaExigencia, maxDeduction: Number(fd.get('cap_ivaExigencia')) || 250 },
        ppr: { ...cur.ppr, maxDeduction: Number(fd.get('cap_ppr')) || 400 },
        art53Limit: Number(fd.get('cap_art53Limit')) || 15000
      });

      window.OrganizaPT.App.closeModal();
      window.OrganizaPT.App.toast('Configurações de IA e Tetos do IRS salvas!');
      window.OrganizaPT.App.refreshCurrentView();
    });
  }

  function clearApiKey() {
    window.OrganizaPT.Store.clearAiApiKey();
    window.OrganizaPT.App.closeModal();
    window.OrganizaPT.App.toast('API Key removida.');
    window.OrganizaPT.App.refreshCurrentView();
  }

  function resetCaps() {
    window.OrganizaPT.Store.resetIrsCaps();
    window.OrganizaPT.App.toast('Tetos do IRS restaurados para os valores padrão de Portugal.');
    openSettingsModal();
  }

  function clearError() {
    lastError = '';
    window.OrganizaPT.App.refreshCurrentView();
  }

  return {
    renderTab,
    saveFiscalForm,
    generatePlan,
    copyWhatsAppSummary,
    openSettingsModal,
    clearApiKey,
    resetCaps,
    clearError
  };
})();

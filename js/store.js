window.OrganizaPT = window.OrganizaPT || {};

window.OrganizaPT.Store = (() => {
  const STORAGE_KEY = 'organizapt_db_v1';
  const AI_KEY_STORAGE = 'organizapt_ai_key_v1';
  const AI_META_STORAGE = 'organizapt_ai_meta_v1';
  const listeners = new Set();

  function createInitialState() {
    const { DEFAULT_CLIENTS, DEFAULT_SERVICES, DEFAULT_IRS_CAPS, buildDefaultPayments } = window.OrganizaPT.Data;
    return {
      version: 1,
      settings: {
        eurToBrl: 6.20,
        assistantName: 'Assistente Financeiro PT',
        irsCaps: JSON.parse(JSON.stringify(DEFAULT_IRS_CAPS))
      },
      services: JSON.parse(JSON.stringify(DEFAULT_SERVICES)),
      clients: JSON.parse(JSON.stringify(DEFAULT_CLIENTS)),
      payments: buildDefaultPayments()
    };
  }

  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.clients) || !Array.isArray(parsed.services)) {
        return createInitialState();
      }
      // Backfill irsCaps & client fiscalProfile for smooth upgrades
      const { DEFAULT_IRS_CAPS, createDefaultFiscalProfile } = window.OrganizaPT.Data;
      parsed.settings = parsed.settings || { eurToBrl: 6.20 };
      if (!parsed.settings.irsCaps) {
        parsed.settings.irsCaps = JSON.parse(JSON.stringify(DEFAULT_IRS_CAPS));
      }
      parsed.clients.forEach((c) => {
        if (!c.fiscalProfile) {
          c.fiscalProfile = createDefaultFiscalProfile({
            grossAnnualIncomeEur: Number(c.annualRevenueEur || 0)
          });
        }
      });
      return parsed;
    } catch (e) {
      console.warn('Falha ao carregar localStorage, usando dados padrão.', e);
      return createInitialState();
    }
  }

  function saveState(skipCloudSync = false) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Erro ao salvar no localStorage:', e);
    }
    if (!skipCloudSync && window.OrganizaPT.Auth?.scheduleSyncToCloud) {
      window.OrganizaPT.Auth.scheduleSyncToCloud(state);
    }
    listeners.forEach((fn) => fn(state));
  }

  function replaceStateFromCloud(cloudPayload) {
    if (!cloudPayload || !Array.isArray(cloudPayload.clients) || !Array.isArray(cloudPayload.services)) {
      return;
    }
    const { DEFAULT_IRS_CAPS, createDefaultFiscalProfile } = window.OrganizaPT.Data;
    cloudPayload.settings = cloudPayload.settings || { eurToBrl: 6.20 };
    if (!cloudPayload.settings.irsCaps) {
      cloudPayload.settings.irsCaps = JSON.parse(JSON.stringify(DEFAULT_IRS_CAPS));
    }
    cloudPayload.clients.forEach((c) => {
      if (!c.fiscalProfile) {
        c.fiscalProfile = createDefaultFiscalProfile({
          grossAnnualIncomeEur: Number(c.annualRevenueEur || 0)
        });
      }
    });
    state = cloudPayload;
    saveState(true);
    if (window.OrganizaPT.App?.syncEurInputs) {
      window.OrganizaPT.App.syncEurInputs();
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return state;
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  // --- Settings ---
  function setEurRate(rate) {
    const num = parseFloat(rate);
    if (!isNaN(num) && num > 0) {
      state.settings.eurToBrl = Number(num.toFixed(4));
      saveState();
    }
  }

  function getEurRate() {
    return state.settings.eurToBrl || 6.20;
  }

  // --- Services CRUD ---
  function getServices() {
    return state.services;
  }

  function getServiceById(id) {
    return state.services.find((s) => s.id === id) || null;
  }

  function addService(serviceData) {
    const item = {
      id: uid('srv'),
      name: serviceData.name.trim(),
      category: serviceData.category || 'pontual',
      priceEur: Number(parseFloat(serviceData.priceEur || 0).toFixed(2)),
      description: (serviceData.description || '').trim()
    };
    state.services.push(item);
    saveState();
    return item;
  }

  function updateService(id, updates) {
    const idx = state.services.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    state.services[idx] = {
      ...state.services[idx],
      ...updates,
      priceEur: Number(parseFloat(updates.priceEur ?? state.services[idx].priceEur).toFixed(2))
    };
    saveState();
    return state.services[idx];
  }

  function deleteService(id) {
    state.services = state.services.filter((s) => s.id !== id);
    // Clean references in clients
    state.clients.forEach((c) => {
      if (c.planId === id) c.planId = '';
    });
    saveState();
  }

  // --- Clients CRUD ---
  function getClients() {
    return state.clients;
  }

  function getClientById(id) {
    return state.clients.find((c) => c.id === id) || null;
  }

  function getClientMonthlyFee(client) {
    if (client.customMonthlyEur !== null && client.customMonthlyEur !== '' && !isNaN(Number(client.customMonthlyEur))) {
      return Number(client.customMonthlyEur);
    }
    if (client.planId) {
      const srv = getServiceById(client.planId);
      if (srv) return Number(srv.priceEur);
    }
    return 0;
  }

  function addClient(clientData) {
    const { buildChecklist } = window.OrganizaPT.Data;
    const client = {
      id: uid('cli'),
      name: clientData.name.trim(),
      nif: String(clientData.nif || '').replace(/\D/g, '').slice(0, 9),
      phone: (clientData.phone || '').trim(),
      email: (clientData.email || '').trim(),
      type: clientData.type || 'particular',
      rgpdSigned: Boolean(clientData.rgpdSigned),
      accessStatus: clientData.accessStatus || 'senha_pendente',
      planId: clientData.planId || '',
      customMonthlyEur:
        clientData.customMonthlyEur !== '' && clientData.customMonthlyEur !== null && clientData.customMonthlyEur !== undefined
          ? Number(parseFloat(clientData.customMonthlyEur).toFixed(2))
          : null,
      extraServices: Array.isArray(clientData.extraServices) ? clientData.extraServices : [],
      annualRevenueEur: Number(parseFloat(clientData.annualRevenueEur || 0).toFixed(2)),
      fiscalProfile: window.OrganizaPT.Data.createDefaultFiscalProfile({
        grossAnnualIncomeEur: Number(parseFloat(clientData.annualRevenueEur || 0).toFixed(2))
      }),
      driveFolderUrl: (clientData.driveFolderUrl || '').trim(),
      notes: (clientData.notes || '').trim(),
      checklist: buildChecklist(clientData.type || 'particular', []),
      createdAt: new Date().toISOString().slice(0, 10)
    };
    state.clients.unshift(client);
    saveState();
    return client;
  }

  function getPlanSummaryLabel(client) {
    const srv = client.planId ? getServiceById(client.planId) : null;
    const fee = getClientMonthlyFee(client);
    const title = srv ? srv.name : fee > 0 ? 'Plano Personalizado' : 'Serviços Pontuais';
    return fee > 0 ? `${title} (${formatEur(fee)}/mês)` : title;
  }

  function hasPlanChanged(prev, next) {
    const prevExtras = JSON.stringify((prev.extraServices || []).map((e) => `${e.serviceId}:${e.priceEur}`).sort());
    const nextExtras = JSON.stringify((next.extraServices || []).map((e) => `${e.serviceId}:${e.priceEur}`).sort());
    return (
      (prev.planId || '') !== (next.planId || '') ||
      (prev.customMonthlyEur ?? null) !== (next.customMonthlyEur ?? null) ||
      prev.type !== next.type ||
      prevExtras !== nextExtras
    );
  }

  function archiveCurrentContract(client, reason) {
    if (!client.rgpdSigned && !client.rgpdSignature && !client.rgpdPdf) return client.contractHistory || [];
    const history = Array.isArray(client.contractHistory) ? [...client.contractHistory] : [];
    history.unshift({
      id: uid('ctr'),
      archivedAt: new Date().toISOString().slice(0, 10),
      reason: reason || 'Alteração de plano',
      planLabel: getPlanSummaryLabel(client),
      rgpdSignature: client.rgpdSignature ? { ...client.rgpdSignature } : null,
      rgpdPdf: client.rgpdPdf ? { ...client.rgpdPdf } : null
    });
    return history;
  }

  function updateClient(id, updates) {
    const idx = state.clients.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const prev = state.clients[idx];
    const typeChanged = updates.type && updates.type !== prev.type;
    const { buildChecklist } = window.OrganizaPT.Data;

    const normalizedCustom =
      updates.customMonthlyEur === '' || updates.customMonthlyEur === null
        ? null
        : updates.customMonthlyEur !== undefined
        ? Number(parseFloat(updates.customMonthlyEur).toFixed(2))
        : prev.customMonthlyEur;

    const candidate = {
      ...prev,
      ...updates,
      nif: updates.nif !== undefined ? String(updates.nif).replace(/\D/g, '').slice(0, 9) : prev.nif,
      customMonthlyEur: normalizedCustom,
      annualRevenueEur:
        updates.annualRevenueEur !== undefined
          ? Number(parseFloat(updates.annualRevenueEur || 0).toFixed(2))
          : prev.annualRevenueEur,
      checklist: typeChanged ? buildChecklist(updates.type, []) : prev.checklist
    };

    const planChanged = hasPlanChanged(prev, candidate);
    if (planChanged) {
      candidate.contractHistory = archiveCurrentContract(prev, 'Alteração de plano / serviços');
      candidate.rgpdSigned = false;
      candidate.rgpdSignature = null;
      candidate.rgpdPdf = null;
      candidate.pendingNewContract = {
        changedAt: new Date().toISOString().slice(0, 10),
        previousPlan: getPlanSummaryLabel(prev),
        newPlan: getPlanSummaryLabel(candidate)
      };
    }

    state.clients[idx] = candidate;
    saveState();
    return { client: state.clients[idx], planChanged };
  }

  function changeClientPlan(id, { type, planId, customMonthlyEur, extraServices }) {
    return updateClient(id, {
      type,
      planId,
      customMonthlyEur,
      extraServices
    });
  }

  function deleteClient(id) {
    state.clients = state.clients.filter((c) => c.id !== id);
    state.payments = state.payments.filter((p) => p.clientId !== id);
    saveState();
  }

  // --- Client Checklist ---
  function toggleChecklistStep(clientId, stepId) {
    const client = getClientById(clientId);
    if (!client) return;
    const step = client.checklist.find((s) => s.id === stepId);
    if (!step) return;
    step.completed = !step.completed;
    step.completedAt = step.completed ? new Date().toISOString().slice(0, 10) : null;
    saveState();
  }

  function resetClientChecklist(clientId, customLabel) {
    const client = getClientById(clientId);
    if (!client) return;
    const completedSteps = client.checklist.filter((s) => s.completed);
    // Archive previous cycle before resetting so we keep an audit trail
    if (completedSteps.length > 0) {
      client.checklistHistory = Array.isArray(client.checklistHistory) ? client.checklistHistory : [];
      const now = new Date();
      const defaultLabel = now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      client.checklistHistory.unshift({
        id: uid('chk'),
        monthLabel: customLabel || defaultLabel,
        archivedAt: now.toISOString().slice(0, 10),
        completedCount: completedSteps.length,
        totalCount: client.checklist.length,
        completedTitles: completedSteps.map((s) => s.title)
      });
    }
    client.checklist.forEach((s) => {
      s.completed = false;
      s.completedAt = null;
    });
    saveState();
  }

  function addCustomChecklistStep(clientId, title, category) {
    const client = getClientById(clientId);
    if (!client || !title.trim()) return;
    client.checklist.push({
      id: uid('step'),
      title: title.trim(),
      category: category || 'Personalizado',
      completed: false,
      completedAt: null,
      tutorial: {
        portalName: 'Portal das Finanças / Nota Personalizada',
        portalUrl: 'https://www.portaldasfinancas.gov.pt',
        steps: [
          'Etapa personalizada adicionada manualmente para este cliente.',
          'Verifique os documentos enviados pelo cliente e registre o comprovativo após concluir.'
        ],
        tips: ['Lembre-se de avisar o cliente pelo WhatsApp assim que finalizar esta tarefa.']
      }
    });
    saveState();
  }

  // --- Payments CRUD ---
  function getPayments() {
    return state.payments;
  }

  function addPayment(payData) {
    const amountEur = Number(parseFloat(payData.amountEur || 0).toFixed(2));
    const eurRate = Number(parseFloat(payData.eurRate || getEurRate()).toFixed(4));
    const item = {
      id: uid('pay'),
      date: payData.date || new Date().toISOString().slice(0, 10),
      clientId: payData.clientId,
      serviceName: (payData.serviceName || 'Serviço').trim(),
      amountEur,
      eurRate,
      amountBrl: Number((amountEur * eurRate).toFixed(2)),
      status: payData.status === 'pago' ? 'pago' : 'previsto'
    };
    state.payments.unshift(item);
    saveState();
    return item;
  }

  function updatePayment(id, updates) {
    const idx = state.payments.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const merged = { ...state.payments[idx], ...updates };
    merged.amountEur = Number(parseFloat(merged.amountEur || 0).toFixed(2));
    merged.eurRate = Number(parseFloat(merged.eurRate || getEurRate()).toFixed(4));
    merged.amountBrl = Number((merged.amountEur * merged.eurRate).toFixed(2));
    state.payments[idx] = merged;
    saveState();
    return merged;
  }

  function deletePayment(id) {
    state.payments = state.payments.filter((p) => p.id !== id);
    saveState();
  }

  // --- Backup / Restore / Reset ---
  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || !Array.isArray(parsed.clients) || !Array.isArray(parsed.services) || !Array.isArray(parsed.payments)) {
      throw new Error('Formato de arquivo JSON inválido para o OrganizaPT.');
    }
    state = parsed;
    saveState();
  }

  function resetDemoData() {
    state = createInitialState();
    saveState();
  }

  // --- Formatting Helpers ---
  function formatEur(val) {
    return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(Number(val || 0));
  }

  function formatBrl(val) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(val || 0));
  }

  function formatDateBR(isoDate) {
    if (!isoDate) return '—';
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  // --- Client Health / Traffic Light ---
  function getClientHealth(client) {
    const total = client.checklist.length;
    const done = client.checklist.filter((s) => s.completed).length;
    const { ART53_LIMIT } = window.OrganizaPT.Data;
    const art53Ratio = client.type === 'independente_isento' ? (client.annualRevenueEur || 0) / ART53_LIMIT : 0;

    if (!client.rgpdSigned || client.accessStatus === 'senha_pendente' || art53Ratio >= 0.95) {
      return {
        level: 'vermelho',
        label: !client.rgpdSigned || client.accessStatus === 'senha_pendente' ? 'Atenção Urgente' : 'Limite Art. 53 Crítico',
        badgeClass: 'semaforo-vermelho',
        dotClass: 'bg-rose-500'
      };
    }
    if (done < total || art53Ratio >= 0.8) {
      return {
        level: 'amarelo',
        label: art53Ratio >= 0.8 ? 'Próximo Art. 53 / Pendente' : `Pendente (${done}/${total})`,
        badgeClass: 'semaforo-amarelo',
        dotClass: 'bg-amber-400'
      };
    }
    return {
      level: 'verde',
      label: 'Em dia',
      badgeClass: 'semaforo-verde',
      dotClass: 'bg-emerald-500'
    };
  }

  // --- CSV Export for Brazil Carnê-Leão / IRPF ---
  function exportAnnualCSV(year) {
    const monthNames = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const yearPayments = state.payments.filter((p) => String(p.date || '').startsWith(String(year)));

    const rows = [];
    rows.push(['RELATÓRIO ANUAL ORGANIZA-PT — CONFERÊNCIA CARNÊ-LEÃO / IRPF (BRASIL)', `Ano: ${year}`]);
    rows.push([]);
    rows.push(['=== RESUMO MENSAL (VALORES RECEBIDOS / PAGOS) ===']);
    rows.push(['Mês', 'Qtd. Pagamentos Pagos', 'Total Recebido (EUR)', 'Total Recebido (BRL)', 'Total Previsto em Aberto (EUR)', 'Total Previsto em Aberto (BRL)']);

    let grandPaidEur = 0;
    let grandPaidBrl = 0;
    let grandPrevEur = 0;
    let grandPrevBrl = 0;

    for (let m = 1; m <= 12; m++) {
      const mStr = String(m).padStart(2, '0');
      const mPays = yearPayments.filter((p) => p.date.slice(5, 7) === mStr);
      const paid = mPays.filter((p) => p.status === 'pago');
      const prev = mPays.filter((p) => p.status !== 'pago');

      const paidEur = paid.reduce((acc, p) => acc + Number(p.amountEur || 0), 0);
      const paidBrl = paid.reduce((acc, p) => acc + Number(p.amountBrl || 0), 0);
      const prevEur = prev.reduce((acc, p) => acc + Number(p.amountEur || 0), 0);
      const prevBrl = prev.reduce((acc, p) => acc + Number(p.amountBrl || 0), 0);

      grandPaidEur += paidEur;
      grandPaidBrl += paidBrl;
      grandPrevEur += prevEur;
      grandPrevBrl += prevBrl;

      rows.push([
        `${mStr}/${year} - ${monthNames[m - 1]}`,
        paid.length,
        paidEur.toFixed(2).replace('.', ','),
        paidBrl.toFixed(2).replace('.', ','),
        prevEur.toFixed(2).replace('.', ','),
        prevBrl.toFixed(2).replace('.', ',')
      ]);
    }

    rows.push([
      'TOTAL ANUAL',
      yearPayments.filter((p) => p.status === 'pago').length,
      grandPaidEur.toFixed(2).replace('.', ','),
      grandPaidBrl.toFixed(2).replace('.', ','),
      grandPrevEur.toFixed(2).replace('.', ','),
      grandPrevBrl.toFixed(2).replace('.', ',')
    ]);

    rows.push([]);
    rows.push(['=== DETALHAMENTO DE LANÇAMENTOS DO ANO ===']);
    rows.push(['Data', 'Cliente', 'NIF', 'Serviço', 'Status', 'Valor (EUR)', 'Cotação EUR->BRL', 'Valor (BRL)']);

    yearPayments
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .forEach((p) => {
        const cli = getClientById(p.clientId);
        rows.push([
          formatDateBR(p.date),
          cli ? cli.name : 'Cliente removido',
          cli ? cli.nif : '',
          p.serviceName,
          p.status === 'pago' ? 'Pago' : 'Previsto',
          Number(p.amountEur).toFixed(2).replace('.', ','),
          Number(p.eurRate).toFixed(4).replace('.', ','),
          Number(p.amountBrl).toFixed(2).replace('.', ',')
        ]);
      });

    // Use semicolon delimiter with UTF-8 BOM for direct opening in Brazilian Excel
    const csvContent =
      '\uFEFF' +
      rows
        .map((r) =>
          r
            .map((cell) => {
              const s = String(cell ?? '');
              if (s.includes(';') || s.includes('"') || s.includes('\n')) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            })
            .join(';')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `OrganizaPT_Relatorio_Anual_${year}_CarneLeao.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // --- IRS Caps & AI Config (Module 6) ---
  function getIrsCaps() {
    if (!state.settings.irsCaps) {
      state.settings.irsCaps = JSON.parse(JSON.stringify(window.OrganizaPT.Data.DEFAULT_IRS_CAPS));
    }
    return state.settings.irsCaps;
  }

  function updateIrsCaps(newCaps) {
    state.settings.irsCaps = {
      ...getIrsCaps(),
      ...newCaps
    };
    saveState();
  }

  function resetIrsCaps() {
    state.settings.irsCaps = JSON.parse(JSON.stringify(window.OrganizaPT.Data.DEFAULT_IRS_CAPS));
    saveState();
  }

  function getAiConfig() {
    let meta = { provider: 'gemini', model: 'gemini-2.5-flash', storage: 'session' };
    try {
      const rawMeta = localStorage.getItem(AI_META_STORAGE);
      if (rawMeta) meta = { ...meta, ...JSON.parse(rawMeta) };
    } catch (_) {}

    let apiKey = '';
    try {
      apiKey = sessionStorage.getItem(AI_KEY_STORAGE) || localStorage.getItem(AI_KEY_STORAGE) || '';
    } catch (_) {}

    return { ...meta, apiKey };
  }

  function saveAiConfig({ apiKey, model, storage }) {
    const cleanKey = (apiKey || '').trim();
    const chosenStorage = storage === 'local' ? 'local' : 'session';
    const meta = {
      provider: 'gemini',
      model: model || 'gemini-2.5-flash',
      storage: chosenStorage
    };
    localStorage.setItem(AI_META_STORAGE, JSON.stringify(meta));
    // Clear both first to avoid stale copies
    sessionStorage.removeItem(AI_KEY_STORAGE);
    localStorage.removeItem(AI_KEY_STORAGE);
    if (cleanKey) {
      if (chosenStorage === 'local') localStorage.setItem(AI_KEY_STORAGE, cleanKey);
      else sessionStorage.setItem(AI_KEY_STORAGE, cleanKey);
    }
  }

  function clearAiApiKey() {
    sessionStorage.removeItem(AI_KEY_STORAGE);
    localStorage.removeItem(AI_KEY_STORAGE);
  }

  function updateClientFiscalProfile(clientId, fiscalProfile) {
    const client = getClientById(clientId);
    if (!client) return null;
    client.fiscalProfile = {
      ...window.OrganizaPT.Data.createDefaultFiscalProfile(),
      ...fiscalProfile
    };
    // Keep annualRevenueEur in sync with grossAnnualIncomeEur
    if (fiscalProfile.grossAnnualIncomeEur !== undefined) {
      client.annualRevenueEur = Number(parseFloat(fiscalProfile.grossAnnualIncomeEur || 0).toFixed(2));
    }
    saveState();
    return client;
  }

  function saveClientAiPlan(clientId, plan) {
    const client = getClientById(clientId);
    if (!client) return null;
    client.lastAiPlan = plan;
    saveState();
    return client;
  }

  // --- Assistant Profile, Encrypted Vault & RGPD Signature ---
  function getAssistantProfile() {
    if (!state.settings.assistantProfile) {
      state.settings.assistantProfile = {
        name: state.settings.assistantName || 'Assistente Financeiro PT',
        document: '',
        email: '',
        whatsapp: ''
      };
    }
    return state.settings.assistantProfile;
  }

  function saveAssistantProfile(profile) {
    state.settings.assistantProfile = {
      ...getAssistantProfile(),
      name: (profile.name || '').trim(),
      document: (profile.document || '').trim(),
      email: (profile.email || '').trim(),
      whatsapp: (profile.whatsapp || '').trim()
    };
    state.settings.assistantName = state.settings.assistantProfile.name || 'Assistente Financeiro PT';
    saveState();
    return state.settings.assistantProfile;
  }

  function updateClientVault(clientId, vaultEncrypted) {
    const client = getClientById(clientId);
    if (!client) return null;
    client.vaultEncrypted = vaultEncrypted;
    saveState();
    return client;
  }

  function recordRgpdSignature(clientId, { hash, signedAt, method }) {
    const client = getClientById(clientId);
    if (!client) return null;
    client.rgpdSigned = true;
    client.pendingNewContract = null;
    client.rgpdSignature = {
      ...(client.rgpdSignature || {}),
      hash: (hash || '').trim(),
      signedAt: signedAt || new Date().toISOString().slice(0, 10),
      method: method || 'Link Eletrônico (eIDAS)',
      planLabel: getPlanSummaryLabel(client)
    };
    saveState();
    return client;
  }

  function validatePortugueseNIF(rawNif) {
    const nif = String(rawNif || '').replace(/\D/g, '');
    if (nif.length !== 9) return { valid: false, reason: 'O NIF deve ter exatamente 9 dígitos.' };
    const first = nif[0];
    const firstTwo = nif.slice(0, 2);
    const validFirst = ['1', '2', '3', '5', '6', '8'].includes(first);
    const validSpecial = ['45', '70', '71', '72', '74', '75', '77', '79', '90', '91', '98', '99'].includes(firstTwo);
    if (!validFirst && !validSpecial) {
      return { valid: false, reason: 'Prefixo inicial inválido para NIF português.' };
    }
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += Number(nif[i]) * (9 - i);
    const rem = sum % 11;
    const expectedCheck = rem < 2 ? 0 : 11 - rem;
    if (Number(nif[8]) !== expectedCheck) {
      return { valid: false, reason: `Dígito de controle inválido (esperado final ${expectedCheck}).` };
    }
    return { valid: true, reason: 'NIF português válido (Módulo 11 ✓).' };
  }

  function generateMonthlyPayments(year, month) {
    const y = String(year || new Date().getFullYear());
    const m = String(month || new Date().getMonth() + 1).padStart(2, '0');
    const ym = `${y}-${m}`;
    const eurRate = getEurRate();
    let createdCount = 0;

    state.clients.forEach((client) => {
      const fee = getClientMonthlyFee(client);
      if (fee <= 0) return;

      const planSrv = client.planId ? getServiceById(client.planId) : null;
      const serviceName =
        client.customMonthlyEur !== null
          ? `${planSrv ? planSrv.name : 'Plano Mensal'} (Personalizado)`
          : planSrv
          ? planSrv.name
          : 'Plano Mensal';

      // Avoid duplicate monthly entry for the same client & month
      const alreadyExists = state.payments.some(
        (p) =>
          p.clientId === client.id &&
          String(p.date || '').startsWith(ym) &&
          Number(p.amountEur) === Number(fee)
      );
      if (alreadyExists) return;

      state.payments.unshift({
        id: uid('pay'),
        date: `${ym}-10`,
        clientId: client.id,
        serviceName,
        amountEur: Number(fee.toFixed(2)),
        eurRate: Number(eurRate.toFixed(4)),
        amountBrl: Number((fee * eurRate).toFixed(2)),
        status: 'previsto'
      });
      createdCount++;
    });

    if (createdCount > 0) saveState();
    return { createdCount, ym };
  }

  function saveRgpdPdf(clientId, { id, fileName, dataUrl, storage }) {
    const client = getClientById(clientId);
    if (!client) return null;
    client.rgpdSigned = true;
    client.pendingNewContract = null;
    client.rgpdPdf = {
      id: id || null,
      storage: storage || (dataUrl ? 'inline' : 'idb'),
      fileName: fileName || `Contrato_RGPD_${client.nif}.pdf`,
      dataUrl: storage === 'idb' ? null : dataUrl || null,
      uploadedAt: new Date().toISOString().slice(0, 10)
    };
    saveState();
    return client;
  }

  function removeRgpdPdf(clientId) {
    const client = getClientById(clientId);
    if (!client) return null;
    const oldId = client.rgpdPdf?.id;
    client.rgpdPdf = null;
    saveState();
    return oldId;
  }

  return {
    getState,
    replaceStateFromCloud,
    subscribe,
    getEurRate,
    setEurRate,
    getIrsCaps,
    updateIrsCaps,
    resetIrsCaps,
    getAiConfig,
    saveAiConfig,
    clearAiApiKey,
    getAssistantProfile,
    saveAssistantProfile,
    getServices,
    getServiceById,
    addService,
    updateService,
    deleteService,
    getClients,
    getClientById,
    getClientMonthlyFee,
    addClient,
    updateClient,
    changeClientPlan,
    updateClientFiscalProfile,
    saveClientAiPlan,
    updateClientVault,
    recordRgpdSignature,
    saveRgpdPdf,
    removeRgpdPdf,
    deleteClient,
    toggleChecklistStep,
    resetClientChecklist,
    addCustomChecklistStep,
    getPayments,
    addPayment,
    updatePayment,
    deletePayment,
    generateMonthlyPayments,
    validatePortugueseNIF,
    exportJSON,
    importJSON,
    resetDemoData,
    exportAnnualCSV,
    formatEur,
    formatBrl,
    formatDateBR,
    getClientHealth
  };
})();

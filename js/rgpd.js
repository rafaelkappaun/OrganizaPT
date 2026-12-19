window.OrganizaPT = window.OrganizaPT || {};

window.OrganizaPT.RGPD = (() => {
  // Plan-specific airtight scope definitions (Portugal — zero ambiguity)
  const PLAN_SCOPES = {
    srv_mensal_basico: {
      included: [
        'Classificação mensal de faturas pessoais no portal e-Fatura (Saúde, Educação, Habitação, Despesas Gerais e Benefício IVA).',
        'Monitoramento mensal de alertas básicos e mensagens no Portal das Finanças.',
        'Envio de lembretes preventivos sobre prazos fiscais gerais (ex.: validação anual do e-Fatura e janela do IRS).',
        'Envio de resumo mensal organizado por WhatsApp ou e-mail.'
      ],
      excluded: [
        'Preenchimento ou entrega da Declaração Anual de IRS (Modelo 3 — Anexo A, B ou J) — contratado à parte.',
        'Emissão, conferência ou gestão de Recibos Verdes (Faturas-Recibo de Trabalhador Independente).',
        'Declaração Trimestral da Segurança Social Direta (SSD) e gestão de guias de contribuições.',
        'Declaração Periódica de IVA (mensal ou trimestral) ou abertura/alteração de atividade.',
        'Serviços reservados a Contabilista Certificado (OCC), contabilidade organizada ou defesa em inspeções/coimas.'
      ]
    },
    srv_mensal_indep_isento: {
      included: [
        'Conferência mensal dos Recibos Verdes emitidos pelo Cliente (verificação da menção de isenção do Art. 53.º do CIVA).',
        'Classificação mensal de despesas no portal e-Fatura, separando despesas pessoais e despesas afetas à atividade profissional.',
        'Monitoramento do faturamento anual acumulado face ao limite de isenção de IVA do Art. 53.º do CIVA, com alerta preventivo.',
        'Apoio administrativo na preparação/conferência da Declaração Trimestral da Segurança Social Direta (SSD — Jan, Abr, Jul, Out).',
        'Lembrete de prazos e guias de pagamento da Segurança Social + envio de resumo mensal.'
      ],
      excluded: [
        'Preenchimento ou entrega da Declaração Anual de IRS (Modelo 3 — Anexo B, Anexo J ou outros) — salvo se contratado como serviço extra abaixo.',
        'Preparação ou entrega de Declarações Periódicas de IVA (caso o Cliente perca a isenção do Art. 53.º ou mude de regime).',
        'Declarações Recapitulativas de IVA ou enquadramento fiscal complexo de operações internacionais.',
        'Contabilidade organizada, pareceres jurídicos ou assinatura/certificação de Contabilista Certificado (OCC).',
        'Representação formal perante a Autoridade Tributária em processos de inspeção, reclamação graciosa ou contencioso.'
      ]
    },
    srv_mensal_indep_iva: {
      included: [
        'Conferência mensal dos Recibos Verdes emitidos com IVA e organização das faturas de despesas dedutíveis da atividade.',
        'Classificação mensal no portal e-Fatura separando despesas da atividade profissional e despesas pessoais.',
        'Organização e apuramento documental de apoio para a Declaração Periódica de IVA (trimestral ou mensal) e conferência de prazos de pagamento.',
        'Apoio administrativo na preparação/conferência da Declaração Trimestral da Segurança Social Direta (SSD — Jan, Abr, Jul, Out).',
        'Lembretes de datas-limite (IVA e SSD) e envio de resumo mensal com os comprovativos organizados.'
      ],
      excluded: [
        'Preenchimento ou entrega da Declaração Anual de IRS (Modelo 3 — Anexo B, Anexo J ou outros) — salvo se contratado como serviço extra abaixo.',
        'Contabilidade organizada, encerramento de contas ou certificação técnica obrigatória de Contabilista Certificado (OCC).',
        'Operações aduaneiras, regimes especiais complexos ou contencioso fiscal/tributário.',
        'Pagamento direto de impostos ou contribuições (o pagamento das guias de IVA, SSD e IRS é sempre de responsabilidade exclusiva do Cliente).'
      ]
    },
    srv_irs_simples: {
      included: [
        'Organização documental e apoio no preenchimento do Modelo 3 do IRS referente exclusivamente a trabalho dependente/pensões (Anexo A).',
        'Conferência de deduções à coleta já validadas no e-Fatura, IBAN e simulação prévia antes da submissão.'
      ],
      excluded: [
        'Preenchimento de Anexo B (Trabalhador Independente), Anexo J (rendimentos ou contas no exterior) ou Anexo G (mais-valias/imóveis).',
        'Acompanhamento mensal contínuo, gestão de e-Fatura ao longo do ano ou retificações de declarações de anos anteriores.'
      ]
    },
    srv_irs_autonomo: {
      included: [
        'Organização documental e apoio no preenchimento do Modelo 3 do IRS com Anexo B (Regime Simplificado) e/ou Anexo J (rendimentos/contas no estrangeiro).',
        'Conferência da justificação de despesas da atividade no e-Fatura e simulação prévia antes da submissão.'
      ],
      excluded: [
        'Acompanhamento mensal contínuo de Recibos Verdes, IVA ou Segurança Social Direta (SSD).',
        'Contabilidade organizada ou certificação técnica de Contabilista Certificado (OCC).'
      ]
    },
    srv_limpeza_efatura: {
      included: [
        'Revisão pontual e classificação das faturas pendentes de um único ano fiscal no portal e-Fatura (Saúde, Educação, Habitação, Despesas Gerais e Atividade).'
      ],
      excluded: [
        'Entrega da Declaração Anual de IRS (Modelo 3), acompanhamento mensal contínuo, Recibos Verdes, IVA ou SSD.'
      ]
    }
  };

  function encodePayload(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function buildPlanContractDetails(client) {
    const Store = window.OrganizaPT.Store;
    const planSrv = client.planId ? Store.getServiceById(client.planId) : null;
    const monthlyFee = Store.getClientMonthlyFee(client);
    const extras = Array.isArray(client.extraServices) ? client.extraServices : [];

    let planTitle = 'Serviços Pontuais / Avulsos (Sem Plano Mensal)';
    let billingLabel = 'Conforme serviços pontuais discriminados abaixo';
    let included = [];
    let excluded = [];

    if (planSrv) {
      planTitle = planSrv.name;
      billingLabel = `${Store.formatEur(monthlyFee)} / mês${
        client.customMonthlyEur !== null ? ' (valor personalizado acordado)' : ''
      }`;
      const preset = PLAN_SCOPES[planSrv.id];
      if (preset) {
        included = [...preset.included];
        excluded = [...preset.excluded];
      } else {
        included = [
          planSrv.description || `Apoio administrativo conforme plano "${planSrv.name}".`,
          'Envio de resumo mensal das tarefas administrativas executadas.'
        ];
        excluded = [
          'Quaisquer declarações, anexos ou serviços não expressamente descritos neste plano.',
          'Serviços reservados a Contabilista Certificado (OCC), contabilidade organizada ou representação jurídica/fiscal.'
        ];
      }
    } else if (monthlyFee > 0) {
      planTitle = 'Plano Mensal Personalizado de Organização';
      billingLabel = `${Store.formatEur(monthlyFee)} / mês`;
      included = [
        'Apoio administrativo mensal acordado diretamente entre as partes (organização documental e acompanhamento de prazos).',
        'Envio de resumo mensal de atividades.'
      ];
      excluded = [
        'Entrega de declarações anuais de IRS, declarações de IVA ou serviços pontuais não listados expressamente como extras.',
        'Serviços exclusivos de Contabilista Certificado (OCC) ou patrocínio jurídico.'
      ];
    } else if (extras.length > 0) {
      // Pure one-off services
      const firstPreset = PLAN_SCOPES[extras[0].serviceId];
      included = firstPreset
        ? [...firstPreset.included]
        : ['Execução pontual exclusiva dos serviços discriminados na lista de Serviços Extras Contratados abaixo.'];
      excluded = firstPreset
        ? [...firstPreset.excluded]
        : [
            'Acompanhamento mensal contínuo ou qualquer obrigação fiscal não discriminada expressamente abaixo.',
            'Serviços exclusivos de Contabilista Certificado (OCC).'
          ];
    } else {
      included = ['Apoio administrativo pontual conforme orçamento aprovado previamente por escrito.'];
      excluded = [
        'Qualquer serviço fiscal, declarativo ou mensal não contratado expressamente por escrito.',
        'Serviços exclusivos de Contabilista Certificado (OCC).'
      ];
    }

    // Append contracted extra services explicitly into included scope so there is zero ambiguity
    const extraItems = extras.map((ex) => ({
      name: ex.name,
      priceEur: Number(ex.priceEur || 0)
    }));

    if (extraItems.length > 0) {
      extraItems.forEach((ex) => {
        included.push(`Serviço Extra Contratado à parte: ${ex.name} (${Store.formatEur(ex.priceEur)} — cobrança pontual).`);
      });
    }

    return {
      planTitle,
      monthlyFeeEur: monthlyFee,
      billingLabel,
      extraItems,
      included,
      excluded
    };
  }

  function buildTermPayload(client) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const assistant = Store.getAssistantProfile();
    const typeLabel = (Data.CLIENT_TYPES[client.type] || Data.CLIENT_TYPES.particular).label;
    const contract = buildPlanContractDetails(client);

    return {
      v: 2,
      issuedAt: new Date().toISOString().slice(0, 10),
      client: {
        name: client.name,
        nif: client.nif,
        email: client.email || '',
        phone: client.phone || '',
        typeLabel
      },
      assistant: {
        name: assistant.name || 'Assistente Financeiro PT',
        document: assistant.document || 'Não informado',
        email: assistant.email || '',
        whatsapp: assistant.whatsapp || ''
      },
      contract
    };
  }

  function getSignatureUrl(client) {
    const payload = buildTermPayload(client);
    const encoded = encodePayload(payload);
    const baseUrl = window.location.href.split('?')[0].split('#')[0];
    const dirUrl = baseUrl.endsWith('/') ? baseUrl : baseUrl.substring(0, baseUrl.lastIndexOf('/') + 1);
    return `${dirUrl}assinar.html?d=${encoded}`;
  }

  function openRgpdModal(clientId) {
    const Store = window.OrganizaPT.Store;
    const T = window.OrganizaPT.Tooltips;
    const client = Store.getClientById(clientId);
    if (!client) return;

    const assistant = Store.getAssistantProfile();
    const contract = buildPlanContractDetails(client);
    const sigUrl = getSignatureUrl(client);
    const isLocalFile = window.location.protocol === 'file:';

    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">📄 Contrato por Plano + Termo RGPD Automático</h3>
          <p class="text-xs text-slate-500">Escopo fechado para <strong>${T.escapeHtml(client.name)}</strong> (NIF ${T.escapeHtml(client.nif)})</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>

      <div class="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm">
        ${
          client.pendingNewContract
            ? `<div class="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-1">
                <div class="font-bold text-amber-900">🔄 Alteração de Plano Detectada (${Store.formatDateBR(client.pendingNewContract.changedAt)}) — Novo Contrato Obrigatório</div>
                <div>De: <strong>${T.escapeHtml(client.pendingNewContract.previousPlan)}</strong> → Para: <strong>${T.escapeHtml(client.pendingNewContract.newPlan)}</strong></div>
                <div class="text-amber-800">O contrato anterior foi arquivado no histórico abaixo. Envie o novo link atualizado para o cliente assinar!</div>
              </div>`
            : ''
        }

        <!-- Contract Scope Preview (Plan-Specific!) -->
        <div class="p-4 rounded-xl bg-teal-50/70 border border-teal-200 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-[11px] font-bold uppercase text-teal-800">Escopo Fechado Vinculado ao Plano</div>
              <div class="text-sm font-extrabold text-slate-900">${T.escapeHtml(contract.planTitle)}</div>
            </div>
            <span class="px-3 py-1 rounded-full bg-white border border-teal-300 text-xs font-extrabold text-teal-900">
              ${T.escapeHtml(contract.billingLabel)}
            </span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div class="bg-white p-3 rounded-xl border border-emerald-200">
              <div class="font-bold text-emerald-800 mb-1.5">✅ O que ESTÁ incluído no contrato:</div>
              <ul class="space-y-1 text-slate-700 list-disc list-inside">
                ${contract.included.map((item) => `<li>${T.escapeHtml(item)}</li>`).join('')}
              </ul>
            </div>
            <div class="bg-white p-3 rounded-xl border border-rose-200">
              <div class="font-bold text-rose-800 mb-1.5">✕ O que NÃO está incluído (evita brechas):</div>
              <ul class="space-y-1 text-slate-700 list-disc list-inside">
                ${contract.excluded.map((item) => `<li>${T.escapeHtml(item)}</li>`).join('')}
              </ul>
            </div>
          </div>

          <div class="text-[11px] text-teal-900 font-medium">
            🔓 <strong>Cancelamento livre:</strong> O contrato já inclui cláusula expressa de encerramento a qualquer tempo, sem fidelização e sem multa, além do Termo de Confidencialidade &amp; RGPD (Portugal / eIDAS).
          </div>
        </div>

        <!-- Assistant Identification (Editable) -->
        <form id="assistant-profile-form" class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-bold text-slate-800 uppercase">Seus Dados no Contrato (Prestador)</div>
            <button type="submit" class="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold">Salvar e Atualizar Link</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div>
              <label class="block font-medium text-slate-600 mb-1">Seu Nome Completo / Empresa</label>
              <input name="name" type="text" required value="${T.escapeHtml(assistant.name)}" placeholder="Seu nome completo" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Seu CPF / NIF</label>
              <input name="document" type="text" value="${T.escapeHtml(assistant.document)}" placeholder="CPF ou NIF" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Seu E-mail</label>
              <input name="email" type="email" value="${T.escapeHtml(assistant.email)}" placeholder="seu@email.com" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Seu WhatsApp (com DDI, ex.: 5511999999999)</label>
              <input name="whatsapp" type="text" value="${T.escapeHtml(assistant.whatsapp)}" placeholder="5511999999999" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white" />
            </div>
          </div>
        </form>

        <!-- Shareable Signature Link -->
        <div class="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
          <div class="text-xs font-bold text-emerald-950 uppercase">🔗 Link Direto do Contrato + RGPD para o Cliente Assinar</div>
          ${
            isLocalFile
              ? `<div class="p-2.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-medium">
                  ⚠️ Você está abrindo localmente (<code>file://</code>). Abra pela sua URL da <strong>Netlify</strong> para gerar um link <code>https://...</code> acessível no celular do cliente!
                </div>`
              : ''
          }
          <input id="rgpd-sig-link" type="text" readonly value="${T.escapeHtml(sigUrl)}" class="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white font-mono text-[11px] text-slate-700" />
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="OrganizaPT.RGPD.copyLink('${client.id}')" class="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold">
              📋 Copiar Link de Assinatura
            </button>
            <button type="button" onclick="OrganizaPT.RGPD.copyWhatsAppInvite('${client.id}')" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
              💬 Copiar Mensagem + Link p/ WhatsApp
            </button>
            <a href="${T.escapeHtml(sigUrl)}" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold">
              👁 Abrir Contrato Completo / PDF ↗
            </a>
          </div>
        </div>

        <!-- Signed PDF Attachment -->
        <div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="text-xs font-bold text-slate-800 uppercase">📎 PDF Assinado do Cliente</div>
            ${
              client.rgpdPdf
                ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">✓ PDF Anexado</span>`
                : `<span class="text-[11px] text-slate-500">Nenhum PDF anexado ainda</span>`
            }
          </div>
          ${
            client.rgpdPdf
              ? `<div class="p-3 rounded-xl bg-white border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <div class="text-xs">
                    <div class="font-bold text-slate-900">📄 ${T.escapeHtml(client.rgpdPdf.fileName)}</div>
                    <div class="text-[11px] text-slate-500">Salvo em ${Store.formatDateBR(client.rgpdPdf.uploadedAt)}</div>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button type="button" onclick="OrganizaPT.RGPD.downloadSignedPdf('${client.id}')" class="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">
                      ⬇ Baixar / Ver PDF
                    </button>
                    <button type="button" onclick="OrganizaPT.RGPD.removeSignedPdf('${client.id}')" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">
                      Remover
                    </button>
                  </div>
                </div>`
              : ''
          }
          <div>
            <label class="block text-xs text-slate-600 mb-1">Anexar PDF assinado (pelo link, Chave Móvel Digital ou manual — até 15 MB via IndexedDB):</label>
            <input id="rgpd-pdf-upload" type="file" accept="application/pdf,image/*" class="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-100 file:text-teal-800 hover:file:bg-teal-200" />
          </div>
        </div>

        <!-- Record Returned Verification Code -->
        <form id="rgpd-verify-form" class="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
          <div class="text-xs font-bold text-slate-800 uppercase">✅ Registrar Assinatura Recebida do Cliente</div>
          <p class="text-xs text-slate-500">Quando o cliente assinar pelo link (ou via Chave Móvel Digital), cole o código de verificação recebido no WhatsApp abaixo:</p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div>
              <label class="block font-medium text-slate-600 mb-1">Código de Verificação (Hash) ou Protocolo CMD</label>
              <input name="hash" type="text" value="${T.escapeHtml(client.rgpdSignature?.hash || '')}" placeholder="Ex.: OPT-9F4A2C81..." class="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono" />
            </div>
            <div>
              <label class="block font-medium text-slate-600 mb-1">Método de Assinatura</label>
              <select name="method" class="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white">
                <option value="Link Eletrônico (eIDAS)" ${client.rgpdSignature?.method === 'Link Eletrônico (eIDAS)' ? 'selected' : ''}>Link Eletrônico (eIDAS / SHA-256)</option>
                <option value="Chave Móvel Digital (CMD - Qualificada)" ${client.rgpdSignature?.method === 'Chave Móvel Digital (CMD - Qualificada)' ? 'selected' : ''}>Chave Móvel Digital (CMD — Qualificada)</option>
                <option value="PDF Assinado Manualmente" ${client.rgpdSignature?.method === 'PDF Assinado Manualmente' ? 'selected' : ''}>PDF Assinado Manualmente</option>
              </select>
            </div>
          </div>
          <div class="flex justify-end">
            <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
              ✓ Confirmar Contrato &amp; Termo Assinado
            </button>
          </div>
        </form>

        ${
          client.contractHistory?.length
            ? `<div class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div class="text-xs font-bold text-slate-700 uppercase">🗂 Histórico de Contratos Anteriores (${client.contractHistory.length})</div>
                <div class="space-y-2">
                  ${client.contractHistory
                    .map(
                      (h) => `
                    <div class="p-3 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <div class="font-bold text-slate-800">${T.escapeHtml(h.planLabel)}</div>
                        <div class="text-[11px] text-slate-500">
                          Arquivado em ${Store.formatDateBR(h.archivedAt)} · ${T.escapeHtml(h.reason)}
                          ${h.rgpdSignature?.hash ? ` · Hash: <span class="font-mono">${T.escapeHtml(h.rgpdSignature.hash)}</span>` : ''}
                        </div>
                      </div>
                      ${
                        h.rgpdPdf?.id || h.rgpdPdf?.dataUrl
                          ? `<button type="button" onclick="OrganizaPT.RGPD.downloadArchivedPdf('${client.id}', '${h.id}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold">
                              ⬇ PDF Antigo
                            </button>`
                          : ''
                      }
                    </div>
                  `
                    )
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </div>
    `;

    window.OrganizaPT.App.openModal(html);

    document.getElementById('assistant-profile-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      Store.saveAssistantProfile({
        name: fd.get('name'),
        document: fd.get('document'),
        email: fd.get('email'),
        whatsapp: fd.get('whatsapp')
      });
      window.OrganizaPT.App.toast('Seus dados foram salvos e o link do contrato foi atualizado!');
      openRgpdModal(clientId);
    });

    document.getElementById('rgpd-verify-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      Store.recordRgpdSignature(clientId, {
        hash: fd.get('hash') || `REG-${Date.now().toString(36).toUpperCase()}`,
        method: fd.get('method'),
        signedAt: new Date().toISOString().slice(0, 10)
      });
      window.OrganizaPT.App.closeModal();
      window.OrganizaPT.App.toast('Contrato e Termo RGPD registrados como Assinados!');
      window.OrganizaPT.App.refreshCurrentView();
    });

    document.getElementById('rgpd-pdf-upload')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 15 * 1024 * 1024) {
        alert('O arquivo excede 15 MB. Por favor, escolha um PDF menor.');
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        const pdfId = `pdf_${clientId}_${Date.now().toString(36)}`;
        try {
          await window.OrganizaPT.PdfStorage.savePdf(pdfId, { fileName: file.name, dataUrl: reader.result });
          Store.saveRgpdPdf(clientId, { id: pdfId, fileName: file.name, storage: 'idb' });
          window.OrganizaPT.App.toast('PDF assinado salvo no IndexedDB (sem ocupar localStorage)!');
        } catch (err) {
          // Graceful fallback if IndexedDB unavailable
          if (file.size <= 1.5 * 1024 * 1024) {
            Store.saveRgpdPdf(clientId, { fileName: file.name, dataUrl: reader.result, storage: 'inline' });
            window.OrganizaPT.App.toast('PDF assinado salvo!');
          } else {
            alert('Erro ao salvar no IndexedDB: ' + (err.message || err));
          }
        }
        openRgpdModal(clientId);
        window.OrganizaPT.App.refreshCurrentView();
      };
      reader.readAsDataURL(file);
    });
  }

  async function triggerPdfDownload(pdfMeta, fallbackName) {
    if (!pdfMeta) return;
    let url = pdfMeta.dataUrl || null;
    if (!url && pdfMeta.id && window.OrganizaPT.PdfStorage) {
      const rec = await window.OrganizaPT.PdfStorage.getPdf(pdfMeta.id);
      url = rec?.dataUrl || null;
    }
    if (!url) {
      alert('PDF não encontrado neste navegador. Se você restaurou de um Backup JSON em outro dispositivo, anexe o PDF novamente ou abra pelo Google Drive.');
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = pdfMeta.fileName || fallbackName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  async function downloadSignedPdf(clientId) {
    const client = window.OrganizaPT.Store.getClientById(clientId);
    if (!client || !client.rgpdPdf) return;
    await triggerPdfDownload(client.rgpdPdf, `Contrato_RGPD_${client.nif}.pdf`);
  }

  async function removeSignedPdf(clientId) {
    if (!confirm('Deseja remover o PDF anexado deste cliente?')) return;
    const oldId = window.OrganizaPT.Store.removeRgpdPdf(clientId);
    if (oldId && window.OrganizaPT.PdfStorage) {
      try {
        await window.OrganizaPT.PdfStorage.deletePdf(oldId);
      } catch (_) {}
    }
    window.OrganizaPT.App.toast('PDF removido.');
    openRgpdModal(clientId);
    window.OrganizaPT.App.refreshCurrentView();
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => window.OrganizaPT.App.toast(successMsg));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      window.OrganizaPT.App.toast(successMsg);
    }
  }

  function copyLink(clientId) {
    const client = window.OrganizaPT.Store.getClientById(clientId);
    if (!client) return;
    copyText(getSignatureUrl(client), 'Link do contrato + RGPD copiado!');
  }

  async function downloadArchivedPdf(clientId, contractId) {
    const client = window.OrganizaPT.Store.getClientById(clientId);
    const entry = (client?.contractHistory || []).find((h) => h.id === contractId);
    if (!entry?.rgpdPdf) return;
    await triggerPdfDownload(entry.rgpdPdf, `Contrato_Anterior_${client.nif}.pdf`);
  }

  function copyWhatsAppInvite(clientId) {
    const client = window.OrganizaPT.Store.getClientById(clientId);
    if (!client) return;
    const firstName = client.name.split(' ')[0];
    const contract = buildPlanContractDetails(client);
    const url = getSignatureUrl(client);

    const intro = client.pendingNewContract
      ? `Conforme combinamos a *alteração do seu plano* (de _${client.pendingNewContract.previousPlan}_ para *${contract.planTitle}* — ${contract.billingLabel}), atualizei o nosso *Contrato de Prestação de Serviços + Termo RGPD* (NIF ${client.nif}) com o novo escopo fechado.`
      : `Para sua segurança e transparência total, preparei o nosso *Contrato de Prestação de Serviços de Apoio Administrativo + Termo de Confidencialidade & RGPD* já preenchido com seus dados (NIF ${client.nif}) e o escopo exato do plano *${contract.planTitle}* (${contract.billingLabel}).`;

    const msg = [
      `Olá, ${firstName}! Tudo bem? 😊`,
      ``,
      intro,
      ``,
      `📌 Sem fidelização: pode ser encerrado a qualquer momento sem multa.`,
      ``,
      `Você pode ler todos os detalhes e assinar o novo contrato direto pelo celular neste link seguro:`,
      url,
      ``,
      `Ao assinar, basta clicar no botão verde da página para me enviar o comprovativo aqui no WhatsApp. Qualquer dúvida estou à disposição!`
    ].join('\n');

    copyText(msg, 'Mensagem com link do contrato copiada para o WhatsApp!');
  }

  return {
    openRgpdModal,
    getSignatureUrl,
    copyLink,
    copyWhatsAppInvite,
    downloadSignedPdf,
    removeSignedPdf,
    downloadArchivedPdf
  };
})();

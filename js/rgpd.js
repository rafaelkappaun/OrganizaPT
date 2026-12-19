window.OrganizaPT = window.OrganizaPT || {};

window.OrganizaPT.RGPD = (() => {
  function encodePayload(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function buildTermPayload(client) {
    const Store = window.OrganizaPT.Store;
    const Data = window.OrganizaPT.Data;
    const assistant = Store.getAssistantProfile();
    const typeLabel = (Data.CLIENT_TYPES[client.type] || Data.CLIENT_TYPES.particular).label;

    return {
      v: 1,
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
      }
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
    const sigUrl = getSignatureUrl(client);
    const isLocalFile = window.location.protocol === 'file:';

    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">📄 Termo de Confidencialidade &amp; RGPD Automático</h3>
          <p class="text-xs text-slate-500">Preenchido automaticamente para <strong>${T.escapeHtml(client.name)}</strong> (NIF ${T.escapeHtml(client.nif)})</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>

      <div class="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm">
        <!-- Legal Validity Box (Portugal / eIDAS / CMD) -->
        <div class="p-4 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 space-y-1.5">
          <div class="font-bold text-sky-900">⚖️ Validade Jurídica em Portugal (Regulamento Europeu eIDAS &amp; RGPD)</div>
          <p class="leading-relaxed">
            <strong>1. Link de Assinatura Eletrónica:</strong> Válido em Portugal para Termos de Confidencialidade e Autorização RGPD (Regulamento UE n.º 910/2014 — eIDAS e DL n.º 12/2021). O cliente assina no celular, gerando carimbo de data/hora e código criptográfico <strong>SHA-256</strong>.
          </p>
          <p class="leading-relaxed">
            <strong>2. Validade Máxima (Assinatura Qualificada):</strong> Se desejar equiparação a reconhecimento presencial em cartório, baixe o PDF abaixo e peça ao cliente para assinar gratuitamente com a <strong>Chave Móvel Digital (CMD)</strong> em <em>autenticacao.gov.pt</em>.
          </p>
        </div>

        <!-- Assistant Identification (Editable) -->
        <form id="assistant-profile-form" class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-bold text-slate-800 uppercase">Seus Dados no Termo (Assistente)</div>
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
          <div class="text-xs font-bold text-emerald-950 uppercase">🔗 Link Direto para o Cliente Assinar Online</div>
          ${
            isLocalFile
              ? `<div class="p-2.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-medium">
                  ⚠️ Você está abrindo o sistema localmente (<code>file://</code>). Publique na <strong>Netlify</strong> para gerar um link <code>https://...</code> que o cliente consiga abrir no celular!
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
              👁 Abrir Página do Termo / PDF ↗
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
            <label class="block text-xs text-slate-600 mb-1">Anexar PDF assinado (pelo link, Chave Móvel Digital ou manual — máx. 2 MB):</label>
            <input id="rgpd-pdf-upload" type="file" accept="application/pdf,image/*" class="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-teal-100 file:text-teal-800 hover:file:bg-teal-200" />
          </div>
        </div>

        <!-- Record Returned Verification Code -->
        <form id="rgpd-verify-form" class="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
          <div class="text-xs font-bold text-slate-800 uppercase">✅ Registrar Assinatura Recebida do Cliente</div>
          <p class="text-xs text-slate-500">Quando o cliente assinar pelo link (ou via Chave Móvel Digital), cole o código de verificação recebido no WhatsApp abaixo para concluir o status RGPD:</p>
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
              ✓ Confirmar Termo Assinado
            </button>
          </div>
        </form>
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
      window.OrganizaPT.App.toast('Seus dados foram salvos e o link de assinatura foi atualizado!');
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
      window.OrganizaPT.App.toast('Termo RGPD registrado como Assinado!');
      window.OrganizaPT.App.refreshCurrentView();
    });

    document.getElementById('rgpd-pdf-upload')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        alert('O arquivo excede 2 MB. Por favor, compacte o PDF ou salve uma versão menor para armazenar localmente.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        Store.saveRgpdPdf(clientId, { fileName: file.name, dataUrl: reader.result });
        window.OrganizaPT.App.toast('PDF assinado salvo no cadastro do cliente!');
        openRgpdModal(clientId);
        window.OrganizaPT.App.refreshCurrentView();
      };
      reader.readAsDataURL(file);
    });
  }

  function downloadSignedPdf(clientId) {
    const client = window.OrganizaPT.Store.getClientById(clientId);
    if (!client || !client.rgpdPdf?.dataUrl) return;
    const a = document.createElement('a');
    a.href = client.rgpdPdf.dataUrl;
    a.download = client.rgpdPdf.fileName || `Termo_RGPD_${client.nif}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function removeSignedPdf(clientId) {
    if (!confirm('Deseja remover o PDF anexado deste cliente?')) return;
    window.OrganizaPT.Store.removeRgpdPdf(clientId);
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
    copyText(getSignatureUrl(client), 'Link de assinatura copiado!');
  }

  function copyWhatsAppInvite(clientId) {
    const client = window.OrganizaPT.Store.getClientById(clientId);
    if (!client) return;
    const firstName = client.name.split(' ')[0];
    const url = getSignatureUrl(client);

    const msg = [
      `Olá, ${firstName}! Tudo bem? 😊`,
      ``,
      `Para sua segurança e conformidade com o *RGPD em Portugal*, preparei o nosso *Termo de Confidencialidade e Autorização de Organização Fiscal* já preenchido com seus dados (NIF ${client.nif}).`,
      ``,
      `Você pode ler e assinar direto pelo celular neste link seguro:`,
      url,
      ``,
      `Ao assinar, basta clicar no botão verde da página para me enviar o comprovativo aqui no WhatsApp. Qualquer dúvida estou à disposição!`
    ].join('\n');

    copyText(msg, 'Mensagem com link de assinatura copiada para o WhatsApp!');
  }

  return {
    openRgpdModal,
    getSignatureUrl,
    copyLink,
    copyWhatsAppInvite,
    downloadSignedPdf,
    removeSignedPdf
  };
})();

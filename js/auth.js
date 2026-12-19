window.OrganizaPT = window.OrganizaPT || {};

window.OrganizaPT.Auth = (() => {
  const CFG_STORAGE_KEY = 'organizapt_supabase_cfg_v1';
  let client = null;
  let currentUser = null;
  let mfaVerified = false;
  let syncTimer = null;
  let syncStatus = 'local'; // 'local' | 'syncing' | 'synced' | 'error'

  function getConfig() {
    const fileCfg = window.OrganizaPT.SupabaseConfig || {};
    if (fileCfg.URL && fileCfg.ANON_KEY) {
      return {
        url: fileCfg.URL.trim(),
        anonKey: fileCfg.ANON_KEY.trim(),
        require2fa: fileCfg.REQUIRE_2FA !== false,
        source: 'file'
      };
    }
    try {
      const raw = localStorage.getItem(CFG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.url && parsed?.anonKey) {
          return {
            url: parsed.url.trim(),
            anonKey: parsed.anonKey.trim(),
            require2fa: parsed.require2fa !== false,
            source: 'local'
          };
        }
      }
    } catch (_) {}
    return null;
  }

  function isConfigured() {
    return Boolean(getConfig() && window.supabase && typeof window.supabase.createClient === 'function');
  }

  function initClient() {
    const cfg = getConfig();
    if (!cfg || !window.supabase) return null;
    if (!client) {
      client = window.supabase.createClient(cfg.url, cfg.anonKey);
    }
    return client;
  }

  async function init() {
    updateSidebarAuthUI();
    if (!isConfigured()) {
      showAppShell();
      return false;
    }

    initClient();
    showAuthScreen('<div class="text-center py-8 text-sm text-slate-500">🔐 Verificando sessão segura...</div>');

    try {
      const { data } = await client.auth.getSession();
      if (!data?.session) {
        renderLoginView();
        return false;
      }
      currentUser = data.session.user;
      await checkMfaAndProceed();
      return true;
    } catch (err) {
      console.error('Erro ao inicializar Supabase Auth:', err);
      renderLoginView('Não foi possível conectar ao servidor de autenticação. Verifique sua conexão ou configuração do Supabase.');
      return false;
    }
  }

  async function checkMfaAndProceed() {
    const cfg = getConfig();
    if (!cfg?.require2fa) {
      mfaVerified = true;
      await finishUnlockAndSync();
      return;
    }

    const { data: aalData, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) {
      renderLoginView(`Erro ao verificar 2FA: ${error.message}`);
      return;
    }

    if (aalData.currentLevel === 'aal2') {
      mfaVerified = true;
      await finishUnlockAndSync();
      return;
    }

    if (aalData.nextLevel === 'aal2') {
      // User already has TOTP enrolled -> ask for 6-digit code
      renderMfaVerifyView();
      return;
    }

    // User has no 2FA enrolled yet -> mandatory TOTP QR Code enrollment
    await renderMfaEnrollView();
  }

  async function finishUnlockAndSync() {
    await loadCloudWorkspace();
    hideAuthScreen();
    showAppShell();
    updateSidebarAuthUI();
    window.OrganizaPT.App.refreshCurrentView();
  }

  // ==================== CLOUD SYNC ====================
  async function loadCloudWorkspace() {
    if (!client || !currentUser) return;
    setSyncStatus('syncing');
    try {
      const { data, error } = await client
        .from('organizapt_workspaces')
        .select('payload, updated_at')
        .eq('user_id', currentUser.id)
        .maybeSingle();

      if (error) throw error;

      if (data && data.payload && Array.isArray(data.payload.clients)) {
        window.OrganizaPT.Store.replaceStateFromCloud(data.payload);
        setSyncStatus('synced');
      } else {
        // First cloud login: push current local workspace up to cloud
        await pushNowToCloud(window.OrganizaPT.Store.getState());
      }
    } catch (err) {
      console.error('Erro ao carregar dados da nuvem:', err);
      setSyncStatus('error');
      window.OrganizaPT.App.toast('Aviso: falha ao sincronizar com a nuvem (verifique se rodou o schema.sql no Supabase).');
    }
  }

  function scheduleSyncToCloud(stateObj) {
    if (!client || !currentUser || !mfaVerified) return;
    setSyncStatus('syncing');
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      pushNowToCloud(stateObj);
    }, 650);
  }

  async function pushNowToCloud(stateObj) {
    if (!client || !currentUser) return;
    try {
      const { error } = await client.from('organizapt_workspaces').upsert(
        {
          user_id: currentUser.id,
          payload: stateObj,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id' }
      );
      if (error) throw error;
      setSyncStatus('synced');
    } catch (err) {
      console.error('Erro ao salvar na nuvem:', err);
      setSyncStatus('error');
    }
  }

  function setSyncStatus(status) {
    syncStatus = status;
    updateSidebarAuthUI();
  }

  // ==================== AUTH SCREEN VIEWS ====================
  function showAuthScreen(innerHtml) {
    const screen = document.getElementById('auth-screen');
    const card = document.getElementById('auth-card-body');
    const shell = document.getElementById('app-shell');
    if (shell) shell.classList.add('hidden');
    if (screen && card) {
      card.innerHTML = innerHtml;
      screen.classList.remove('hidden');
      screen.classList.add('flex');
    }
  }

  function hideAuthScreen() {
    const screen = document.getElementById('auth-screen');
    if (screen) {
      screen.classList.add('hidden');
      screen.classList.remove('flex');
    }
  }

  function showAppShell() {
    const shell = document.getElementById('app-shell');
    if (shell) shell.classList.remove('hidden');
  }

  function renderLoginView(errorMsg = '', isSignup = false) {
    const T = window.OrganizaPT.Tooltips;
    showAuthScreen(`
      <div class="space-y-5">
        <div class="text-center">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center font-extrabold text-lg shadow-md">PT</div>
          <h1 class="text-xl font-extrabold text-slate-900 mt-3">OrganizaPT — Acesso Seguro</h1>
          <p class="text-xs text-slate-500 mt-1">${isSignup ? 'Crie sua conta de administrador (após criar, desative novos cadastros no Supabase)' : 'Entre com seu e-mail, senha e código 2FA (Authenticator)'}</p>
        </div>

        ${
          errorMsg
            ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">${T.escapeHtml(errorMsg)}</div>`
            : ''
        }

        <form id="supabase-login-form" class="space-y-3.5 text-sm">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">E-mail</label>
            <input name="email" type="email" required autocomplete="email" placeholder="seu@email.com" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Senha</label>
            <input name="password" type="password" required minlength="6" autocomplete="${isSignup ? 'new-password' : 'current-password'}" placeholder="••••••••" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
          </div>
          <button type="submit" id="auth-submit-btn" class="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-sm transition-colors">
            ${isSignup ? 'Criar Conta Segura' : '🔐 Entrar com Segurança'}
          </button>
        </form>

        <div class="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
          <button type="button" id="toggle-signup-btn" class="text-teal-700 font-semibold hover:underline">
            ${isSignup ? '← Já tenho conta (Entrar)' : 'Primeiro acesso? Criar conta'}
          </button>
          <button type="button" onclick="OrganizaPT.Auth.openSetupModal()" class="text-slate-500 hover:text-slate-800">
            ⚙️ Config. Supabase
          </button>
        </div>
      </div>
    `);

    document.getElementById('toggle-signup-btn')?.addEventListener('click', () => {
      renderLoginView('', !isSignup);
    });

    document.getElementById('supabase-login-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('auth-submit-btn');
      if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ Autenticando...';
      }
      const fd = new FormData(e.target);
      const email = String(fd.get('email') || '').trim();
      const password = String(fd.get('password') || '');

      try {
        if (isSignup) {
          const { data, error } = await client.auth.signUp({ email, password });
          if (error) throw error;
          if (!data.session) {
            renderLoginView('Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.', false);
            return;
          }
          currentUser = data.user;
          await checkMfaAndProceed();
        } else {
          const { data, error } = await client.auth.signInWithPassword({ email, password });
          if (error) throw error;
          currentUser = data.user;
          await checkMfaAndProceed();
        }
      } catch (err) {
        renderLoginView(err.message || 'Falha na autenticação.', isSignup);
      }
    });
  }

  async function renderMfaEnrollView(errorMsg = '') {
    const T = window.OrganizaPT.Tooltips;
    showAuthScreen('<div class="text-center py-8 text-sm text-slate-500">🔑 Gerando QR Code de Autenticação em Dois Fatores (2FA)...</div>');

    try {
      // Remove any unverified stale factors first
      const { data: factors } = await client.auth.mfa.listFactors();
      const unverified = (factors?.all || []).filter((f) => f.status === 'unverified');
      for (const f of unverified) {
        try {
          await client.auth.mfa.unenroll({ factorId: f.id });
        } catch (_) {}
      }

      const { data: enrollData, error } = await client.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `OrganizaPT (${new Date().toISOString().slice(0, 10)})`
      });
      if (error) throw error;

      const factorId = enrollData.id;
      const qrCode = enrollData.totp.qr_code;
      const secret = enrollData.totp.secret;

      showAuthScreen(`
        <div class="space-y-4">
          <div class="text-center">
            <span class="px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-bold">Passo Obrigatório de Segurança</span>
            <h2 class="text-lg font-extrabold text-slate-900 mt-2">Ativar 2FA (Dois Fatores)</h2>
            <p class="text-xs text-slate-500 mt-1">Escaneie o QR Code abaixo no <strong>Google Authenticator</strong>, <strong>Microsoft Authenticator</strong> ou <strong>Authy</strong>.</p>
          </div>

          ${
            errorMsg
              ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">${T.escapeHtml(errorMsg)}</div>`
              : ''
          }

          <div class="flex flex-col items-center bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <img src="${qrCode}" alt="QR Code 2FA" class="w-44 h-44 rounded-lg bg-white p-2 border border-slate-200" />
            <div class="mt-2.5 text-[11px] text-slate-500">Ou digite a chave secreta manualmente:</div>
            <code class="mt-1 px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-mono font-bold text-slate-800 select-all break-all text-center">${T.escapeHtml(secret)}</code>
          </div>

          <form id="mfa-enroll-verify-form" class="space-y-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Digite o código de 6 dígitos gerado no app:</label>
              <input name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="one-time-code" placeholder="000000" class="w-full text-center tracking-[0.4em] font-mono text-xl font-extrabold px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-teal-500" />
            </div>
            <button type="submit" id="mfa-enroll-btn" class="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-sm">
              ✓ Ativar 2FA e Entrar no Sistema
            </button>
          </form>

          <div class="text-center">
            <button type="button" onclick="OrganizaPT.Auth.logout()" class="text-xs text-slate-500 hover:text-rose-600 underline">Sair e trocar de conta</button>
          </div>
        </div>
      `);

      document.getElementById('mfa-enroll-verify-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('mfa-enroll-btn');
        if (btn) {
          btn.disabled = true;
          btn.textContent = '⏳ Validando código...';
        }
        const code = String(new FormData(e.target).get('code') || '').replace(/\D/g, '');
        try {
          const { error: verErr } = await client.auth.mfa.challengeAndVerify({ factorId, code });
          if (verErr) throw verErr;
          mfaVerified = true;
          window.OrganizaPT.App.toast('2FA ativado com sucesso!');
          await finishUnlockAndSync();
        } catch (err) {
          renderMfaEnrollView(err.message || 'Código inválido. Tente novamente com o código atual do app.');
        }
      });
    } catch (err) {
      renderLoginView(`Erro ao configurar 2FA: ${err.message}`);
    }
  }

  async function renderMfaVerifyView(errorMsg = '') {
    const T = window.OrganizaPT.Tooltips;
    showAuthScreen(`
      <div class="space-y-5">
        <div class="text-center">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-indigo-600 text-white flex items-center justify-center text-xl shadow-md">🛡️</div>
          <h2 class="text-lg font-extrabold text-slate-900 mt-3">Verificação em Dois Fatores (2FA)</h2>
          <p class="text-xs text-slate-500 mt-1">Abra seu aplicativo Authenticator e digite o código de 6 dígitos para <strong>${T.escapeHtml(currentUser?.email || '')}</strong>.</p>
        </div>

        ${
          errorMsg
            ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">${T.escapeHtml(errorMsg)}</div>`
            : ''
        }

        <form id="mfa-verify-form" class="space-y-3.5">
          <input name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autofocus autocomplete="one-time-code" placeholder="000000" class="w-full text-center tracking-[0.45em] font-mono text-2xl font-extrabold px-3.5 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          <button type="submit" id="mfa-verify-btn" class="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm">
            🔓 Verificar Código e Entrar
          </button>
        </form>

        <div class="text-center">
          <button type="button" onclick="OrganizaPT.Auth.logout()" class="text-xs text-slate-500 hover:text-rose-600 underline">Cancelar e sair</button>
        </div>
      </div>
    `);

    document.getElementById('mfa-verify-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('mfa-verify-btn');
      if (btn) {
        btn.disabled = true;
        btn.textContent = '⏳ Verificando...';
      }
      const code = String(new FormData(e.target).get('code') || '').replace(/\D/g, '');
      try {
        const { data: factors, error: listErr } = await client.auth.mfa.listFactors();
        if (listErr) throw listErr;
        const totp = (factors?.totp || []).find((f) => f.status === 'verified');
        if (!totp) throw new Error('Nenhum fator 2FA verificado encontrado.');

        const { error: verErr } = await client.auth.mfa.challengeAndVerify({ factorId: totp.id, code });
        if (verErr) throw verErr;

        mfaVerified = true;
        await finishUnlockAndSync();
      } catch (err) {
        renderMfaVerifyView(err.message || 'Código 2FA incorreto ou expirado.');
      }
    });
  }

  async function logout() {
    window.OrganizaPT.Vault?.lock();
    currentUser = null;
    mfaVerified = false;
    if (client) {
      try {
        await client.auth.signOut();
      } catch (_) {}
    }
    if (isConfigured()) {
      renderLoginView();
    } else {
      window.OrganizaPT.App.toast('Sessão encerrada.');
    }
    updateSidebarAuthUI();
  }

  // ==================== SIDEBAR STATUS & SETUP MODAL ====================
  function updateSidebarAuthUI() {
    const box = document.getElementById('sidebar-auth-box');
    if (!box) return;
    const T = window.OrganizaPT.Tooltips;

    if (currentUser && mfaVerified) {
      const badge =
        syncStatus === 'syncing'
          ? '<span class="text-amber-300">⏳ Sincronizando...</span>'
          : syncStatus === 'error'
          ? '<span class="text-rose-300">⚠ Erro de sync</span>'
          : '<span class="text-emerald-300">☁️ Nuvem OK · 2FA ✓</span>';

      box.innerHTML = `
        <div class="bg-slate-800/80 rounded-xl p-3 border border-slate-700/70 space-y-2">
          <div class="flex items-center justify-between text-[11px] font-semibold">
            ${badge}
          </div>
          <div class="text-xs text-slate-300 truncate">${T.escapeHtml(currentUser.email)}</div>
          <button type="button" onclick="OrganizaPT.Auth.logout()" class="w-full py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/30 text-xs font-semibold transition-colors">
            Sair (Bloquear Acesso)
          </button>
        </div>
      `;
    } else {
      box.innerHTML = `
        <button type="button" onclick="OrganizaPT.Auth.openSetupModal()" class="w-full p-3 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/30 text-left transition-colors">
          <div class="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
            <span>🔐</span> Ativar Login + 2FA (Nuvem)
          </div>
          <div class="text-[11px] text-slate-300 mt-0.5">Conecte seu Supabase gratuito</div>
        </button>
      `;
    }
  }

  function openSetupModal() {
    const T = window.OrganizaPT.Tooltips;
    const cfg = getConfig() || { url: '', anonKey: '', require2fa: true };

    const html = `
      <div class="p-5 sm:p-6 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 class="text-lg font-bold text-slate-900">🔐 Configurar Login + 2FA &amp; Nuvem (Supabase)</h3>
          <p class="text-xs text-slate-500">Conecte seu projeto gratuito do Supabase para ativar Login, 2FA (Authenticator) e sincronização PC ↔ Celular</p>
        </div>
        <button type="button" onclick="OrganizaPT.App.closeModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100">✕</button>
      </div>

      <form id="supabase-setup-form" class="p-5 sm:p-6 overflow-y-auto space-y-4 text-sm">
        <div class="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-950 space-y-1.5">
          <div class="font-bold text-sky-900">📋 Passos rápidos no Supabase (gratuito):</div>
          <ol class="list-decimal list-inside space-y-1">
            <li>Crie um projeto em <strong>supabase.com</strong>.</li>
            <li>No menu <strong>SQL Editor</strong>, cole e execute o arquivo <code>supabase/schema.sql</code> deste projeto.</li>
            <li>Em <strong>Project Settings → API</strong>, copie a <strong>Project URL</strong> e a <strong>anon public key</strong> abaixo.</li>
            <li>Após criar sua conta aqui, desative <em>Allow new users to sign up</em> em <strong>Authentication → Providers</strong> para ninguém mais poder se cadastrar!</li>
          </ol>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Supabase Project URL *</label>
          <input name="url" type="url" required value="${T.escapeHtml(cfg.url)}" placeholder="https://xxxxxxxxxxxx.supabase.co" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Supabase Anon / Publishable Key *</label>
          <input name="anonKey" type="text" required value="${T.escapeHtml(cfg.anonKey)}" placeholder="eyJhbGciOiJIUzI1NiIs..." class="w-full px-3.5 py-2 rounded-xl border border-slate-300 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>

        <label class="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input name="require2fa" type="checkbox" class="w-4 h-4 accent-indigo-600" ${cfg.require2fa ? 'checked' : ''} />
          <span><strong>Exigir 2FA (Google Authenticator / Authy)</strong> em todo login (Recomendado)</span>
        </label>

        <div class="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          ${
            cfg.source === 'local'
              ? `<button type="button" onclick="OrganizaPT.Auth.disconnectLocalConfig()" class="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold">Desconectar</button>`
              : '<span></span>'
          }
          <div class="flex gap-2">
            <button type="button" onclick="OrganizaPT.App.closeModal()" class="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm">Cancelar</button>
            <button type="submit" class="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-xs">
              🔐 Salvar e Ativar Login + 2FA
            </button>
          </div>
        </div>
      </form>
    `;

    window.OrganizaPT.App.openModal(html);

    document.getElementById('supabase-setup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      localStorage.setItem(
        CFG_STORAGE_KEY,
        JSON.stringify({
          url: String(fd.get('url') || '').trim(),
          anonKey: String(fd.get('anonKey') || '').trim(),
          require2fa: fd.get('require2fa') === 'on'
        })
      );
      client = null;
      window.OrganizaPT.App.closeModal();
      window.OrganizaPT.App.toast('Supabase conectado! Redirecionando para o Login Seguro...');
      init();
    });
  }

  function disconnectLocalConfig() {
    if (!confirm('Deseja desconectar o Supabase deste navegador e voltar ao modo local?')) return;
    localStorage.removeItem(CFG_STORAGE_KEY);
    client = null;
    currentUser = null;
    mfaVerified = false;
    window.OrganizaPT.App.closeModal();
    hideAuthScreen();
    showAppShell();
    updateSidebarAuthUI();
    window.OrganizaPT.App.toast('Desconectado do Supabase (modo local).');
  }

  return {
    init,
    isConfigured,
    scheduleSyncToCloud,
    logout,
    openSetupModal,
    disconnectLocalConfig
  };
})();

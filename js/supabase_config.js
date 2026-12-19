window.OrganizaPT = window.OrganizaPT || {};

/**
 * Configuração do Supabase (Login Real + 2FA TOTP + Banco em Nuvem)
 *
 * Cole abaixo a URL e a Publishable/Anon Key do seu projeto Supabase
 * (Settings -> API no painel do Supabase).
 * Nota: A "anon key" é pública por design — a proteção real dos dados é feita
 * pelo PostgreSQL Row Level Security (RLS) + Login + 2FA no servidor.
 */
window.OrganizaPT.SupabaseConfig = {
  URL: '', // Ex.: 'https://xxxxxxxxxxxx.supabase.co'
  ANON_KEY: '', // Ex.: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
  REQUIRE_2FA: true // Exige ativação e verificação de 2FA (Google Authenticator / Authy)
};

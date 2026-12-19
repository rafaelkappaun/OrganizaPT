-- =====================================================================
-- OrganizaPT — Schema Supabase (PostgreSQL + Row Level Security + 2FA)
-- Execute este script uma única vez no SQL Editor do seu projeto Supabase
-- =====================================================================

-- 1. Tabela principal do workspace do assistente (1 linha por usuário autenticado)
create table if not exists public.organizapt_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Ativar Row Level Security (obrigatório para proteger dados RGPD)
alter table public.organizapt_workspaces enable row level security;

-- Remover políticas antigas se reexecutar o script
drop policy if exists "Usuario le apenas proprio workspace" on public.organizapt_workspaces;
drop policy if exists "Usuario insere apenas proprio workspace" on public.organizapt_workspaces;
drop policy if exists "Usuario atualiza apenas proprio workspace" on public.organizapt_workspaces;
drop policy if exists "Usuario deleta apenas proprio workspace" on public.organizapt_workspaces;

-- Políticas de segurança: somente o próprio usuário autenticado acessa seus dados
create policy "Usuario le apenas proprio workspace"
  on public.organizapt_workspaces
  for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Usuario insere apenas proprio workspace"
  on public.organizapt_workspaces
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Usuario atualiza apenas proprio workspace"
  on public.organizapt_workspaces
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Usuario deleta apenas proprio workspace"
  on public.organizapt_workspaces
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- =====================================================================
-- OPCIONAL (SEGURANÇA MÁXIMA - EXIGIR 2FA NO BANCO DE DADOS):
-- Depois de fazer seu primeiro login e ativar o 2FA (QR Code no app),
-- você pode rodar as linhas abaixo para que o banco RECUSARÁ qualquer
-- leitura sem o código 2FA (AAL2) verificado no servidor:
--
-- drop policy if exists "Usuario le apenas proprio workspace" on public.organizapt_workspaces;
-- create policy "Usuario le apenas proprio workspace"
--   on public.organizapt_workspaces for select to authenticated
--   using (auth.uid() = user_id and (auth.jwt()->>'aal') = 'aal2');
-- =====================================================================

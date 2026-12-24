create table mercados (
  id bigint generated always as identity primary key,
  nome text not null unique,
  url_fonte text
);

create table publicacoes (
  id bigint generated always as identity primary key,
  mercado_id bigint not null references mercados(id),
  url_imagem text not null unique,          -- evita ler a mesma imagem duas vezes
  lida_em timestamptz,                      -- null = ainda não processada
  criada_em timestamptz not null default now()
);

create table ofertas (
  id bigint generated always as identity primary key,
  publicacao_id bigint not null references publicacoes(id) on delete cascade,
  produto text not null,
  marca text,
  quantidade numeric check (quantidade > 0),
  unidade text check (unidade in ('g','kg','ml','l')),
  preco numeric(10,2) not null check (preco > 0),
  preco_por text not null check (preco_por in ('unidade','kg')),
  validade_inicio date,
  validade_fim date,
  duvida text,
  aprovada boolean not null default false
);

-- Segurança: o público só lê o que está aprovado e válido
alter table mercados enable row level security;
alter table publicacoes enable row level security;
alter table ofertas enable row level security;

create policy "ler mercados" on mercados
  for select using (true);

create policy "ler publicacoes" on publicacoes
  for select using (true);

create policy "ler ofertas validas" on ofertas
  for select using (
    aprovada
    and (now() at time zone 'America/Fortaleza')::date
        between validade_inicio and validade_fim
  );

insert into mercados (nome, url_fonte)
values ('Atacadão Vicunha', 'https://atacadaovicunha.com.br/encarte-do-mes/');

-- Permissões de acesso pela API
grant select on mercados, publicacoes, ofertas to anon, authenticated;
grant all on mercados, publicacoes, ofertas to service_role;

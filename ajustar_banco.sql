-- Rode depois de criar_tabelas_ofertas.sql
alter table publicacoes
  add column if not exists validade_inicio date,
  add column if not exists validade_fim date;

insert into mercados (nome, url_fonte)
values (
  'Nosso Atacarejo - Currais Novos',
  'https://cdn.nossoatacarejo.com.br/official-website/flyers/data-backup/flyers_store_8.json'
)
on conflict (nome) do update set url_fonte = excluded.url_fonte;

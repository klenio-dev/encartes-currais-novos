-- Execute no SQL Editor do Supabase antes de publicar whatsapp_ofertas.ts.
create extension if not exists unaccent with schema extensions;

create table if not exists public.whatsapp_eventos (
  id text primary key,
  criado_em timestamptz not null default now(),
  processando_ate timestamptz,
  respondido_em timestamptz
);

alter table public.whatsapp_eventos enable row level security;
revoke all on public.whatsapp_eventos from public, anon, authenticated;
grant all on public.whatsapp_eventos to service_role;

create or replace function public.reservar_mensagem_whatsapp(p_message_id text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  reservada boolean;
begin
  delete from public.whatsapp_eventos
  where respondido_em < now() - interval '30 days'
    or (respondido_em is null and criado_em < now() - interval '2 days');

  insert into public.whatsapp_eventos (id, processando_ate)
  values (p_message_id, now() + interval '2 minutes')
  on conflict (id) do update
    set criado_em = now(),
        processando_ate = now() + interval '2 minutes'
    where whatsapp_eventos.respondido_em is null
      and (
        whatsapp_eventos.processando_ate is null
        or whatsapp_eventos.processando_ate < now()
      )
  returning true into reservada;

  return coalesce(reservada, false);
end;
$$;

revoke all on function public.reservar_mensagem_whatsapp(text) from public, anon, authenticated;
grant execute on function public.reservar_mensagem_whatsapp(text) to service_role;

create or replace function public.buscar_ofertas_whatsapp(
  p_termos text[],
  p_mercado text,
  p_hoje date
)
returns table (
  oferta_id bigint,
  produto text,
  marca text,
  quantidade numeric,
  unidade text,
  preco numeric,
  preco_por text,
  validade_inicio date,
  validade_fim date,
  mercado text,
  encarte_url text
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select
    o.id,
    o.produto,
    o.marca,
    o.quantidade,
    o.unidade,
    o.preco,
    o.preco_por,
    o.validade_inicio,
    o.validade_fim,
    m.nome,
    p.url_imagem
  from public.ofertas o
  join public.publicacoes p on p.id = o.publicacao_id
  join public.mercados m on m.id = p.mercado_id
  where o.aprovada = true
    and o.validade_inicio <= p_hoje
    and o.validade_fim >= p_hoje
    and (p_mercado is null or extensions.unaccent(lower(m.nome))
      like '%' || extensions.unaccent(lower(p_mercado)) || '%')
    and (
      coalesce(cardinality(p_termos), 0) = 0
      or exists (
        select 1
        from unnest(p_termos) as termo
        where extensions.unaccent(lower(o.produto))
            like '%' || extensions.unaccent(lower(termo)) || '%'
          or extensions.unaccent(lower(coalesce(o.marca, '')))
            like '%' || extensions.unaccent(lower(termo)) || '%'
      )
    )
  order by o.preco asc, o.produto asc
  limit 200;
$$;

revoke all on function public.buscar_ofertas_whatsapp(text[], text, date) from public, anon, authenticated;
grant execute on function public.buscar_ofertas_whatsapp(text[], text, date) to service_role;

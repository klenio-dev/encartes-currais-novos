-- Permite consultar ofertas aprovadas em qualquer data, sem expor ofertas pendentes.
drop policy if exists "ler ofertas validas" on ofertas;

create policy "ler ofertas aprovadas"
  on ofertas
  for select
  to anon, authenticated
  using (aprovada);

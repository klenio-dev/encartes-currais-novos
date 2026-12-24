-- Troque o e-mail abaixo pelo e-mail da conta administradora no Supabase.
create policy "admin gerencia ofertas" on ofertas
  for all to authenticated
  using ((auth.jwt() ->> 'email') = 'SEU_EMAIL_ADMIN@exemplo.com')
  with check ((auth.jwt() ->> 'email') = 'SEU_EMAIL_ADMIN@exemplo.com');

grant update, delete on ofertas to authenticated;

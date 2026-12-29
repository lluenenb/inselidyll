-- Wer einen Raum eröffnet hat, darf ihn löschen. Beutel und Stapel verschwinden durch den Fremdschlüssel mit.
grant delete on public.rooms to authenticated;
create policy "Raum löschen, wer ihn eröffnet hat" on public.rooms for delete
  to authenticated using ((select auth.uid()) = host);

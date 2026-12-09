-- An empty version means the account has not accepted the published terms.
alter table public.profiles add column terms_version date;

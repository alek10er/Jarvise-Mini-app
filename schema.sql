create table if not exists public.users (
  telegram_id bigint primary key,
  first_name text not null,
  last_name text default '-',
  subscription_key text,
  key_expiry timestamp,
  device_count integer default 0
);

-- Contact form rate limit.
--
--   contact_sends:  one row per message sent through the contact form, used to limit
--                   how many messages one visitor can send per hour. Stores only a
--                   keyed hash of the visitor's IP address (not the address itself) and
--                   the time. No names, emails or message text: those only go to the
--                   shop's inbox. The server deletes rows older than a day.
--
-- Access rules: nobody but the site's server code (secret key) can read or write it.
-- Row level security is on with no policies, and the browser roles have no grants.

create table public.contact_sends (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
alter table public.contact_sends enable row level security;

create index contact_sends_ip_hash_created_at_idx on public.contact_sends (ip_hash, created_at);
create index contact_sends_created_at_idx on public.contact_sends (created_at);

revoke all on public.contact_sends from anon, authenticated;

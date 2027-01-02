-- Logins used to be name@spendlog.app, a placeholder domain nobody here owns.
-- This moves them to name@dime.tgoyal.me. Names, secrets and data don't change.
-- Needed once, and only for a database with accounts made before this.

begin;

update auth.identities
set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(replace(identity_data->>'email', '@spendlog.app', '@dime.tgoyal.me')))
where provider = 'email' and identity_data->>'email' like '%@spendlog.app';

update auth.users
set email = replace(email, '@spendlog.app', '@dime.tgoyal.me')
where email like '%@spendlog.app';

commit;

select
  count(*) filter (where email like '%@dime.tgoyal.me') as moved,
  count(*) filter (where email like '%@spendlog.app') as left_behind
from auth.users;

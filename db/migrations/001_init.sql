-- RS Matrimony schema. Every table has a primary key, created_at, and updated_at where rows change.
create extension if not exists citext;
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create type user_status as enum ('active','suspended','deleted');
create type gender as enum ('male','female');
create type profile_status as enum ('draft','pending','changes_requested','approved','rejected');
create type review_status as enum ('pending','approved','rejected');
create type interest_status as enum ('pending','accepted','declined','withdrawn');
create type payment_status as enum ('pending','paid','failed','cancelled','chargeback');
create type membership_status as enum ('active','expired','cancelled');
create type reg_source as enum ('direct','facebook','whatsapp','referral','other');
create type admin_role as enum ('super_admin','moderator','support','finance','content');

-- ---------- Accounts ----------
create table users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 100),
  email citext unique,
  email_verified_at timestamptz,
  phone text unique check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified_at timestamptz,
  whatsapp_number text check (whatsapp_number ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_consent_at timestamptz,
  email_updates boolean not null default true,
  password_hash text,
  facebook_id text unique,
  status user_status not null default 'active',
  status_reason text,
  deleted_at timestamptz,
  last_login_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index users_created_idx on users (created_at desc);
create index users_status_idx on users (status);
create index users_name_trgm on users using gin (full_name gin_trgm_ops);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index sessions_user_idx on sessions (user_id);

create table otp_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  purpose text not null check (purpose in ('phone','email','reset')),
  target text not null,
  code_hash text not null,
  attempts int not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index otp_lookup_idx on otp_codes (user_id, purpose, created_at desc);

create table rate_limits (
  key text primary key,
  hits int not null,
  reset_at timestamptz not null
);

-- ---------- Profiles ----------
create sequence profile_display_seq start 100001;
create table user_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users on delete cascade, -- one profile per account
  display_id text not null unique default 'RS' || nextval('profile_display_seq'),
  gender gender,
  date_of_birth date check (date_of_birth > date '1920-01-01'),
  height_cm int check (height_cm between 120 and 230),
  marital_status text,
  religion text,
  community text,
  mother_tongue text,
  nationality text,
  country text,
  city text,
  about text check (char_length(about) <= 1500),
  status profile_status not null default 'draft',
  completion int not null default 0 check (completion between 0 and 100),
  name_visibility text not null default 'id' check (name_visibility in ('first','full','id')),
  photo_privacy text not null default 'members' check (photo_privacy in ('members','accepted','hidden')),
  show_income boolean not null default false,
  searchable boolean not null default true,
  record_views boolean not null default true,
  feature_publicly boolean not null default false,
  privacy_accepted_at timestamptz,
  terms_accepted_at timestamptz,
  terms_version text,
  submitted_at timestamptz,
  approved_at timestamptz,
  review_note text,
  edited_since_review boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_match_idx on user_profiles (gender, date_of_birth) where status = 'approved' and searchable;
create index profiles_status_idx on user_profiles (status, submitted_at);
create index profiles_location_idx on user_profiles (country, city);
create index profiles_religion_idx on user_profiles (religion);

-- Adults only, enforced in the database as well as the app.
create or replace function enforce_adult() returns trigger language plpgsql as $$
begin
  if new.date_of_birth is not null and new.date_of_birth > (current_date - interval '18 years') then
    raise exception 'members must be 18 or older' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger profiles_adult before insert or update of date_of_birth on user_profiles
  for each row execute function enforce_adult();

create table education_details (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references user_profiles on delete cascade,
  qualification text, institution text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table career_details (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references user_profiles on delete cascade,
  occupation text, company text, employment_country text,
  monthly_income numeric(12,2) check (monthly_income >= 0), income_currency text default 'LKR',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table family_details (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references user_profiles on delete cascade,
  father_occupation text, mother_occupation text, siblings int check (siblings between 0 and 20),
  family_type text, family_background text check (char_length(family_background) <= 1000),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table lifestyle_details (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references user_profiles on delete cascade,
  food text, smoking text, drinking text,
  hobbies text[] not null default '{}', interests text[] not null default '{}',
  languages text[] not null default '{}', outlook text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table partner_preferences (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references user_profiles on delete cascade,
  age_min int check (age_min >= 18), age_max int check (age_max <= 90),
  height_min int, height_max int,
  countries text[] not null default '{}', cities text[] not null default '{}',
  education text[] not null default '{}', occupations text[] not null default '{}',
  religions text[] not null default '{}', marital_statuses text[] not null default '{}',
  outlook text[] not null default '{}',
  expectations text check (char_length(expectations) <= 1000),
  check (age_min is null or age_max is null or age_min <= age_max),
  check (height_min is null or height_max is null or height_min <= height_max),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table profile_photos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references user_profiles on delete cascade,
  storage_key text not null unique, thumb_key text not null unique,
  is_primary boolean not null default false,
  status review_status not null default 'pending',
  width int not null, height int not null, bytes int not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index photos_profile_idx on profile_photos (profile_id);
create unique index photos_one_primary on profile_photos (profile_id) where is_primary;

create table profile_verifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references user_profiles on delete cascade,
  kind text not null check (kind in ('profile','photo','identity')),
  outcome text not null check (outcome in ('submitted','approved','rejected','changes_requested','verified','revoked')),
  provider text, reference text, note text,
  admin_id uuid,
  created_at timestamptz not null default now()
);
create index verifications_profile_idx on profile_verifications (profile_id, created_at desc);

-- ---------- Connections ----------
create table interests (
  id uuid primary key default gen_random_uuid(),
  from_profile uuid not null references user_profiles on delete cascade,
  to_profile uuid not null references user_profiles on delete cascade,
  status interest_status not null default 'pending',
  message text check (char_length(message) <= 300),
  responded_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (from_profile, to_profile), check (from_profile <> to_profile)
);
create index interests_to_idx on interests (to_profile, status, created_at desc);
create index interests_from_idx on interests (from_profile, created_at desc);

create table shortlisted_profiles (
  profile_id uuid not null references user_profiles on delete cascade,
  target_id uuid not null references user_profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, target_id), check (profile_id <> target_id)
);
create table profile_views (
  viewer_id uuid not null references user_profiles on delete cascade,
  viewed_id uuid not null references user_profiles on delete cascade,
  viewed_on date not null default current_date,
  created_at timestamptz not null default now(),
  primary key (viewed_id, viewer_id, viewed_on)
);
create table conversations (
  id uuid primary key default gen_random_uuid(),
  interest_id uuid not null unique references interests on delete cascade,
  profile_a uuid not null references user_profiles on delete cascade,
  profile_b uuid not null references user_profiles on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  unique (profile_a, profile_b), check (profile_a < profile_b)
);
create index conversations_b_idx on conversations (profile_b);
create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations on delete cascade,
  sender_id uuid not null references user_profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_conv_idx on messages (conversation_id, created_at);
create table blocked_users (
  blocker_id uuid not null references user_profiles on delete cascade,
  blocked_id uuid not null references user_profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id)
);
create index blocked_reverse_idx on blocked_users (blocked_id);

-- ---------- Administration ----------
create table admin_users (
  id uuid primary key default gen_random_uuid(),
  name text not null, email citext not null unique, password_hash text not null,
  role admin_role not null, active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table profile_verifications add foreign key (admin_id) references admin_users on delete set null;
create table admin_sessions (
  token_hash text primary key,
  admin_id uuid not null references admin_users on delete cascade,
  expires_at timestamptz not null, created_at timestamptz not null default now()
);
create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references user_profiles on delete set null,
  reported_id uuid not null references user_profiles on delete cascade,
  reason text not null, details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  resolution text, resolved_by uuid references admin_users on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index reports_status_idx on reports (status, created_at desc);
create table audit_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references admin_users on delete set null,
  user_id uuid references users on delete set null,
  action text not null, entity text not null, entity_id text,
  details jsonb not null default '{}', ip text,
  created_at timestamptz not null default now()
);
create index audit_created_idx on audit_logs (created_at desc);
create index audit_entity_idx on audit_logs (entity, entity_id);
-- Audit rows cannot be edited or removed, apart from foreign keys being cleared on deletion.
create or replace function protect_audit() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'audit logs are append only'; end if;
  if row(new.action,new.entity,new.entity_id,new.details,new.ip,new.created_at)
     is distinct from row(old.action,old.entity,old.entity_id,old.details,old.ip,old.created_at)
  then raise exception 'audit logs are append only'; end if;
  return new;
end $$;
create trigger audit_protect before update or delete on audit_logs for each row execute function protect_audit();

-- ---------- Membership and payments ----------
create table membership_plans (
  code text primary key check (code in ('free','premium','elite')),
  name text not null, tagline text not null, price numeric(12,2) not null check (price >= 0),
  currency text not null default 'LKR', duration_days int not null check (duration_days > 0),
  interests_per_month int not null, advanced_search boolean not null, see_viewers boolean not null,
  visibility_boost int not null default 0, assisted boolean not null default false,
  features text[] not null, active boolean not null default true, sort int not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create sequence order_seq start 1001;
create sequence invoice_seq start 1;
create table payments (
  id uuid primary key default gen_random_uuid(),
  order_ref text not null unique default 'RSO-' || nextval('order_seq') || '-' || substr(md5(random()::text),1,6),
  user_id uuid references users on delete set null,
  plan_code text not null references membership_plans,
  plan_name text not null, duration_days int not null,
  billed_name text not null, billed_email text,
  amount numeric(12,2) not null check (amount > 0), currency text not null,
  status payment_status not null default 'pending',
  gateway text not null default 'payhere', gateway_ref text unique, method text,
  invoice_no text unique, paid_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index payments_user_idx on payments (user_id, created_at desc);
create index payments_status_idx on payments (status, paid_at desc);
create table payment_events (
  id bigint generated always as identity primary key,
  order_ref text, status_code text, signature_valid boolean not null, outcome text not null,
  payload jsonb not null, created_at timestamptz not null default now()
);
create table memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  plan_code text not null references membership_plans,
  payment_id uuid unique references payments on delete set null,
  status membership_status not null default 'active',
  starts_at timestamptz not null default now(), ends_at timestamptz not null,
  reminder_sent_at timestamptz, granted_by uuid references admin_users on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index memberships_user_idx on memberships (user_id, status, ends_at desc);

-- ---------- Communication, acquisition, content ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  type text not null, title text not null, body text not null, href text,
  read_at timestamptz, created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);
create table outbound_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users on delete set null,
  channel text not null check (channel in ('whatsapp','email')),
  template text not null, recipient text not null, params jsonb not null default '[]',
  status text not null default 'queued' check (status in ('queued','sent','delivered','read','failed','not_configured')),
  provider_id text unique, error text, attempts int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index outbound_status_idx on outbound_messages (status, created_at);
create table social_registrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users on delete cascade,
  source reg_source not null default 'direct',
  campaign text, referral_id text, medium text, ad_content text, landing_path text,
  registered_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index social_source_idx on social_registrations (source, registered_at desc);
create index social_campaign_idx on social_registrations (campaign);
create table match_weights (
  criterion text primary key, label text not null,
  weight int not null check (weight between 0 and 100), sort int not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table success_stories (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('story','testimonial')),
  names text not null, place text, body text not null check (char_length(body) <= 2000),
  consent_on_file boolean not null default false, published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (not published or consent_on_file)
);
create table site_content (
  key text primary key, value text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null, email text not null, message text not null,
  handled_at timestamptz, created_at timestamptz not null default now()
);

do $$ declare t text; begin
  foreach t in array array['users','user_profiles','education_details','career_details','family_details','lifestyle_details',
    'partner_preferences','profile_photos','interests','admin_users','reports','membership_plans','payments','memberships',
    'outbound_messages','match_weights','success_stories','site_content'] loop
    execute format('create trigger %I_touch before update on %I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- Reference data ----------
insert into membership_plans (code,name,tagline,price,duration_days,interests_per_month,advanced_search,see_viewers,visibility_boost,assisted,features,sort) values
 ('free','Free','Create your profile and start looking',0,36500,5,false,false,0,false,
  array['Full matrimonial profile','Basic search','5 interests a month','Chat once an interest is accepted'],1),
 ('premium','Premium','For an active search',7500,90,50,true,true,1,false,
  array['Everything in Free','Advanced search filters','50 interests a month','See who viewed your profile','Shown higher in search results'],2),
 ('elite','Elite','With a matchmaker beside you',25000,180,200,true,true,2,true,
  array['Everything in Premium','200 interests a month','Personal matchmaking assistance','Priority support','First position in search results'],3);
insert into match_weights (criterion,label,weight,sort) values
 ('age','Age',18,1),('location','Location',14,2),('education','Education',12,3),('occupation','Occupation',8,4),
 ('religion','Religion',18,5),('marital_status','Marital status',12,6),('height','Height',4,7),
 ('lifestyle','Lifestyle',8,8),('expectations','Shared outlook',6,9);

-- Supabase exposes the public schema over its REST API. The app connects directly, so row level
-- security with no policies closes that door completely.
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table %I enable row level security', r.tablename);
  end loop;
end $$;

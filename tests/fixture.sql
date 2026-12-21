create role anon;
create role authenticated;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key,phone text,raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('fixture.id',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
create table storage.buckets(id text primary key,name text,public boolean);
create table storage.objects(bucket_id text);


create role service_role bypassrls;
alter table storage.buckets add file_size_limit bigint,add allowed_mime_types text[];
alter table storage.objects add name text;
alter table storage.objects enable row level security;

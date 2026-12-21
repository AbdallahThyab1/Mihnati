-- Legacy rows remain private until reviewed. Never infer approval from old role metadata.
create schema if not exists private;
create table private.staff(id uuid primary key references auth.users on delete cascade);
create function public.is_staff() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from private.staff where id=auth.uid())
$$;
alter table profiles alter city drop default;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,full_name,phone,city) values(new.id,left(coalesce(new.raw_user_meta_data->>'full_name',''),100),left(new.raw_user_meta_data->>'phone',24),left(coalesce(new.raw_user_meta_data->>'city',''),80));
 return new;
end $$;
drop policy "Public profiles are viewable by everyone" on profiles;
drop policy "Users can insert their own profile" on profiles;
create policy own_profile on profiles for select using(id=auth.uid());
revoke all on profiles from anon,authenticated;
grant select,update(full_name,phone,city,avatar_url) on profiles to authenticated;
alter table craftsmen
 add publication text not null default 'draft' check(publication in ('draft','submitted','published','rejected','suspended')),
 add business boolean not null default false,
 add radius_km integer check(radius_km between 1 and 200),
 add gallery text[] not null default '{}',
 add slots text[] not null default '{}',
 alter rating drop not null, alter rating drop default,
 alter distance_km drop not null, alter distance_km drop default,
 alter city drop default, alter area drop default,
 alter latitude drop default, alter longitude drop default,
 alter is_open drop not null,alter is_open drop default,
 alter price_hint drop default,alter price_value drop default,
 alter fast_response set default false,
 alter experience_years drop not null,alter experience_years drop default,
 alter working_hours drop default;
create index listing_owner on craftsmen(user_id);
create index listing_category on craftsmen using gin(category_ids);
drop policy "Craftsmen are viewable by everyone" on craftsmen;
drop policy "Craftsmen can be created by authenticated users or public onboarding" on craftsmen;
drop policy "Craftsmen can be updated by owning user" on craftsmen;
create policy visible on craftsmen for select using ((publication='published' and user_id is not null) or user_id=auth.uid() or public.is_staff());
revoke all on craftsmen from anon,authenticated;
grant select on craftsmen to anon,authenticated;
drop policy "Craftsman services are viewable by everyone" on craftsman_services;
drop policy "Craftsman services can be created by craftsman owner" on craftsman_services;
drop policy "Craftsman services can be updated by craftsman owner" on craftsman_services;
create policy visible on craftsman_services for select using(exists(select from craftsmen c where c.id=craftsman_id and (is_active or c.user_id=auth.uid())));
grant select on craftsman_services,categories to anon,authenticated;
grant select,insert,delete on saved_craftsmen to authenticated;
grant select,insert,update,delete on my_services,service_reminders to authenticated;
create policy own_parent on service_reminders as restrictive for all using(exists(select from my_services s where s.id=service_id and s.user_id=auth.uid()));
drop policy "Anyone can upload avatars" on storage.objects;
drop policy "Anyone can upload service images" on storage.objects;
-- No direct client uploads. Only approved media may be published by a trusted processor.
create table public.issues(
 id uuid primary key default gen_random_uuid(), author uuid default auth.uid() references auth.users on delete set null,
 kind text not null check(kind in ('support','report','delete')),body text not null check(length(trim(body)) between 1 and 1000),
 resolved boolean default false not null,created_at timestamptz default now());
alter table issues enable row level security;
create policy read_issue on issues for select using(author=auth.uid() or is_staff());
create policy add_issue on issues for insert with check(author=auth.uid());
grant select,insert(kind,body) on issues to authenticated;
create table public.decisions(id bigint generated always as identity primary key,actor uuid,subject text,action text,created_at timestamptz default now());
alter table decisions enable row level security;
create policy staff on decisions for select using(is_staff());
grant select on decisions to authenticated;
create table public.inbox(id bigint generated always as identity primary key,recipient uuid not null references auth.users on delete cascade,
 event text not null,subject text not null,seen boolean default false not null,created_at timestamptz default now(),unique(recipient,event,subject,created_at));
alter table inbox enable row level security;
create policy own on inbox using(recipient=auth.uid());
grant select,update(seen) on inbox to authenticated;
alter table profiles add notifications boolean not null default true;
grant update(notifications) on profiles to authenticated;
create function private.notify(who uuid,what text,ref text) returns void language sql as $$
 insert into public.inbox(recipient,event,subject) select id,what,ref from public.profiles where id=who and notifications on conflict do nothing
$$;

create function public.write_listing(item jsonb,submit boolean) returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare p craftsmen; uid uuid:=auth.uid(); key text:=coalesce(item->>'id',gen_random_uuid()::text);
begin
 if uid is null or item is null or length(item::text)>5000 then raise exception 'invalid'; end if;
 perform pg_advisory_xact_lock(hashtext(uid::text));
 select * into p from craftsmen where id=key for update;
 if found and (p.user_id is distinct from uid or p.publication='suspended') then raise exception 'denied'; end if;
 if not found and (item->>'id' is not null or (select count(*) from craftsmen where user_id=uid)>=5) then raise exception 'limit'; end if;
 if not exists(select from categories where id=item->>'category') or
 not coalesce((item->>'latitude')::float between 29 and 34 and (item->>'longitude')::float between 33 and 37,false)
 or item->>'phone' !~ '^[+][1-9][0-9]{7,14}$' or length(trim(item->>'name'))<2 or length(trim(item->>'city'))<2
 or length(trim(item->>'specialty'))<2 or length(trim(item->>'working_hours'))<2 then raise exception 'invalid';end if;
 if exists(select from jsonb_array_elements_text(item->'slots') s where s !~ '^([01][0-9]|2[0-3]):00$') then raise exception 'slot';end if;
 insert into craftsmen(id,user_id,name,city,area,phone,category_ids,specialty,latitude,longitude,working_hours,slots,description,price_value,radius_km,business,publication)
 values(key,uid,item->>'name',item->>'city',coalesce(item->>'area',''),item->>'phone',array[item->>'category'],item->>'specialty',
 (item->>'latitude')::float,(item->>'longitude')::float,item->>'working_hours',array(select jsonb_array_elements_text(item->'slots')),
 item->>'description',item->>'price_value',(item->>'radius_km')::int,(item->>'business')::boolean,case when submit then 'submitted' else 'draft' end)
 on conflict(id) do update set name=excluded.name,city=excluded.city,area=excluded.area,phone=excluded.phone,category_ids=excluded.category_ids,specialty=excluded.specialty,
 latitude=excluded.latitude,longitude=excluded.longitude,working_hours=excluded.working_hours,slots=excluded.slots,description=excluded.description,price_value=excluded.price_value,
 radius_km=excluded.radius_km,business=excluded.business,publication=excluded.publication,verified=false,updated_at=now()
 where craftsmen.user_id=uid and craftsmen.publication<>'suspended';
 if not found then raise exception 'denied';end if;
 return key;
end $$;

drop policy "Customers can view their bookings" on bookings;
drop policy "Anyone can create a booking" on bookings;
drop policy "Participants can update booking status" on bookings;
create policy participants on bookings for select using(customer_id=auth.uid() or exists(select from craftsmen c where c.id=craftsman_id and c.user_id=auth.uid()));
revoke all on bookings from anon,authenticated;
grant select on bookings to authenticated;
alter table bookings alter status set default 'pending',add starts_at timestamptz;
create unique index live_slot on bookings(craftsman_id,starts_at) where status in ('pending','confirmed');
create index customer_history on bookings(customer_id,created_at desc);
create function public.schedule(target text,day date,hour text,details text default '',address text default '',existing text default null)
returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare p craftsmen; u profiles; slot timestamptz; key text;
begin
 select * into u from profiles where id=auth.uid();
 select * into p from craftsmen where id=target and publication='published' for share;
 if u.id is null or p.user_id is null or p.user_id=u.id or not coalesce(hour=any(p.slots),false) or day is null or day>current_date+90
 or coalesce(u.phone,'') !~ '^[+][1-9][0-9]{7,14}$' or length(details)>500 or length(address)>200 then raise exception 'invalid';end if;
 slot:=(day+hour::time) at time zone 'Asia/Hebron';
 if slot<=now() then raise exception 'past';end if;
 if existing is null then
 insert into bookings(customer_id,craftsman_id,category_id,service_title,booking_date,booking_time,starts_at,notes,customer_name,customer_phone,customer_address)
 values(u.id,p.id,p.category_ids[1],p.specialty,day,hour,slot,details,u.full_name,u.phone,address) returning id into key;
 else
 update bookings set booking_date=day,booking_time=hour,starts_at=slot,status='pending',updated_at=now()
 where id=existing and customer_id=u.id and craftsman_id=p.id and status in ('pending','confirmed') and starts_at>now() returning id into key;
 if key is null then raise exception 'denied';end if;
 end if;
 perform private.notify(p.user_id,'pending',key);return key;
end $$;
create function public.decide_booking(target text,decision booking_status) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare b bookings; provider uuid;
begin
 select * into strict b from bookings where id=target for update;
 select user_id into provider from craftsmen where id=b.craftsman_id;
 if not coalesce((decision='cancelled' and b.status in ('pending','confirmed') and auth.uid() in (provider,b.customer_id))
 or (auth.uid()=provider and ((decision='confirmed' and b.status='pending' and b.starts_at>now()) or (decision='completed' and b.status='confirmed' and b.starts_at<=now()))),false)
 then raise exception 'denied';end if;
 update bookings set status=decision,updated_at=now() where id=target;
 perform private.notify(case when auth.uid()=provider then b.customer_id else provider end,decision::text,target);
end $$;
drop policy "Reviews are viewable by everyone" on reviews;
drop policy "Reviews can be inserted by anyone" on reviews;
drop policy "Reviews can be updated by author" on reviews;
alter table reviews add moderation text not null default 'legacy' check(moderation in ('legacy','pending','approved','hidden'));
create unique index review_once on reviews(booking_id) where moderation<>'legacy';
create policy moderated on reviews for select using((moderation='approved' and exists(select from craftsmen c where c.id=craftsman_id)) or customer_id=auth.uid() or is_staff());
revoke all on reviews from anon,authenticated;
grant select on reviews to anon,authenticated;
create or replace function public.recalculate_craftsman_rating() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare target text:=coalesce(new.craftsman_id,old.craftsman_id);
begin
 perform 1 from craftsmen where id=target for update;
 update craftsmen set (rating,review_count)=(select round(avg(rating),2),count(*) from reviews where craftsman_id=target and moderation='approved') where id=target;
 return null;
end $$;
create function public.rate(target text,stars int,body text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 insert into reviews(craftsman_id,customer_id,booking_id,author_name,author_initial,rating,service,comment,moderation)
 select b.craftsman_id,b.customer_id,b.id,split_part(trim(b.customer_name),' ',1),left(b.customer_name,1),stars,b.service_title,body,'pending'
 from bookings b join craftsmen c on c.id=b.craftsman_id where b.id=target and b.status='completed' and b.customer_id=auth.uid() and c.user_id<>auth.uid() and length(trim(body)) between 1 and 800;
 if not found then raise exception 'denied';end if;
end $$;
create function public.moderate(target text,decision text) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare owner_id uuid;
begin
 if not public.is_staff() then raise exception 'denied';end if;
 if decision in ('published','rejected','suspended') then
 update craftsmen set publication=decision,verified=false where id=target and user_id<>auth.uid() and (publication='submitted' or decision='suspended') returning user_id into owner_id;
 if not found then raise exception 'denied';end if;
 if decision='published' then update profiles set role='professional' where id=owner_id;end if;
 perform private.notify(owner_id,decision,target);
 elsif decision in ('approved','hidden') then
 update reviews set moderation=decision where id=target and moderation<>'legacy' and customer_id<>auth.uid();
 if not found then raise exception 'denied';end if;
 elsif decision='resolve' then
 update issues set resolved=true where id=target::uuid and not resolved;
 if not found then raise exception 'missing';end if;
 else raise exception 'invalid';end if;
 insert into decisions(actor,subject,action) values(auth.uid(),target,decision);
end $$;
revoke create on schema public from public,anon,authenticated;

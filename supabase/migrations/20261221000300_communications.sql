-- Restrict automatic Supabase grants on new relations.
revoke all on inbox,decisions,issues from public,anon,authenticated;
grant select,update(seen) on inbox to authenticated;
grant select on decisions to authenticated;
grant select,insert(kind,body) on issues to authenticated;
revoke all on all tables in schema private from anon,authenticated;
create index inbox_feed on inbox(recipient,created_at desc);
create index review_feed on reviews(craftsman_id,moderation,created_at desc);
create index reminders_due on service_reminders(user_id,reminder_date) where not is_completed;
create unique index reminder_once on inbox(recipient,subject) where event='reminder';
create function public.collect_reminders() returns void language sql security definer set search_path='' as $$
 insert into public.inbox(recipient,event,subject)
 select p.id,'reminder',r.id from public.service_reminders r
 join public.profiles p on p.id=r.user_id
 join public.my_services s on s.id=r.service_id and s.user_id=p.id
 where p.id=auth.uid() and p.notifications and not r.is_completed and r.reminder_date<=(now() at time zone 'Asia/Hebron')::date
 on conflict do nothing
$$;
create table private.ai_usage(id uuid primary key references auth.users on delete cascade,started_at timestamptz not null,hits integer not null);
create function public.consume_ai() returns boolean language plpgsql security definer set search_path='' as $$
declare allowed boolean;
begin
 if auth.uid() is null then return false;end if;
 insert into private.ai_usage as a values(auth.uid(),now(),1)
 on conflict(id) do update set
 hits=case when a.started_at<=now()-interval '1 hour' then 1 else a.hits+1 end,
 started_at=case when a.started_at<=now()-interval '1 hour' then now() else a.started_at end
 where a.hits<12 or a.started_at<=now()-interval '1 hour' returning true into allowed;
 return coalesce(allowed,false);
end $$;
create table public.plans(code text primary key,label text not null,currency text check(currency ~ '^[A-Z]{3}$') not null,minor bigint not null check(minor>=0),active boolean not null default false);
create table public.subscriptions(user_id uuid primary key references auth.users on delete cascade,plan text not null references plans,expires_at timestamptz not null,state text check(state in ('active','cancelled','expired','past_due')) not null);
create table public.receipts(id uuid default gen_random_uuid() primary key,user_id uuid references auth.users on delete set null,provider_ref text unique not null,currency text not null check(currency ~ '^[A-Z]{3}$'),minor bigint not null check(minor>0),refunded bigint not null default 0 check(refunded between 0 and minor),state text not null check(state in ('pending','settled','failed','refunded')),created_at timestamptz not null default now());
create table private.billing_events(provider text,event_id text,received_at timestamptz default now(),primary key(provider,event_id));
alter table plans enable row level security;
alter table subscriptions enable row level security;
alter table receipts enable row level security;
revoke all on plans,subscriptions,receipts from public,anon,authenticated;
grant select on plans,subscriptions to authenticated;
grant select(id,currency,minor,refunded,state,created_at) on receipts to authenticated;
create policy active_plans on plans for select using(active);
create policy mine on subscriptions for select using(user_id=auth.uid());
create policy mine on receipts for select using(user_id=auth.uid());
create function public.has_pro() returns boolean language sql stable security invoker as $$
 select exists(select from public.subscriptions where user_id=auth.uid() and state='active' and expires_at>now())
$$;
revoke execute on function public.consume_ai(),public.collect_reminders(),public.has_pro(),public.write_listing(jsonb,boolean),public.schedule(text,date,text,text,text,text),public.rate(text,int,text),public.moderate(text,text),public.decide_booking(text,booking_status) from public,anon;
grant execute on function public.consume_ai(),public.collect_reminders(),public.has_pro(),public.write_listing(jsonb,boolean),public.schedule(text,date,text,text,text,text),public.rate(text,int,text),public.moderate(text,text),public.decide_booking(text,booking_status) to authenticated;

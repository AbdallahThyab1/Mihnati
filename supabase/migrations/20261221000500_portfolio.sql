insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('portfolio','portfolio',false,2000000,array['image/jpeg']);
create table public.portfolio(
 id uuid primary key default gen_random_uuid(), listing text not null references public.craftsmen on delete cascade,
 path text unique not null, status text not null default 'uploading' check(status in ('uploading','pending','approved','hidden')),
 created_at timestamptz default now() not null);
alter table portfolio enable row level security;
revoke all on portfolio from public,anon,authenticated;
grant select on portfolio to anon,authenticated;
grant select,update(status) on portfolio to service_role;
create index portfolio_listing on portfolio(listing,status);
create function public.can_view_photo(target text,state text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.craftsmen c where c.id=target and (c.user_id=auth.uid() or public.is_staff()
 or (state='approved' and c.publication='published' and c.user_id is not null)))
$$;
create policy photo_visibility on portfolio for select using(status<>'uploading' and public.can_view_photo(listing,status));
create policy portfolio_view on storage.objects for select using(bucket_id='portfolio' and exists(select from public.portfolio p where p.path=name));
create function public.reserve_photo(target text) returns text language plpgsql security definer set search_path='' as $$
declare object_key text;
begin
 perform 1 from public.craftsmen where id=target and user_id=auth.uid() and publication<>'suspended' for update;
 if not found then raise exception 'denied';end if;
 if (select count(*) from public.portfolio where listing=target and (status in ('pending','approved') or created_at>now()-interval '1 hour'))>=6 then raise exception 'limit';end if;
 object_key:=target||'/'||gen_random_uuid()::text||'.jpg';
 insert into public.portfolio(listing,path) values(target,object_key);
 return object_key;
end $$;
create function public.review_photo(target uuid,approve boolean) returns void language plpgsql security definer set search_path='' as $$
declare decision text:=case when approve then 'approved' else 'hidden' end;
begin
 update public.portfolio p set status=decision from public.craftsmen c where p.id=target and c.id=p.listing
 and p.status in ('pending','approved') and ((public.is_staff() and c.user_id<>auth.uid()) or (not approve and c.user_id=auth.uid()));
 if not found then raise exception 'denied';end if;
 insert into public.decisions(actor,subject,action) values(auth.uid(),target::text,decision);
end $$;
revoke execute on function public.reserve_photo(text),public.review_photo(uuid,boolean) from public,anon;
grant execute on function public.reserve_photo(text),public.review_photo(uuid,boolean) to authenticated;

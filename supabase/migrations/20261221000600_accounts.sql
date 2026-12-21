-- Account state is independent of user-supplied metadata.
create table private.suspensions(id uuid primary key references auth.users on delete cascade, changed_at timestamptz not null default now());
create function public.is_active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from auth.users u where u.id=auth.uid() and not exists(select from private.suspensions s where s.id=u.id))
$$;
create function public.set_suspension(target uuid,blocked boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_staff() or target=auth.uid() or exists(select from private.staff where id=target) then raise exception 'denied';end if;
 if blocked then
 insert into private.suspensions(id) values(target) on conflict do nothing;
 update public.craftsmen set publication='suspended' where user_id=target;
 update public.reviews set moderation='hidden' where customer_id=target and moderation in ('pending','approved');
 else
 delete from private.suspensions where id=target;
 update public.craftsmen set publication='draft' where user_id=target and publication='suspended';
 end if;
 insert into public.decisions(actor,subject,action) values(auth.uid(),target::text,case when blocked then 'suspend' else 'restore' end);
end $$;
revoke execute on function public.set_suspension(uuid,boolean) from public,anon;
grant execute on function public.set_suspension(uuid,boolean) to authenticated;
create function private.require_active() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and not public.is_active() then raise exception 'account unavailable';end if;
 return new;
end $$;
do $$ declare relation text;
begin
 foreach relation in array array['profiles','craftsmen','bookings','reviews','portfolio','my_services','service_reminders','saved_craftsmen'] loop
 execute format('create trigger require_active before insert or update on public.%I for each row execute function private.require_active()',relation);
 end loop;
end $$;
create trigger require_active before insert or update on private.ai_usage for each row execute function private.require_active();
create function private.close_account() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from private.staff where id=old.id) then raise exception 'staff account';end if;
 if exists(select from public.bookings b left join public.craftsmen c on c.id=b.craftsman_id where (b.customer_id=old.id or c.user_id=old.id) and b.status in ('confirmed','pending')) then raise exception 'active bookings';end if;
 update public.bookings set customer_name='',customer_phone='',customer_address=null,notes=null where customer_id=old.id;
 update public.craftsmen set publication='suspended',phone='',name='',description=null,photo=null,gallery='{}',keywords=null where user_id=old.id;
 update public.reviews set author_name='',author_initial='',comment='',moderation='hidden' where customer_id=old.id;
 update public.issues set body='[closed]',resolved=true where author=old.id;
 return old;
end $$;
create trigger close_account before delete on auth.users for each row execute function private.close_account();

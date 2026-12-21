-- Additional one-hour services belong to the same moderated listing.
create index service_catalog on craftsman_services(craftsman_id,is_active);
create function public.save_catalog(target text,items jsonb) returns void language plpgsql security definer set search_path='' as $$
declare entry jsonb;
begin
 if items is null or jsonb_typeof(items)<>'array' or jsonb_array_length(items)>12 or length(items::text)>5000 then raise exception 'invalid catalog';end if;
 update public.craftsmen set publication='submitted',verified=false,updated_at=now()
 where id=target and user_id=auth.uid() and publication in ('submitted','published','rejected');
 if not found then raise exception 'denied';end if;
 update public.craftsman_services set is_active=false where craftsman_id=target and is_active;
 for entry in select jsonb_array_elements(items) loop
 if not coalesce(length(trim(entry->>'title')) between 2 and 100,false) or length(entry->>'price_range')>100 then raise exception 'invalid service';end if;
 insert into public.craftsman_services(craftsman_id,title,price_range,duration)
 values(target,trim(entry->>'title'),entry->>'price_range','60');
 end loop;
end $$;
create function public.request_service(target text,day date,hour text,details text,address text,service text)
returns text language plpgsql security definer set search_path='' as $$
declare key text; item public.craftsman_services;
begin
 key:=public.schedule(target,day,hour,details,address,null);
 select * into strict item from public.craftsman_services where id=service and craftsman_id=target and is_active for share;
 update public.bookings set service_title=item.title where id=key;
 return key;
end $$;
revoke execute on function public.save_catalog(text,jsonb),public.request_service(text,date,text,text,text,text) from public,anon;
grant execute on function public.save_catalog(text,jsonb),public.request_service(text,date,text,text,text,text) to authenticated;

create function private.record_service() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status='completed' and old.status='confirmed' and new.customer_id is not null then
 insert into public.my_services(user_id,craftsman_id,category_id,title,last_service_date,status,source_booking_id,currency)
 values(new.customer_id,new.craftsman_id,new.category_id,new.service_title,new.booking_date,'completed',new.id,'ILS') on conflict do nothing;
 end if;
 return new;
end $$;
create trigger record_service after update of status on public.bookings for each row execute function private.record_service();

-- One-hour slots in local time. The booking index remains the final concurrency check.
create function public.available_hours(target text,day date) returns table(slot text)
language sql stable security definer set search_path='' as $$
 select distinct h from public.craftsmen c cross join lateral unnest(c.slots) as h
 where c.id=target and c.publication='published' and c.user_id is not null
 and day between (now() at time zone 'Asia/Hebron')::date and current_date+90
 and ((day+h::time) at time zone 'Asia/Hebron')>now()
 and not exists(select from public.bookings b where b.craftsman_id=target and b.status in ('pending','confirmed')
 and (b.starts_at=(day+h::time) at time zone 'Asia/Hebron' or (b.starts_at is null and b.booking_date=day and b.booking_time=h)))
 order by h
$$;
create function private.check_booking() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='pending' and not exists(select from public.available_hours(new.craftsman_id,new.booking_date) where slot=new.booking_time) then
 raise exception 'slot unavailable';end if;
 return new;
end $$;
create trigger check_booking before insert or update of booking_date,booking_time on bookings for each row execute function private.check_booking();

-- Require opt-in and owned records, even on installations with default grants.
revoke all on saved_craftsmen,my_services,service_reminders,craftsman_services,categories from anon,authenticated;
grant select on categories,craftsman_services to anon,authenticated;
grant select,insert,delete on saved_craftsmen to authenticated;
grant select,insert,update,delete on my_services,service_reminders to authenticated;
create policy public_save on saved_craftsmen as restrictive for insert with check(exists(select from craftsmen c where c.id=craftsman_id and c.publication='published'));
create policy service_booking on my_services as restrictive for all using(user_id=auth.uid())
 with check(user_id=auth.uid() and (source_booking_id is null or exists(select from bookings b where b.id=source_booking_id and b.customer_id=auth.uid() and b.status='completed')));
alter table my_services add constraint nonnegative_cost check(cost>=0) not valid;
create function private.limit_issues() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtext(new.author::text));
 if (select count(*) from public.issues where author=new.author and created_at>now()-interval '1 hour')>=10 then raise exception 'try later';end if;
 return new;
end $$;
create trigger limit_issues before insert on issues for each row execute function private.limit_issues();
create index issue_history on issues(author,created_at desc);

-- Anonymous directory reads exclude auth identifiers and historical booking keys.
revoke select on craftsmen,reviews from anon;
grant select(id,name,specialty,description,rating,review_count,area,city,photo,phone,price_value,keywords,category_ids,latitude,longitude,verified,working_hours,publication,business,radius_km,gallery,slots) on craftsmen to anon;
grant select(id,craftsman_id,author_name,rating,service,comment,moderation,created_at) on reviews to anon;
create function public.listing_stats() returns table(listing_id text,total bigint,finished bigint,pending bigint)
language sql stable security invoker as $$
 select c.id,count(b.id),count(b.id) filter(where b.status='completed'),count(b.id) filter(where b.status='pending')
 from public.craftsmen c left join public.bookings b on b.craftsman_id=c.id
 where c.user_id=auth.uid() group by c.id
$$;

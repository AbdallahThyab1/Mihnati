-- Restore the spatial column grant after the privacy migration's table-wide revoke.
do $$ begin
 if exists(select from information_schema.columns where table_schema='public' and table_name='craftsmen' and column_name='location') then
 grant select(location) on public.craftsmen to anon;
 end if;
end $$;
-- Legacy ratings must never be carried into the public directory.
create function private.publish_aggregates() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.publication='published' then
 if new.user_id is null or exists(select from private.suspensions where id=new.user_id) then raise exception 'inactive listing';end if;
 select round(avg(rating),2),count(*) into new.rating,new.review_count from public.reviews where craftsman_id=new.id and moderation='approved';
 end if;
 return new;
end $$;
create trigger publish_aggregates before update of publication on public.craftsmen for each row execute function private.publish_aggregates();
-- Bound review submissions and eliminate stale orphan content from guest reads.
create policy published_reviews on public.reviews as restrictive for select using(
 customer_id=auth.uid() or public.is_staff() or (moderation='approved' and exists(select from public.craftsmen c where c.id=craftsman_id and c.publication='published'))
);

begin;
reset role;
update public.craftsmen set publication='published',slots=array['10:00'] where id=current_setting('fixture.listing');
set role anon;
set fixture.id='';
do $$ begin
 assert (select count(*) from public.discover_cards(34,31,36,33) where bookable and 'electric'=any(category_ids))=1;
end $$;
reset role;
update public.craftsmen set slots='{}' where id=current_setting('fixture.listing');
set role anon;
do $$ begin assert exists(select from public.discover_cards(34,31,36,33) where not bookable); end $$;
reset role;
update public.craftsmen set publication='draft' where id=current_setting('fixture.listing');
set role anon;
do $$ begin assert not exists(select from public.discover_cards(34,31,36,33)); end $$;
rollback;

reset role;
update public.craftsmen set publication='published' where id=current_setting('fixture.listing');
set role anon;
set fixture.id='';
do $$ begin
 assert (select count(*) from public.discover_cards(34,31,36,33,'Repair','electric',35,32,5,0) where meters=0 and 'electric'=any(category_ids))=1;
 assert (select count(*) from public.discover(34,31,36,33,'Repair','electric',35,32,5,0) where meters=0)=1;
 assert not exists(select from public.discover(33,30,34,31));
 assert not exists(select from public.discover(34,31,36,33,'','plumbing'));
 assert not exists(select from public.discover(34,31,36,33,'','',34,31,1,0));
end $$;

-- Enrich only the existing bounded page. Keep discover available to older clients.
create function public.discover_cards(w float,s float,e float,n float,q text default '',category text default '',x float default null,y float default null,km int default null,skip int default 0)
returns table(id text,name text,specialty text,city text,area text,latitude float,longitude float,photo text,rating numeric,review_count int,verified boolean,price_value text,meters float,category_ids text[],bookable boolean)
language sql stable security invoker set search_path=public,extensions as $$
 select d.*, c.category_ids, cardinality(c.slots)>0
 from public.discover($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) d
 join public.craftsmen c on c.id=d.id and c.publication='published'
 order by d.meters nulls last,d.id
$$;
revoke execute on function public.discover_cards from public;
grant execute on function public.discover_cards to anon,authenticated;

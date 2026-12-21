create schema if not exists extensions;
grant usage on schema extensions to anon,authenticated;
create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;
set search_path=public,extensions;
alter table craftsmen add location geography(point,4326) generated always as
 (st_setsrid(st_makepoint(longitude,latitude),4326)::geography) stored;
create index listing_geo on craftsmen using gist(location) where publication='published';
create function public.fold(value text) returns text language sql immutable as $$
 select translate(lower(coalesce(value,'')),'أإآىةًٌٍَُِّْـ','ااايه')
$$;
create index listing_words on craftsmen using gin(fold(name||' '||specialty||' '||coalesce(keywords,'')) gin_trgm_ops);
create function public.discover(w float,s float,e float,n float,q text default '',category text default '',x float default null,y float default null,km int default null,skip int default 0)
returns table(id text,name text,specialty text,city text,area text,latitude float,longitude float,photo text,rating numeric,review_count int,verified boolean,price_value text,meters float)
language sql stable security invoker set search_path=public,extensions as $$
 select c.id,c.name,c.specialty,c.city,c.area,c.latitude,c.longitude,c.photo,c.rating,c.review_count,c.verified,c.price_value,
 case when x is not null and y is not null then st_distance(c.location,st_setsrid(st_makepoint(x,y),4326)::geography) end as meters
 from craftsmen c where c.publication='published'
 and w between 25 and 40 and e between w and 45 and s between 20 and 40 and n between s and 45
 and c.location && st_makeenvelope(w,s,e,n,4326)::geography
 and c.latitude between s and n and c.longitude between w and e
 and (km is null or (km between 1 and 200 and st_dwithin(c.location,st_setsrid(st_makepoint(x,y),4326)::geography,km*1000)))
 and (category='' or c.category_ids @> array[category])
 and length(q)<=100 and (q='' or strpos(fold(concat_ws(' ',c.name,c.specialty,c.city,c.area,c.keywords)),fold(q))>0
 or fold(q) <% fold(c.name||' '||c.specialty||' '||coalesce(c.keywords,''))
 or exists(select from craftsman_services a where a.craftsman_id=c.id and a.is_active and strpos(fold(a.title),fold(q))>0))
 order by meters nulls last,c.id limit 31 offset greatest(0,least(skip,3000))
$$;
grant select(location) on public.craftsmen to anon;
reset search_path;

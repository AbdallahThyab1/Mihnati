-- Temporary non-spatial dependency for testing the card join in plain PostgreSQL.
-- Never use this fixture to verify viewport, distance or service matching.
create function public.discover(w float,s float,e float,n float,q text default '',category text default '',x float default null,y float default null,km int default null,skip int default 0)
returns table(id text,name text,specialty text,city text,area text,latitude float,longitude float,photo text,rating numeric,review_count int,verified boolean,price_value text,meters float)
language sql stable security invoker as $$
 select c.id,c.name,c.specialty,c.city,c.area,c.latitude,c.longitude,c.photo,c.rating,c.review_count,c.verified,c.price_value,null::float
 from public.craftsmen c where c.id=current_setting('fixture.listing')
$$;

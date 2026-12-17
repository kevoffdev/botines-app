-- Pegar en Supabase > SQL Editor > Run.
-- ATENCIÓN: borra y recrea las tablas (se pierden los datos cargados).
drop table if exists ventas cascade;
drop table if exists botines cascade;
drop function if exists descontar_stock() cascade;
drop function if exists devolver_stock() cascade;

create table botines (
  id bigint generated always as identity primary key,
  marca text not null, modelo text not null, suela text,
  talle text not null, color text,
  costo numeric default 0, precio numeric not null default 0,
  stock int not null default 0 check (stock >= 0),
  creado timestamptz default now()
);
create table ventas (
  id bigint generated always as identity primary key,
  botin_id bigint not null references botines(id) on delete cascade,
  cantidad int not null check (cantidad > 0),
  precio numeric not null, pago text default 'efectivo',
  vendedor text, fecha timestamptz default now()
);

create function descontar_stock() returns trigger language plpgsql security definer as $$
begin
  update botines set stock = stock - new.cantidad where id = new.botin_id and stock >= new.cantidad;
  if not found then raise exception 'Stock insuficiente'; end if;
  return new;
end $$;
create trigger t_venta after insert on ventas for each row execute function descontar_stock();

create function devolver_stock() returns trigger language plpgsql security definer as $$
begin
  update botines set stock = stock + old.cantidad where id = old.botin_id;
  return old;
end $$;
create trigger t_venta_del after delete on ventas for each row execute function devolver_stock();

alter table botines enable row level security;
alter table ventas enable row level security;
create policy "auth botines" on botines for all to authenticated using (true) with check (true);
create policy "auth ventas" on ventas for all to authenticated using (true) with check (true);

grant usage on schema public to authenticated;
grant select, insert, update, delete on botines to authenticated;
grant select, insert, update, delete on ventas to authenticated;
grant usage, select on all sequences in schema public to authenticated;

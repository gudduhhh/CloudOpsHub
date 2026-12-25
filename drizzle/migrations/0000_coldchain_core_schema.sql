
-- ROLES ---------------------------------------------------------------
create type public.app_role as enum ('admin', 'manager', 'field', 'viewer');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  role public.app_role not null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.my_role()
returns public.app_role language sql stable security definer set search_path = public as $$
  select role from public.user_roles where user_id = auth.uid()
$$;

-- TABLES --------------------------------------------------------------
create table public.hubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  address text not null default '',
  manager text not null default '',
  hours text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  name text,
  email text,
  phone text,
  avatar_url text,
  hub_id uuid references public.hubs(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_hub_id_idx on public.profiles (hub_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  role public.app_role not null,
  hub_id uuid references public.hubs(id) on delete set null,
  invited_by uuid,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index invitations_hub_id_idx on public.invitations (hub_id);

create table public.org_settings (
  id int primary key default 1 check (id = 1),
  company_name text not null,
  org_code text not null,
  default_hub_id uuid references public.hubs(id) on delete set null,
  time_zone text not null default 'Asia/Kolkata',
  temperature_unit text not null default 'celsius' check (temperature_unit in ('celsius', 'fahrenheit')),
  rules jsonb not null default '{}'::jsonb,
  sensor_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key,
  alerts jsonb not null default '{}'::jsonb,
  appearance jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.sensors (
  id text primary key,
  hub_id uuid references public.hubs(id) on delete set null,
  online boolean not null default true,
  battery int not null default 100,
  signal int not null default 100,
  last_reading_at timestamptz,
  last_calibrated date,
  calibration_due date,
  connection_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index sensors_hub_id_idx on public.sensors (hub_id);

create table public.shipments (
  id text primary key,
  product text not null,
  category text not null check (category in ('Vaccines', 'Medicines', 'Dairy', 'Frozen')),
  origin text not null,
  destination text not null,
  hub_id uuid references public.hubs(id) on delete set null,
  min_temp numeric(5,1) not null,
  max_temp numeric(5,1) not null,
  current_temp numeric(5,1),
  humidity int,
  status text not null default 'scheduled' check (status in ('scheduled', 'in_transit', 'delivered')),
  health text not null default 'scheduled',
  sensor_id text references public.sensors(id) on delete set null,
  assigned_to uuid,
  progress int not null default 0,
  eta timestamptz not null,
  delayed_minutes int not null default 0,
  compliance_pct numeric(5,1) not null default 100,
  excursion_count int not null default 0,
  excursion_minutes int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_reading_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz
);
create index shipments_hub_id_idx on public.shipments (hub_id);
create index shipments_sensor_id_idx on public.shipments (sensor_id);
create index shipments_assigned_to_idx on public.shipments (assigned_to);
create index shipments_status_idx on public.shipments (status, created_at desc);
create index shipments_created_at_idx on public.shipments (created_at desc);

create table public.sensor_readings (
  id bigint generated always as identity primary key,
  sensor_id text,
  shipment_id text not null references public.shipments(id) on delete cascade,
  temperature numeric(5,1) not null,
  humidity int not null,
  recorded_at timestamptz not null
);
create index sensor_readings_shipment_idx on public.sensor_readings (shipment_id, recorded_at);
create index sensor_readings_sensor_idx on public.sensor_readings (sensor_id, recorded_at);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  shipment_id text not null references public.shipments(id) on delete cascade,
  sensor_id text,
  severity text not null check (severity in ('critical', 'warning')),
  type text not null,
  message text not null,
  current_value text not null default '',
  allowed_value text not null default '',
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved')),
  escalated boolean not null default false,
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by uuid,
  resolved_at timestamptz,
  resolved_by uuid
);
create index alerts_shipment_idx on public.alerts (shipment_id);
create index alerts_status_idx on public.alerts (status, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  title text not null,
  message text not null,
  severity text not null default 'info',
  shipment_id text references public.shipments(id) on delete cascade,
  alert_id uuid references public.alerts(id) on delete set null,
  created_at timestamptz not null default now()
);
create index notifications_shipment_idx on public.notifications (shipment_id);
create index notifications_alert_idx on public.notifications (alert_id);
create index notifications_created_idx on public.notifications (created_at desc);

create table public.notification_states (
  user_id uuid not null,
  notification_id uuid not null references public.notifications(id) on delete cascade,
  read boolean not null default false,
  cleared boolean not null default false,
  primary key (user_id, notification_id)
);
create index notification_states_notification_idx on public.notification_states (notification_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on public.audit_log (created_at desc);

-- GRANTS --------------------------------------------------------------
grant select, insert, update, delete on public.hubs, public.profiles, public.invitations, public.sensors, public.shipments, public.alerts, public.notification_states to authenticated;
grant select, update on public.org_settings to authenticated;
grant select, insert, update on public.user_preferences to authenticated;
grant select on public.sensor_readings, public.notifications, public.audit_log to authenticated;
grant all on public.hubs, public.profiles, public.invitations, public.org_settings, public.user_preferences, public.sensors, public.shipments, public.sensor_readings, public.alerts, public.notifications, public.notification_states, public.audit_log to service_role;

alter table public.hubs enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.org_settings enable row level security;
alter table public.user_preferences enable row level security;
alter table public.sensors enable row level security;
alter table public.shipments enable row level security;
alter table public.sensor_readings enable row level security;
alter table public.alerts enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_states enable row level security;
alter table public.audit_log enable row level security;

-- POLICIES ------------------------------------------------------------
create policy "Roles: read own, managers read all" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.my_role()) in ('admin', 'manager'));
create policy "Roles: admins assign to others" on public.user_roles for insert to authenticated
  with check ((select public.my_role()) = 'admin' and user_id <> (select auth.uid()));
create policy "Roles: admins change others" on public.user_roles for update to authenticated
  using ((select public.my_role()) = 'admin' and user_id <> (select auth.uid()))
  with check ((select public.my_role()) = 'admin' and user_id <> (select auth.uid()));
create policy "Roles: admins remove others" on public.user_roles for delete to authenticated
  using ((select public.my_role()) = 'admin' and user_id <> (select auth.uid()));

create policy "Hubs: team reads" on public.hubs for select to authenticated
  using ((select public.my_role()) is not null);
create policy "Hubs: admins add" on public.hubs for insert to authenticated
  with check ((select public.my_role()) = 'admin');
create policy "Hubs: admins edit" on public.hubs for update to authenticated
  using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');
create policy "Hubs: admins delete" on public.hubs for delete to authenticated
  using ((select public.my_role()) = 'admin');

create policy "Profiles: own or managers" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.my_role()) in ('admin', 'manager'));
create policy "Profiles: create own" on public.profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Profiles: edit own or admin" on public.profiles for update to authenticated
  using (user_id = (select auth.uid()) or (select public.my_role()) = 'admin')
  with check (user_id = (select auth.uid()) or (select public.my_role()) = 'admin');
create policy "Profiles: admins delete" on public.profiles for delete to authenticated
  using ((select public.my_role()) = 'admin');

create policy "Invitations: admins read" on public.invitations for select to authenticated
  using ((select public.my_role()) = 'admin');
create policy "Invitations: admins add" on public.invitations for insert to authenticated
  with check ((select public.my_role()) = 'admin');
create policy "Invitations: admins edit" on public.invitations for update to authenticated
  using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');
create policy "Invitations: admins delete" on public.invitations for delete to authenticated
  using ((select public.my_role()) = 'admin');

create policy "Organization: team reads" on public.org_settings for select to authenticated
  using ((select public.my_role()) is not null);
create policy "Organization: admins edit" on public.org_settings for update to authenticated
  using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');

create policy "Preferences: read own" on public.user_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Preferences: create own" on public.user_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Preferences: edit own" on public.user_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Shipments: read by role" on public.shipments for select to authenticated
  using ((select public.my_role()) in ('admin', 'manager', 'viewer')
    or ((select public.my_role()) = 'field' and assigned_to = (select auth.uid())));
create policy "Shipments: managers create" on public.shipments for insert to authenticated
  with check ((select public.my_role()) in ('admin', 'manager'));
create policy "Shipments: update by role" on public.shipments for update to authenticated
  using ((select public.my_role()) in ('admin', 'manager')
    or ((select public.my_role()) = 'field' and assigned_to = (select auth.uid())))
  with check ((select public.my_role()) in ('admin', 'manager')
    or ((select public.my_role()) = 'field' and assigned_to = (select auth.uid())));
create policy "Shipments: admins delete" on public.shipments for delete to authenticated
  using ((select public.my_role()) = 'admin');

create policy "Sensors: read by role" on public.sensors for select to authenticated
  using ((select public.my_role()) in ('admin', 'manager', 'viewer')
    or ((select public.my_role()) = 'field'
      and id in (select sensor_id from public.shipments where assigned_to = (select auth.uid()))));
create policy "Sensors: managers add" on public.sensors for insert to authenticated
  with check ((select public.my_role()) in ('admin', 'manager'));
create policy "Sensors: managers edit" on public.sensors for update to authenticated
  using ((select public.my_role()) in ('admin', 'manager'))
  with check ((select public.my_role()) in ('admin', 'manager'));
create policy "Sensors: admins delete" on public.sensors for delete to authenticated
  using ((select public.my_role()) = 'admin');

create policy "Readings: read by role" on public.sensor_readings for select to authenticated
  using ((select public.my_role()) in ('admin', 'manager', 'viewer')
    or ((select public.my_role()) = 'field'
      and shipment_id in (select id from public.shipments where assigned_to = (select auth.uid()))));

create policy "Alerts: read by role" on public.alerts for select to authenticated
  using ((select public.my_role()) in ('admin', 'manager', 'viewer')
    or ((select public.my_role()) = 'field'
      and shipment_id in (select id from public.shipments where assigned_to = (select auth.uid()))));
create policy "Alerts: create by role" on public.alerts for insert to authenticated
  with check ((select public.my_role()) in ('admin', 'manager')
    or ((select public.my_role()) = 'field' and type = 'issue_reported'
      and shipment_id in (select id from public.shipments where assigned_to = (select auth.uid()))));
create policy "Alerts: update by role" on public.alerts for update to authenticated
  using ((select public.my_role()) in ('admin', 'manager')
    or ((select public.my_role()) = 'field'
      and shipment_id in (select id from public.shipments where assigned_to = (select auth.uid()))))
  with check ((select public.my_role()) in ('admin', 'manager')
    or ((select public.my_role()) = 'field'
      and shipment_id in (select id from public.shipments where assigned_to = (select auth.uid()))));
create policy "Alerts: admins delete" on public.alerts for delete to authenticated
  using ((select public.my_role()) = 'admin');

create policy "Notifications: read by role" on public.notifications for select to authenticated
  using ((select public.my_role()) in ('admin', 'manager', 'viewer')
    or ((select public.my_role()) = 'field'
      and shipment_id in (select id from public.shipments where assigned_to = (select auth.uid()))));

create policy "Notification state: read own" on public.notification_states for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Notification state: create own" on public.notification_states for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Notification state: edit own" on public.notification_states for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Notification state: delete own" on public.notification_states for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Audit: managers read" on public.audit_log for select to authenticated
  using ((select public.my_role()) in ('admin', 'manager'));

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated, service_role;

-- SHIPMENT RULES (runs before seeding so health is computed) ------------
create or replace function public.shipments_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  crit numeric;
  warn numeric;
  dev numeric;
  caller public.app_role;
  open_cols text[] := array['status', 'progress', 'picked_up_at', 'delivered_at', 'updated_at', 'health'];
begin
  if tg_op = 'UPDATE' then
    caller := public.my_role();
    if caller = 'field' and (to_jsonb(new) - open_cols) is distinct from (to_jsonb(old) - open_cols) then
      raise exception 'Field employees can only update pickup and delivery status';
    end if;
    new.updated_at := now();
    if new.status = 'in_transit' and old.status = 'scheduled' then
      new.picked_up_at := coalesce(new.picked_up_at, now());
    end if;
    if new.status = 'delivered' and old.status <> 'delivered' then
      new.delivered_at := coalesce(new.delivered_at, now());
      new.progress := 100;
    end if;
  end if;
  select (rules->>'critical_threshold')::numeric, (rules->>'warning_threshold')::numeric
    into crit, warn from public.org_settings where id = 1;
  crit := coalesce(crit, 1.5);
  warn := coalesce(warn, 0);
  dev := case when new.current_temp is null then 0
    else greatest(new.current_temp - new.max_temp, new.min_temp - new.current_temp, 0) end;
  new.health := case
    when new.status = 'delivered' then 'delivered'
    when new.status = 'scheduled' then 'scheduled'
    when dev > crit then 'critical'
    when dev > warn then 'at_risk'
    when new.delayed_minutes > 0 then 'delayed'
    else 'in_transit' end;
  return new;
end $$;
create trigger shipments_before_write before insert or update on public.shipments
  for each row execute function public.shipments_before_write();

-- SEED ----------------------------------------------------------------
insert into public.hubs (id, name, city, address, manager, hours) values
  ('00000000-0000-0000-0000-000000000001', 'Bengaluru Hub', 'Bengaluru', 'Plot 14, Bommasandra Industrial Area, Hosur Road, Bengaluru 560099', 'Ananya Rao', '24 hours'),
  ('00000000-0000-0000-0000-000000000002', 'Hyderabad Hub', 'Hyderabad', 'Survey 221, Pashamylaram Industrial Estate, Hyderabad 502307', 'Vikram Reddy', '24 hours'),
  ('00000000-0000-0000-0000-000000000003', 'Pune Hub', 'Pune', 'Gat 1182, Chakan MIDC Phase II, Pune 410501', 'Priya Sharma', '06:00 to 23:00'),
  ('00000000-0000-0000-0000-000000000004', 'Ludhiana Hub', 'Ludhiana', 'C-47, Focal Point Phase V, Ludhiana 141010', 'Harpreet Gill', '06:00 to 22:00'),
  ('00000000-0000-0000-0000-000000000005', 'Delhi Hub', 'Delhi', 'Khasra 88, Alipur Warehousing Zone, Delhi 110036', 'Rohan Mehta', '24 hours'),
  ('00000000-0000-0000-0000-000000000006', 'Jaipur Hub', 'Jaipur', 'F-212, Sitapura Industrial Area, Jaipur 302022', 'Kavita Rathore', '06:00 to 22:00'),
  ('00000000-0000-0000-0000-000000000007', 'Mumbai Hub', 'Mumbai', 'Unit 9, Bhiwandi Logistics Park, Thane 421302', 'Sameer Kulkarni', '24 hours'),
  ('00000000-0000-0000-0000-000000000008', 'Chandigarh Hub', 'Chandigarh', 'Plot 36, Industrial Area Phase II, Chandigarh 160002', 'Neha Bansal', '07:00 to 21:00');

insert into public.org_settings (id, company_name, org_code, default_hub_id, rules, sensor_config) values
  (1, 'ColdChain Guardian Logistics Pvt. Ltd.', 'CCG-IN-0412', '00000000-0000-0000-0000-000000000001',
   '{"default_min": 2, "default_max": 8, "warning_threshold": 0, "critical_threshold": 1.5, "humidity_limit": 75, "excursion_minutes": 10}'::jsonb,
   '{"calibration_interval_days": 90, "battery_warning": 25, "reading_interval_minutes": 5, "assignment_rule": "same_hub"}'::jsonb);

insert into public.user_roles (user_id, role) values ('48c5300e-a17c-4c5b-9a76-7f555f0b024e', 'admin');
insert into public.profiles (user_id, name, email, hub_id) values
  ('48c5300e-a17c-4c5b-9a76-7f555f0b024e', 'Guddu Kumar Yadav', 'gudduhh.yadav@gmail.com', '00000000-0000-0000-0000-000000000001');

insert into public.sensors (id, hub_id, online, battery, signal, last_reading_at, last_calibrated, calibration_due, connection_history)
select v.id, h.id, v.online, v.battery, v.signal,
  now() - make_interval(mins => v.last_min),
  current_date + v.due_days - 90, current_date + v.due_days,
  case when v.online then jsonb_build_array(
      jsonb_build_object('event', 'connected', 'at', now() - make_interval(mins => 120 + v.battery * 3)),
      jsonb_build_object('event', 'disconnected', 'at', now() - make_interval(mins => 129 + v.battery * 3)))
    else jsonb_build_array(
      jsonb_build_object('event', 'disconnected', 'at', now() - make_interval(mins => v.last_min)),
      jsonb_build_object('event', 'connected', 'at', now() - make_interval(mins => 1560)))
  end
from (values
  ('SN-88291', 'Bengaluru', true, 82, 88, 2, 38),
  ('SN-77124', 'Pune', true, 22, 64, 15, 61),
  ('SN-66320', 'Delhi', true, 76, 91, 4, 12),
  ('SN-55218', 'Ludhiana', true, 91, 86, 3, 74),
  ('SN-44190', 'Chandigarh', true, 94, 89, 4, 90),
  ('SN-33184', 'Jaipur', false, 57, 0, 18, 45),
  ('SN-22171', 'Mumbai', true, 67, 24, 19, 20),
  ('SN-11159', 'Bengaluru', true, 79, 86, 5, 33),
  ('SN-90155', 'Mumbai', true, 71, 78, 7, -3),
  ('SN-80213', 'Pune', true, 88, 92, 2, 52),
  ('SN-70221', 'Bengaluru', true, 96, 90, 6, 80),
  ('SN-60224', 'Delhi', true, 99, 93, 9, 85),
  ('SN-44807', 'Hyderabad', false, 64, 0, 38, 28),
  ('SN-51902', 'Hyderabad', true, 85, 80, 11, 66),
  ('SN-52017', 'Delhi', true, 18, 77, 13, 41),
  ('SN-53344', 'Mumbai', true, 73, 83, 8, -9),
  ('SN-54120', 'Pune', true, 90, 88, 10, 70),
  ('SN-55871', 'Jaipur', true, 62, 79, 12, 19),
  ('SN-56203', 'Ludhiana', true, 87, 85, 14, 58),
  ('SN-57466', 'Chandigarh', true, 81, 90, 5, 47),
  ('SN-58039', 'Bengaluru', true, 93, 94, 3, 88),
  ('SN-59310', 'Delhi', true, 69, 72, 16, 25),
  ('SN-60542', 'Mumbai', true, 77, 81, 7, 36),
  ('SN-61785', 'Hyderabad', true, 84, 87, 9, 63)
) as v(id, city, online, battery, signal, last_min, due_days)
join public.hubs h on h.city = v.city;

insert into public.shipments (id, product, category, origin, destination, hub_id, min_temp, max_temp, current_temp, humidity, status, sensor_id, progress, eta, delayed_minutes, compliance_pct, excursion_count, excursion_minutes, created_at, updated_at, last_reading_at, picked_up_at, delivered_at)
select v.id, v.product, v.category, v.origin, v.destination, h.id, v.min_t, v.max_t, v.temp, v.hum, v.status, v.sensor, v.progress,
  now() + make_interval(mins => v.eta_min), v.delayed, v.comp, v.exc, v.exc_min,
  now() - make_interval(mins => v.created_min),
  now() - make_interval(mins => v.last_min),
  case when v.status = 'scheduled' then null else now() - make_interval(mins => v.last_min) end,
  case when v.status = 'scheduled' then null else now() - make_interval(mins => v.created_min - 25) end,
  case when v.status = 'delivered' then now() + make_interval(mins => v.eta_min) else null end
from (values
  ('CCG-48207', 'Insulin glargine', 'Medicines', 'Hyderabad', 'Bengaluru', 'Bengaluru', 2, 8, 10.4, 58, 'in_transit', 'SN-88291', 72, 185, 22, 91.4, 3, 72, 540, 2),
  ('CCG-48192', 'Covishield vaccine', 'Vaccines', 'Pune', 'Ludhiana', 'Pune', 2, 8, 5.8, 61, 'in_transit', 'SN-77124', 41, 610, 0, 96.8, 1, 8, 820, 15),
  ('CCG-48176', 'Frozen plasma', 'Medicines', 'Delhi', 'Jaipur', 'Delhi', -25, -15, -18.2, 48, 'in_transit', 'SN-66320', 63, 140, 0, 94.2, 2, 32, 260, 4),
  ('CCG-48198', 'Frozen green peas', 'Frozen', 'Ludhiana', 'Delhi', 'Ludhiana', -22, -18, -16.9, 71, 'in_transit', 'SN-55218', 80, 95, 0, 93.1, 2, 41, 395, 3),
  ('CCG-48190', 'Toned milk', 'Dairy', 'Chandigarh', 'Delhi', 'Chandigarh', 1, 4, 3.2, 64, 'in_transit', 'SN-44190', 55, 70, 0, 100, 0, 0, 200, 4),
  ('CCG-48184', 'Paneer blocks', 'Dairy', 'Jaipur', 'Mumbai', 'Jaipur', 1, 5, 4.1, 62, 'in_transit', 'SN-33184', 35, 520, 0, 100, 0, 0, 480, 18),
  ('CCG-48171', 'Ice cream tubs', 'Frozen', 'Mumbai', 'Hyderabad', 'Mumbai', -25, -18, -20.3, 68, 'in_transit', 'SN-22171', 48, 330, 0, 98.6, 1, 6, 610, 19),
  ('CCG-48159', 'Greek yoghurt', 'Dairy', 'Bengaluru', 'Hyderabad', 'Bengaluru', 1, 5, 4.7, 78, 'in_transit', 'SN-11159', 52, 290, 0, 100, 0, 0, 345, 5),
  ('CCG-48155', 'Blood plasma', 'Medicines', 'Mumbai', 'Chandigarh', 'Mumbai', 2, 6, 4.2, 52, 'in_transit', 'SN-90155', 88, 48, 22, 98.1, 1, 9, 1380, 7),
  ('CCG-48213', 'Hepatitis B vaccine', 'Vaccines', 'Pune', 'Delhi', 'Pune', 2, 8, 5.1, 46, 'in_transit', 'SN-80213', 28, 410, 0, 100, 0, 0, 330, 2),
  ('CCG-48221', 'Rabies vaccine', 'Vaccines', 'Bengaluru', 'Pune', 'Bengaluru', 2, 8, null, null, 'scheduled', 'SN-70221', 0, 1500, 0, 100, 0, 0, 95, 95),
  ('CCG-48224', 'Salted butter', 'Dairy', 'Delhi', 'Chandigarh', 'Delhi', 0, 4, null, null, 'scheduled', 'SN-60224', 0, 780, 0, 100, 0, 0, 60, 60),
  ('CCG-48144', 'Amoxicillin suspension', 'Medicines', 'Delhi', 'Jaipur', 'Delhi', 15, 25, 21.0, 49, 'delivered', 'SN-59310', 100, -235, 0, 100, 0, 0, 560, 235),
  ('CCG-48139', 'Rabies immunoglobulin', 'Vaccines', 'Mumbai', 'Pune', 'Mumbai', 2, 8, 4.4, 44, 'delivered', 'SN-60542', 100, -150, 0, 97.4, 1, 12, 470, 150),
  ('CCG-48131', 'Curd pouches', 'Dairy', 'Hyderabad', 'Bengaluru', 'Hyderabad', 1, 5, 3.6, 66, 'delivered', 'SN-61785', 100, -340, 14, 100, 0, 0, 1010, 340)
) as v(id, product, category, origin, destination, hub_city, min_t, max_t, temp, hum, status, sensor, progress, eta_min, delayed, comp, exc, exc_min, created_min, last_min)
join public.hubs h on h.city = v.hub_city;

-- Delivered history for reports
insert into public.shipments (id, product, category, origin, destination, hub_id, min_temp, max_temp, current_temp, humidity, status, sensor_id, progress, eta, delayed_minutes, compliance_pct, excursion_count, excursion_minutes, created_at, updated_at, last_reading_at, picked_up_at, delivered_at)
select
  'CCG-' || (48127 - x.g * 3),
  p.product, p.category, r.origin, r.destination, h.id, p.min_t, p.max_t,
  round((p.min_t + (p.max_t - p.min_t) * (0.3 + x.r1 * 0.4))::numeric, 1),
  45 + (x.r4 * 25)::int,
  'delivered',
  s.id,
  100,
  x.created_at + x.duration,
  case when x.r2 < 0.13 then 15 + (x.r1 * 80)::int else 0 end,
  case when x.r3 < 0.55 then 100 when x.r3 < 0.85 then round((96 + x.r4 * 3.9)::numeric, 1) else round((88 + x.r4 * 8)::numeric, 1) end,
  case when x.r3 < 0.55 then 0 when x.r3 < 0.85 then 1 else 2 + floor(x.r4 * 2)::int end,
  case when x.r3 < 0.55 then 0 when x.r3 < 0.85 then 6 + (x.r4 * 14)::int else 24 + (x.r4 * 50)::int end,
  x.created_at,
  x.created_at + x.duration + case when x.r2 < 0.13 then make_interval(mins => 15 + (x.r1 * 80)::int) else interval '0' end,
  x.created_at + x.duration,
  x.created_at + interval '30 minutes',
  x.created_at + x.duration + case when x.r2 < 0.13 then make_interval(mins => 15 + (x.r1 * 80)::int) else interval '0' end
from (
  select g, random() as r1, random() as r2, random() as r3, random() as r4,
    now() - make_interval(hours => 26 + g * 13) as created_at,
    make_interval(hours => 8 + (g % 11)) as duration
  from generate_series(1, 110) g
) x
join (values
  (0, 'Insulin glargine', 'Medicines', 2, 8), (1, 'Covishield vaccine', 'Vaccines', 2, 8),
  (2, 'Frozen plasma', 'Medicines', -25, -15), (3, 'Blood plasma', 'Medicines', 2, 6),
  (4, 'Toned milk', 'Dairy', 1, 4), (5, 'Paneer blocks', 'Dairy', 1, 5),
  (6, 'Ice cream tubs', 'Frozen', -25, -18), (7, 'Frozen green peas', 'Frozen', -22, -18),
  (8, 'Hepatitis B vaccine', 'Vaccines', 2, 8), (9, 'Greek yoghurt', 'Dairy', 1, 5)
) as p(idx, product, category, min_t, max_t) on p.idx = x.g % 10
join (values
  (0, 'Hyderabad', 'Bengaluru'), (1, 'Pune', 'Ludhiana'), (2, 'Delhi', 'Jaipur'), (3, 'Mumbai', 'Chandigarh'),
  (4, 'Bengaluru', 'Hyderabad'), (5, 'Chandigarh', 'Delhi'), (6, 'Mumbai', 'Pune')
) as r(idx, origin, destination) on r.idx = x.g % 7
join public.hubs h on h.city = r.origin
join (select id, row_number() over (order by id) - 1 as idx from public.sensors where id > 'SN-5' and id < 'SN-62') s on s.idx = x.g % 12;

-- Temperature readings every 15 minutes for the last three days of each recent shipment
insert into public.sensor_readings (sensor_id, shipment_id, temperature, humidity, recorded_at)
select s.sensor_id, s.id,
  round((
    ((s.min_temp + s.max_temp) / 2 + (s.max_temp - s.min_temp) * 0.2 * sin(g * 0.45 + (abs(hashtext(s.id)) % 10)) + (random() - 0.5) * (s.max_temp - s.min_temp) * 0.14)
      * (1 - greatest(0, 1 - (g * 15)::numeric / (case when s.health in ('critical', 'at_risk') then 105 else 30 end)))
    + s.current_temp * greatest(0, 1 - (g * 15)::numeric / (case when s.health in ('critical', 'at_risk') then 105 else 30 end))
  )::numeric, 1),
  greatest(20, least(95, s.humidity + round((random() - 0.5) * 8)::int)),
  s.last_reading_at - make_interval(mins => g * 15)
from public.shipments s
cross join generate_series(0, 288) g
where s.current_temp is not null
  and s.created_at > now() - interval '4 days'
  and s.last_reading_at - make_interval(mins => g * 15) >= s.created_at;

insert into public.alerts (shipment_id, sensor_id, severity, type, message, current_value, allowed_value, status, escalated, created_at, acknowledged_at, resolved_at) values
  ('CCG-48207', 'SN-88291', 'critical', 'temperature_exceeded', 'Temperature above safe range', '', '', 'open', false, now() - interval '38 minutes', null, null),
  ('CCG-48184', 'SN-33184', 'critical', 'sensor_offline', 'No reading received for 18 minutes', 'No current reading', 'Reading every 5 minutes', 'open', false, now() - interval '18 minutes', null, null),
  ('CCG-48198', 'SN-55218', 'critical', 'continuous_excursion', 'Temperature continuously outside safe range', '', '', 'open', false, now() - interval '24 minutes', null, null),
  ('CCG-48192', 'SN-77124', 'warning', 'battery_low', 'Sensor battery below recommended level', '22%', 'Above 25%', 'open', false, now() - interval '15 minutes', null, null),
  ('CCG-48171', 'SN-22171', 'warning', 'delayed_reading', 'Latest sensor reading is too old', '19 minutes old', 'Maximum 10 minutes', 'open', false, now() - interval '8 minutes', null, null),
  ('CCG-48155', 'SN-90155', 'warning', 'shipment_delayed', 'Expected delivery time has been exceeded', '22 minutes delayed', 'On-time delivery', 'open', false, now() - interval '32 minutes', null, null),
  ('CCG-48159', 'SN-11159', 'warning', 'humidity_high', 'Humidity above the configured limit', '78%', 'Below 75%', 'acknowledged', false, now() - interval '44 minutes', now() - interval '30 minutes', null),
  ('CCG-48171', 'SN-22171', 'warning', 'weak_signal', 'Sensor signal is weak on this stretch', '24%', 'Above 35%', 'acknowledged', false, now() - interval '52 minutes', now() - interval '41 minutes', null),
  ('CCG-48139', 'SN-60542', 'critical', 'temperature_exceeded', 'Temperature above safe range during loading', '', '', 'resolved', false, now() - interval '430 minutes', now() - interval '425 minutes', now() - interval '412 minutes'),
  ('CCG-48190', 'SN-44190', 'warning', 'humidity_high', 'Humidity above the configured limit', '79%', 'Below 75%', 'resolved', false, now() - interval '175 minutes', now() - interval '170 minutes', now() - interval '160 minutes'),
  ('CCG-48213', 'SN-80213', 'warning', 'delayed_reading', 'Latest sensor reading is too old', '14 minutes old', 'Maximum 10 minutes', 'resolved', false, now() - interval '290 minutes', now() - interval '284 minutes', now() - interval '270 minutes');

insert into public.notifications (type, title, message, severity, shipment_id, alert_id, created_at)
select v.type, v.title, v.message, v.severity, v.shipment_id,
  (select a.id from public.alerts a where a.shipment_id = v.shipment_id and a.type = v.alert_type limit 1),
  now() - make_interval(mins => v.mins)
from (values
  ('critical_temperature', 'Critical temperature alert', 'CCG-48207 is above the safe temperature range.', 'critical', 'CCG-48207', 'temperature_exceeded', 38),
  ('sensor_offline', 'Sensor offline', 'SN-33184 on CCG-48184 has sent no reading for 18 minutes.', 'critical', 'CCG-48184', 'sensor_offline', 18),
  ('battery_low', 'Sensor battery low', 'SN-77124 battery is below 25%.', 'warning', 'CCG-48192', 'battery_low', 15),
  ('shipment_delayed', 'Shipment delayed', 'CCG-48155 delivery is delayed by 22 minutes.', 'warning', 'CCG-48155', 'shipment_delayed', 32),
  ('alert_resolved', 'Alert resolved', 'Humidity on CCG-48190 is back within the limit.', 'info', 'CCG-48190', 'humidity_high', 160),
  ('shipment_delivered', 'Shipment delivered', 'CCG-48144 reached Jaipur.', 'info', 'CCG-48144', 'none', 235)
) as v(type, title, message, severity, shipment_id, alert_type, mins);

-- ALERT RULES, NOTIFICATIONS AND AUDIT (after seeding) -------------------
create or replace function public.alerts_before_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare caller public.app_role;
begin
  caller := public.my_role();
  if caller = 'field' and (new.status = 'resolved' or new.escalated is distinct from old.escalated
      or new.severity is distinct from old.severity or new.shipment_id is distinct from old.shipment_id) then
    raise exception 'Field employees can only acknowledge alerts';
  end if;
  if new.status = 'acknowledged' and old.status = 'open' then
    new.acknowledged_at := now();
    new.acknowledged_by := auth.uid();
  end if;
  if new.status = 'resolved' and old.status <> 'resolved' then
    new.resolved_at := now();
    new.resolved_by := auth.uid();
  end if;
  return new;
end $$;
create trigger alerts_before_update before update on public.alerts
  for each row execute function public.alerts_before_update();

create or replace function public.alerts_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare ntype text; ntitle text;
begin
  if tg_op = 'INSERT' then
    if new.type in ('temperature_exceeded', 'continuous_excursion') then ntype := 'critical_temperature'; ntitle := 'Critical temperature alert';
    elsif new.type = 'sensor_offline' then ntype := 'sensor_offline'; ntitle := 'Sensor offline';
    elsif new.type = 'battery_low' then ntype := 'battery_low'; ntitle := 'Sensor battery low';
    elsif new.type = 'shipment_delayed' then ntype := 'shipment_delayed'; ntitle := 'Shipment delayed';
    else return null;
    end if;
    insert into public.notifications (type, title, message, severity, shipment_id, alert_id)
    values (ntype, ntitle, new.shipment_id || ': ' || new.message, new.severity, new.shipment_id, new.id);
  elsif new.status = 'resolved' and old.status <> 'resolved' then
    insert into public.notifications (type, title, message, severity, shipment_id, alert_id)
    values ('alert_resolved', 'Alert resolved', new.shipment_id || ': ' || new.message, 'info', new.shipment_id, new.id);
  end if;
  return null;
end $$;
create trigger alerts_notify after insert or update on public.alerts
  for each row execute function public.alerts_notify();

create or replace function public.shipments_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'delivered' and old.status <> 'delivered' then
    insert into public.notifications (type, title, message, severity, shipment_id)
    values ('shipment_delivered', 'Shipment delivered', new.id || ' reached ' || new.destination || '.', 'info', new.id);
  end if;
  return null;
end $$;
create trigger shipments_notify after update on public.shipments
  for each row execute function public.shipments_notify();

create or replace function public.org_settings_after_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.rules is distinct from old.rules then
    update public.shipments set updated_at = now() where status <> 'delivered';
  end if;
  return null;
end $$;
create trigger org_settings_after_update after update on public.org_settings
  for each row execute function public.org_settings_after_update();

create or replace function public.log_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare act text; eid text;
begin
  if tg_table_name = 'shipments' then
    if tg_op = 'INSERT' then act := 'Shipment created'; eid := new.id;
    elsif tg_op = 'DELETE' then act := 'Shipment deleted'; eid := old.id;
    elsif new.status is distinct from old.status then act := 'Shipment marked ' || replace(new.status, '_', ' '); eid := new.id;
    elsif new.assigned_to is distinct from old.assigned_to then act := 'Shipment assignment changed'; eid := new.id;
    elsif (to_jsonb(new) - array['updated_at', 'health']) is distinct from (to_jsonb(old) - array['updated_at', 'health']) then act := 'Shipment updated'; eid := new.id;
    else return null;
    end if;
  elsif tg_table_name = 'alerts' then
    if tg_op = 'INSERT' then act := 'Alert raised'; eid := new.shipment_id;
    elsif new.status is distinct from old.status then act := 'Alert ' || new.status; eid := new.shipment_id;
    elsif new.escalated and not old.escalated then act := 'Alert escalated'; eid := new.shipment_id;
    else return null;
    end if;
  elsif tg_table_name = 'user_roles' then
    if tg_op = 'DELETE' then act := 'Team member removed'; eid := old.user_id::text;
    else act := 'Role set to ' || new.role::text; eid := new.user_id::text;
    end if;
  elsif tg_table_name = 'hubs' then
    if tg_op = 'INSERT' then act := 'Hub added'; eid := new.name;
    elsif tg_op = 'DELETE' then act := 'Hub removed'; eid := old.name;
    else act := 'Hub updated'; eid := new.name;
    end if;
  elsif tg_table_name = 'sensors' then
    if tg_op = 'INSERT' then act := 'Sensor added'; eid := new.id;
    elsif tg_op = 'DELETE' then act := 'Sensor removed'; eid := old.id;
    else return null;
    end if;
  elsif tg_table_name = 'org_settings' then
    act := 'Organization settings updated'; eid := new.org_code;
  else
    return null;
  end if;
  insert into public.audit_log (actor_id, action, entity, entity_id) values (auth.uid(), act, tg_table_name, eid);
  return null;
end $$;
create trigger shipments_audit after insert or update or delete on public.shipments for each row execute function public.log_audit();
create trigger alerts_audit after insert or update on public.alerts for each row execute function public.log_audit();
create trigger user_roles_audit after insert or update or delete on public.user_roles for each row execute function public.log_audit();
create trigger hubs_audit after insert or update or delete on public.hubs for each row execute function public.log_audit();
create trigger sensors_audit after insert or delete on public.sensors for each row execute function public.log_audit();
create trigger org_settings_audit after update on public.org_settings for each row execute function public.log_audit();

revoke execute on function public.shipments_before_write() from public, anon, authenticated;
revoke execute on function public.alerts_before_update() from public, anon, authenticated;
revoke execute on function public.alerts_notify() from public, anon, authenticated;
revoke execute on function public.shipments_notify() from public, anon, authenticated;
revoke execute on function public.org_settings_after_update() from public, anon, authenticated;
revoke execute on function public.log_audit() from public, anon, authenticated;

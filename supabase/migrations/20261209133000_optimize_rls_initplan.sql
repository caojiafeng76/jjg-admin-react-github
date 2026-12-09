-- Phase 3 Migration A: Rewrite RLS helper functions & active policies for InitPlan,
-- tighten sales_orders role scope, enforce security_invoker on views,
-- and expose scoped batch summary RPCs.

-- 1. Wrap auth.uid() inside RLS helper functions with (select auth.uid())
-- Preserves exact parameter names (p_key) & return types for Aliyun FC compatibility.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.employees e
    where e.auth_user_id = (select auth.uid())
      and e.role = 'admin'
      and e.is_active = true
  )
$function$;

create or replace function public.current_employee_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $function$
  select e.id
  from public.employees e
  where e.auth_user_id = (select auth.uid())
    and e.is_active = true
  limit 1
$function$;

create or replace function public.is_team_leader()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.employees e
    where e.auth_user_id = (select auth.uid())
      and e.role = 'team_leader'
      and e.is_active = true
  )
$function$;

create or replace function public.is_precision_cutting_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.employees e
    where e.auth_user_id = (select auth.uid())
      and e.role = 'precision_cutting_admin'
      and e.is_active = true
  )
$function$;

create or replace function public.current_user_has_permission(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  with me as (
    select e.id as employee_id, e.role
    from public.employees e
    where e.auth_user_id = (select auth.uid())
      and e.is_active = true
    limit 1
  ),
  perm as (
    select id from public.permissions where key = p_key limit 1
  )
  select exists (
    select 1
    from public.user_permission_overrides upo
    join me on me.employee_id = upo.employee_id
    join perm on perm.id = upo.permission_id
    where upo.enabled = true
  ) or exists (
    select 1
    from public.role_permissions rp
    join me on me.role = rp.role
    join perm on perm.id = rp.permission_id
    where not exists (
      select 1 from public.user_permission_overrides upo2
      where upo2.employee_id = me.employee_id
        and upo2.permission_id = perm.id
        and upo2.enabled = false
    )
  );
$function$;

create or replace function public.get_my_permissions()
returns table(key text, enabled boolean)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_employee_id uuid;
  v_role        text;
begin
  select e.id, e.role into v_employee_id, v_role
  from public.employees e
  where e.auth_user_id = (select auth.uid())
    and e.is_active = true
  limit 1;

  if v_employee_id is null then
    return;
  end if;

  return query
  select
    p.key,
    coalesce(upo.enabled, true) as enabled
  from public.permissions p
  left join public.role_permissions rp
    on rp.permission_id = p.id and rp.role = v_role
  left join public.user_permission_overrides upo
    on upo.permission_id = p.id and upo.employee_id = v_employee_id
  where rp.id is not null or upo.id is not null;
end;
$function$;

-- 2. Rewrite 152 unwrapped active RLS policies to InitPlan (select ...) form
drop policy if exists "admin_full_access_attendance_details" on public."attendance_details";
create policy "admin_full_access_attendance_details"
  on public."attendance_details"
  as permissive
  for all
  to authenticated
  using ((EXISTS ( SELECT 1
   FROM employees
  WHERE ((employees.auth_user_id = (select auth.uid())) AND (employees.role = 'admin'::text) AND (employees.is_active = true)))))
  with check ((EXISTS ( SELECT 1
   FROM employees
  WHERE ((employees.auth_user_id = (select auth.uid())) AND (employees.role = 'admin'::text) AND (employees.is_active = true)))));

drop policy if exists "attendance_details permission rw" on public."attendance_details";
create policy "attendance_details permission rw"
  on public."attendance_details"
  as permissive
  for all
  to authenticated
  using (((select public.current_user_has_permission('page:attendance-detail'::text)) OR (select public.current_user_has_permission('page:attendance-summary'::text))))
  with check (((select public.current_user_has_permission('page:attendance-detail'::text)) OR (select public.current_user_has_permission('page:attendance-summary'::text))));

drop policy if exists "Employees admin all" on public."employees";
create policy "Employees admin all"
  on public."employees"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Employees self select" on public."employees";
create policy "Employees self select"
  on public."employees"
  as permissive
  for select
  to authenticated
  using ((id = (select public.current_employee_id())));

drop policy if exists "Employees team leader select all" on public."employees";
create policy "Employees team leader select all"
  on public."employees"
  as permissive
  for select
  to authenticated
  using ((select public.is_team_leader()));

drop policy if exists "employees permission select" on public."employees";
create policy "employees permission select"
  on public."employees"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:employee-list'::text)));

drop policy if exists "Extrusion production items admin all" on public."extrusion_production_items";
create policy "Extrusion production items admin all"
  on public."extrusion_production_items"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "extrusion_production_items permission rw" on public."extrusion_production_items";
create policy "extrusion_production_items permission rw"
  on public."extrusion_production_items"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:extrusion-production'::text)))
  with check ((select public.current_user_has_permission('page:extrusion-production'::text)));

drop policy if exists "Extrusion productions admin all" on public."extrusion_productions";
create policy "Extrusion productions admin all"
  on public."extrusion_productions"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "extrusion_productions permission rw" on public."extrusion_productions";
create policy "extrusion_productions permission rw"
  on public."extrusion_productions"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:extrusion-production'::text)))
  with check ((select public.current_user_has_permission('page:extrusion-production'::text)));

drop policy if exists "Jintan inventory adjustments select" on public."jintan_inventory_adjustments";
create policy "Jintan inventory adjustments select"
  on public."jintan_inventory_adjustments"
  as permissive
  for select
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission((('page:jintan-'::text || category) || '-inventory'::text)))));

drop policy if exists "Jintan materials data admin all" on public."jintan_materials_data";
create policy "Jintan materials data admin all"
  on public."jintan_materials_data"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan materials data permission rw" on public."jintan_materials_data";
create policy "Jintan materials data permission rw"
  on public."jintan_materials_data"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-materials-data'::text)))
  with check ((select public.current_user_has_permission('page:jintan-materials-data'::text)));

drop policy if exists "Jintan materials inventory admin all" on public."jintan_materials_inventory";
create policy "Jintan materials inventory admin all"
  on public."jintan_materials_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan materials inventory permission rw" on public."jintan_materials_inventory";
create policy "Jintan materials inventory permission rw"
  on public."jintan_materials_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-materials-inventory'::text)))
  with check ((select public.current_user_has_permission('page:jintan-materials-inventory'::text)));

drop policy if exists "Jintan materials inventory select for stock in" on public."jintan_materials_inventory";
create policy "Jintan materials inventory select for stock in"
  on public."jintan_materials_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-materials-stock-in'::text)));

drop policy if exists "Jintan materials inventory select for stock out" on public."jintan_materials_inventory";
create policy "Jintan materials inventory select for stock out"
  on public."jintan_materials_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-materials-stock-out'::text)));

drop policy if exists "Jintan materials stock in admin all" on public."jintan_materials_stock_in";
create policy "Jintan materials stock in admin all"
  on public."jintan_materials_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan materials stock in permission rw" on public."jintan_materials_stock_in";
create policy "Jintan materials stock in permission rw"
  on public."jintan_materials_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-materials-stock-in'::text)))
  with check ((select public.current_user_has_permission('page:jintan-materials-stock-in'::text)));

drop policy if exists "Jintan materials stock out admin all" on public."jintan_materials_stock_out";
create policy "Jintan materials stock out admin all"
  on public."jintan_materials_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan materials stock out permission rw" on public."jintan_materials_stock_out";
create policy "Jintan materials stock out permission rw"
  on public."jintan_materials_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-materials-stock-out'::text)))
  with check ((select public.current_user_has_permission('page:jintan-materials-stock-out'::text)));

drop policy if exists "Jintan parts data admin all" on public."jintan_parts_data";
create policy "Jintan parts data admin all"
  on public."jintan_parts_data"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan parts data permission rw" on public."jintan_parts_data";
create policy "Jintan parts data permission rw"
  on public."jintan_parts_data"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-parts-data'::text)))
  with check ((select public.current_user_has_permission('page:jintan-parts-data'::text)));

drop policy if exists "Jintan parts inventory admin all" on public."jintan_parts_inventory";
create policy "Jintan parts inventory admin all"
  on public."jintan_parts_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan parts inventory permission rw" on public."jintan_parts_inventory";
create policy "Jintan parts inventory permission rw"
  on public."jintan_parts_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-parts-inventory'::text)))
  with check ((select public.current_user_has_permission('page:jintan-parts-inventory'::text)));

drop policy if exists "Jintan parts inventory select for stock in" on public."jintan_parts_inventory";
create policy "Jintan parts inventory select for stock in"
  on public."jintan_parts_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-parts-stock-in'::text)));

drop policy if exists "Jintan parts inventory select for stock out" on public."jintan_parts_inventory";
create policy "Jintan parts inventory select for stock out"
  on public."jintan_parts_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-parts-stock-out'::text)));

drop policy if exists "Jintan parts stock in admin all" on public."jintan_parts_stock_in";
create policy "Jintan parts stock in admin all"
  on public."jintan_parts_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan parts stock in permission rw" on public."jintan_parts_stock_in";
create policy "Jintan parts stock in permission rw"
  on public."jintan_parts_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-parts-stock-in'::text)))
  with check ((select public.current_user_has_permission('page:jintan-parts-stock-in'::text)));

drop policy if exists "Jintan parts stock out admin all" on public."jintan_parts_stock_out";
create policy "Jintan parts stock out admin all"
  on public."jintan_parts_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan parts stock out permission rw" on public."jintan_parts_stock_out";
create policy "Jintan parts stock out permission rw"
  on public."jintan_parts_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-parts-stock-out'::text)))
  with check ((select public.current_user_has_permission('page:jintan-parts-stock-out'::text)));

drop policy if exists "Jintan profiles data admin all" on public."jintan_profiles_data";
create policy "Jintan profiles data admin all"
  on public."jintan_profiles_data"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan profiles data permission rw" on public."jintan_profiles_data";
create policy "Jintan profiles data permission rw"
  on public."jintan_profiles_data"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-profiles-data'::text)))
  with check ((select public.current_user_has_permission('page:jintan-profiles-data'::text)));

drop policy if exists "Jintan profiles inventory admin all" on public."jintan_profiles_inventory";
create policy "Jintan profiles inventory admin all"
  on public."jintan_profiles_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan profiles inventory permission rw" on public."jintan_profiles_inventory";
create policy "Jintan profiles inventory permission rw"
  on public."jintan_profiles_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-profiles-inventory'::text)))
  with check ((select public.current_user_has_permission('page:jintan-profiles-inventory'::text)));

drop policy if exists "Jintan profiles inventory select for stock in" on public."jintan_profiles_inventory";
create policy "Jintan profiles inventory select for stock in"
  on public."jintan_profiles_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-profiles-stock-in'::text)));

drop policy if exists "Jintan profiles inventory select for stock out" on public."jintan_profiles_inventory";
create policy "Jintan profiles inventory select for stock out"
  on public."jintan_profiles_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-profiles-stock-out'::text)));

drop policy if exists "Jintan profiles stock in admin all" on public."jintan_profiles_stock_in";
create policy "Jintan profiles stock in admin all"
  on public."jintan_profiles_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan profiles stock in permission rw" on public."jintan_profiles_stock_in";
create policy "Jintan profiles stock in permission rw"
  on public."jintan_profiles_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-profiles-stock-in'::text)))
  with check ((select public.current_user_has_permission('page:jintan-profiles-stock-in'::text)));

drop policy if exists "Jintan profiles stock out admin all" on public."jintan_profiles_stock_out";
create policy "Jintan profiles stock out admin all"
  on public."jintan_profiles_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Jintan profiles stock out permission rw" on public."jintan_profiles_stock_out";
create policy "Jintan profiles stock out permission rw"
  on public."jintan_profiles_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:jintan-profiles-stock-out'::text)))
  with check ((select public.current_user_has_permission('page:jintan-profiles-stock-out'::text)));

drop policy if exists "Job base settings admin all" on public."job_base_settings";
create policy "Job base settings admin all"
  on public."job_base_settings"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Job base settings team leader select" on public."job_base_settings";
create policy "Job base settings team leader select"
  on public."job_base_settings"
  as permissive
  for select
  to authenticated
  using ((select public.is_team_leader()));

drop policy if exists "job_base_settings permission rw" on public."job_base_settings";
create policy "job_base_settings permission rw"
  on public."job_base_settings"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:job-base-setting'::text)))
  with check ((select public.current_user_has_permission('page:job-base-setting'::text)));

drop policy if exists "Labor protection data admin all" on public."labor_protection_data";
create policy "Labor protection data admin all"
  on public."labor_protection_data"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "labor_protection_data permission rw" on public."labor_protection_data";
create policy "labor_protection_data permission rw"
  on public."labor_protection_data"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:labor-protection-data'::text)))
  with check ((select public.current_user_has_permission('page:labor-protection-data'::text)));

drop policy if exists "Labor protection requisitions admin all" on public."labor_protection_requisitions";
create policy "Labor protection requisitions admin all"
  on public."labor_protection_requisitions"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "labor_protection_requisitions permission rw" on public."labor_protection_requisitions";
create policy "labor_protection_requisitions permission rw"
  on public."labor_protection_requisitions"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:labor-protection-requisition'::text)))
  with check ((select public.current_user_has_permission('page:labor-protection-requisition'::text)));

drop policy if exists "Machine equipment maintenances admin all" on public."machine_equipment_maintenances";
create policy "Machine equipment maintenances admin all"
  on public."machine_equipment_maintenances"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Machine equipment maintenances team leader select" on public."machine_equipment_maintenances";
create policy "Machine equipment maintenances team leader select"
  on public."machine_equipment_maintenances"
  as permissive
  for select
  to authenticated
  using ((select public.is_team_leader()));

drop policy if exists "machine_equipment_maintenances permission rw" on public."machine_equipment_maintenances";
create policy "machine_equipment_maintenances permission rw"
  on public."machine_equipment_maintenances"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:machine-equipment-maintenance'::text)))
  with check ((select public.current_user_has_permission('page:machine-equipment-maintenance'::text)));

drop policy if exists "Material transfers admin all" on public."material_transfers";
create policy "Material transfers admin all"
  on public."material_transfers"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Material transfers employee insert own" on public."material_transfers";
create policy "Material transfers employee insert own"
  on public."material_transfers"
  as permissive
  for insert
  to authenticated
  with check ((((select public.is_team_leader()) OR (((select public.current_employee_id()) IS NOT NULL) AND (operator_employee_ids @> ARRAY[(select public.current_employee_id())]))) AND (COALESCE(is_audited, false) = false) AND (audited_at IS NULL)));

drop policy if exists "Material transfers employee select own" on public."material_transfers";
create policy "Material transfers employee select own"
  on public."material_transfers"
  as permissive
  for select
  to authenticated
  using (((select public.is_team_leader()) OR (((select public.current_employee_id()) IS NOT NULL) AND (operator_employee_ids @> ARRAY[(select public.current_employee_id())]))));

drop policy if exists "Material transfers employee update own" on public."material_transfers";
create policy "Material transfers employee update own"
  on public."material_transfers"
  as permissive
  for update
  to authenticated
  using ((((select public.is_team_leader()) OR (((select public.current_employee_id()) IS NOT NULL) AND (operator_employee_ids @> ARRAY[(select public.current_employee_id())]))) AND (COALESCE(is_audited, false) = false)))
  with check ((((select public.is_team_leader()) OR (((select public.current_employee_id()) IS NOT NULL) AND (operator_employee_ids @> ARRAY[(select public.current_employee_id())]))) AND (COALESCE(is_audited, false) = false)));

drop policy if exists "material_transfers permission rw" on public."material_transfers";
create policy "material_transfers permission rw"
  on public."material_transfers"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:material-transfer'::text)))
  with check ((select public.current_user_has_permission('page:material-transfer'::text)));

drop policy if exists "Packaging employees admin all" on public."packaging_employees";
create policy "Packaging employees admin all"
  on public."packaging_employees"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "packaging_employees permission rw" on public."packaging_employees";
create policy "packaging_employees permission rw"
  on public."packaging_employees"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:packaging-process-employee-list'::text)))
  with check ((select public.current_user_has_permission('page:packaging-process-employee-list'::text)));

drop policy if exists "Packaging standard times admin all" on public."packaging_standard_times";
create policy "Packaging standard times admin all"
  on public."packaging_standard_times"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "packaging_standard_times permission rw" on public."packaging_standard_times";
create policy "packaging_standard_times permission rw"
  on public."packaging_standard_times"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:packaging-process-standard-time-list'::text)))
  with check ((select public.current_user_has_permission('page:packaging-process-standard-time-list'::text)));

drop policy if exists "Packaging work orders admin all" on public."packaging_work_orders";
create policy "Packaging work orders admin all"
  on public."packaging_work_orders"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "packaging_work_orders permission rw" on public."packaging_work_orders";
create policy "packaging_work_orders permission rw"
  on public."packaging_work_orders"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:packaging-process-work-order-list'::text)))
  with check ((select public.current_user_has_permission('page:packaging-process-work-order-list'::text)));

drop policy if exists "Precision cutting transfers admin and precision admin all" on public."precision_cutting_transfers";
create policy "Precision cutting transfers admin and precision admin all"
  on public."precision_cutting_transfers"
  as permissive
  for all
  to authenticated
  using (((select public.is_admin()) OR (select public.is_precision_cutting_admin())))
  with check (((select public.is_admin()) OR (select public.is_precision_cutting_admin())));

drop policy if exists "precision_cutting_transfers permission rw" on public."precision_cutting_transfers";
create policy "precision_cutting_transfers permission rw"
  on public."precision_cutting_transfers"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:precision-cutting-transfer'::text)))
  with check ((select public.current_user_has_permission('page:precision-cutting-transfer'::text)));

drop policy if exists "Precision finishing cuttings admin all" on public."precision_finishing_cuttings";
create policy "Precision finishing cuttings admin all"
  on public."precision_finishing_cuttings"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Precision finishing cuttings employee insert scoped" on public."precision_finishing_cuttings";
create policy "Precision finishing cuttings employee insert scoped"
  on public."precision_finishing_cuttings"
  as permissive
  for insert
  to authenticated
  with check (((COALESCE(is_audited, false) = false) AND (audited_at IS NULL) AND ((select public.is_team_leader()) OR ((operator_employee_id = (select public.current_employee_id())) AND (operator_employee_ids = ARRAY[(select public.current_employee_id())])))));

drop policy if exists "Precision finishing cuttings employee select scoped" on public."precision_finishing_cuttings";
create policy "Precision finishing cuttings employee select scoped"
  on public."precision_finishing_cuttings"
  as permissive
  for select
  to authenticated
  using (((select public.is_team_leader()) OR ((select public.current_employee_id()) = ANY (operator_employee_ids))));

drop policy if exists "Precision finishing cuttings employee update scoped" on public."precision_finishing_cuttings";
create policy "Precision finishing cuttings employee update scoped"
  on public."precision_finishing_cuttings"
  as permissive
  for update
  to authenticated
  using (((COALESCE(is_audited, false) = false) AND ((select public.is_team_leader()) OR ((select public.current_employee_id()) = ANY (operator_employee_ids)))))
  with check (((COALESCE(is_audited, false) = false) AND ((select public.is_team_leader()) OR ((operator_employee_id = (select public.current_employee_id())) AND (operator_employee_ids = ARRAY[(select public.current_employee_id())])))));

drop policy if exists "precision_finishing_cuttings permission rw" on public."precision_finishing_cuttings";
create policy "precision_finishing_cuttings permission rw"
  on public."precision_finishing_cuttings"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:precision-finishing-cutting'::text)))
  with check ((select public.current_user_has_permission('page:precision-finishing-cutting'::text)));

drop policy if exists "Production daily report export jobs admin select own" on public."production_daily_report_export_jobs";
create policy "Production daily report export jobs admin select own"
  on public."production_daily_report_export_jobs"
  as permissive
  for select
  to authenticated
  using (((select public.is_admin()) AND (requested_by_admin_employee_id = (select public.current_employee_id()))));

drop policy if exists "Production order export jobs admin select own" on public."production_order_export_jobs";
create policy "Production order export jobs admin select own"
  on public."production_order_export_jobs"
  as permissive
  for select
  to authenticated
  using (((select public.is_admin()) AND (requested_by_admin_employee_id = (select public.current_employee_id()))));

drop policy if exists "Production order items admin all" on public."production_order_items";
create policy "Production order items admin all"
  on public."production_order_items"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Production order items employee delete own" on public."production_order_items";
create policy "Production order items employee delete own"
  on public."production_order_items"
  as permissive
  for delete
  to authenticated
  using ((EXISTS ( SELECT 1
   FROM production_orders po
  WHERE ((po.id = production_order_items.order_id) AND (po.employee_id = (select public.current_employee_id())) AND (COALESCE(po.is_audited, false) = false)))));

drop policy if exists "Production order items employee insert own" on public."production_order_items";
create policy "Production order items employee insert own"
  on public."production_order_items"
  as permissive
  for insert
  to authenticated
  with check ((EXISTS ( SELECT 1
   FROM production_orders po
  WHERE ((po.id = production_order_items.order_id) AND (po.employee_id = (select public.current_employee_id())) AND (COALESCE(po.is_audited, false) = false)))));

drop policy if exists "Production order items employee select own" on public."production_order_items";
create policy "Production order items employee select own"
  on public."production_order_items"
  as permissive
  for select
  to authenticated
  using ((EXISTS ( SELECT 1
   FROM production_orders po
  WHERE ((po.id = production_order_items.order_id) AND (po.employee_id = (select public.current_employee_id()))))));

drop policy if exists "Production order items employee update own" on public."production_order_items";
create policy "Production order items employee update own"
  on public."production_order_items"
  as permissive
  for update
  to authenticated
  using ((EXISTS ( SELECT 1
   FROM production_orders po
  WHERE ((po.id = production_order_items.order_id) AND (po.employee_id = (select public.current_employee_id())) AND (COALESCE(po.is_audited, false) = false)))))
  with check ((EXISTS ( SELECT 1
   FROM production_orders po
  WHERE ((po.id = production_order_items.order_id) AND (po.employee_id = (select public.current_employee_id())) AND (COALESCE(po.is_audited, false) = false)))));

drop policy if exists "production_order_items permission rw" on public."production_order_items";
create policy "production_order_items permission rw"
  on public."production_order_items"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:production-order'::text)))
  with check ((select public.current_user_has_permission('page:production-order'::text)));

drop policy if exists "production_order_items production_scheduling select" on public."production_order_items";
create policy "production_order_items production_scheduling select"
  on public."production_order_items"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:production-scheduling'::text)));

drop policy if exists "Production orders admin all" on public."production_orders";
create policy "Production orders admin all"
  on public."production_orders"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Production orders employee insert own" on public."production_orders";
create policy "Production orders employee insert own"
  on public."production_orders"
  as permissive
  for insert
  to authenticated
  with check ((employee_id = (select public.current_employee_id())));

drop policy if exists "Production orders employee select own" on public."production_orders";
create policy "Production orders employee select own"
  on public."production_orders"
  as permissive
  for select
  to authenticated
  using ((employee_id = (select public.current_employee_id())));

drop policy if exists "Production orders employee update own" on public."production_orders";
create policy "Production orders employee update own"
  on public."production_orders"
  as permissive
  for update
  to authenticated
  using (((employee_id = (select public.current_employee_id())) AND (COALESCE(is_audited, false) = false)))
  with check (((employee_id = (select public.current_employee_id())) AND (COALESCE(is_audited, false) = false)));

drop policy if exists "production_orders permission rw" on public."production_orders";
create policy "production_orders permission rw"
  on public."production_orders"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:production-order'::text)))
  with check ((select public.current_user_has_permission('page:production-order'::text)));

drop policy if exists "production_orders production_scheduling select" on public."production_orders";
create policy "production_orders production_scheduling select"
  on public."production_orders"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:production-scheduling'::text)));

drop policy if exists "Quality issue records permission rw" on public."quality_issue_records";
create policy "Quality issue records permission rw"
  on public."quality_issue_records"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:quality-issue-record'::text)))
  with check ((select public.current_user_has_permission('page:quality-issue-record'::text)));

drop policy if exists "Quality rework repairs permission rw" on public."quality_rework_repairs";
create policy "Quality rework repairs permission rw"
  on public."quality_rework_repairs"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:quality-rework-repair'::text)))
  with check ((select public.current_user_has_permission('page:quality-rework-repair'::text)));

drop policy if exists "role_permissions admin delete" on public."role_permissions";
create policy "role_permissions admin delete"
  on public."role_permissions"
  as permissive
  for delete
  to authenticated
  using ((select public.is_admin()));

drop policy if exists "role_permissions admin insert" on public."role_permissions";
create policy "role_permissions admin insert"
  on public."role_permissions"
  as permissive
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "role_permissions admin update" on public."role_permissions";
create policy "role_permissions admin update"
  on public."role_permissions"
  as permissive
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "roles admin delete" on public."roles";
create policy "roles admin delete"
  on public."roles"
  as permissive
  for delete
  to authenticated
  using (((select public.is_admin()) AND (is_builtin = false)));

drop policy if exists "roles admin insert" on public."roles";
create policy "roles admin insert"
  on public."roles"
  as permissive
  for insert
  to authenticated
  with check (((select public.is_admin()) AND (is_builtin = false)));

drop policy if exists "roles admin update" on public."roles";
create policy "roles admin update"
  on public."roles"
  as permissive
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Sales orders authenticated rw" on public."sales_orders";
create policy "Sales orders authenticated rw"
  on public."sales_orders"
  as permissive
  for all
  to authenticated
  using (((select auth.role()) = 'authenticated'::text))
  with check (((select auth.role()) = 'authenticated'::text));

drop policy if exists "Syney materials data admin all" on public."syney_materials_data";
create policy "Syney materials data admin all"
  on public."syney_materials_data"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Syney materials data permission rw" on public."syney_materials_data";
create policy "Syney materials data permission rw"
  on public."syney_materials_data"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:syney-materials-data'::text)))
  with check ((select public.current_user_has_permission('page:syney-materials-data'::text)));

drop policy if exists "Syney materials inventory admin all" on public."syney_materials_inventory";
create policy "Syney materials inventory admin all"
  on public."syney_materials_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Syney materials inventory permission rw" on public."syney_materials_inventory";
create policy "Syney materials inventory permission rw"
  on public."syney_materials_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:syney-materials-inventory'::text)))
  with check ((select public.current_user_has_permission('page:syney-materials-inventory'::text)));

drop policy if exists "Syney materials inventory select for stock in" on public."syney_materials_inventory";
create policy "Syney materials inventory select for stock in"
  on public."syney_materials_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:syney-materials-stock-in'::text)));

drop policy if exists "Syney materials inventory select for stock out" on public."syney_materials_inventory";
create policy "Syney materials inventory select for stock out"
  on public."syney_materials_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:syney-materials-stock-out'::text)));

drop policy if exists "Syney materials adjustments select" on public."syney_materials_inventory_adjustments";
create policy "Syney materials adjustments select"
  on public."syney_materials_inventory_adjustments"
  as permissive
  for select
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission('page:syney-materials-inventory'::text))));

drop policy if exists "Syney materials stock in admin all" on public."syney_materials_stock_in";
create policy "Syney materials stock in admin all"
  on public."syney_materials_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Syney materials stock in permission rw" on public."syney_materials_stock_in";
create policy "Syney materials stock in permission rw"
  on public."syney_materials_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:syney-materials-stock-in'::text)))
  with check ((select public.current_user_has_permission('page:syney-materials-stock-in'::text)));

drop policy if exists "Syney materials stock out admin all" on public."syney_materials_stock_out";
create policy "Syney materials stock out admin all"
  on public."syney_materials_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Syney materials stock out permission rw" on public."syney_materials_stock_out";
create policy "Syney materials stock out permission rw"
  on public."syney_materials_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:syney-materials-stock-out'::text)))
  with check ((select public.current_user_has_permission('page:syney-materials-stock-out'::text)));

drop policy if exists "Tooling data admin all" on public."tooling_data";
create policy "Tooling data admin all"
  on public."tooling_data"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "tooling_data permission rw" on public."tooling_data";
create policy "tooling_data permission rw"
  on public."tooling_data"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:tooling-data'::text)))
  with check ((select public.current_user_has_permission('page:tooling-data'::text)));

drop policy if exists "Tooling fixture usage records permission delete" on public."tooling_fixture_usage_records";
create policy "Tooling fixture usage records permission delete"
  on public."tooling_fixture_usage_records"
  as permissive
  for delete
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission('page:fixture-records'::text))));

drop policy if exists "Tooling fixture usage records permission select" on public."tooling_fixture_usage_records";
create policy "Tooling fixture usage records permission select"
  on public."tooling_fixture_usage_records"
  as permissive
  for select
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission('page:fixture-records'::text))));

drop policy if exists "Tooling fixtures permission delete" on public."tooling_fixtures";
create policy "Tooling fixtures permission delete"
  on public."tooling_fixtures"
  as permissive
  for delete
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission('page:fixture-data'::text))));

drop policy if exists "Tooling fixtures permission insert" on public."tooling_fixtures";
create policy "Tooling fixtures permission insert"
  on public."tooling_fixtures"
  as permissive
  for insert
  to authenticated
  with check (((select public.is_admin()) OR (select public.current_user_has_permission('page:fixture-data'::text))));

drop policy if exists "Tooling fixtures permission select" on public."tooling_fixtures";
create policy "Tooling fixtures permission select"
  on public."tooling_fixtures"
  as permissive
  for select
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission('page:fixture-data'::text)) OR (select public.current_user_has_permission('page:fixture-records'::text))));

drop policy if exists "Tooling fixtures permission update" on public."tooling_fixtures";
create policy "Tooling fixtures permission update"
  on public."tooling_fixtures"
  as permissive
  for update
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission('page:fixture-data'::text))))
  with check (((select public.is_admin()) OR (select public.current_user_has_permission('page:fixture-data'::text))));

drop policy if exists "Tooling inventory admin all" on public."tooling_inventory";
create policy "Tooling inventory admin all"
  on public."tooling_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "tooling_inventory permission rw" on public."tooling_inventory";
create policy "tooling_inventory permission rw"
  on public."tooling_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:tooling-inventory'::text)))
  with check ((select public.current_user_has_permission('page:tooling-inventory'::text)));

drop policy if exists "Tooling stock in admin all" on public."tooling_stock_in";
create policy "Tooling stock in admin all"
  on public."tooling_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "tooling_stock_in permission rw" on public."tooling_stock_in";
create policy "tooling_stock_in permission rw"
  on public."tooling_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:tooling-stock-in'::text)))
  with check ((select public.current_user_has_permission('page:tooling-stock-in'::text)));

drop policy if exists "Tooling stock out admin all" on public."tooling_stock_out";
create policy "Tooling stock out admin all"
  on public."tooling_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "tooling_stock_out permission rw" on public."tooling_stock_out";
create policy "tooling_stock_out permission rw"
  on public."tooling_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:tooling-stock-out'::text)))
  with check ((select public.current_user_has_permission('page:tooling-stock-out'::text)));

drop policy if exists "user_overrides admin delete" on public."user_permission_overrides";
create policy "user_overrides admin delete"
  on public."user_permission_overrides"
  as permissive
  for delete
  to authenticated
  using ((select public.is_admin()));

drop policy if exists "user_overrides admin insert" on public."user_permission_overrides";
create policy "user_overrides admin insert"
  on public."user_permission_overrides"
  as permissive
  for insert
  to authenticated
  with check ((select public.is_admin()));

drop policy if exists "user_overrides admin update" on public."user_permission_overrides";
create policy "user_overrides admin update"
  on public."user_permission_overrides"
  as permissive
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "user_overrides self select" on public."user_permission_overrides";
create policy "user_overrides self select"
  on public."user_permission_overrides"
  as permissive
  for select
  to authenticated
  using (((employee_id = (select public.current_employee_id())) OR (select public.is_admin())));

drop policy if exists "admin_full_access_villa_lift_order_items" on public."villa_lift_order_items";
create policy "admin_full_access_villa_lift_order_items"
  on public."villa_lift_order_items"
  as permissive
  for all
  to authenticated
  using ((EXISTS ( SELECT 1
   FROM villa_lift_orders o
  WHERE ((o.id = villa_lift_order_items.order_id) AND (select public.current_user_has_permission('page:villa-lift-order-list'::text))))))
  with check ((EXISTS ( SELECT 1
   FROM villa_lift_orders o
  WHERE ((o.id = villa_lift_order_items.order_id) AND (select public.current_user_has_permission('page:villa-lift-order-list'::text))))));

drop policy if exists "admin_full_access_villa_lift_orders" on public."villa_lift_orders";
create policy "admin_full_access_villa_lift_orders"
  on public."villa_lift_orders"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:villa-lift-order-list'::text)))
  with check ((select public.current_user_has_permission('page:villa-lift-order-list'::text)));

drop policy if exists "Workshop misc materials data admin all" on public."workshop_misc_materials_data";
create policy "Workshop misc materials data admin all"
  on public."workshop_misc_materials_data"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Workshop misc materials data permission rw" on public."workshop_misc_materials_data";
create policy "Workshop misc materials data permission rw"
  on public."workshop_misc_materials_data"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:workshop-misc-materials-data'::text)))
  with check ((select public.current_user_has_permission('page:workshop-misc-materials-data'::text)));

drop policy if exists "Workshop misc materials inventory admin all" on public."workshop_misc_materials_inventory";
create policy "Workshop misc materials inventory admin all"
  on public."workshop_misc_materials_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Workshop misc materials inventory permission rw" on public."workshop_misc_materials_inventory";
create policy "Workshop misc materials inventory permission rw"
  on public."workshop_misc_materials_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:workshop-misc-materials-inventory'::text)))
  with check ((select public.current_user_has_permission('page:workshop-misc-materials-inventory'::text)));

drop policy if exists "Workshop misc materials inventory select for stock in" on public."workshop_misc_materials_inventory";
create policy "Workshop misc materials inventory select for stock in"
  on public."workshop_misc_materials_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:workshop-misc-materials-stock-in'::text)));

drop policy if exists "Workshop misc materials inventory select for stock out" on public."workshop_misc_materials_inventory";
create policy "Workshop misc materials inventory select for stock out"
  on public."workshop_misc_materials_inventory"
  as permissive
  for select
  to authenticated
  using ((select public.current_user_has_permission('page:workshop-misc-materials-stock-out'::text)));

drop policy if exists "Workshop misc materials adjustments select" on public."workshop_misc_materials_inventory_adjustments";
create policy "Workshop misc materials adjustments select"
  on public."workshop_misc_materials_inventory_adjustments"
  as permissive
  for select
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission('page:workshop-misc-materials-inventory'::text))));

drop policy if exists "Workshop misc materials stock in admin all" on public."workshop_misc_materials_stock_in";
create policy "Workshop misc materials stock in admin all"
  on public."workshop_misc_materials_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Workshop misc materials stock in permission rw" on public."workshop_misc_materials_stock_in";
create policy "Workshop misc materials stock in permission rw"
  on public."workshop_misc_materials_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:workshop-misc-materials-stock-in'::text)))
  with check ((select public.current_user_has_permission('page:workshop-misc-materials-stock-in'::text)));

drop policy if exists "Workshop misc materials stock out admin all" on public."workshop_misc_materials_stock_out";
create policy "Workshop misc materials stock out admin all"
  on public."workshop_misc_materials_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Workshop misc materials stock out permission rw" on public."workshop_misc_materials_stock_out";
create policy "Workshop misc materials stock out permission rw"
  on public."workshop_misc_materials_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:workshop-misc-materials-stock-out'::text)))
  with check ((select public.current_user_has_permission('page:workshop-misc-materials-stock-out'::text)));

drop policy if exists "Youmai finished goods inventory admin all" on public."youmai_finished_goods_inventory";
create policy "Youmai finished goods inventory admin all"
  on public."youmai_finished_goods_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Youmai finished goods inventory permission rw" on public."youmai_finished_goods_inventory";
create policy "Youmai finished goods inventory permission rw"
  on public."youmai_finished_goods_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:youmai-finished-goods-inventory'::text)))
  with check ((select public.current_user_has_permission('page:youmai-finished-goods-inventory'::text)));

drop policy if exists "Youmai finished goods inventory select for stock ops" on public."youmai_finished_goods_inventory";
create policy "Youmai finished goods inventory select for stock ops"
  on public."youmai_finished_goods_inventory"
  as permissive
  for select
  to authenticated
  using (((select public.current_user_has_permission('page:youmai-finished-goods-stock-in'::text)) OR (select public.current_user_has_permission('page:youmai-finished-goods-stock-out'::text))));

drop policy if exists "Youmai finished goods inventory adjustments select" on public."youmai_finished_goods_inventory_adjustments";
create policy "Youmai finished goods inventory adjustments select"
  on public."youmai_finished_goods_inventory_adjustments"
  as permissive
  for select
  to authenticated
  using (((select public.is_admin()) OR (select public.current_user_has_permission('page:youmai-finished-goods-inventory'::text)) OR (select public.current_user_has_permission('page:youmai-finished-goods-stock-out'::text))));

drop policy if exists "Youmai finished goods stock in admin all" on public."youmai_finished_goods_stock_in";
create policy "Youmai finished goods stock in admin all"
  on public."youmai_finished_goods_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Youmai finished goods stock in permission rw" on public."youmai_finished_goods_stock_in";
create policy "Youmai finished goods stock in permission rw"
  on public."youmai_finished_goods_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:youmai-finished-goods-stock-in'::text)))
  with check ((select public.current_user_has_permission('page:youmai-finished-goods-stock-in'::text)));

drop policy if exists "Youmai finished goods stock out admin all" on public."youmai_finished_goods_stock_out";
create policy "Youmai finished goods stock out admin all"
  on public."youmai_finished_goods_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Youmai finished goods stock out permission rw" on public."youmai_finished_goods_stock_out";
create policy "Youmai finished goods stock out permission rw"
  on public."youmai_finished_goods_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:youmai-finished-goods-stock-out'::text)))
  with check ((select public.current_user_has_permission('page:youmai-finished-goods-stock-out'::text)));

drop policy if exists "Youmai product data admin all" on public."youmai_product_data";
create policy "Youmai product data admin all"
  on public."youmai_product_data"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Youmai product data permission rw" on public."youmai_product_data";
create policy "Youmai product data permission rw"
  on public."youmai_product_data"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:youmai-product-data'::text)))
  with check ((select public.current_user_has_permission('page:youmai-product-data'::text)));

drop policy if exists "Youmai raw material inventory admin all" on public."youmai_raw_material_inventory";
create policy "Youmai raw material inventory admin all"
  on public."youmai_raw_material_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Youmai raw material inventory permission rw" on public."youmai_raw_material_inventory";
create policy "Youmai raw material inventory permission rw"
  on public."youmai_raw_material_inventory"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:youmai-raw-material-inventory'::text)))
  with check ((select public.current_user_has_permission('page:youmai-raw-material-inventory'::text)));

drop policy if exists "Youmai raw material inventory select for stock ops" on public."youmai_raw_material_inventory";
create policy "Youmai raw material inventory select for stock ops"
  on public."youmai_raw_material_inventory"
  as permissive
  for select
  to authenticated
  using (((select public.current_user_has_permission('page:youmai-raw-material-stock-in'::text)) OR (select public.current_user_has_permission('page:youmai-raw-material-stock-out'::text))));

drop policy if exists "Youmai raw material stock in admin all" on public."youmai_raw_material_stock_in";
create policy "Youmai raw material stock in admin all"
  on public."youmai_raw_material_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Youmai raw material stock in permission rw" on public."youmai_raw_material_stock_in";
create policy "Youmai raw material stock in permission rw"
  on public."youmai_raw_material_stock_in"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:youmai-raw-material-stock-in'::text)))
  with check ((select public.current_user_has_permission('page:youmai-raw-material-stock-in'::text)));

drop policy if exists "Youmai raw material stock out admin all" on public."youmai_raw_material_stock_out";
create policy "Youmai raw material stock out admin all"
  on public."youmai_raw_material_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Youmai raw material stock out permission rw" on public."youmai_raw_material_stock_out";
create policy "Youmai raw material stock out permission rw"
  on public."youmai_raw_material_stock_out"
  as permissive
  for all
  to authenticated
  using ((select public.current_user_has_permission('page:youmai-raw-material-stock-out'::text)))
  with check ((select public.current_user_has_permission('page:youmai-raw-material-stock-out'::text)));

-- 3. Enforce security_invoker = true on summary/option views & revoke anon
create or replace view public.v_sales_order_project_options
with (security_invoker = true) as
select
  project_no,
  product_model,
  length_mm,
  material_code,
  customer,
  customer_model,
  weight_per_meter_kg,
  order_quantity,
  created_at,
  status
from public.sales_orders
where nullif(btrim(project_no), '') is not null;

revoke all on table public.v_sales_order_project_options from public, anon;
grant select on table public.v_sales_order_project_options to authenticated, service_role;

create or replace view public.v_production_quantity_by_project
with (security_invoker = true) as
select
  project_no,
  sum(qualified_quantity) as total_qualified_quantity
from public.production_order_items
where project_no is not null
  and project_no <> ''
group by project_no;

revoke all on table public.v_production_quantity_by_project from public, anon;
grant select on table public.v_production_quantity_by_project to authenticated, service_role;

create or replace view public.v_material_transfer_summary_by_project
with (security_invoker = true) as
select
  m.project_no,
  count(*) as record_count,
  sum(m.transfer_quantity) as total_transfer_quantity,
  max(m.created_at) as latest_created_at,
  (array_agg(m.target_workshop order by m.created_at desc))[1] as latest_workshop
from public.material_transfers m
where m.project_no is not null
  and m.project_no <> ''
group by m.project_no;

revoke all on table public.v_material_transfer_summary_by_project from public, anon;
grant select on table public.v_material_transfer_summary_by_project to authenticated, service_role;

-- 4. Scoped SECURITY DEFINER batch summary RPCs for order scheduling, workshop orders & material transfer progress
create or replace function public.get_production_quantities_by_projects(
  p_project_nos text[]
)
returns table(
  project_no text,
  total_qualified_quantity bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:order-scheduling'))
        or (select public.current_user_has_permission('page:production-scheduling'))
        or (select public.current_user_has_permission('page:production-order'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  if coalesce(array_length(p_project_nos, 1), 0) = 0 then
    return;
  end if;

  return query
  select
    poi.project_no::text,
    coalesce(sum(poi.qualified_quantity), 0)::bigint as total_qualified_quantity
  from public.production_order_items as poi
  where poi.project_no = any(p_project_nos)
    and poi.project_no is not null
    and poi.project_no <> ''
  group by poi.project_no;
end;
$function$;

revoke all on function public.get_production_quantities_by_projects(text[]) from public, anon;
grant execute on function public.get_production_quantities_by_projects(text[]) to authenticated, service_role;

create or replace function public.get_material_transfer_summaries_by_projects(
  p_project_nos text[]
)
returns table(
  project_no text,
  record_count bigint,
  total_transfer_quantity bigint,
  latest_created_at timestamptz,
  latest_workshop text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_can_read_all boolean;
  v_employee_id uuid;
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.is_team_leader())
        or (select public.current_user_has_permission('page:order-scheduling'))
        or (select public.current_user_has_permission('page:production-scheduling'))
        or (select public.current_user_has_permission('page:workshop-order-production'))
        or (select public.current_user_has_permission('page:workshop-order-closed'))
        or (select public.current_user_has_permission('page:material-transfer'))
        or (select public.current_employee_id()) is not null
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  if coalesce(array_length(p_project_nos, 1), 0) = 0 then
    return;
  end if;

  v_can_read_all := (
    (select auth.role()) = 'service_role'
    or (select public.is_admin())
    or (select public.is_team_leader())
    or (select public.current_user_has_permission('page:order-scheduling'))
    or (select public.current_user_has_permission('page:production-scheduling'))
    or (select public.current_user_has_permission('page:workshop-order-production'))
    or (select public.current_user_has_permission('page:workshop-order-closed'))
    or (select public.current_user_has_permission('page:material-transfer'))
  );

  if not v_can_read_all then
    v_employee_id := (select public.current_employee_id());
    if v_employee_id is null then
      return;
    end if;
  end if;

  return query
  select
    mt.project_no::text,
    count(*)::bigint as record_count,
    coalesce(sum(mt.transfer_quantity), 0)::bigint as total_transfer_quantity,
    max(mt.created_at) as latest_created_at,
    (array_agg(mt.target_workshop order by mt.created_at desc))[1]::text as latest_workshop
  from public.material_transfers as mt
  where mt.project_no = any(p_project_nos)
    and mt.project_no is not null
    and mt.project_no <> ''
    and (
      v_can_read_all
      or mt.operator_employee_ids @> array[v_employee_id]
    )
  group by mt.project_no;
end;
$function$;

revoke all on function public.get_material_transfer_summaries_by_projects(text[]) from public, anon;
grant execute on function public.get_material_transfer_summaries_by_projects(text[]) to authenticated, service_role;

-- Phase 3 Migration C: Enable pg_trgm, add all missing foreign-key indexes,
-- add GIN trigram indexes for high-frequency ILIKE search fields,
-- and add composite / partial B-Tree indexes + process_standards.is_zero_standard.

-- 1. Enable trigram extension under Supabase extensions schema
create extension if not exists pg_trgm schema extensions;

-- 2. Unindexed Foreign Keys (all 6 verified FKs in public schema)
create index if not exists idx_precision_finishing_cuttings_operator_employee_id
  on public.precision_finishing_cuttings (operator_employee_id);

create index if not exists idx_production_order_items_machine_equipment_id
  on public.production_order_items (machine_equipment_id);

create index if not exists idx_role_permissions_permission_id
  on public.role_permissions (permission_id);

create index if not exists idx_syney_po_items_po_id
  on public."syney-po-items" ("PoId");

create index if not exists idx_syney_store_report_items_no
  on public."syney-store-report-items" ("No");

create index if not exists idx_user_permission_overrides_permission_id
  on public.user_permission_overrides (permission_id);

-- 3. GIN Trigram Indexes for ILIKE fuzzy searches
create index if not exists idx_sales_orders_project_no_trgm
  on public.sales_orders using gin (project_no extensions.gin_trgm_ops);
create index if not exists idx_sales_orders_product_model_trgm
  on public.sales_orders using gin (product_model extensions.gin_trgm_ops);
create index if not exists idx_sales_orders_customer_model_trgm
  on public.sales_orders using gin (customer_model extensions.gin_trgm_ops);
create index if not exists idx_sales_orders_customer_trgm
  on public.sales_orders using gin (customer extensions.gin_trgm_ops);
create index if not exists idx_sales_orders_material_code_trgm
  on public.sales_orders using gin (material_code extensions.gin_trgm_ops);

create index if not exists idx_production_order_items_project_no_trgm
  on public.production_order_items using gin (project_no extensions.gin_trgm_ops);
create index if not exists idx_production_order_items_product_model_trgm
  on public.production_order_items using gin (product_model extensions.gin_trgm_ops);
create index if not exists idx_production_order_items_customer_model_trgm
  on public.production_order_items using gin (customer_model extensions.gin_trgm_ops);
create index if not exists idx_production_order_items_operation_trgm
  on public.production_order_items using gin (operation extensions.gin_trgm_ops);

create index if not exists idx_process_standards_model_trgm
  on public.process_standards using gin (model extensions.gin_trgm_ops);
create index if not exists idx_process_standards_operation_trgm
  on public.process_standards using gin (operation extensions.gin_trgm_ops);
create index if not exists idx_process_standards_part_no_trgm
  on public.process_standards using gin (part_no extensions.gin_trgm_ops);

create index if not exists idx_material_transfers_project_no_trgm
  on public.material_transfers using gin (project_no extensions.gin_trgm_ops);
create index if not exists idx_material_transfers_product_model_trgm
  on public.material_transfers using gin (product_model extensions.gin_trgm_ops);
create index if not exists idx_material_transfers_customer_model_trgm
  on public.material_transfers using gin (customer_model extensions.gin_trgm_ops);
create index if not exists idx_material_transfers_recipient_name_trgm
  on public.material_transfers using gin (recipient_name extensions.gin_trgm_ops);

create index if not exists idx_precision_cutting_transfers_project_no_trgm
  on public.precision_cutting_transfers using gin (project_no extensions.gin_trgm_ops);
create index if not exists idx_precision_cutting_transfers_product_model_trgm
  on public.precision_cutting_transfers using gin (product_model extensions.gin_trgm_ops);
create index if not exists idx_precision_cutting_transfers_recipient_name_trgm
  on public.precision_cutting_transfers using gin (recipient_name extensions.gin_trgm_ops);

create index if not exists idx_precision_finishing_cuttings_project_no_trgm
  on public.precision_finishing_cuttings using gin (project_no extensions.gin_trgm_ops);
create index if not exists idx_precision_finishing_cuttings_product_model_trgm
  on public.precision_finishing_cuttings using gin (product_model extensions.gin_trgm_ops);
create index if not exists idx_precision_finishing_cuttings_recipient_name_trgm
  on public.precision_finishing_cuttings using gin (recipient_name extensions.gin_trgm_ops);

create index if not exists idx_quality_issue_records_project_no_trgm
  on public.quality_issue_records using gin (project_no extensions.gin_trgm_ops);
create index if not exists idx_quality_issue_records_product_model_trgm
  on public.quality_issue_records using gin (product_model extensions.gin_trgm_ops);
create index if not exists idx_quality_issue_records_customer_trgm
  on public.quality_issue_records using gin (customer extensions.gin_trgm_ops);
create index if not exists idx_quality_issue_records_customer_model_trgm
  on public.quality_issue_records using gin (customer_model extensions.gin_trgm_ops);
create index if not exists idx_quality_issue_records_operator_name_trgm
  on public.quality_issue_records using gin (operator_name extensions.gin_trgm_ops);
create index if not exists idx_quality_issue_records_quality_issue_trgm
  on public.quality_issue_records using gin (quality_issue extensions.gin_trgm_ops);

create index if not exists idx_quality_rework_repairs_document_no_trgm
  on public.quality_rework_repairs using gin (document_no extensions.gin_trgm_ops);
create index if not exists idx_quality_rework_repairs_project_no_trgm
  on public.quality_rework_repairs using gin (project_no extensions.gin_trgm_ops);
create index if not exists idx_quality_rework_repairs_product_name_trgm
  on public.quality_rework_repairs using gin (product_name extensions.gin_trgm_ops);
create index if not exists idx_quality_rework_repairs_spec_model_trgm
  on public.quality_rework_repairs using gin (specification_model extensions.gin_trgm_ops);

create index if not exists idx_packaging_work_orders_project_no_trgm
  on public.packaging_work_orders using gin (project_no extensions.gin_trgm_ops);
create index if not exists idx_packaging_work_orders_product_model_trgm
  on public.packaging_work_orders using gin (product_model extensions.gin_trgm_ops);
create index if not exists idx_packaging_work_orders_part_no_trgm
  on public.packaging_work_orders using gin (part_no extensions.gin_trgm_ops);

create index if not exists idx_tooling_fixtures_fixture_no_trgm
  on public.tooling_fixtures using gin (fixture_no extensions.gin_trgm_ops);
create index if not exists idx_tooling_fixtures_category_trgm
  on public.tooling_fixtures using gin (category extensions.gin_trgm_ops);
create index if not exists idx_tooling_fixtures_drawing_no_trgm
  on public.tooling_fixtures using gin (applicable_product_drawing_no extensions.gin_trgm_ops);
create index if not exists idx_tooling_fixtures_product_name_trgm
  on public.tooling_fixtures using gin (product_name extensions.gin_trgm_ops);
create index if not exists idx_tooling_fixtures_equipment_trgm
  on public.tooling_fixtures using gin (applicable_equipment extensions.gin_trgm_ops);
create index if not exists idx_tooling_fixtures_storage_location_trgm
  on public.tooling_fixtures using gin (storage_location extensions.gin_trgm_ops);
create index if not exists idx_tooling_fixtures_responsible_person_trgm
  on public.tooling_fixtures using gin (responsible_person extensions.gin_trgm_ops);
create index if not exists idx_tooling_fixtures_manufacturer_trgm
  on public.tooling_fixtures using gin (manufacturer extensions.gin_trgm_ops);

create index if not exists idx_jintan_parts_inventory_part_name_trgm
  on public.jintan_parts_inventory using gin (part_name extensions.gin_trgm_ops);
create index if not exists idx_jintan_parts_inventory_specification_trgm
  on public.jintan_parts_inventory using gin (specification extensions.gin_trgm_ops);
create index if not exists idx_jintan_parts_inventory_color_trgm
  on public.jintan_parts_inventory using gin (color extensions.gin_trgm_ops);
create index if not exists idx_jintan_parts_inventory_material_trgm
  on public.jintan_parts_inventory using gin (material extensions.gin_trgm_ops);
create index if not exists idx_jintan_parts_inventory_supplier_trgm
  on public.jintan_parts_inventory using gin (supplier extensions.gin_trgm_ops);

create index if not exists idx_syney_pos_sono_trgm
  on public."syney-pos" using gin ("SONo" extensions.gin_trgm_ops);
create index if not exists idx_syney_pos_no_trgm
  on public."syney-pos" using gin ("No" extensions.gin_trgm_ops);

create index if not exists idx_syney_po_items_no_trgm
  on public."syney-po-items" using gin ("No" extensions.gin_trgm_ops);
create index if not exists idx_syney_po_items_part_no_trgm
  on public."syney-po-items" using gin ("PartNo" extensions.gin_trgm_ops);
create index if not exists idx_syney_po_items_sono_trgm
  on public."syney-po-items" using gin ("SONo" extensions.gin_trgm_ops);

create index if not exists idx_attendance_details_name_trgm
  on public.attendance_details using gin (name extensions.gin_trgm_ops);

create index if not exists idx_machine_equipment_maintenances_device_no_trgm
  on public.machine_equipment_maintenances using gin (unified_device_no extensions.gin_trgm_ops);
create index if not exists idx_machine_equipment_maintenances_operation_trgm
  on public.machine_equipment_maintenances using gin (operation extensions.gin_trgm_ops);
create index if not exists idx_machine_equipment_maintenances_machine_name_trgm
  on public.machine_equipment_maintenances using gin (machine_name extensions.gin_trgm_ops);

-- 4. Composite / Partial B-Tree Indexes & process_standards.is_zero_standard
create index if not exists idx_production_orders_employee_date_created_desc
  on public.production_orders (employee_id, order_date desc, created_at desc);

create index if not exists idx_production_orders_is_audited_order_date_desc
  on public.production_orders (is_audited, order_date desc);

create index if not exists idx_production_order_items_machine_order
  on public.production_order_items (machine_equipment_id, order_id)
  where machine_equipment_id is not null;

create index if not exists idx_production_order_items_project_non_b_created_desc
  on public.production_order_items (project_no, created_at desc)
  where data_category <> 'B';

create index if not exists idx_production_order_items_order_created_desc
  on public.production_order_items (order_id, created_at desc);

alter table public.process_standards
  add column if not exists is_zero_standard boolean
  generated always as (coalesce(standard_seconds, 0::numeric) = 0::numeric) stored;

create index if not exists idx_process_standards_is_zero_op_model
  on public.process_standards (is_zero_standard desc, operation asc, model asc);

create index if not exists idx_process_standards_zero_op_model
  on public.process_standards (operation asc, model asc)
  where standard_seconds = 0;

create index if not exists idx_process_standards_positive_op_model
  on public.process_standards (operation asc, model asc)
  where standard_seconds > 0;

create index if not exists idx_process_standards_updated_at_desc
  on public.process_standards (updated_at desc);

create index if not exists idx_process_standards_match_lookup
  on public.process_standards (model, record_type, operation, part_no, length);

create index if not exists idx_attendance_details_name_date_time
  on public.attendance_details (name asc, date asc, "time" asc);

create index if not exists idx_attendance_details_date_name_time
  on public.attendance_details (date, name, "time");

create index if not exists idx_villa_lift_orders_status_planned_delivery
  on public.villa_lift_orders (status desc, planned_delivery_date asc nulls last);

create index if not exists idx_villa_lift_cutting_records_order_created_desc
  on public.villa_lift_cutting_records (order_id, created_at desc);

create index if not exists idx_quality_rework_repairs_workflow_updated_desc
  on public.quality_rework_repairs (workflow_status, updated_at desc);

create index if not exists idx_quality_rework_repairs_project_created_desc
  on public.quality_rework_repairs (project_no, created_at desc)
  where project_no is not null;

create index if not exists idx_tooling_stock_in_status_created_tooling
  on public.tooling_stock_in (status, created_at, tooling_data_id);

create index if not exists idx_tooling_stock_out_status_date_tooling
  on public.tooling_stock_out (status, stock_out_date, tooling_data_id);

create index if not exists idx_youmai_finished_goods_stock_out_status_updated_desc
  on public.youmai_finished_goods_stock_out (status, updated_at desc);

create index if not exists idx_jintan_parts_inventory_cat_type_rank_updated
  on public.jintan_parts_inventory (part_category, item_type, stock_status_rank asc, updated_at desc);

create index if not exists idx_extrusion_productions_is_audited_id
  on public.extrusion_productions (is_audited, id);

create index if not exists idx_extrusion_production_items_project_prod_id
  on public.extrusion_production_items (project_no, extrusion_production_id);

create index if not exists idx_packaging_work_orders_work_date_created_desc
  on public.packaging_work_orders (work_date desc, created_at desc);

create index if not exists idx_packaging_work_orders_employee_work_date
  on public.packaging_work_orders (employee_id, work_date desc);

create index if not exists idx_packaging_work_orders_project_work_date_desc
  on public.packaging_work_orders (project_no, work_date desc)
  where project_no is not null;

create index if not exists idx_material_transfers_project_created_desc
  on public.material_transfers (project_no, created_at desc);

create index if not exists idx_material_transfers_is_audited_created_desc
  on public.material_transfers (is_audited, created_at desc);

create index if not exists idx_syney_pos_status_end_date
  on public."syney-pos" ("Status", "EndDate");

create index if not exists idx_syney_pos_end_date
  on public."syney-pos" ("EndDate");

create index if not exists idx_syney_po_items_no
  on public."syney-po-items" ("No");

create index if not exists idx_syney_store_report_items_so_no
  on public."syney-store-report-items" ("SONo");

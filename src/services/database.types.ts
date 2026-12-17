export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      admin_management_passwords: {
        Row: {
          created_at: string
          employee_id: string
          password_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          password_hash: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          password_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_management_passwords_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: true
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_details: {
        Row: {
          created_at: string
          date: string
          id: string
          name: string
          time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          name: string
          time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          name?: string
          time?: string
          updated_at?: string
        }
        Relationships: []
      }
      employees: {
        Row: {
          auth_user_id: string | null
          coefficient: number
          created_at: string | null
          hourly_wage: number
          id: string
          is_active: boolean
          is_external: boolean
          job_name: string | null
          name: string
          role: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          coefficient?: number
          created_at?: string | null
          hourly_wage?: number
          id?: string
          is_active?: boolean
          is_external?: boolean
          job_name?: string | null
          name: string
          role?: string
          updated_at?: string | null
        }
        Update: {
          auth_user_id?: string | null
          coefficient?: number
          created_at?: string | null
          hourly_wage?: number
          id?: string
          is_active?: boolean
          is_external?: boolean
          job_name?: string | null
          name?: string
          role?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_job_name_fkey"
            columns: ["job_name"]
            isOneToOne: false
            referencedRelation: "job_base_settings"
            referencedColumns: ["job_name"]
          },
          {
            foreignKeyName: "employees_role_fkey"
            columns: ["role"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["key"]
          },
        ]
      }
      extrusion_production_items: {
        Row: {
          actual_output_length_mm: number
          actual_output_weight_kg: number
          actual_quantity: number
          actual_unit_weight_kg: number
          billet_diameter_mm: number
          billet_input_weight_kg: number
          billet_length_mm: number
          billet_quantity: number
          created_at: string
          customer: string | null
          customer_model: string | null
          die_no: string | null
          extrusion_production_id: string
          id: string
          material_name: string | null
          material_yield: number
          order_length_mm: number
          product_model: string | null
          project_no: string
          remark: string | null
          scrap_weight_kg: number
          sort_order: number
          tailing_weight_kg: number
          theoretical_output_count: number
          theoretical_output_weight_kg: number
          theoretical_unit_weight_kg_per_meter: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_output_length_mm: number
          actual_output_weight_kg?: number
          actual_quantity: number
          actual_unit_weight_kg: number
          billet_diameter_mm: number
          billet_input_weight_kg: number
          billet_length_mm: number
          billet_quantity: number
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          die_no?: string | null
          extrusion_production_id: string
          id?: string
          material_name?: string | null
          material_yield?: number
          order_length_mm: number
          product_model?: string | null
          project_no: string
          remark?: string | null
          scrap_weight_kg?: number
          sort_order?: number
          tailing_weight_kg?: number
          theoretical_output_count?: number
          theoretical_output_weight_kg?: number
          theoretical_unit_weight_kg_per_meter: number
          updated_at?: string
        }
        Update: {
          actual_output_length_mm?: number
          actual_output_weight_kg?: number
          actual_quantity?: number
          actual_unit_weight_kg?: number
          billet_diameter_mm?: number
          billet_input_weight_kg?: number
          billet_length_mm?: number
          billet_quantity?: number
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          die_no?: string | null
          extrusion_production_id?: string
          id?: string
          material_name?: string | null
          material_yield?: number
          order_length_mm?: number
          product_model?: string | null
          project_no?: string
          remark?: string | null
          scrap_weight_kg?: number
          sort_order?: number
          tailing_weight_kg?: number
          theoretical_output_count?: number
          theoretical_output_weight_kg?: number
          theoretical_unit_weight_kg_per_meter?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "extrusion_production_items_extrusion_production_id_fkey"
            columns: ["extrusion_production_id"]
            isOneToOne: false
            referencedRelation: "extrusion_productions"
            referencedColumns: ["id"]
          },
        ]
      }
      extrusion_productions: {
        Row: {
          audited_at: string | null
          created_at: string
          id: string
          is_audited: boolean
          legacy_inspector_name: string | null
          legacy_operator_name: string | null
          machine_id: string
          production_date: string
          remark: string | null
          shift: string
          shift_leader_name: string
          updated_at: string
          uploaded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          audited_at?: string | null
          created_at?: string
          id?: string
          is_audited?: boolean
          legacy_inspector_name?: string | null
          legacy_operator_name?: string | null
          machine_id: string
          production_date: string
          remark?: string | null
          shift: string
          shift_leader_name: string
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Update: {
          audited_at?: string | null
          created_at?: string
          id?: string
          is_audited?: boolean
          legacy_inspector_name?: string | null
          legacy_operator_name?: string | null
          machine_id?: string
          production_date?: string
          remark?: string | null
          shift?: string
          shift_leader_name?: string
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "extrusion_productions_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machine_equipment_maintenances"
            referencedColumns: ["unified_device_no"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_cny: number | null
          amount_original: number
          created_at: string
          currency: string
          exchange_rate: number
          id: string
          invoice_date: string
          invoice_number: string
          is_archived: boolean
          notes: string | null
          pdf_name: string | null
          pdf_path: string | null
          pdf_size: number | null
          purpose: string
          reimbursement_status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cny?: never
          amount_original: number
          created_at?: string
          currency: string
          exchange_rate: number
          id?: string
          invoice_date: string
          invoice_number: string
          is_archived?: boolean
          notes?: string | null
          pdf_name?: string | null
          pdf_path?: string | null
          pdf_size?: number | null
          purpose: string
          reimbursement_status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_cny?: never
          amount_original?: number
          created_at?: string
          currency?: string
          exchange_rate?: number
          id?: string
          invoice_date?: string
          invoice_number?: string
          is_archived?: boolean
          notes?: string | null
          pdf_name?: string | null
          pdf_path?: string | null
          pdf_size?: number | null
          purpose?: string
          reimbursement_status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      jintan_inventory_adjustments: {
        Row: {
          category: string
          created_at: string
          difference: number | null
          id: string
          inventory_id: string
          item_color: string
          item_model: string
          item_name: string
          item_type: string
          material: string
          operator_name: string
          part_category: string
          quantity_after: number
          quantity_before: number
          remarks: string
          specification: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          difference?: never
          id?: string
          inventory_id: string
          item_color?: string
          item_model?: string
          item_name?: string
          item_type?: string
          material?: string
          operator_name?: string
          part_category?: string
          quantity_after: number
          quantity_before: number
          remarks?: string
          specification?: string
        }
        Update: {
          category?: string
          created_at?: string
          difference?: never
          id?: string
          inventory_id?: string
          item_color?: string
          item_model?: string
          item_name?: string
          item_type?: string
          material?: string
          operator_name?: string
          part_category?: string
          quantity_after?: number
          quantity_before?: number
          remarks?: string
          specification?: string
        }
        Relationships: []
      }
      jintan_materials_data: {
        Row: {
          created_at: string
          id: string
          item_type: string
          material: string
          material_model: string
          material_name: string
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          material_model?: string
          material_name: string
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          material_model?: string
          material_name?: string
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: []
      }
      jintan_materials_inventory: {
        Row: {
          created_at: string
          id: string
          item_type: string
          material: string
          material_data_id: string
          material_model: string
          material_name: string
          quantity: number
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          material_data_id: string
          material_model?: string
          material_name: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          material_data_id?: string
          material_model?: string
          material_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_materials_inventory_material_data_id_fkey"
            columns: ["material_data_id"]
            isOneToOne: true
            referencedRelation: "jintan_materials_data"
            referencedColumns: ["id"]
          },
        ]
      }
      jintan_materials_stock_in: {
        Row: {
          created_at: string
          id: string
          inventory_id: string
          item_type: string
          material: string
          material_model: string
          material_name: string
          quantity: number
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inventory_id: string
          item_type?: string
          material?: string
          material_model?: string
          material_name?: string
          quantity: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: string
          item_type?: string
          material?: string
          material_model?: string
          material_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_materials_stock_in_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "jintan_materials_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      jintan_materials_stock_out: {
        Row: {
          created_at: string
          id: string
          inventory_id: string
          item_type: string
          material: string
          material_model: string
          material_name: string
          quantity: number
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inventory_id: string
          item_type?: string
          material?: string
          material_model?: string
          material_name?: string
          quantity: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: string
          item_type?: string
          material?: string
          material_model?: string
          material_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_materials_stock_out_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "jintan_materials_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      jintan_parts_data: {
        Row: {
          color: string
          created_at: string
          id: string
          item_type: string
          material: string
          part_category: string
          part_name: string
          remarks: string
          specification: string
          supplier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          part_category?: string
          part_name: string
          remarks?: string
          specification?: string
          supplier?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          part_category?: string
          part_name?: string
          remarks?: string
          specification?: string
          supplier?: string
          updated_at?: string
        }
        Relationships: []
      }
      jintan_parts_inventory: {
        Row: {
          color: string
          created_at: string
          id: string
          item_type: string
          material: string
          part_category: string
          part_data_id: string
          part_name: string
          quantity: number
          remarks: string
          safety_multiple: number
          safety_stock: number | null
          specification: string
          stock_status: string | null
          stock_status_rank: number | null
          supplier: string
          threshold_stock: number | null
          unit_quantity: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          part_category?: string
          part_data_id: string
          part_name: string
          quantity?: number
          remarks?: string
          safety_multiple?: number
          safety_stock?: never
          specification?: string
          stock_status?: never
          stock_status_rank?: never
          supplier?: string
          threshold_stock?: never
          unit_quantity?: number | null
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          part_category?: string
          part_data_id?: string
          part_name?: string
          quantity?: number
          remarks?: string
          safety_multiple?: number
          safety_stock?: never
          specification?: string
          stock_status?: never
          stock_status_rank?: never
          supplier?: string
          threshold_stock?: never
          unit_quantity?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_parts_inventory_part_data_id_fkey"
            columns: ["part_data_id"]
            isOneToOne: true
            referencedRelation: "jintan_parts_data"
            referencedColumns: ["id"]
          },
        ]
      }
      jintan_parts_stock_in: {
        Row: {
          color: string
          created_at: string
          id: string
          inventory_id: string
          item_type: string
          material: string
          part_category: string
          part_name: string
          quantity: number
          remarks: string
          specification: string
          supplier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          inventory_id: string
          item_type?: string
          material?: string
          part_category?: string
          part_name?: string
          quantity: number
          remarks?: string
          specification?: string
          supplier?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          inventory_id?: string
          item_type?: string
          material?: string
          part_category?: string
          part_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          supplier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_parts_stock_in_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "jintan_parts_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      jintan_parts_stock_out: {
        Row: {
          bom_batch_id: string | null
          color: string
          created_at: string
          id: string
          inventory_id: string
          item_type: string
          material: string
          part_category: string
          part_name: string
          quantity: number
          remarks: string
          specification: string
          supplier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bom_batch_id?: string | null
          color?: string
          created_at?: string
          id?: string
          inventory_id: string
          item_type?: string
          material?: string
          part_category?: string
          part_name?: string
          quantity: number
          remarks?: string
          specification?: string
          supplier?: string
          updated_at?: string
        }
        Update: {
          bom_batch_id?: string | null
          color?: string
          created_at?: string
          id?: string
          inventory_id?: string
          item_type?: string
          material?: string
          part_category?: string
          part_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          supplier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_parts_stock_out_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "jintan_parts_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      jintan_profiles_data: {
        Row: {
          color: string
          created_at: string
          id: string
          item_type: string
          material: string
          profile_model: string
          profile_name: string
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          profile_model?: string
          profile_name: string
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          profile_model?: string
          profile_name?: string
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: []
      }
      jintan_profiles_inventory: {
        Row: {
          color: string
          created_at: string
          id: string
          item_type: string
          material: string
          profile_data_id: string
          profile_model: string
          profile_name: string
          quantity: number
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          profile_data_id: string
          profile_model?: string
          profile_name: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          item_type?: string
          material?: string
          profile_data_id?: string
          profile_model?: string
          profile_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_profiles_inventory_profile_data_id_fkey"
            columns: ["profile_data_id"]
            isOneToOne: true
            referencedRelation: "jintan_profiles_data"
            referencedColumns: ["id"]
          },
        ]
      }
      jintan_profiles_stock_in: {
        Row: {
          color: string
          created_at: string
          id: string
          inventory_id: string
          item_type: string
          material: string
          profile_model: string
          profile_name: string
          quantity: number
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          inventory_id: string
          item_type?: string
          material?: string
          profile_model?: string
          profile_name?: string
          quantity: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          inventory_id?: string
          item_type?: string
          material?: string
          profile_model?: string
          profile_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_profiles_stock_in_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "jintan_profiles_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      jintan_profiles_stock_out: {
        Row: {
          color: string
          created_at: string
          id: string
          inventory_id: string
          item_type: string
          material: string
          profile_model: string
          profile_name: string
          quantity: number
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          inventory_id: string
          item_type?: string
          material?: string
          profile_model?: string
          profile_name?: string
          quantity: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          inventory_id?: string
          item_type?: string
          material?: string
          profile_model?: string
          profile_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jintan_profiles_stock_out_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "jintan_profiles_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      job_base_settings: {
        Row: {
          created_at: string
          daily_work_hours: number
          hourly_fee: number | null
          id: string
          job_name: string
          monthly_standard_hours: number | null
          standard_income: number
          updated_at: string
          working_days: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_work_hours?: number
          hourly_fee?: never
          id?: string
          job_name: string
          monthly_standard_hours?: never
          standard_income?: number
          updated_at?: string
          working_days?: number
        }
        Update: {
          created_at?: string
          daily_work_hours?: number
          hourly_fee?: never
          id?: string
          job_name?: string
          monthly_standard_hours?: never
          standard_income?: number
          updated_at?: string
          working_days?: number
        }
        Relationships: []
      }
      labor_protection_data: {
        Row: {
          category: string
          created_at: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      labor_protection_requisitions: {
        Row: {
          collection_method: string
          created_at: string
          id: string
          job_title: string
          labor_protection_data_id: string
          machine_equipment_id: string | null
          quantity: number
          recipient: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collection_method?: string
          created_at?: string
          id?: string
          job_title: string
          labor_protection_data_id: string
          machine_equipment_id?: string | null
          quantity: number
          recipient: string
          updated_at?: string
        }
        Update: {
          collection_method?: string
          created_at?: string
          id?: string
          job_title?: string
          labor_protection_data_id?: string
          machine_equipment_id?: string | null
          quantity?: number
          recipient?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "labor_protection_requisitions_labor_protection_data_id_fkey"
            columns: ["labor_protection_data_id"]
            isOneToOne: false
            referencedRelation: "labor_protection_data"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "labor_protection_requisitions_machine_equipment_id_fkey"
            columns: ["machine_equipment_id"]
            isOneToOne: false
            referencedRelation: "machine_equipment_maintenances"
            referencedColumns: ["id"]
          },
        ]
      }
      machine_equipment_maintenances: {
        Row: {
          annual_runtime_hours: number
          created_at: string
          customer: string | null
          depreciation_rate: number | null
          depreciation_years: number
          electricity_unit_price: number
          equipment_hourly_rate: number | null
          hourly_electricity_fee: number | null
          id: string
          machine_name: string
          machine_value: number
          operation: string
          original_no: string | null
          power_kw: number
          remark: string | null
          sync_work_quantity: number
          unified_device_no: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_runtime_hours?: number
          created_at?: string
          customer?: string | null
          depreciation_rate?: never
          depreciation_years?: number
          electricity_unit_price?: number
          equipment_hourly_rate?: never
          hourly_electricity_fee?: never
          id?: string
          machine_name: string
          machine_value?: number
          operation: string
          original_no?: string | null
          power_kw?: number
          remark?: string | null
          sync_work_quantity?: number
          unified_device_no: string
          updated_at?: string
        }
        Update: {
          annual_runtime_hours?: number
          created_at?: string
          customer?: string | null
          depreciation_rate?: never
          depreciation_years?: number
          electricity_unit_price?: number
          equipment_hourly_rate?: never
          hourly_electricity_fee?: never
          id?: string
          machine_name?: string
          machine_value?: number
          operation?: string
          original_no?: string | null
          power_kw?: number
          remark?: string | null
          sync_work_quantity?: number
          unified_device_no?: string
          updated_at?: string
        }
        Relationships: []
      }
      material_transfers: {
        Row: {
          audited_at: string | null
          created_at: string
          customer: string | null
          customer_model: string | null
          id: string
          inspector_name: string | null
          is_audited: boolean
          length_mm: number | null
          operator_employee_id: string
          operator_employee_ids: string[]
          operator_names: string[]
          product_model: string | null
          project_no: string
          recipient_name: string
          remark: string | null
          shift_leader_name: string | null
          target_workshop: string
          transfer_quantity: number
          updated_at: string
          uploaded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          audited_at?: string | null
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          id?: string
          inspector_name?: string | null
          is_audited?: boolean
          length_mm?: number | null
          operator_employee_id: string
          operator_employee_ids?: string[]
          operator_names?: string[]
          product_model?: string | null
          project_no: string
          recipient_name: string
          remark?: string | null
          shift_leader_name?: string | null
          target_workshop: string
          transfer_quantity: number
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Update: {
          audited_at?: string | null
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          id?: string
          inspector_name?: string | null
          is_audited?: boolean
          length_mm?: number | null
          operator_employee_id?: string
          operator_employee_ids?: string[]
          operator_names?: string[]
          product_model?: string | null
          project_no?: string
          recipient_name?: string
          remark?: string | null
          shift_leader_name?: string | null
          target_workshop?: string
          transfer_quantity?: number
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_transfers_operator_employee_id_fkey"
            columns: ["operator_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      order_scheduling_items: {
        Row: {
          created_at: string | null
          customer: string | null
          customer_model: string | null
          delivery_date: string | null
          id: string
          length_mm: number | null
          material_code: string | null
          material_name: string | null
          order_quantity: number | null
          product_model: string | null
          project_no: string
          remark: string | null
          scheduled_quantity: number | null
          sheet_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          customer?: string | null
          customer_model?: string | null
          delivery_date?: string | null
          id?: string
          length_mm?: number | null
          material_code?: string | null
          material_name?: string | null
          order_quantity?: number | null
          product_model?: string | null
          project_no: string
          remark?: string | null
          scheduled_quantity?: number | null
          sheet_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          customer?: string | null
          customer_model?: string | null
          delivery_date?: string | null
          id?: string
          length_mm?: number | null
          material_code?: string | null
          material_name?: string | null
          order_quantity?: number | null
          product_model?: string | null
          project_no?: string
          remark?: string | null
          scheduled_quantity?: number | null
          sheet_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_scheduling_items_sheet_id_fkey"
            columns: ["sheet_id"]
            isOneToOne: false
            referencedRelation: "order_scheduling_sheets"
            referencedColumns: ["id"]
          },
        ]
      }
      order_scheduling_sheets: {
        Row: {
          created_at: string | null
          id: string
          remark: string | null
          scheduling_date: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          remark?: string | null
          scheduling_date: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          remark?: string | null
          scheduling_date?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      packaging_employees: {
        Row: {
          created_at: string
          hourly_wage: number
          id: string
          name: string
          position_salary: number | null
          remark: string | null
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hourly_wage?: number
          id?: string
          name: string
          position_salary?: number | null
          remark?: string | null
          updated_at?: string
          username: string
        }
        Update: {
          created_at?: string
          hourly_wage?: number
          id?: string
          name?: string
          position_salary?: number | null
          remark?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      packaging_standard_times: {
        Row: {
          created_at: string
          id: string
          length: number
          model: string
          part_no: string | null
          remark: string | null
          standard_seconds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          length?: number
          model: string
          part_no?: string | null
          remark?: string | null
          standard_seconds?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          length?: number
          model?: string
          part_no?: string | null
          remark?: string | null
          standard_seconds?: number
          updated_at?: string
        }
        Relationships: []
      }
      packaging_work_orders: {
        Row: {
          color_name: string | null
          created_at: string
          defect_reason: string | null
          defective_quantity: number
          defective_weight_kg: number | null
          employee_id: string | null
          extra_qualified_hours: number
          id: string
          input_batch_id: string
          length_mm: number | null
          part_no: string | null
          process_name: string | null
          product_model: string
          project_no: string | null
          quantity: number
          remark: string | null
          standard_seconds: number
          total_defective_quantity: number | null
          total_quantity: number | null
          unit: string
          updated_at: string
          weight_per_meter_kg: number
          work_date: string
          work_hours: number | null
        }
        ComputedFields: never
        Insert: {
          color_name?: string | null
          created_at?: string
          defect_reason?: string | null
          defective_quantity?: number
          defective_weight_kg?: never
          employee_id?: string | null
          extra_qualified_hours?: number
          id?: string
          input_batch_id: string
          length_mm?: number | null
          part_no?: string | null
          process_name?: string | null
          product_model: string
          project_no?: string | null
          quantity: number
          remark?: string | null
          standard_seconds?: number
          total_defective_quantity?: number | null
          total_quantity?: number | null
          unit?: string
          updated_at?: string
          weight_per_meter_kg?: number
          work_date: string
          work_hours?: never
        }
        Update: {
          color_name?: string | null
          created_at?: string
          defect_reason?: string | null
          defective_quantity?: number
          defective_weight_kg?: never
          employee_id?: string | null
          extra_qualified_hours?: number
          id?: string
          input_batch_id?: string
          length_mm?: number | null
          part_no?: string | null
          process_name?: string | null
          product_model?: string
          project_no?: string | null
          quantity?: number
          remark?: string | null
          standard_seconds?: number
          total_defective_quantity?: number | null
          total_quantity?: number | null
          unit?: string
          updated_at?: string
          weight_per_meter_kg?: number
          work_date?: string
          work_hours?: never
        }
        Relationships: [
          {
            foreignKeyName: "packaging_work_orders_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "packaging_employees"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          label: string
          module: string
          scope: string
          surface: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          label: string
          module: string
          scope: string
          surface?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          label?: string
          module?: string
          scope?: string
          surface?: string
        }
        Relationships: []
      }
      precision_cutting_transfers: {
        Row: {
          audited_at: string | null
          created_at: string
          customer: string | null
          customer_model: string | null
          data_error_responsible: string | null
          defect_reason: string | null
          erp_long_material_quantity: number | null
          id: string
          inspector_name: string | null
          is_audited: boolean
          length_mm: number | null
          long_material_length_mm: number
          long_material_quantity: number
          operator_names: string[]
          outsource_defect_quantity: number
          outsource_defect_reason: string | null
          outsource_unit: string | null
          process_card_long_material_quantity: number | null
          process_owner: string | null
          processing_defect_count: number
          product_model: string | null
          project_no: string
          raw_material_defect_count: number
          recipient_name: string
          remark: string | null
          responsible_process: string | null
          target_workshop: string
          transfer_quantity: number
          updated_at: string
          uploaded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          audited_at?: string | null
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          data_error_responsible?: string | null
          defect_reason?: string | null
          erp_long_material_quantity?: number | null
          id?: string
          inspector_name?: string | null
          is_audited?: boolean
          length_mm?: number | null
          long_material_length_mm: number
          long_material_quantity: number
          operator_names?: string[]
          outsource_defect_quantity?: number
          outsource_defect_reason?: string | null
          outsource_unit?: string | null
          process_card_long_material_quantity?: number | null
          process_owner?: string | null
          processing_defect_count?: number
          product_model?: string | null
          project_no: string
          raw_material_defect_count?: number
          recipient_name: string
          remark?: string | null
          responsible_process?: string | null
          target_workshop: string
          transfer_quantity: number
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Update: {
          audited_at?: string | null
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          data_error_responsible?: string | null
          defect_reason?: string | null
          erp_long_material_quantity?: number | null
          id?: string
          inspector_name?: string | null
          is_audited?: boolean
          length_mm?: number | null
          long_material_length_mm?: number
          long_material_quantity?: number
          operator_names?: string[]
          outsource_defect_quantity?: number
          outsource_defect_reason?: string | null
          outsource_unit?: string | null
          process_card_long_material_quantity?: number | null
          process_owner?: string | null
          processing_defect_count?: number
          product_model?: string | null
          project_no?: string
          raw_material_defect_count?: number
          recipient_name?: string
          remark?: string | null
          responsible_process?: string | null
          target_workshop?: string
          transfer_quantity?: number
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Relationships: []
      }
      precision_finishing_cuttings: {
        Row: {
          audited_at: string | null
          created_at: string
          customer: string | null
          customer_model: string | null
          defect_reason: string | null
          id: string
          inspector_name: string | null
          is_audited: boolean
          length_mm: number | null
          long_material_length_mm: number
          long_material_quantity: number
          operator_employee_id: string
          operator_employee_ids: string[]
          operator_names: string[]
          outsource_defect_quantity: number
          outsource_defect_reason: string | null
          outsource_unit: string | null
          process_owner: string | null
          processing_defect_count: number
          product_model: string | null
          project_no: string
          raw_material_defect_count: number
          recipient_name: string
          remark: string | null
          responsible_process: string | null
          target_workshop: string
          transfer_quantity: number
          updated_at: string
          uploaded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          audited_at?: string | null
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          defect_reason?: string | null
          id?: string
          inspector_name?: string | null
          is_audited?: boolean
          length_mm?: number | null
          long_material_length_mm: number
          long_material_quantity: number
          operator_employee_id: string
          operator_employee_ids?: string[]
          operator_names?: string[]
          outsource_defect_quantity?: number
          outsource_defect_reason?: string | null
          outsource_unit?: string | null
          process_owner?: string | null
          processing_defect_count?: number
          product_model?: string | null
          project_no: string
          raw_material_defect_count?: number
          recipient_name: string
          remark?: string | null
          responsible_process?: string | null
          target_workshop: string
          transfer_quantity: number
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Update: {
          audited_at?: string | null
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          defect_reason?: string | null
          id?: string
          inspector_name?: string | null
          is_audited?: boolean
          length_mm?: number | null
          long_material_length_mm?: number
          long_material_quantity?: number
          operator_employee_id?: string
          operator_employee_ids?: string[]
          operator_names?: string[]
          outsource_defect_quantity?: number
          outsource_defect_reason?: string | null
          outsource_unit?: string | null
          process_owner?: string | null
          processing_defect_count?: number
          product_model?: string | null
          project_no?: string
          raw_material_defect_count?: number
          recipient_name?: string
          remark?: string | null
          responsible_process?: string | null
          target_workshop?: string
          transfer_quantity?: number
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "precision_finishing_cuttings_operator_employee_id_fkey"
            columns: ["operator_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      process_standards: {
        Row: {
          clamping_count: number | null
          clamping_quantity: number | null
          created_at: string
          customer: string | null
          cutting_fluid_rate: number
          daily_management_cost: number
          daily_total_hours: number
          equipment_cost: number | null
          equipment_no: string | null
          equipment_rate: number
          fixture_rate: number
          id: string
          inspection_cost: number | null
          inspection_seconds: number
          is_last_process: boolean
          is_zero_standard: boolean | null
          job_name: string | null
          labor_cost: number | null
          labor_cost_coefficient: number
          labor_rate: number
          length: number
          model: string
          operation: string
          operator_count: number | null
          overhead_cost: number | null
          part_no: string | null
          process_image_mime_type: string | null
          process_image_name: string | null
          process_image_path: string | null
          process_image_size: number | null
          process_image_uploaded_at: string | null
          process_note: string | null
          record_type: string
          remark: string | null
          standard_seconds: number
          theoretical_seconds: number
          tool_rate: number
          tooling_consumable_cost: number | null
          tooling_fixture: string | null
          total_cost: number | null
          updated_at: string
          uploaded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          clamping_count?: number | null
          clamping_quantity?: number | null
          created_at?: string
          customer?: string | null
          cutting_fluid_rate?: number
          daily_management_cost?: number
          daily_total_hours?: number
          equipment_cost?: never
          equipment_no?: string | null
          equipment_rate?: number
          fixture_rate?: number
          id?: string
          inspection_cost?: never
          inspection_seconds?: number
          is_last_process?: boolean
          is_zero_standard?: never
          job_name?: string | null
          labor_cost?: number | null
          labor_cost_coefficient?: number
          labor_rate?: number
          length?: number
          model: string
          operation: string
          operator_count?: number | null
          overhead_cost?: never
          part_no?: string | null
          process_image_mime_type?: string | null
          process_image_name?: string | null
          process_image_path?: string | null
          process_image_size?: number | null
          process_image_uploaded_at?: string | null
          process_note?: string | null
          record_type?: string
          remark?: string | null
          standard_seconds: number
          theoretical_seconds?: number
          tool_rate?: number
          tooling_consumable_cost?: never
          tooling_fixture?: string | null
          total_cost?: number | null
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Update: {
          clamping_count?: number | null
          clamping_quantity?: number | null
          created_at?: string
          customer?: string | null
          cutting_fluid_rate?: number
          daily_management_cost?: number
          daily_total_hours?: number
          equipment_cost?: never
          equipment_no?: string | null
          equipment_rate?: number
          fixture_rate?: number
          id?: string
          inspection_cost?: never
          inspection_seconds?: number
          is_last_process?: boolean
          is_zero_standard?: never
          job_name?: string | null
          labor_cost?: number | null
          labor_cost_coefficient?: number
          labor_rate?: number
          length?: number
          model?: string
          operation?: string
          operator_count?: number | null
          overhead_cost?: never
          part_no?: string | null
          process_image_mime_type?: string | null
          process_image_name?: string | null
          process_image_path?: string | null
          process_image_size?: number | null
          process_image_uploaded_at?: string | null
          process_note?: string | null
          record_type?: string
          remark?: string | null
          standard_seconds?: number
          theoretical_seconds?: number
          tool_rate?: number
          tooling_consumable_cost?: never
          tooling_fixture?: string | null
          total_cost?: number | null
          updated_at?: string
          uploaded_by_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "process_standards_equipment_no_fkey"
            columns: ["equipment_no"]
            isOneToOne: false
            referencedRelation: "machine_equipment_maintenances"
            referencedColumns: ["unified_device_no"]
          },
          {
            foreignKeyName: "process_standards_job_name_fkey"
            columns: ["job_name"]
            isOneToOne: false
            referencedRelation: "job_base_settings"
            referencedColumns: ["job_name"]
          },
        ]
      }
      production_daily_report_export_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          expires_at: string | null
          file_name: string | null
          file_path: string | null
          id: string
          request_payload: NonNullable<Json>
          requested_by_admin_employee_id: string
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          expires_at?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          request_payload?: NonNullable<Json>
          requested_by_admin_employee_id: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          expires_at?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          request_payload?: NonNullable<Json>
          requested_by_admin_employee_id?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_daily_report_expor_requested_by_admin_employee__fkey"
            columns: ["requested_by_admin_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      production_order_export_jobs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          expires_at: string | null
          file_name: string | null
          file_path: string | null
          id: string
          request_payload: NonNullable<Json>
          requested_by_admin_employee_id: string
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          expires_at?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          request_payload?: NonNullable<Json>
          requested_by_admin_employee_id: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          expires_at?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          request_payload?: NonNullable<Json>
          requested_by_admin_employee_id?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_order_export_jobs_requested_by_admin_employee_i_fkey"
            columns: ["requested_by_admin_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      production_order_items: {
        Row: {
          created_at: string
          customer_model: string | null
          data_category: string
          defect_hours: number | null
          defect_quantity_1: number
          defect_quantity_2: number
          defect_reason_1: string | null
          defect_reason_2: string | null
          id: string
          incoming_qualified_quantity: number
          length_mm: number | null
          machine_equipment_id: string | null
          operation: string
          order_id: string
          outsource_defect_quantity: number
          outsource_defect_reason: string | null
          outsource_unit: string | null
          product_model: string | null
          project_no: string
          qualified_hours: number | null
          qualified_quantity: number
          remark: string | null
          setup_defect_quantity: number
          setup_responsible: string | null
          standard_seconds: number
          theoretical_seconds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_model?: string | null
          data_category?: string
          defect_hours?: never
          defect_quantity_1?: number
          defect_quantity_2?: number
          defect_reason_1?: string | null
          defect_reason_2?: string | null
          id?: string
          incoming_qualified_quantity: number
          length_mm?: number | null
          machine_equipment_id?: string | null
          operation: string
          order_id: string
          outsource_defect_quantity?: number
          outsource_defect_reason?: string | null
          outsource_unit?: string | null
          product_model?: string | null
          project_no: string
          qualified_hours?: never
          qualified_quantity?: number
          remark?: string | null
          setup_defect_quantity?: number
          setup_responsible?: string | null
          standard_seconds: number
          theoretical_seconds?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_model?: string | null
          data_category?: string
          defect_hours?: never
          defect_quantity_1?: number
          defect_quantity_2?: number
          defect_reason_1?: string | null
          defect_reason_2?: string | null
          id?: string
          incoming_qualified_quantity?: number
          length_mm?: number | null
          machine_equipment_id?: string | null
          operation?: string
          order_id?: string
          outsource_defect_quantity?: number
          outsource_defect_reason?: string | null
          outsource_unit?: string | null
          product_model?: string | null
          project_no?: string
          qualified_hours?: never
          qualified_quantity?: number
          remark?: string | null
          setup_defect_quantity?: number
          setup_responsible?: string | null
          standard_seconds?: number
          theoretical_seconds?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "production_order_items_machine_equipment_id_fkey"
            columns: ["machine_equipment_id"]
            isOneToOne: false
            referencedRelation: "machine_equipment_maintenances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "production_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "production_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      production_orders: {
        Row: {
          audited_at: string | null
          created_at: string
          efficiency: number | null
          employee_id: string | null
          extra_qualified_hours: number
          id: string
          is_audited: boolean
          order_date: string
          remark: string | null
          shift: string
          status: string
          total_qualified_hours: number | null
          updated_at: string
          work_hours: number
        }
        ComputedFields: never
        Insert: {
          audited_at?: string | null
          created_at?: string
          efficiency?: number | null
          employee_id?: string | null
          extra_qualified_hours?: number
          id?: string
          is_audited?: boolean
          order_date?: string
          remark?: string | null
          shift?: string
          status?: string
          total_qualified_hours?: number | null
          updated_at?: string
          work_hours: number
        }
        Update: {
          audited_at?: string | null
          created_at?: string
          efficiency?: number | null
          employee_id?: string | null
          extra_qualified_hours?: number
          id?: string
          is_audited?: boolean
          order_date?: string
          remark?: string | null
          shift?: string
          status?: string
          total_qualified_hours?: number | null
          updated_at?: string
          work_hours?: number
        }
        Relationships: [
          {
            foreignKeyName: "production_orders_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      quality_issue_records: {
        Row: {
          audit_status: string
          cause: string
          created_at: string
          customer: string | null
          customer_model: string | null
          defect_rate: number | null
          defective_handling_result: string
          defective_quantity: number
          id: string
          inspector_name: string
          issue_type: string
          length_mm: number | null
          operator_employee_id: string | null
          operator_name: string
          order_quantity: number | null
          processed_quantity: number
          product_model: string | null
          production_date: string
          project_no: string
          qualified_quantity: number
          quality_issue: string
          remark: string | null
          reporter_employee_id: string
          responsibility_handling_result: string
          shift_leader_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audit_status?: string
          cause?: string
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          defect_rate?: never
          defective_handling_result?: string
          defective_quantity?: number
          id?: string
          inspector_name?: string
          issue_type?: string
          length_mm?: number | null
          operator_employee_id?: string | null
          operator_name?: string
          order_quantity?: number | null
          processed_quantity?: number
          product_model?: string | null
          production_date: string
          project_no: string
          qualified_quantity?: number
          quality_issue?: string
          remark?: string | null
          reporter_employee_id: string
          responsibility_handling_result?: string
          shift_leader_name?: string
          updated_at?: string
        }
        Update: {
          audit_status?: string
          cause?: string
          created_at?: string
          customer?: string | null
          customer_model?: string | null
          defect_rate?: never
          defective_handling_result?: string
          defective_quantity?: number
          id?: string
          inspector_name?: string
          issue_type?: string
          length_mm?: number | null
          operator_employee_id?: string | null
          operator_name?: string
          order_quantity?: number | null
          processed_quantity?: number
          product_model?: string | null
          production_date?: string
          project_no?: string
          qualified_quantity?: number
          quality_issue?: string
          remark?: string | null
          reporter_employee_id?: string
          responsibility_handling_result?: string
          shift_leader_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quality_issue_records_operator_employee_id_fkey"
            columns: ["operator_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quality_issue_records_reporter_employee_id_fkey"
            columns: ["reporter_employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
        ]
      }
      quality_rework_repair_document_sequences: {
        Row: {
          document_date: string
          last_sequence: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          document_date: string
          last_sequence?: number
          updated_at?: string
        }
        Update: {
          document_date?: string
          last_sequence?: number
          updated_at?: string
        }
        Relationships: []
      }
      quality_rework_repairs: {
        Row: {
          actual_rework_date: string | null
          application_date: string | null
          application_reason: string
          created_at: string
          defect_description: string
          document_no: string | null
          id: string
          improvement_actions: string
          improvement_date: string | null
          improvement_owner: string
          planned_rework_date: string | null
          product_name: string
          production_review_date: string | null
          production_review_opinion: string | null
          production_reviewer: string
          project_no: string | null
          quality_verifier: string
          quantity: number
          responsible_unit: string
          rework_category: string
          specification_model: string
          technical_review_date: string | null
          technical_review_opinion: string
          technical_reviewer: string
          updated_at: string
          verification_date: string | null
          verification_result: string
          workflow_status: string | null
          workshop_applicant: string
        }
        ComputedFields: never
        Insert: {
          actual_rework_date?: string | null
          application_date?: string | null
          application_reason?: string
          created_at?: string
          defect_description?: string
          document_no?: string | null
          id?: string
          improvement_actions?: string
          improvement_date?: string | null
          improvement_owner?: string
          planned_rework_date?: string | null
          product_name: string
          production_review_date?: string | null
          production_review_opinion?: string | null
          production_reviewer?: string
          project_no?: string | null
          quality_verifier?: string
          quantity: number
          responsible_unit: string
          rework_category: string
          specification_model: string
          technical_review_date?: string | null
          technical_review_opinion?: string
          technical_reviewer?: string
          updated_at?: string
          verification_date?: string | null
          verification_result?: string
          workflow_status?: string | null
          workshop_applicant?: string
        }
        Update: {
          actual_rework_date?: string | null
          application_date?: string | null
          application_reason?: string
          created_at?: string
          defect_description?: string
          document_no?: string | null
          id?: string
          improvement_actions?: string
          improvement_date?: string | null
          improvement_owner?: string
          planned_rework_date?: string | null
          product_name?: string
          production_review_date?: string | null
          production_review_opinion?: string | null
          production_reviewer?: string
          project_no?: string | null
          quality_verifier?: string
          quantity?: number
          responsible_unit?: string
          rework_category?: string
          specification_model?: string
          technical_review_date?: string | null
          technical_review_opinion?: string
          technical_reviewer?: string
          updated_at?: string
          verification_date?: string | null
          verification_result?: string
          workflow_status?: string | null
          workshop_applicant?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          created_at: string
          id: string
          permission_id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          permission_id: string
          role: string
        }
        Update: {
          created_at?: string
          id?: string
          permission_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          is_builtin: boolean
          key: string
          label: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          is_builtin?: boolean
          key: string
          label: string
        }
        Update: {
          created_at?: string
          description?: string | null
          is_builtin?: boolean
          key?: string
          label?: string
        }
        Relationships: []
      }
      sales_orders: {
        Row: {
          auto_close_disabled: boolean
          bottleneck_processes: string | null
          capacity_per_day: number | null
          closed_at: string | null
          color_name: string | null
          completion_reached_at: string | null
          created_at: string | null
          customer: string | null
          customer_model: string | null
          delivery_priority: string | null
          delivery_review_result: string | null
          id: string
          length_mm: number | null
          length_tolerance: string | null
          material_code: string | null
          material_name: string | null
          material_status: string | null
          order_category: string | null
          order_date: string | null
          order_quantity: number | null
          package_name: string | null
          planned_finish_date: string | null
          planned_start_date: string | null
          process_flow: string | null
          process_requirement: string | null
          process_schedules: NonNullable<Json>
          product_category: string | null
          product_delivery_date: string | null
          product_model: string | null
          progress_percent: number | null
          progress_status: string | null
          project_no: string | null
          responsible_person: string | null
          responsible_person_ids: string[] | null
          responsible_person_names: string[] | null
          row_remark: string | null
          scheduling_remark: string | null
          sketch_file_path: string | null
          status: string
          tooling_status: string | null
          updated_at: string | null
          weight_per_meter_kg: number | null
        }
        ComputedFields: never
        Insert: {
          auto_close_disabled?: boolean
          bottleneck_processes?: string | null
          capacity_per_day?: number | null
          closed_at?: string | null
          color_name?: string | null
          completion_reached_at?: string | null
          created_at?: string | null
          customer?: string | null
          customer_model?: string | null
          delivery_priority?: string | null
          delivery_review_result?: string | null
          id?: string
          length_mm?: number | null
          length_tolerance?: string | null
          material_code?: string | null
          material_name?: string | null
          material_status?: string | null
          order_category?: string | null
          order_date?: string | null
          order_quantity?: number | null
          package_name?: string | null
          planned_finish_date?: string | null
          planned_start_date?: string | null
          process_flow?: string | null
          process_requirement?: string | null
          process_schedules?: NonNullable<Json>
          product_category?: string | null
          product_delivery_date?: string | null
          product_model?: string | null
          progress_percent?: number | null
          progress_status?: string | null
          project_no?: string | null
          responsible_person?: string | null
          responsible_person_ids?: string[] | null
          responsible_person_names?: string[] | null
          row_remark?: string | null
          scheduling_remark?: string | null
          sketch_file_path?: string | null
          status?: string
          tooling_status?: string | null
          updated_at?: string | null
          weight_per_meter_kg?: number | null
        }
        Update: {
          auto_close_disabled?: boolean
          bottleneck_processes?: string | null
          capacity_per_day?: number | null
          closed_at?: string | null
          color_name?: string | null
          completion_reached_at?: string | null
          created_at?: string | null
          customer?: string | null
          customer_model?: string | null
          delivery_priority?: string | null
          delivery_review_result?: string | null
          id?: string
          length_mm?: number | null
          length_tolerance?: string | null
          material_code?: string | null
          material_name?: string | null
          material_status?: string | null
          order_category?: string | null
          order_date?: string | null
          order_quantity?: number | null
          package_name?: string | null
          planned_finish_date?: string | null
          planned_start_date?: string | null
          process_flow?: string | null
          process_requirement?: string | null
          process_schedules?: NonNullable<Json>
          product_category?: string | null
          product_delivery_date?: string | null
          product_model?: string | null
          progress_percent?: number | null
          progress_status?: string | null
          project_no?: string | null
          responsible_person?: string | null
          responsible_person_ids?: string[] | null
          responsible_person_names?: string[] | null
          row_remark?: string | null
          scheduling_remark?: string | null
          sketch_file_path?: string | null
          status?: string
          tooling_status?: string | null
          updated_at?: string | null
          weight_per_meter_kg?: number | null
        }
        Relationships: []
      }
      syney_materials_data: {
        Row: {
          created_at: string
          id: string
          material_name: string
          remarks: string
          specification: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material_name: string
          remarks?: string
          specification?: string
          unit?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          material_name?: string
          remarks?: string
          specification?: string
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      syney_materials_inventory: {
        Row: {
          created_at: string
          id: string
          material_data_id: string
          material_name: string
          quantity: number
          remarks: string
          specification: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material_data_id: string
          material_name: string
          quantity?: number
          remarks?: string
          specification?: string
          unit?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          material_data_id?: string
          material_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "syney_materials_inventory_material_data_id_fkey"
            columns: ["material_data_id"]
            isOneToOne: true
            referencedRelation: "syney_materials_data"
            referencedColumns: ["id"]
          },
        ]
      }
      syney_materials_inventory_adjustments: {
        Row: {
          created_at: string
          difference: number | null
          id: string
          inventory_id: string
          material_name: string
          operator_name: string
          quantity_after: number
          quantity_before: number
          remarks: string
          specification: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difference?: never
          id?: string
          inventory_id: string
          material_name?: string
          operator_name?: string
          quantity_after: number
          quantity_before: number
          remarks?: string
          specification?: string
          unit?: string
        }
        Update: {
          created_at?: string
          difference?: never
          id?: string
          inventory_id?: string
          material_name?: string
          operator_name?: string
          quantity_after?: number
          quantity_before?: number
          remarks?: string
          specification?: string
          unit?: string
        }
        Relationships: []
      }
      syney_materials_stock_in: {
        Row: {
          created_at: string
          id: string
          inventory_id: string
          material_name: string
          quantity: number
          remarks: string
          specification: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inventory_id: string
          material_name?: string
          quantity: number
          remarks?: string
          specification?: string
          unit?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: string
          material_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "syney_materials_stock_in_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "syney_materials_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      syney_materials_stock_out: {
        Row: {
          created_at: string
          id: string
          inventory_id: string
          material_name: string
          quantity: number
          remarks: string
          specification: string
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inventory_id: string
          material_name?: string
          quantity: number
          remarks?: string
          specification?: string
          unit?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: string
          material_name?: string
          quantity?: number
          remarks?: string
          specification?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "syney_materials_stock_out_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "syney_materials_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      syney_safe_part_settings: {
        Row: {
          created_at: string | null
          decomposition_role: string | null
          drawing_file_mime_type: string | null
          drawing_file_name: string | null
          drawing_file_path: string | null
          drawing_file_size: number | null
          drawing_uploaded_at: string | null
          english_name: string | null
          id: string
          is_safe_part: boolean
          name: string | null
          need_print_label: boolean
          part_code_prefix: string | null
          part_model: string | null
          part_no: string
          remark: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          decomposition_role?: string | null
          drawing_file_mime_type?: string | null
          drawing_file_name?: string | null
          drawing_file_path?: string | null
          drawing_file_size?: number | null
          drawing_uploaded_at?: string | null
          english_name?: string | null
          id?: string
          is_safe_part?: boolean
          name?: string | null
          need_print_label?: boolean
          part_code_prefix?: string | null
          part_model?: string | null
          part_no: string
          remark?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          decomposition_role?: string | null
          drawing_file_mime_type?: string | null
          drawing_file_name?: string | null
          drawing_file_path?: string | null
          drawing_file_size?: number | null
          drawing_uploaded_at?: string | null
          english_name?: string | null
          id?: string
          is_safe_part?: boolean
          name?: string | null
          need_print_label?: boolean
          part_code_prefix?: string | null
          part_model?: string | null
          part_no?: string
          remark?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      "syney-po-items": {
        Row: {
          created_at: string
          id: number
          No: string | null
          ParamSpec: string | null
          PartCode: string | null
          PartModel: string | null
          PartName: string | null
          PartName2: string | null
          PartNo: string | null
          PoId: number | null
          Qty: number | null
          Remark: string | null
          SONo: string | null
          Spec: string | null
          Unit: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          No?: string | null
          ParamSpec?: string | null
          PartCode?: string | null
          PartModel?: string | null
          PartName?: string | null
          PartName2?: string | null
          PartNo?: string | null
          PoId?: number | null
          Qty?: number | null
          Remark?: string | null
          SONo?: string | null
          Spec?: string | null
          Unit?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          No?: string | null
          ParamSpec?: string | null
          PartCode?: string | null
          PartModel?: string | null
          PartName?: string | null
          PartName2?: string | null
          PartNo?: string | null
          PoId?: number | null
          Qty?: number | null
          Remark?: string | null
          SONo?: string | null
          Spec?: string | null
          Unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "syney-po-items_PoId_fkey"
            columns: ["PoId"]
            isOneToOne: false
            referencedRelation: "syney_pos_sorted"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "syney-po-items_PoId_fkey"
            columns: ["PoId"]
            isOneToOne: false
            referencedRelation: "syney-pos"
            referencedColumns: ["id"]
          },
        ]
      }
      "syney-pos": {
        Row: {
          BorderMaterial: string
          Brand: string | null
          created_at: string
          DeliveryNo: string | null
          EndDate: string | null
          id: number
          No: string | null
          Qty: number | null
          Remark: string | null
          SerialNo: number | null
          SONo: string | null
          Spec: string | null
          Status: string | null
          Technique: string | null
        }
        ComputedFields: never
        Insert: {
          BorderMaterial?: string
          Brand?: string | null
          created_at?: string
          DeliveryNo?: string | null
          EndDate?: string | null
          id?: number
          No?: string | null
          Qty?: number | null
          Remark?: string | null
          SerialNo?: number | null
          SONo?: string | null
          Spec?: string | null
          Status?: string | null
          Technique?: string | null
        }
        Update: {
          BorderMaterial?: string
          Brand?: string | null
          created_at?: string
          DeliveryNo?: string | null
          EndDate?: string | null
          id?: number
          No?: string | null
          Qty?: number | null
          Remark?: string | null
          SerialNo?: number | null
          SONo?: string | null
          Spec?: string | null
          Status?: string | null
          Technique?: string | null
        }
        Relationships: []
      }
      "syney-serial-no": {
        Row: {
          created_at: string
          id: number
          SyneySerialNo: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          SyneySerialNo?: number | null
        }
        Update: {
          created_at?: string
          id?: number
          SyneySerialNo?: number | null
        }
        Relationships: []
      }
      "syney-specs": {
        Row: {
          created_at: string
          id: number
          ParamSpec: string | null
          PartName: string | null
          PartNo: string | null
          Spec: string | null
          Unit: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          ParamSpec?: string | null
          PartName?: string | null
          PartNo?: string | null
          Spec?: string | null
          Unit?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          ParamSpec?: string | null
          PartName?: string | null
          PartNo?: string | null
          Spec?: string | null
          Unit?: string | null
        }
        Relationships: []
      }
      "syney-store-report-items": {
        Row: {
          created_at: string
          id: number
          No: string | null
          ParamSpec: string | null
          PartName: string | null
          PartNo: string | null
          Qty: number | null
          Remark: string | null
          SONo: string | null
          Spec: string | null
          TaxTotalPrice: number | null
          TaxUnitPrice: number | null
          Unit: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          No?: string | null
          ParamSpec?: string | null
          PartName?: string | null
          PartNo?: string | null
          Qty?: number | null
          Remark?: string | null
          SONo?: string | null
          Spec?: string | null
          TaxTotalPrice?: number | null
          TaxUnitPrice?: number | null
          Unit?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          No?: string | null
          ParamSpec?: string | null
          PartName?: string | null
          PartNo?: string | null
          Qty?: number | null
          Remark?: string | null
          SONo?: string | null
          Spec?: string | null
          TaxTotalPrice?: number | null
          TaxUnitPrice?: number | null
          Unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "syney-store-report-items_No_fkey"
            columns: ["No"]
            isOneToOne: false
            referencedRelation: "syney-store-reports"
            referencedColumns: ["No"]
          },
        ]
      }
      "syney-store-reports": {
        Row: {
          created_at: string
          id: number
          No: string
          Status: string
          TotalAmount: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          No: string
          Status?: string
          TotalAmount?: number | null
        }
        Update: {
          created_at?: string
          id?: number
          No?: string
          Status?: string
          TotalAmount?: number | null
        }
        Relationships: []
      }
      tooling_data: {
        Row: {
          created_at: string
          id: string
          material: string
          remarks: string
          tool_code: string
          tool_name: string
          tool_spec: string
          unit_price: number
          updated_at: string
          usage: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material: string
          remarks: string
          tool_code: string
          tool_name: string
          tool_spec: string
          unit_price: number
          updated_at?: string
          usage: string
        }
        Update: {
          created_at?: string
          id?: string
          material?: string
          remarks?: string
          tool_code?: string
          tool_name?: string
          tool_spec?: string
          unit_price?: number
          updated_at?: string
          usage?: string
        }
        Relationships: []
      }
      tooling_fixture_usage_records: {
        Row: {
          action: string
          created_at: string
          fixture_id: string
          id: string
          operator_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          fixture_id: string
          id?: string
          operator_name: string
        }
        Update: {
          action?: string
          created_at?: string
          fixture_id?: string
          id?: string
          operator_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooling_fixture_usage_records_fixture_id_fkey"
            columns: ["fixture_id"]
            isOneToOne: false
            referencedRelation: "tooling_fixtures"
            referencedColumns: ["id"]
          },
        ]
      }
      tooling_fixtures: {
        Row: {
          applicable_equipment: string
          applicable_product_drawing_no: string
          category: string
          created_at: string
          fixture_no: string
          id: string
          last_maintenance_date: string | null
          lifecycle: string
          maintenance_cycle_days: number | null
          manufactured_date: string | null
          manufacturer: string
          product_name: string
          qr_token: string
          remarks: string
          responsible_person: string
          status: string
          storage_location: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicable_equipment?: string
          applicable_product_drawing_no?: string
          category?: string
          created_at?: string
          fixture_no: string
          id?: string
          last_maintenance_date?: string | null
          lifecycle?: string
          maintenance_cycle_days?: number | null
          manufactured_date?: string | null
          manufacturer?: string
          product_name?: string
          qr_token?: string
          remarks?: string
          responsible_person?: string
          status?: string
          storage_location?: string
          updated_at?: string
        }
        Update: {
          applicable_equipment?: string
          applicable_product_drawing_no?: string
          category?: string
          created_at?: string
          fixture_no?: string
          id?: string
          last_maintenance_date?: string | null
          lifecycle?: string
          maintenance_cycle_days?: number | null
          manufactured_date?: string | null
          manufacturer?: string
          product_name?: string
          qr_token?: string
          remarks?: string
          responsible_person?: string
          status?: string
          storage_location?: string
          updated_at?: string
        }
        Relationships: []
      }
      tooling_inventory: {
        Row: {
          created_at: string
          current_stock: number
          final_stock: number | null
          id: string
          material: string
          pending_stock_in: number
          pending_stock_out: number
          remarks: string
          tool_code: string
          tool_name: string
          tool_spec: string
          tooling_data_id: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_stock?: number
          final_stock?: never
          id?: string
          material: string
          pending_stock_in?: number
          pending_stock_out?: number
          remarks?: string
          tool_code: string
          tool_name: string
          tool_spec: string
          tooling_data_id: string
          unit_price: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_stock?: number
          final_stock?: never
          id?: string
          material?: string
          pending_stock_in?: number
          pending_stock_out?: number
          remarks?: string
          tool_code?: string
          tool_name?: string
          tool_spec?: string
          tooling_data_id?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooling_inventory_tooling_data_id_fkey"
            columns: ["tooling_data_id"]
            isOneToOne: false
            referencedRelation: "tooling_data"
            referencedColumns: ["id"]
          },
        ]
      }
      tooling_inventory_adjustments: {
        Row: {
          created_at: string
          difference: number | null
          id: string
          inventory_id: string
          material: string
          operator_name: string
          quantity_after: number
          quantity_before: number
          remarks: string
          tool_code: string
          tool_name: string
          tool_spec: string
          tooling_data_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difference?: never
          id?: string
          inventory_id: string
          material?: string
          operator_name?: string
          quantity_after: number
          quantity_before: number
          remarks?: string
          tool_code?: string
          tool_name?: string
          tool_spec?: string
          tooling_data_id: string
        }
        Update: {
          created_at?: string
          difference?: never
          id?: string
          inventory_id?: string
          material?: string
          operator_name?: string
          quantity_after?: number
          quantity_before?: number
          remarks?: string
          tool_code?: string
          tool_name?: string
          tool_spec?: string
          tooling_data_id?: string
        }
        Relationships: []
      }
      tooling_stock_in: {
        Row: {
          created_at: string
          id: string
          material: string
          remarks: string
          status: string
          stock_in_quantity: number
          tool_code: string
          tool_name: string
          tool_spec: string
          tooling_data_id: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material: string
          remarks?: string
          status?: string
          stock_in_quantity: number
          tool_code: string
          tool_name: string
          tool_spec: string
          tooling_data_id: string
          unit_price: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          material?: string
          remarks?: string
          status?: string
          stock_in_quantity?: number
          tool_code?: string
          tool_name?: string
          tool_spec?: string
          tooling_data_id?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooling_stock_in_tooling_data_id_fkey"
            columns: ["tooling_data_id"]
            isOneToOne: false
            referencedRelation: "tooling_data"
            referencedColumns: ["id"]
          },
        ]
      }
      tooling_stock_out: {
        Row: {
          collection_method: string
          created_at: string
          id: string
          machine_equipment_id: string | null
          material: string
          purpose: string
          recipient: string
          remarks: string
          status: string
          stock_out_date: string
          stock_out_quantity: number
          tool_code: string
          tool_name: string
          tool_spec: string
          tooling_data_id: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collection_method?: string
          created_at?: string
          id?: string
          machine_equipment_id?: string | null
          material: string
          purpose: string
          recipient: string
          remarks?: string
          status?: string
          stock_out_date: string
          stock_out_quantity: number
          tool_code: string
          tool_name: string
          tool_spec: string
          tooling_data_id: string
          unit_price: number
          updated_at?: string
        }
        Update: {
          collection_method?: string
          created_at?: string
          id?: string
          machine_equipment_id?: string | null
          material?: string
          purpose?: string
          recipient?: string
          remarks?: string
          status?: string
          stock_out_date?: string
          stock_out_quantity?: number
          tool_code?: string
          tool_name?: string
          tool_spec?: string
          tooling_data_id?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tooling_stock_out_machine_equipment_id_fkey"
            columns: ["machine_equipment_id"]
            isOneToOne: false
            referencedRelation: "machine_equipment_maintenances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tooling_stock_out_tooling_data_id_fkey"
            columns: ["tooling_data_id"]
            isOneToOne: false
            referencedRelation: "tooling_data"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permission_overrides: {
        Row: {
          created_at: string
          employee_id: string
          enabled: boolean
          id: string
          permission_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          employee_id: string
          enabled?: boolean
          id?: string
          permission_id: string
        }
        Update: {
          created_at?: string
          employee_id?: string
          enabled?: boolean
          id?: string
          permission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_permission_overrides_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_permission_overrides_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
        ]
      }
      villa_lift_cutting_records: {
        Row: {
          created_at: string
          cut_quantity: number
          id: string
          model: string
          name: string
          operator: string
          order_id: string
          process_scrap_quantity: number
          raw_scrap_quantity: number
          remarks: string
          spec: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cut_quantity?: number
          id?: string
          model?: string
          name?: string
          operator?: string
          order_id: string
          process_scrap_quantity?: number
          raw_scrap_quantity?: number
          remarks?: string
          spec?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cut_quantity?: number
          id?: string
          model?: string
          name?: string
          operator?: string
          order_id?: string
          process_scrap_quantity?: number
          raw_scrap_quantity?: number
          remarks?: string
          spec?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "villa_lift_cutting_records_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "villa_lift_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      villa_lift_finishing_records: {
        Row: {
          created_at: string
          id: string
          model: string
          name: string
          operation: string
          operator: string
          order_id: string
          process_quantity: number
          process_scrap_quantity: number
          raw_scrap_quantity: number
          remarks: string
          spec: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          model?: string
          name?: string
          operation?: string
          operator?: string
          order_id: string
          process_quantity?: number
          process_scrap_quantity?: number
          raw_scrap_quantity?: number
          remarks?: string
          spec?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          model?: string
          name?: string
          operation?: string
          operator?: string
          order_id?: string
          process_quantity?: number
          process_scrap_quantity?: number
          raw_scrap_quantity?: number
          remarks?: string
          spec?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "villa_lift_finishing_records_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "villa_lift_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      villa_lift_order_items: {
        Row: {
          created_at: string
          id: string
          model: string
          name: string
          order_id: string
          quantity: number
          remarks: string
          sort_order: number
          spec: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          model?: string
          name?: string
          order_id: string
          quantity?: number
          remarks?: string
          sort_order?: number
          spec?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          model?: string
          name?: string
          order_id?: string
          quantity?: number
          remarks?: string
          sort_order?: number
          spec?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "villa_lift_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "villa_lift_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      villa_lift_orders: {
        Row: {
          assembly_date: string | null
          cabin_processing_date: string | null
          color: string
          created_at: string
          customer: string
          cutting_actual_date: string | null
          cutting_required_date: string | null
          delivery_date: string | null
          film_date: string | null
          film_plan_date: string | null
          frame_processing_date: string | null
          id: string
          inspection_date: string | null
          material_selection_date: string | null
          middle_door_processing_date: string | null
          packaging_date: string | null
          painting_date: string | null
          painting_plan_date: string | null
          planned_delivery_date: string | null
          processing_actual_date: string | null
          processing_required_date: string | null
          product_name: string
          project_name: string
          quantity: number
          remarks: string
          schedule_date: string | null
          status: string
          tinting_plan_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assembly_date?: string | null
          cabin_processing_date?: string | null
          color?: string
          created_at?: string
          customer?: string
          cutting_actual_date?: string | null
          cutting_required_date?: string | null
          delivery_date?: string | null
          film_date?: string | null
          film_plan_date?: string | null
          frame_processing_date?: string | null
          id?: string
          inspection_date?: string | null
          material_selection_date?: string | null
          middle_door_processing_date?: string | null
          packaging_date?: string | null
          painting_date?: string | null
          painting_plan_date?: string | null
          planned_delivery_date?: string | null
          processing_actual_date?: string | null
          processing_required_date?: string | null
          product_name?: string
          project_name?: string
          quantity?: number
          remarks?: string
          schedule_date?: string | null
          status?: string
          tinting_plan_date?: string | null
          updated_at?: string
        }
        Update: {
          assembly_date?: string | null
          cabin_processing_date?: string | null
          color?: string
          created_at?: string
          customer?: string
          cutting_actual_date?: string | null
          cutting_required_date?: string | null
          delivery_date?: string | null
          film_date?: string | null
          film_plan_date?: string | null
          frame_processing_date?: string | null
          id?: string
          inspection_date?: string | null
          material_selection_date?: string | null
          middle_door_processing_date?: string | null
          packaging_date?: string | null
          painting_date?: string | null
          painting_plan_date?: string | null
          planned_delivery_date?: string | null
          processing_actual_date?: string | null
          processing_required_date?: string | null
          product_name?: string
          project_name?: string
          quantity?: number
          remarks?: string
          schedule_date?: string | null
          status?: string
          tinting_plan_date?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      workshop_misc_materials_data: {
        Row: {
          category: string
          color_name: string
          created_at: string
          customer_model: string
          id: string
          model: string
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          color_name?: string
          created_at?: string
          customer_model?: string
          id?: string
          model: string
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Update: {
          category?: string
          color_name?: string
          created_at?: string
          customer_model?: string
          id?: string
          model?: string
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: []
      }
      workshop_misc_materials_inventory: {
        Row: {
          category: string
          color_name: string
          created_at: string
          customer_model: string
          finished_quantity: number
          id: string
          material_data_id: string
          model: string
          raw_material_quantity: number
          remarks: string
          semi_finished_quantity: number
          specification: string
          total_quantity: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          color_name?: string
          created_at?: string
          customer_model?: string
          finished_quantity?: number
          id?: string
          material_data_id: string
          model: string
          raw_material_quantity?: number
          remarks?: string
          semi_finished_quantity?: number
          specification?: string
          total_quantity?: never
          updated_at?: string
        }
        Update: {
          category?: string
          color_name?: string
          created_at?: string
          customer_model?: string
          finished_quantity?: number
          id?: string
          material_data_id?: string
          model?: string
          raw_material_quantity?: number
          remarks?: string
          semi_finished_quantity?: number
          specification?: string
          total_quantity?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workshop_misc_materials_inventory_material_data_id_fkey"
            columns: ["material_data_id", "color_name"]
            isOneToOne: false
            referencedRelation: "workshop_misc_materials_data"
            referencedColumns: ["id", "color_name"]
          },
        ]
      }
      workshop_misc_materials_inventory_adjustments: {
        Row: {
          category: string
          color_name: string
          created_at: string
          customer_model: string
          finished_after: number
          finished_before: number
          finished_diff: number | null
          id: string
          inventory_id: string
          model: string
          operator_name: string
          raw_material_after: number
          raw_material_before: number
          raw_material_diff: number | null
          remarks: string
          semi_finished_after: number
          semi_finished_before: number
          semi_finished_diff: number | null
          specification: string
          total_after: number | null
          total_before: number | null
          total_difference: number | null
        }
        ComputedFields: never
        Insert: {
          category?: string
          color_name?: string
          created_at?: string
          customer_model?: string
          finished_after: number
          finished_before: number
          finished_diff?: never
          id?: string
          inventory_id: string
          model?: string
          operator_name?: string
          raw_material_after: number
          raw_material_before: number
          raw_material_diff?: never
          remarks?: string
          semi_finished_after: number
          semi_finished_before: number
          semi_finished_diff?: never
          specification?: string
          total_after?: never
          total_before?: never
          total_difference?: never
        }
        Update: {
          category?: string
          color_name?: string
          created_at?: string
          customer_model?: string
          finished_after?: number
          finished_before?: number
          finished_diff?: never
          id?: string
          inventory_id?: string
          model?: string
          operator_name?: string
          raw_material_after?: number
          raw_material_before?: number
          raw_material_diff?: never
          remarks?: string
          semi_finished_after?: number
          semi_finished_before?: number
          semi_finished_diff?: never
          specification?: string
          total_after?: never
          total_before?: never
          total_difference?: never
        }
        Relationships: []
      }
      workshop_misc_materials_stock_in: {
        Row: {
          category: string
          color_name: string
          converted_by: string | null
          created_at: string
          customer_model: string
          finished_quantity: number
          id: string
          inventory_id: string
          model: string
          raw_material_quantity: number
          remarks: string
          semi_finished_quantity: number
          source_order_id: string | null
          source_project_no: string | null
          specification: string
          total_quantity: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          color_name?: string
          converted_by?: string | null
          created_at?: string
          customer_model?: string
          finished_quantity?: number
          id?: string
          inventory_id: string
          model?: string
          raw_material_quantity?: number
          remarks?: string
          semi_finished_quantity?: number
          source_order_id?: string | null
          source_project_no?: string | null
          specification?: string
          total_quantity?: never
          updated_at?: string
        }
        Update: {
          category?: string
          color_name?: string
          converted_by?: string | null
          created_at?: string
          customer_model?: string
          finished_quantity?: number
          id?: string
          inventory_id?: string
          model?: string
          raw_material_quantity?: number
          remarks?: string
          semi_finished_quantity?: number
          source_order_id?: string | null
          source_project_no?: string | null
          specification?: string
          total_quantity?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workshop_misc_materials_stock_in_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "workshop_misc_materials_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_misc_materials_stock_in_source_order_id_fkey"
            columns: ["source_order_id"]
            isOneToOne: false
            referencedRelation: "order_status_dashboard_order_summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_misc_materials_stock_in_source_order_id_fkey"
            columns: ["source_order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_misc_materials_stock_out: {
        Row: {
          assigned_by: string | null
          category: string
          color_name: string
          created_at: string
          customer_model: string
          finished_quantity: number
          id: string
          inventory_id: string
          model: string
          raw_material_quantity: number
          remarks: string
          semi_finished_quantity: number
          specification: string
          target_order_id: string | null
          target_project_no: string | null
          total_quantity: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          category?: string
          color_name?: string
          created_at?: string
          customer_model?: string
          finished_quantity?: number
          id?: string
          inventory_id: string
          model?: string
          raw_material_quantity?: number
          remarks?: string
          semi_finished_quantity?: number
          specification?: string
          target_order_id?: string | null
          target_project_no?: string | null
          total_quantity?: never
          updated_at?: string
        }
        Update: {
          assigned_by?: string | null
          category?: string
          color_name?: string
          created_at?: string
          customer_model?: string
          finished_quantity?: number
          id?: string
          inventory_id?: string
          model?: string
          raw_material_quantity?: number
          remarks?: string
          semi_finished_quantity?: number
          specification?: string
          target_order_id?: string | null
          target_project_no?: string | null
          total_quantity?: never
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workshop_misc_materials_stock_out_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "workshop_misc_materials_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_misc_materials_stock_out_target_order_id_fkey"
            columns: ["target_order_id"]
            isOneToOne: false
            referencedRelation: "order_status_dashboard_order_summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_misc_materials_stock_out_target_order_id_fkey"
            columns: ["target_order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      youmai_finished_goods_inventory: {
        Row: {
          created_at: string
          current_stock: number
          final_stock: number | null
          id: string
          material_code: string
          material_name: string
          model: string
          pending_stock_in: number
          pending_stock_out: number
          product_data_id: string
          remarks: string
          specific_gravity: number
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_stock?: number
          final_stock?: never
          id?: string
          material_code: string
          material_name: string
          model: string
          pending_stock_in?: number
          pending_stock_out?: number
          product_data_id: string
          remarks?: string
          specific_gravity: number
          specification: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_stock?: number
          final_stock?: never
          id?: string
          material_code?: string
          material_name?: string
          model?: string
          pending_stock_in?: number
          pending_stock_out?: number
          product_data_id?: string
          remarks?: string
          specific_gravity?: number
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "youmai_finished_goods_inventory_product_data_id_fkey"
            columns: ["product_data_id"]
            isOneToOne: false
            referencedRelation: "youmai_product_data"
            referencedColumns: ["id"]
          },
        ]
      }
      youmai_finished_goods_inventory_adjustments: {
        Row: {
          created_at: string
          difference: number | null
          id: string
          inventory_id: string
          material_code: string
          material_name: string
          model: string
          operator_name: string
          product_data_id: string
          quantity_after: number
          quantity_before: number
          remarks: string
          specification: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difference?: never
          id?: string
          inventory_id: string
          material_code?: string
          material_name?: string
          model?: string
          operator_name?: string
          product_data_id: string
          quantity_after: number
          quantity_before: number
          remarks?: string
          specification?: string
        }
        Update: {
          created_at?: string
          difference?: never
          id?: string
          inventory_id?: string
          material_code?: string
          material_name?: string
          model?: string
          operator_name?: string
          product_data_id?: string
          quantity_after?: number
          quantity_before?: number
          remarks?: string
          specification?: string
        }
        Relationships: []
      }
      youmai_finished_goods_stock_in: {
        Row: {
          created_at: string
          id: string
          material_code: string
          material_name: string
          model: string
          product_data_id: string
          remarks: string
          specific_gravity: number
          specification: string
          status: string
          stock_in_quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material_code: string
          material_name: string
          model: string
          product_data_id: string
          remarks?: string
          specific_gravity: number
          specification: string
          status?: string
          stock_in_quantity: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          material_code?: string
          material_name?: string
          model?: string
          product_data_id?: string
          remarks?: string
          specific_gravity?: number
          specification?: string
          status?: string
          stock_in_quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "youmai_finished_goods_stock_in_product_data_id_fkey"
            columns: ["product_data_id"]
            isOneToOne: false
            referencedRelation: "youmai_product_data"
            referencedColumns: ["id"]
          },
        ]
      }
      youmai_finished_goods_stock_out: {
        Row: {
          contract_no: string
          created_at: string
          delivery_date: string
          id: string
          material_code: string
          material_name: string
          model: string
          product_data_id: string
          purchase_order_line_no: string
          purchase_order_no: string
          remarks: string
          specific_gravity: number
          specification: string
          status: string
          stock_out_quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contract_no?: string
          created_at?: string
          delivery_date: string
          id?: string
          material_code: string
          material_name: string
          model: string
          product_data_id: string
          purchase_order_line_no: string
          purchase_order_no: string
          remarks?: string
          specific_gravity: number
          specification: string
          status?: string
          stock_out_quantity: number
          updated_at?: string
        }
        Update: {
          contract_no?: string
          created_at?: string
          delivery_date?: string
          id?: string
          material_code?: string
          material_name?: string
          model?: string
          product_data_id?: string
          purchase_order_line_no?: string
          purchase_order_no?: string
          remarks?: string
          specific_gravity?: number
          specification?: string
          status?: string
          stock_out_quantity?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "youmai_finished_goods_stock_out_product_data_id_fkey"
            columns: ["product_data_id"]
            isOneToOne: false
            referencedRelation: "youmai_product_data"
            referencedColumns: ["id"]
          },
        ]
      }
      youmai_product_data: {
        Row: {
          created_at: string
          id: string
          material_code: string
          material_name: string
          model: string
          remarks: string
          specific_gravity: number
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          material_code: string
          material_name: string
          model: string
          remarks?: string
          specific_gravity: number
          specification: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          material_code?: string
          material_name?: string
          model?: string
          remarks?: string
          specific_gravity?: number
          specification?: string
          updated_at?: string
        }
        Relationships: []
      }
      youmai_raw_material_inventory: {
        Row: {
          created_at: string
          id: string
          model: string
          quantity: number
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          model: string
          quantity?: number
          specification: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          model?: string
          quantity?: number
          specification?: string
          updated_at?: string
        }
        Relationships: []
      }
      youmai_raw_material_stock_in: {
        Row: {
          created_at: string
          id: string
          inventory_id: string
          model: string
          quantity: number
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inventory_id: string
          model: string
          quantity: number
          remarks?: string
          specification: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: string
          model?: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "youmai_raw_material_stock_in_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "youmai_raw_material_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
      youmai_raw_material_stock_out: {
        Row: {
          created_at: string
          id: string
          inventory_id: string
          model: string
          quantity: number
          remarks: string
          specification: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inventory_id: string
          model: string
          quantity: number
          remarks?: string
          specification: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          inventory_id?: string
          model?: string
          quantity?: number
          remarks?: string
          specification?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "youmai_raw_material_stock_out_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "youmai_raw_material_inventory"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      attendance_details_with_shift: {
        Row: {
          created_at: string | null
          date: string | null
          id: string | null
          name: string | null
          shift: string | null
          time: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      order_status_dashboard_order_summaries: {
        Row: {
          color_name: string | null
          completion_rate: number | null
          created_at: string | null
          customer: string | null
          customer_model: string | null
          id: string | null
          latest_transfer_at: string | null
          latest_transfer_operator_names: string | null
          latest_transfer_workshop: string | null
          length_mm: number | null
          length_tolerance: string | null
          material_code: string | null
          material_name: string | null
          order_quantity: number | null
          package_name: string | null
          precision_cutting_quantity: number | null
          process_flow: string | null
          product_category: string | null
          product_delivery_date: string | null
          product_model: string | null
          production_item_count: number | null
          production_status: string | null
          project_no: string | null
          row_remark: string | null
          status: string | null
          total_defect_quantity: number | null
          total_incoming_quantity: number | null
          total_qualified_quantity: number | null
          transfer_quantity: number | null
          transfer_record_count: number | null
          updated_at: string | null
          warehouse_transfer_quantity: number | null
          weight_per_meter_kg: number | null
          yield_rate: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      syney_pos_sorted: {
        Row: {
          BorderMaterial: string | null
          Brand: string | null
          created_at: string | null
          DeliveryNo: string | null
          end_date_sort_key: number | null
          EndDate: string | null
          id: number | null
          No: string | null
          no_natural_sort_key: string | null
          Qty: number | null
          Remark: string | null
          SerialNo: number | null
          SONo: string | null
          sono_natural_sort_key: string | null
          Spec: string | null
          Status: string | null
          status_sort_weight: number | null
          Technique: string | null
        }
        ComputedFields: never
        Insert: {
          BorderMaterial?: string | null
          Brand?: string | null
          created_at?: string | null
          DeliveryNo?: string | null
          end_date_sort_key?: never
          EndDate?: string | null
          id?: number | null
          No?: string | null
          no_natural_sort_key?: never
          Qty?: number | null
          Remark?: string | null
          SerialNo?: number | null
          SONo?: string | null
          sono_natural_sort_key?: never
          Spec?: string | null
          Status?: string | null
          status_sort_weight?: never
          Technique?: string | null
        }
        Update: {
          BorderMaterial?: string | null
          Brand?: string | null
          created_at?: string | null
          DeliveryNo?: string | null
          end_date_sort_key?: never
          EndDate?: string | null
          id?: number | null
          No?: string | null
          no_natural_sort_key?: never
          Qty?: number | null
          Remark?: string | null
          SerialNo?: number | null
          SONo?: string | null
          sono_natural_sort_key?: never
          Spec?: string | null
          Status?: string | null
          status_sort_weight?: never
          Technique?: string | null
        }
        Relationships: []
      }
      v_machine_runtime_items: {
        Row: {
          customer_model: string | null
          device_operation: string | null
          employee_id: string | null
          id: string | null
          incoming_qualified_quantity: number | null
          length_mm: number | null
          machine_equipment_id: string | null
          machine_name: string | null
          operation: string | null
          operator_name: string | null
          order_date: string | null
          order_id: string | null
          product_model: string | null
          project_no: string | null
          runtime_seconds: number | null
          theoretical_seconds: number | null
          unified_device_no: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_material_transfer_summary_by_project: {
        Row: {
          latest_created_at: string | null
          latest_workshop: string | null
          project_no: string | null
          record_count: number | null
          total_transfer_quantity: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_production_quantity_by_project: {
        Row: {
          project_no: string | null
          total_qualified_quantity: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_sales_order_project_options: {
        Row: {
          created_at: string | null
          customer: string | null
          customer_model: string | null
          length_mm: number | null
          material_code: string | null
          order_quantity: number | null
          product_model: string | null
          project_no: string | null
          status: string | null
          weight_per_meter_kg: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          customer?: string | null
          customer_model?: string | null
          length_mm?: number | null
          material_code?: string | null
          order_quantity?: number | null
          product_model?: string | null
          project_no?: string | null
          status?: string | null
          weight_per_meter_kg?: number | null
        }
        Update: {
          created_at?: string | null
          customer?: string | null
          customer_model?: string | null
          length_mm?: number | null
          material_code?: string | null
          order_quantity?: number | null
          product_model?: string | null
          project_no?: string | null
          status?: string | null
          weight_per_meter_kg?: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      apply_tooling_stock_out_audit: {
        Args: {
          target_stock_out_quantity: number
          target_tooling_data_id: string
        }
        Returns: undefined
      }
      apply_youmai_finished_goods_stock_in_reversal: {
        Args: {
          target_product_data_id: string
          target_stock_in_quantity: number
        }
        Returns: undefined
      }
      apply_youmai_finished_goods_stock_out_audit: {
        Args: {
          target_product_data_id: string
          target_stock_out_quantity: number
        }
        Returns: undefined
      }
      assign_workshop_stock_to_order: {
        Args: {
          p_inventory_id: string
          p_inventory_updated_at: string
          p_order_id: string
          p_project_no: string
          p_quantity: number
        }
        Returns: string
      }
      consume_proxy_rate_limit: {
        Args: { p_ip: string; p_scope: string }
        Returns: boolean
      }
      convert_workshop_order_stock: {
        Args: { p_expected: Json; p_order_id: string }
        Returns: string
      }
      current_employee_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_user_has_permission: { Args: { p_key: string }; Returns: boolean }
      current_user_is_viewer: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      delete_syney_report_items: {
        Args: { p_ids: number[]; p_no: string }
        Returns: undefined
      }
      delete_syney_reports: { Args: { p_nos: string[] }; Returns: undefined }
      ensure_tooling_inventory_row: {
        Args: {
          snapshot_material: string
          snapshot_tool_code: string
          snapshot_tool_name: string
          snapshot_tool_spec: string
          snapshot_unit_price: number
          target_tooling_data_id: string
        }
        Returns: undefined
      }
      ensure_youmai_finished_goods_inventory_row: {
        Args: {
          snapshot_material_code: string
          snapshot_material_name: string
          snapshot_model: string
          snapshot_specific_gravity: number
          snapshot_specification: string
          target_product_data_id: string
        }
        Returns: undefined
      }
      get_attendance_details_page: {
        Args: {
          p_end_date?: string
          p_name?: string
          p_page?: number
          p_page_size?: number
          p_start_date?: string
        }
        Returns: {
          created_at: string
          date: string
          id: string
          name: string
          shift: string
          time: string
          total_count: number
          updated_at: string
        }[]
      }
      get_attendance_late_early_stats: {
        Args: { p_end_date?: string; p_name?: string; p_start_date?: string }
        Returns: {
          early_leave_count: number
          early_leave_dates: string[]
          late_count: number
          late_dates: string[]
          name: string
        }[]
      }
      get_attendance_monthly_export: {
        Args: { p_month: number; p_name?: string; p_year: number }
        Returns: {
          employee_name: string
          job_name: string
          order_date: string
          shift: string
          work_hours: number
        }[]
      }
      get_attendance_shift_stats: {
        Args: { p_end_date?: string; p_name?: string; p_start_date?: string }
        Returns: {
          day_shift_days: number
          name: string
          night_shift_days: number
          total_days: number
        }[]
      }
      get_jintan_monthly_inventory_report: {
        Args: { p_month: string }
        Returns: {
          category: string
          closing_quantity: number
          current_quantity: number
          inventory_id: string
          item_color: string
          item_model: string
          item_name: string
          item_type: string
          material: string
          opening_quantity: number
          part_category: string
          specification: string
          stock_adjust_quantity: number
          stock_in_quantity: number
          stock_out_quantity: number
          supplier: string
        }[]
      }
      get_jintan_parts_inventory_status_summary: {
        Args: {
          p_color?: string
          p_item_type?: string
          p_material?: string
          p_name?: string
          p_part_category?: string
          p_specification?: string
          p_supplier?: string
        }
        Returns: Json
      }
      get_job_base_setting_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          hourly_fee: number
          job_name: string
        }[]
      }
      get_job_hourly_fee: { Args: { target_job_name: string }; Returns: number }
      get_machine_runtime_items_page: {
        Args: {
          p_date_from?: string
          p_date_to?: string
          p_device_operation?: string
          p_machine_equipment_id?: string
          p_machine_name?: string
          p_page?: number
          p_page_size?: number
          p_unified_device_no?: string
        }
        Returns: {
          customer_model: string
          device_operation: string
          employee_id: string
          id: string
          incoming_qualified_quantity: number
          length_mm: number
          machine_equipment_id: string
          machine_name: string
          operation: string
          operator_name: string
          order_date: string
          order_id: string
          product_model: string
          project_no: string
          runtime_seconds: number
          theoretical_seconds: number
          total_count: number
          unified_device_no: string
        }[]
      }
      get_machine_runtime_summary: {
        Args: {
          p_date_from?: string
          p_date_to?: string
          p_device_operation?: string
          p_machine_name?: string
          p_unified_device_no?: string
        }
        Returns: {
          device_operation: string
          machine_equipment_id: string
          machine_name: string
          total_runtime_seconds: number
          unified_device_no: string
        }[]
      }
      get_material_transfer_filter_options: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_material_transfer_quantity_stats: {
        Args: {
          p_customer_models?: string[]
          p_employee_id?: string
          p_end_date_exclusive?: string
          p_has_filters?: boolean
          p_ids?: string[]
          p_is_audited?: boolean
          p_lengths?: number[]
          p_product_models?: string[]
          p_project_nos?: string[]
          p_recipient_name?: string
          p_start_date?: string
          p_target_workshop?: string
        }
        Returns: Json
      }
      get_material_transfer_summaries_by_projects: {
        Args: { p_project_nos: string[] }
        Returns: {
          latest_created_at: string
          latest_workshop: string
          project_no: string
          record_count: number
          total_transfer_quantity: number
        }[]
      }
      get_my_permissions: {
        Args: Record<PropertyKey, never>
        Returns: {
          enabled: boolean
          key: string
        }[]
      }
      get_order_status_dashboard: {
        Args: {
          p_material_code?: string
          p_model_keywords?: string[]
          p_order_date?: string
          p_page?: number
          p_page_size?: number
          p_production_status?: string
          p_project_no?: string
          p_status?: string
        }
        Returns: Json
      }
      get_order_status_dashboard_v2: {
        Args: {
          p_customer?: string
          p_customer_model_keywords?: string[]
          p_material_code?: string
          p_model_keywords?: string[]
          p_order_date?: string
          p_page?: number
          p_page_size?: number
          p_production_status?: string
          p_project_no?: string
          p_status?: string
        }
        Returns: Json
      }
      get_order_status_dashboard_with_stock: {
        Args: {
          p_customer?: string
          p_customer_model_keywords?: string[]
          p_material_code?: string
          p_model_keywords?: string[]
          p_order_date?: string
          p_page?: number
          p_page_size?: number
          p_production_status?: string
          p_project_no?: string
          p_status?: string
        }
        Returns: Json
      }
      get_packaging_work_order_batches: {
        Args: {
          p_employee_id?: string
          p_end_date?: string
          p_keyword?: string
          p_page?: number
          p_page_size?: number
          p_start_date?: string
        }
        Returns: {
          color_name: string
          created_at: string
          defect_reason: string
          defective_quantity: number
          defective_weight_kg: number
          employee_ids: string[]
          employee_names: string[]
          extra_qualified_hours: number
          id: string
          input_batch_id: string
          is_historical_inconsistent: boolean
          length_mm: number
          part_no: string
          process_name: string
          product_model: string
          project_no: string
          quantity: number
          remark: string
          standard_seconds: number
          total_count: number
          total_work_hours: number
          unit: string
          updated_at: string
          weight_per_meter_kg: number
          work_date: string
          work_hours: number
        }[]
      }
      get_precision_cutting_transfer_quantity_stats: {
        Args: {
          p_end_date_exclusive?: string
          p_has_filters?: boolean
          p_ids?: string[]
          p_is_audited?: boolean
          p_operator_name?: string
          p_product_model?: string
          p_project_no?: string
          p_recipient_name?: string
          p_start_date?: string
          p_target_workshop?: string
        }
        Returns: Json
      }
      get_precision_finishing_cutting_quantity_stats: {
        Args: {
          p_employee_id?: string
          p_end_date_exclusive?: string
          p_has_filters?: boolean
          p_ids?: string[]
          p_is_audited?: boolean
          p_product_model?: string
          p_project_no?: string
          p_recipient_name?: string
          p_start_date?: string
          p_target_workshop?: string
        }
        Returns: Json
      }
      get_process_standard_models: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_production_daily_report_product_models: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_production_quantities_by_projects: {
        Args: { p_project_nos: string[] }
        Returns: {
          project_no: string
          total_qualified_quantity: number
        }[]
      }
      get_production_scheduling_length_options: {
        Args: Record<PropertyKey, never>
        Returns: number[]
      }
      get_production_scheduling_orders_page: {
        Args: {
          p_customer?: string
          p_length_mms?: number[]
          p_material_code_keywords?: string[]
          p_model_keywords?: string[]
          p_order_date_from?: string
          p_order_date_to?: string
          p_page?: number
          p_page_size?: number
          p_planned_start_date_from?: string
          p_planned_start_date_to?: string
          p_progress_status?: string
          p_project_no_keywords?: string[]
          p_status?: string
        }
        Returns: Json
      }
      get_syney_materials_monthly_report: {
        Args: { p_month: string }
        Returns: {
          closing_quantity: number
          current_quantity: number
          inventory_id: string
          material_name: string
          opening_quantity: number
          specification: string
          stock_adjust_quantity: number
          stock_in_quantity: number
          stock_out_quantity: number
          unit: string
        }[]
      }
      get_tooling_fixture_by_qr_token: {
        Args: { target_qr_token: string }
        Returns: {
          applicable_equipment: string
          applicable_product_drawing_no: string
          category: string
          fixture_no: string
          id: string
          last_maintenance_date: string
          lifecycle: string
          maintenance_cycle_days: number
          manufactured_date: string
          manufacturer: string
          product_name: string
          remarks: string
          responsible_person: string
          status: string
          storage_location: string
        }[]
      }
      get_tooling_monthly_summary: {
        Args: { p_month: string }
        Returns: {
          closing_quantity: number
          created_at: string
          id: string
          material: string
          opening_quantity: number
          remarks: string
          stock_in_quantity: number
          stock_out_quantity: number
          tool_code: string
          tool_name: string
          tool_spec: string
          unit_price: number
          updated_at: string
          usage: string
        }[]
      }
      get_workshop_misc_materials_categories: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: string
        }[]
      }
      get_workshop_misc_materials_monthly_report: {
        Args: { p_month: string; p_stage?: string }
        Returns: {
          category: string
          closing_quantity: number
          color_name: string
          current_quantity: number
          customer_model: string
          inventory_id: string
          model: string
          opening_quantity: number
          specification: string
          stock_adjust_quantity: number
          stock_in_quantity: number
          stock_out_quantity: number
        }[]
      }
      get_workshop_order_delete_blockers: {
        Args: { p_project_nos: string[] }
        Returns: {
          extrusion_production_item_count: number
          order_dates: string[]
          production_item_count: number
          project_no: string
        }[]
      }
      get_workshop_order_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          lengths: number[]
          product_models: string[]
          project_nos: string[]
        }[]
      }
      get_workshop_stock_targets: {
        Args: { p_inventory_id: string; p_inventory_updated_at: string }
        Returns: Json
      }
      import_syney_purchase_order: {
        Args: { p_groups: Json; p_po_no: string }
        Returns: Json
      }
      increment_serial_no: { Args: { increment_by: number }; Returns: number }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_precision_cutting_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_team_leader: { Args: Record<PropertyKey, never>; Returns: boolean }
      jintan_bom_stock_out: { Args: { args: Json; op: string }; Returns: Json }
      next_quality_rework_repair_document_no: {
        Args: { p_document_date?: string }
        Returns: string
      }
      recalculate_production_order_totals: {
        Args: { target_order_id: string }
        Returns: undefined
      }
      record_tooling_fixture_action: {
        Args: {
          target_action: string
          target_operator_name: string
          target_qr_token: string
        }
        Returns: Json
      }
      refresh_tooling_inventory_pending_stock_in: {
        Args: { target_tooling_data_id: string }
        Returns: undefined
      }
      refresh_tooling_inventory_pending_stock_out: {
        Args: { target_tooling_data_id: string }
        Returns: undefined
      }
      refresh_youmai_inventory_pending_stock_in: {
        Args: { target_product_data_id: string }
        Returns: undefined
      }
      refresh_youmai_inventory_pending_stock_out: {
        Args: { target_product_data_id: string }
        Returns: undefined
      }
      save_packaging_work_order_batch: {
        Args: { p_input_batch_id: string; p_values: Json }
        Returns: string
      }
      save_production_order: {
        Args: {
          p_id: string
          p_items: Json
          p_order: Json
          p_removed: string[]
          p_version: string
        }
        Returns: string
      }
      set_role_permissions: {
        Args: { p_permission_ids: string[]; p_role: string }
        Returns: undefined
      }
      set_user_permission_overrides: {
        Args: { p_employee_id: string; p_overrides: Json }
        Returns: undefined
      }
      sync_youmai_unprinted_order: {
        Args: {
          p_action: string
          p_claim_id?: string
          p_header_id?: string
          p_lines?: Json
          p_order_no?: string
        }
        Returns: Json
      }
      update_syney_po_items: {
        Args: { p_ids: number[]; p_values: Json }
        Returns: number
      }
      update_syney_report_item_spec: {
        Args: { p_id: number; p_no: string; p_param_spec: string }
        Returns: undefined
      }
      upsert_extrusion_production: {
        Args: { p_header: Json; p_items: Json }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

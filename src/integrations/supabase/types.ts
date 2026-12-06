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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      account_members: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          display_name: string
          email: string
          id: string
          merchant_id: string | null
          permissions: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          display_name?: string
          email: string
          id?: string
          merchant_id?: string | null
          permissions?: string[]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          display_name?: string
          email?: string
          id?: string
          merchant_id?: string | null
          permissions?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_members_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      api_credentials: {
        Row: {
          app_id: string
          created_at: string
          environment: string
          id: string
          ip_allowlist: string[]
          merchant_id: string | null
          owner_id: string
          payment_url: string
          refund_url: string
          secret_encrypted: string
          secret_last4: string
          version: number
          webhook_encrypted: string
          webhook_last4: string
        }
        ComputedFields: never
        Insert: {
          app_id: string
          created_at?: string
          environment?: string
          id?: string
          ip_allowlist?: string[]
          merchant_id?: string | null
          owner_id: string
          payment_url?: string
          refund_url?: string
          secret_encrypted: string
          secret_last4: string
          version?: number
          webhook_encrypted: string
          webhook_last4: string
        }
        Update: {
          app_id?: string
          created_at?: string
          environment?: string
          id?: string
          ip_allowlist?: string[]
          merchant_id?: string | null
          owner_id?: string
          payment_url?: string
          refund_url?: string
          secret_encrypted?: string
          secret_last4?: string
          version?: number
          webhook_encrypted?: string
          webhook_last4?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_credentials_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      api_request_logs: {
        Row: {
          created_at: string
          credential_id: string
          duration_ms: number
          event: string
          id: string
          path: string
          resource_id: string | null
          response_code: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credential_id: string
          duration_ms: number
          event: string
          id?: string
          path: string
          resource_id?: string | null
          response_code: number
        }
        Update: {
          created_at?: string
          credential_id?: string
          duration_ms?: number
          event?: string
          id?: string
          path?: string
          resource_id?: string | null
          response_code?: number
        }
        Relationships: [
          {
            foreignKeyName: "api_request_logs_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "api_credentials"
            referencedColumns: ["id"]
          },
        ]
      }
      api_request_nonces: {
        Row: {
          created_at: string
          credential_id: string
          nonce: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credential_id: string
          nonce: string
        }
        Update: {
          created_at?: string
          credential_id?: string
          nonce?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_request_nonces_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "api_credentials"
            referencedColumns: ["id"]
          },
        ]
      }
      api_sandbox_orders: {
        Row: {
          agent_profit_amt: number
          amount: number
          channel: string
          created_at: string
          credential_id: string
          currency: string
          fixed_fee: number
          id: string
          merchant_fee_amt: number
          merchant_fee_rate: number
          merchant_net_amt: number
          merchant_order_no: string
          notes: string
          platform_order_no: string
          service_fee_amt: number
          service_fee_rate: number
          status: string
          upstream_cost_rate: number
          upstream_fee_amt: number
        }
        ComputedFields: never
        Insert: {
          agent_profit_amt: number
          amount: number
          channel: string
          created_at?: string
          credential_id: string
          currency: string
          fixed_fee: number
          id?: string
          merchant_fee_amt: number
          merchant_fee_rate: number
          merchant_net_amt: number
          merchant_order_no: string
          notes?: string
          platform_order_no?: string
          service_fee_amt: number
          service_fee_rate: number
          status?: string
          upstream_cost_rate: number
          upstream_fee_amt: number
        }
        Update: {
          agent_profit_amt?: number
          amount?: number
          channel?: string
          created_at?: string
          credential_id?: string
          currency?: string
          fixed_fee?: number
          id?: string
          merchant_fee_amt?: number
          merchant_fee_rate?: number
          merchant_net_amt?: number
          merchant_order_no?: string
          notes?: string
          platform_order_no?: string
          service_fee_amt?: number
          service_fee_rate?: number
          status?: string
          upstream_cost_rate?: number
          upstream_fee_amt?: number
        }
        Relationships: [
          {
            foreignKeyName: "api_sandbox_orders_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "api_credentials"
            referencedColumns: ["id"]
          },
        ]
      }
      api_sandbox_refunds: {
        Row: {
          amount: number
          created_at: string
          credential_id: string
          fee_returned: number
          id: string
          merchant_refund_no: string
          order_id: string
          reason: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          credential_id: string
          fee_returned: number
          id?: string
          merchant_refund_no: string
          order_id: string
          reason: string
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          credential_id?: string
          fee_returned?: number
          id?: string
          merchant_refund_no?: string
          order_id?: string
          reason?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_sandbox_refunds_credential_id_fkey"
            columns: ["credential_id"]
            isOneToOne: false
            referencedRelation: "api_credentials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_sandbox_refunds_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "api_sandbox_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_config_change_logs: {
        Row: {
          action: string
          channel_code: string
          effective_at: string
          id: string
          merchant_id: string | null
          new_rates: NonNullable<Json>
          old_rates: Json | null
          operator: string
        }
        ComputedFields: never
        Insert: {
          action: string
          channel_code: string
          effective_at?: string
          id?: string
          merchant_id?: string | null
          new_rates: NonNullable<Json>
          old_rates?: Json | null
          operator: string
        }
        Update: {
          action?: string
          channel_code?: string
          effective_at?: string
          id?: string
          merchant_id?: string | null
          new_rates?: NonNullable<Json>
          old_rates?: Json | null
          operator?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_config_change_logs_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_fee_configs: {
        Row: {
          channel_code: string
          fixed_fee: number
          fx_markup_rate: number
          id: string
          merchant_fee_rate: number
          merchant_id: string | null
          service_fee_rate: number
          settlement_days: number
          upstream_cost_rate: number
        }
        ComputedFields: never
        Insert: {
          channel_code: string
          fixed_fee?: number
          fx_markup_rate?: number
          id?: string
          merchant_fee_rate?: number
          merchant_id?: string | null
          service_fee_rate?: number
          settlement_days?: number
          upstream_cost_rate?: number
        }
        Update: {
          channel_code?: string
          fixed_fee?: number
          fx_markup_rate?: number
          id?: string
          merchant_fee_rate?: number
          merchant_id?: string | null
          service_fee_rate?: number
          settlement_days?: number
          upstream_cost_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "merchant_fee_configs_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_ledgers: {
        Row: {
          available_balance: number
          currency: string
          frozen_balance: number
          id: string
          merchant_id: string | null
          pending_balance: number
        }
        ComputedFields: never
        Insert: {
          available_balance?: number
          currency: string
          frozen_balance?: number
          id?: string
          merchant_id?: string | null
          pending_balance?: number
        }
        Update: {
          available_balance?: number
          currency?: string
          frozen_balance?: number
          id?: string
          merchant_id?: string | null
          pending_balance?: number
        }
        Relationships: [
          {
            foreignKeyName: "merchant_ledgers_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_onboarding_workflows: {
        Row: {
          mapped_at: string
          mapped_payload: NonNullable<Json>
          merchant_id: string
          missing_fields: string[]
          review_note: string
          reviewed_at: string | null
          reviewed_by: string | null
          rule_version: number
          state: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          mapped_at?: string
          mapped_payload?: NonNullable<Json>
          merchant_id: string
          missing_fields?: string[]
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rule_version?: number
          state?: string
          submitted_at?: string
        }
        Update: {
          mapped_at?: string
          mapped_payload?: NonNullable<Json>
          merchant_id?: string
          missing_fields?: string[]
          review_note?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          rule_version?: number
          state?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_onboarding_workflows_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: true
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      merchants: {
        Row: {
          application_documents: NonNullable<Json>
          application_owner_id: string | null
          br_number: string | null
          business_type: string
          business_website: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string
          created_at: string | null
          id: string
          kyc_status: string
          merchant_code: string
          merchant_name: string
          outlets_and_terminals: Json | null
          registered_address: string | null
          registration_region: string | null
          reject_reason: string | null
          settlement_bank: Json | null
          uen_number: string | null
          upstream_sub_mid: string | null
          website_or_pos_sn: string | null
        }
        ComputedFields: never
        Insert: {
          application_documents?: NonNullable<Json>
          application_owner_id?: string | null
          br_number?: string | null
          business_type: string
          business_website?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone: string
          created_at?: string | null
          id?: string
          kyc_status?: string
          merchant_code: string
          merchant_name: string
          outlets_and_terminals?: Json | null
          registered_address?: string | null
          registration_region?: string | null
          reject_reason?: string | null
          settlement_bank?: Json | null
          uen_number?: string | null
          upstream_sub_mid?: string | null
          website_or_pos_sn?: string | null
        }
        Update: {
          application_documents?: NonNullable<Json>
          application_owner_id?: string | null
          br_number?: string | null
          business_type?: string
          business_website?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string
          created_at?: string | null
          id?: string
          kyc_status?: string
          merchant_code?: string
          merchant_name?: string
          outlets_and_terminals?: Json | null
          registered_address?: string | null
          registration_region?: string | null
          reject_reason?: string | null
          settlement_bank?: Json | null
          uen_number?: string | null
          upstream_sub_mid?: string | null
          website_or_pos_sn?: string | null
        }
        Relationships: []
      }
      onboarding_rule_configs: {
        Row: {
          id: string
          rules: NonNullable<Json>
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          rules: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          id?: string
          rules?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      payment_orders: {
        Row: {
          agent_profit_amt: number
          channel_code: string
          created_at: string | null
          id: string
          merchant_fee_amt: number
          merchant_id: string | null
          merchant_net_amt: number
          merchant_order_no: string | null
          order_no: string
          outlet_name: string | null
          remark: string | null
          service_fee_amt: number
          settlement_status: string
          snap_fixed_fee: number
          snap_merchant_rate: number
          snap_service_fee_rate: number
          snap_upstream_rate: number
          terminal_id: string | null
          terminal_type: string
          tx_amount: number
          tx_currency: string
          upstream_fee_amt: number
          upstream_order_no: string | null
        }
        ComputedFields: never
        Insert: {
          agent_profit_amt: number
          channel_code: string
          created_at?: string | null
          id?: string
          merchant_fee_amt: number
          merchant_id?: string | null
          merchant_net_amt: number
          merchant_order_no?: string | null
          order_no: string
          outlet_name?: string | null
          remark?: string | null
          service_fee_amt?: number
          settlement_status?: string
          snap_fixed_fee?: number
          snap_merchant_rate: number
          snap_service_fee_rate?: number
          snap_upstream_rate: number
          terminal_id?: string | null
          terminal_type: string
          tx_amount: number
          tx_currency?: string
          upstream_fee_amt: number
          upstream_order_no?: string | null
        }
        Update: {
          agent_profit_amt?: number
          channel_code?: string
          created_at?: string | null
          id?: string
          merchant_fee_amt?: number
          merchant_id?: string | null
          merchant_net_amt?: number
          merchant_order_no?: string | null
          order_no?: string
          outlet_name?: string | null
          remark?: string | null
          service_fee_amt?: number
          settlement_status?: string
          snap_fixed_fee?: number
          snap_merchant_rate?: number
          snap_service_fee_rate?: number
          snap_upstream_rate?: number
          terminal_id?: string | null
          terminal_type?: string
          tx_amount?: number
          tx_currency?: string
          upstream_fee_amt?: number
          upstream_order_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_orders_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_simulations: {
        Row: {
          access_hash: string
          created_at: string
          id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          access_hash: string
          created_at?: string
          id: string
          payload: NonNullable<Json>
        }
        Update: {
          access_hash?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      refund_orders: {
        Row: {
          completed_at: string | null
          created_at: string | null
          currency: string
          fee_refund_amt: number
          id: string
          merchant_id: string | null
          net_deduct_amt: number
          original_amount: number
          original_order_no: string
          payment_order_id: string | null
          reason: string
          refund_amount: number
          refund_no: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          currency?: string
          fee_refund_amt?: number
          id?: string
          merchant_id?: string | null
          net_deduct_amt: number
          original_amount: number
          original_order_no: string
          payment_order_id?: string | null
          reason: string
          refund_amount: number
          refund_no: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          currency?: string
          fee_refund_amt?: number
          id?: string
          merchant_id?: string | null
          net_deduct_amt?: number
          original_amount?: number
          original_order_no?: string
          payment_order_id?: string | null
          reason?: string
          refund_amount?: number
          refund_no?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_orders_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_orders_payment_order_id_fkey"
            columns: ["payment_order_id"]
            isOneToOne: false
            referencedRelation: "payment_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      simulation_market_presets: {
        Row: {
          country_code: string
          currency: string
          local_cards: string[]
          online_banks: string[]
          pos_banks: string[]
          preset_version: string
          region_code: string
          wallets: string[]
        }
        ComputedFields: never
        Insert: {
          country_code: string
          currency: string
          local_cards?: string[]
          online_banks?: string[]
          pos_banks?: string[]
          preset_version?: string
          region_code: string
          wallets?: string[]
        }
        Update: {
          country_code?: string
          currency?: string
          local_cards?: string[]
          online_banks?: string[]
          pos_banks?: string[]
          preset_version?: string
          region_code?: string
          wallets?: string[]
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      withdrawal_orders: {
        Row: {
          applied_fx_rate: number
          base_fx_rate: number
          created_at: string | null
          fx_profit_amt: number
          id: string
          merchant_id: string | null
          payout_fee_amt: number
          source_amount: number
          source_currency: string
          status: string
          target_currency: string
          target_payout_amt: number
          withdrawal_no: string
        }
        ComputedFields: never
        Insert: {
          applied_fx_rate: number
          base_fx_rate: number
          created_at?: string | null
          fx_profit_amt: number
          id?: string
          merchant_id?: string | null
          payout_fee_amt?: number
          source_amount: number
          source_currency?: string
          status?: string
          target_currency: string
          target_payout_amt: number
          withdrawal_no: string
        }
        Update: {
          applied_fx_rate?: number
          base_fx_rate?: number
          created_at?: string | null
          fx_profit_amt?: number
          id?: string
          merchant_id?: string | null
          payout_fee_amt?: number
          source_amount?: number
          source_currency?: string
          status?: string
          target_currency?: string
          target_payout_amt?: number
          withdrawal_no?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdrawal_orders_merchant_id_fkey"
            columns: ["merchant_id"]
            isOneToOne: false
            referencedRelation: "merchants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_outlet: {
        Args: {
          p_domain: string
          p_merchant_code: string
          p_outlet: string
          p_pos_sn: string
        }
        Returns: undefined
      }
      approve_merchant: { Args: { p_merchant_id: string }; Returns: string }
      claim_api_request: {
        Args: { p_credential_id: string; p_nonce: string; p_version: number }
        Returns: boolean
      }
      confirm_payouts: { Args: Record<PropertyKey, never>; Returns: number }
      create_payment_simulation: {
        Args: {
          p_access_hash: string
          p_draft: Json
          p_id: string
          p_rows: Json
        }
        Returns: Json
      }
      create_payment_simulation_v2: {
        Args: {
          p_access_hash: string
          p_draft: Json
          p_id: string
          p_rows: Json
          p_target_hash?: string
          p_target_id?: string
        }
        Returns: Json
      }
      create_payment_simulation_v3: {
        Args: {
          p_access_hash: string
          p_draft: Json
          p_id: string
          p_rows: Json
          p_target_hash?: string
          p_target_id?: string
        }
        Returns: Json
      }
      create_payment_simulation_v4: {
        Args: {
          p_access_hash: string
          p_draft: Json
          p_id: string
          p_rows: Json
          p_target_hash?: string
          p_target_id?: string
        }
        Returns: Json
      }
      create_refund: {
        Args: {
          p_amount: number
          p_merchant_code: string
          p_order_no: string
          p_reason: string
        }
        Returns: {
          completed_at: string | null
          created_at: string | null
          currency: string
          fee_refund_amt: number
          id: string
          merchant_id: string | null
          net_deduct_amt: number
          original_amount: number
          original_order_no: string
          payment_order_id: string | null
          reason: string
          refund_amount: number
          refund_no: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "refund_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_withdrawal: {
        Args: {
          p_merchant_code: string
          p_source_amount: number
          p_target_currency: string
        }
        Returns: {
          applied_fx_rate: number
          base_fx_rate: number
          created_at: string | null
          fx_profit_amt: number
          id: string
          merchant_id: string | null
          payout_fee_amt: number
          source_amount: number
          source_currency: string
          status: string
          target_currency: string
          target_payout_amt: number
          withdrawal_no: string
        }
        SetofOptions: {
          from: "*"
          to: "withdrawal_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      manage_settlement_bank_account: {
        Args: {
          p_account_id: string
          p_account_name?: string
          p_account_no?: string
          p_action: string
          p_bank_name?: string
          p_merchant_code: string
          p_swift?: string
        }
        Returns: Json
      }
      refresh_merchant_onboarding: {
        Args: { p_merchant_id: string }
        Returns: undefined
      }
      review_merchant_onboarding: {
        Args: {
          p_decision: string
          p_merchant_code: string
          p_merchant_id: string
          p_note: string
          p_rule_version: number
        }
        Returns: string
      }
      sandbox_create_order: {
        Args: {
          p_amount: number
          p_channel: string
          p_credential_id: string
          p_notes: string
          p_order_no: string
        }
        Returns: {
          agent_profit_amt: number
          amount: number
          channel: string
          created_at: string
          credential_id: string
          currency: string
          fixed_fee: number
          id: string
          merchant_fee_amt: number
          merchant_fee_rate: number
          merchant_net_amt: number
          merchant_order_no: string
          notes: string
          platform_order_no: string
          service_fee_amt: number
          service_fee_rate: number
          status: string
          upstream_cost_rate: number
          upstream_fee_amt: number
        }
        SetofOptions: {
          from: "*"
          to: "api_sandbox_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sandbox_create_refund: {
        Args: {
          p_amount: number
          p_credential_id: string
          p_order_id: string
          p_reason: string
          p_refund_no: string
        }
        Returns: {
          amount: number
          created_at: string
          credential_id: string
          fee_returned: number
          id: string
          merchant_refund_no: string
          order_id: string
          reason: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "api_sandbox_refunds"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_account_member: {
        Args: {
          p_active: boolean
          p_display_name: string
          p_email: string
          p_merchant_id: string
          p_permissions: string[]
        }
        Returns: string
      }
      save_onboarding_rules: {
        Args: { p_expected_version: number; p_rules: Json }
        Returns: number
      }
      save_platform_member: {
        Args: {
          p_active: boolean
          p_display_name: string
          p_email: string
          p_permissions: string[]
        }
        Returns: string
      }
      settle_t1: { Args: Record<PropertyKey, never>; Returns: number }
      simulate_payment: {
        Args: {
          p_amount?: number
          p_channel?: string
          p_currency?: string
          p_merchant_code: string
        }
        Returns: {
          agent_profit_amt: number
          channel_code: string
          created_at: string | null
          id: string
          merchant_fee_amt: number
          merchant_id: string | null
          merchant_net_amt: number
          merchant_order_no: string | null
          order_no: string
          outlet_name: string | null
          remark: string | null
          service_fee_amt: number
          settlement_status: string
          snap_fixed_fee: number
          snap_merchant_rate: number
          snap_service_fee_rate: number
          snap_upstream_rate: number
          terminal_id: string | null
          terminal_type: string
          tx_amount: number
          tx_currency: string
          upstream_fee_amt: number
          upstream_order_no: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payment_orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      simulation_global_quote: {
        Args: { p_channel: string; p_country: string; p_currency: string }
        Returns: Json
      }
      simulation_global_quote_v2: {
        Args: {
          p_channel: string
          p_country: string
          p_currency: string
          p_pricing?: Json
        }
        Returns: Json
      }
      submit_merchant_application: {
        Args: {
          p_bank: Json
          p_business_type: string
          p_name: string
          p_phone: string
          p_uen: string
        }
        Returns: string
      }
      submit_merchant_application_details: {
        Args: {
          p_bank: Json
          p_business_type: string
          p_business_website: string
          p_contact_email: string
          p_contact_name: string
          p_documents: Json
          p_name: string
          p_phone: string
          p_registered_address: string
          p_uen: string
        }
        Returns: string
      }
      submit_merchant_portal_intake: {
        Args: { p_name: string; p_phone: string; p_region: string }
        Returns: string
      }
      update_fee_config: {
        Args: {
          p_channel: string
          p_fx: number
          p_merchant: number
          p_merchant_id: string
          p_upstream: number
        }
        Returns: undefined
      }
      update_fee_config_with_service:
        | {
            Args: {
              p_channel: string
              p_fixed: number
              p_fx: number
              p_merchant: number
              p_merchant_id: string
              p_service: number
              p_upstream: number
            }
            Returns: undefined
          }
        | {
            Args: {
              p_channel: string
              p_fixed: number
              p_fx: number
              p_merchant: number
              p_merchant_id: string
              p_service: number
              p_settlement_days: number
              p_upstream: number
            }
            Returns: undefined
          }
      update_merchant_phone: {
        Args: { p_merchant_code: string; p_phone: string }
        Returns: undefined
      }
      update_settlement_bank: {
        Args: {
          p_account_name: string
          p_account_no: string
          p_bank_name: string
          p_merchant_code: string
          p_swift: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const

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
      ai_access_state: {
        Row: {
          blocked: boolean
          reason: string | null
          status: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked?: boolean
          reason?: string | null
          status?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          blocked?: boolean
          reason?: string | null
          status?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_access_state_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_audit: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          event: string
          id: string
          thread_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          event: string
          id?: string
          thread_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          event?: string
          id?: string
          thread_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_audit_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "ai_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_audit_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          parts: NonNullable<Json>
          role: string
          sdk_id: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          parts?: NonNullable<Json>
          role: string
          sdk_id: string
          thread_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          parts?: NonNullable<Json>
          role?: string
          sdk_id?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "ai_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_runs: {
        Row: {
          created_at: string
          id: string
          input_tokens: number
          output_tokens: number
          safe_error: string | null
          status: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          input_tokens?: number
          output_tokens?: number
          safe_error?: string | null
          status?: string
          thread_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          input_tokens?: number
          output_tokens?: number
          safe_error?: string | null
          status?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_runs_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "ai_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_runs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_threads: {
        Row: {
          created_at: string
          currency: string
          environment: string
          id: string
          period: string
          pinned: boolean
          title: string
          updated_at: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          environment: string
          id?: string
          period?: string
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          environment?: string
          id?: string
          period?: string
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_threads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_threads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "ai_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_workspaces: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string
          owner_id: string
          timezone?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          timezone?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_workspaces_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          last_accessed_at: string
          revoked_at: string | null
          tenant_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          last_accessed_at?: string
          revoked_at?: string | null
          tenant_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          last_accessed_at?: string
          revoked_at?: string | null
          tenant_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "demo_tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      demo_tenants: {
        Row: {
          cleaned_at: string | null
          cleanup_attempts: number
          cleanup_status: string
          company_name: string
          created_at: string
          duration_hours: number
          expires_at: string
          feature_availability: NonNullable<Json>
          id: string
          provisioning_status: string
          request_fingerprint: string
          requester_email: string
          requester_name: string
          revoked_at: string | null
          state: NonNullable<Json>
          template_id: string
        }
        ComputedFields: never
        Insert: {
          cleaned_at?: string | null
          cleanup_attempts?: number
          cleanup_status?: string
          company_name?: string
          created_at?: string
          duration_hours?: number
          expires_at: string
          feature_availability?: NonNullable<Json>
          id?: string
          provisioning_status?: string
          request_fingerprint?: string
          requester_email: string
          requester_name: string
          revoked_at?: string | null
          state?: NonNullable<Json>
          template_id: string
        }
        Update: {
          cleaned_at?: string | null
          cleanup_attempts?: number
          cleanup_status?: string
          company_name?: string
          created_at?: string
          duration_hours?: number
          expires_at?: string
          feature_availability?: NonNullable<Json>
          id?: string
          provisioning_status?: string
          request_fingerprint?: string
          requester_email?: string
          requester_name?: string
          revoked_at?: string | null
          state?: NonNullable<Json>
          template_id?: string
        }
        Relationships: []
      }
      griv_businesses: {
        Row: {
          category: string
          category_details: NonNullable<Json>
          city: string
          country: string
          created_at: string
          id: string
          legal_form: string
          name: string
          organization_name: string | null
          owner_user_id: string
          registration_number: string
          requested_capabilities: string[]
          verification_requirements: string[]
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          category: string
          category_details?: NonNullable<Json>
          city: string
          country: string
          created_at?: string
          id?: string
          legal_form: string
          name: string
          organization_name?: string | null
          owner_user_id: string
          registration_number?: string
          requested_capabilities?: string[]
          verification_requirements?: string[]
          verification_status?: string
        }
        Update: {
          category?: string
          category_details?: NonNullable<Json>
          city?: string
          country?: string
          created_at?: string
          id?: string
          legal_form?: string
          name?: string
          organization_name?: string | null
          owner_user_id?: string
          registration_number?: string
          requested_capabilities?: string[]
          verification_requirements?: string[]
          verification_status?: string
        }
        Relationships: []
      }
      griv_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by_user_id: string | null
          business_id: string
          created_at: string
          id: string
          invited_by_user_id: string
          invitee_email: string
          invitee_name: string
          operation_ids: string[]
          role: string
          status: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by_user_id?: string | null
          business_id: string
          created_at?: string
          id?: string
          invited_by_user_id: string
          invitee_email: string
          invitee_name: string
          operation_ids?: string[]
          role: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by_user_id?: string | null
          business_id?: string
          created_at?: string
          id?: string
          invited_by_user_id?: string
          invitee_email?: string
          invitee_name?: string
          operation_ids?: string[]
          role?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "griv_invitations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "griv_businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      griv_locations: {
        Row: {
          address: string
          business_id: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          address: string
          business_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          address?: string
          business_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "griv_locations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "griv_businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      griv_memberships: {
        Row: {
          business_id: string
          created_at: string
          display_name: string
          email: string
          id: string
          operation_ids: string[]
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          display_name: string
          email: string
          id?: string
          operation_ids?: string[]
          role: string
          status?: string
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          operation_ids?: string[]
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "griv_memberships_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "griv_businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      griv_operations: {
        Row: {
          business_id: string
          category: string
          created_at: string
          id: string
          location_id: string
          name: string
          setup: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          business_id: string
          category: string
          created_at?: string
          id?: string
          location_id: string
          name: string
          setup?: NonNullable<Json>
        }
        Update: {
          business_id?: string
          category?: string
          created_at?: string
          id?: string
          location_id?: string
          name?: string
          setup?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "griv_operations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "griv_businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "griv_operations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "griv_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          job_title: string
          phone: string
          preferences: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          job_title?: string
          phone?: string
          preferences?: NonNullable<Json>
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          job_title?: string
          phone?: string
          preferences?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          id?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "ai_workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_griv_invitation: {
        Args: { _invitation_id: string }
        Returns: {
          business_id: string
          first_operation_id: string
        }[]
      }
      get_my_griv_invitations: {
        Args: Record<PropertyKey, never>
        Returns: {
          business_city: string
          business_country: string
          business_id: string
          business_name: string
          created_at: string
          id: string
          invitee_email: string
          invitee_name: string
          operation_ids: string[]
          operation_names: string[]
          role: string
          status: string
        }[]
      }
      griv_can_manage_business: {
        Args: { _business_id: string; _user_id: string }
        Returns: boolean
      }
      griv_can_view_business: {
        Args: { _business_id: string; _user_id: string }
        Returns: boolean
      }
      griv_can_view_operation: {
        Args: { _business_id: string; _operation_id: string; _user_id: string }
        Returns: boolean
      }
      register_griv_business: {
        Args: {
          _category: string
          _category_details: Json
          _city: string
          _country: string
          _legal_form: string
          _location_address: string
          _location_name: string
          _name: string
          _operations: Json
          _organization_name: string
          _registration_number: string
          _requested_capabilities: string[]
          _verification_requirements: string[]
        }
        Returns: {
          business_id: string
          first_operation_id: string
          location_id: string
        }[]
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

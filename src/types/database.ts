export interface Database {
  public: {
    Tables: {
      employees: {
        Row: {
          id: string;
          employee_id: string;
          first_name: string;
          last_name: string;
          role_title: string;
          division: string;
          email: string;
          phone: string;
          qr_value: string;
          photo_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          employee_id: string;
          first_name: string;
          last_name: string;
          role_title: string;
          division: string;
          email?: string;
          phone?: string;
          qr_value?: string;
          photo_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['employees']['Insert']>;
        Relationships: [];
      };
      company_settings: {
        Row: {
          id: number;
          company_name: string;
          logo_url: string | null;
          office_address: string;
          emergency_hotline: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: number;
          company_name?: string;
          logo_url?: string | null;
          office_address: string;
          emergency_hotline: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: Partial<Database['public']['Tables']['company_settings']['Insert']>;
        Relationships: [];
      };
      print_logs: {
        Row: {
          id: number;
          user_id: string;
          employee_ids: string[];
          format: 'png' | 'pdf' | 'a4_pdf';
          file_name: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
        };
        Insert: {
          id?: number;
          user_id: string;
          employee_ids?: string[];
          format: 'png' | 'pdf' | 'a4_pdf';
          file_name?: string | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['print_logs']['Insert']>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
    // Allows to automatically instantiate createClient with right options
    // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
    __InternalSupabase: { PostgrestVersion: "14.18" }
    public: {
        Tables: {
            configs: {
                Row: {
                    angle_unit: Database["public"]["Enums"]["angle_unit"]
                    decimal_places: number
                    decimal_separator: Database["public"]["Enums"]["decimal_separator"]
                    div_precision: number
                    exit_confirm: Database["public"]["Enums"]["toggle"]
                    id: number
                    implicit_multi: Database["public"]["Enums"]["toggle"]
                    input_confirm: Database["public"]["Enums"]["toggle"]
                    iteration_limit: number
                    language: Database["public"]["Enums"]["app_language"]
                    log_precision: number
                    show_accents: Database["public"]["Enums"]["toggle"]
                    show_errors: Database["public"]["Enums"]["toggle"]
                    show_explanations: Database["public"]["Enums"]["toggle"]
                    show_function: Database["public"]["Enums"]["show_function"]
                    show_trivial_factors: Database["public"]["Enums"]["trivial_factors"]
                    show_unicode: Database["public"]["Enums"]["toggle"]
                    show_welcome: Database["public"]["Enums"]["toggle"]
                    text_case: Database["public"]["Enums"]["text_case"]
                }
                Insert: {
                    angle_unit: Database["public"]["Enums"]["angle_unit"]
                    decimal_places: number
                    decimal_separator: Database["public"]["Enums"]["decimal_separator"]
                    div_precision: number
                    exit_confirm: Database["public"]["Enums"]["toggle"]
                    id?: never
                    implicit_multi: Database["public"]["Enums"]["toggle"]
                    input_confirm: Database["public"]["Enums"]["toggle"]
                    iteration_limit: number
                    language: Database["public"]["Enums"]["app_language"]
                    log_precision: number
                    show_accents: Database["public"]["Enums"]["toggle"]
                    show_errors: Database["public"]["Enums"]["toggle"]
                    show_explanations: Database["public"]["Enums"]["toggle"]
                    show_function: Database["public"]["Enums"]["show_function"]
                    show_trivial_factors: Database["public"]["Enums"]["trivial_factors"]
                    show_unicode: Database["public"]["Enums"]["toggle"]
                    show_welcome: Database["public"]["Enums"]["toggle"]
                    text_case: Database["public"]["Enums"]["text_case"]
                }
                Update: {
                    angle_unit?: Database["public"]["Enums"]["angle_unit"]
                    decimal_places?: number
                    decimal_separator?: Database["public"]["Enums"]["decimal_separator"]
                    div_precision?: number
                    exit_confirm?: Database["public"]["Enums"]["toggle"]
                    id?: never
                    implicit_multi?: Database["public"]["Enums"]["toggle"]
                    input_confirm?: Database["public"]["Enums"]["toggle"]
                    iteration_limit?: number
                    language?: Database["public"]["Enums"]["app_language"]
                    log_precision?: number
                    show_accents?: Database["public"]["Enums"]["toggle"]
                    show_errors?: Database["public"]["Enums"]["toggle"]
                    show_explanations?: Database["public"]["Enums"]["toggle"]
                    show_function?: Database["public"]["Enums"]["show_function"]
                    show_trivial_factors?: Database["public"]["Enums"]["trivial_factors"]
                    show_unicode?: Database["public"]["Enums"]["toggle"]
                    show_welcome?: Database["public"]["Enums"]["toggle"]
                    text_case?: Database["public"]["Enums"]["text_case"]
                }
                Relationships: []
            }
            funcs: {
                Row: { func_type: Database["public"]["Enums"]["func_type"]; id: number; value_a: number | null; value_b: number | null; value_c: number | null }
                Insert: { func_type: Database["public"]["Enums"]["func_type"]; id?: never; value_a: number | null; value_b: number | null; value_c: number | null }
                Update: { func_type?: Database["public"]["Enums"]["func_type"]; id?: never; value_a?: number | null; value_b?: number | null; value_c?: number | null }
                Relationships: []
            }
            profiles: {
                Row: { config_id: number | null; func_id: number | null; id: string; name: string; role: Database["public"]["Enums"]["user_role"] }
                Insert: { config_id?: number | null; func_id?: number | null; id: string; name: string; role?: Database["public"]["Enums"]["user_role"] }
                Update: { config_id?: number | null; func_id?: number | null; id?: string; name?: string; role?: Database["public"]["Enums"]["user_role"] }
                Relationships: [
                    {
                        foreignKeyName: "profiles_config_id_fkey"
                        columns: ["config_id"]
                        isOneToOne: false
                        referencedRelation: "configs"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "profiles_func_id_fkey"
                        columns: ["func_id"]
                        isOneToOne: false
                        referencedRelation: "funcs"
                        referencedColumns: ["id"]
                    },
                ]
            }
        }
        Views: { [_ in never]: never }
        Functions: {
            save_config: { Args: { p_data?: Json }; Returns: undefined }
            save_func: { Args: { p_data?: Json }; Returns: undefined }
        }
        Enums: {
            angle_unit: "deg" | "rad"
            app_language: "pt-br" | "pt-pt" | "en-us" | "en-gb" | "es-419" | "es-es"
            decimal_separator: "comma" | "dot"
            func_type: "poly" | "exp" | "log" | "sin" | "cos" | "tan" | "csc" | "sec" | "cot"
            show_function: "on" | "off" | "changed"
            text_case: "default" | "uppercase" | "capitalized" | "lowercase"
            toggle: "on" | "off"
            trivial_factors: "on" | "off" | "zero" | "one"
            user_role: "user" | "admin"
        }
        CompositeTypes: { [_ in never]: never }
    }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
    DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
    TableName extends (DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals } ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"]) : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] & DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends { Row: infer R }
        ? R
        : never
    : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
      ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends { Row: infer R }
          ? R
          : never
      : never

export type TablesInsert<
    DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
    TableName extends (DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals } ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends { Insert: infer I }
        ? I
        : never
    : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
      ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends { Insert: infer I }
          ? I
          : never
      : never

export type TablesUpdate<
    DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
    TableName extends (DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals } ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends { Update: infer U }
        ? U
        : never
    : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
      ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends { Update: infer U }
          ? U
          : never
      : never

export type Enums<
    DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
    EnumName extends (DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals } ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"] : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
    : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
      ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
      : never

export type CompositeTypes<
    PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
    CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals } ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"] : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
    ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
    : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
      ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
      : never

export const Constants = {
    public: {
        Enums: {
            angle_unit: ["deg", "rad"],
            app_language: ["pt-br", "pt-pt", "en-us", "en-gb", "es-419", "es-es"],
            decimal_separator: ["comma", "dot"],
            func_type: ["poly", "exp", "log", "sin", "cos", "tan", "csc", "sec", "cot"],
            show_function: ["on", "off", "changed"],
            text_case: ["default", "uppercase", "capitalized", "lowercase"],
            toggle: ["on", "off"],
            trivial_factors: ["on", "off", "zero", "one"],
            user_role: ["user", "admin"],
        },
    },
} as const

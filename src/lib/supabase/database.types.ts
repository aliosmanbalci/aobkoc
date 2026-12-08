
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "comments": {
                  Row: {
                    "author_id": string,"body": string,"created_at": string,"id": string,"read_at": string | null,"task_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_id"?: string,"body": string,"created_at"?: string,"id"?: string,"read_at"?: string | null,"task_id": string,"updated_at"?: string
                  }
                  Update: {
                    "author_id"?: string,"body"?: string,"created_at"?: string,"id"?: string,"read_at"?: string | null,"task_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"consents": {
                  Row: {
                    "created_at": string,"explicit_consent": boolean,"id": string,"is_minor": boolean,"parent_consent": boolean,"updated_at": string,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"explicit_consent": boolean,"id"?: string,"is_minor": boolean,"parent_consent"?: boolean,"updated_at"?: string,"user_id"?: string,"version": string
                  }
                  Update: {
                    "created_at"?: string,"explicit_consent"?: boolean,"id"?: string,"is_minor"?: boolean,"parent_consent"?: boolean,"updated_at"?: string,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "consents_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_events": {
                  Row: {
                    "created_at": string,"event_key": string,"id": string,"recipient_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"event_key": string,"id"?: string,"recipient_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"event_key"?: string,"id"?: string,"recipient_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_events_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "archived": boolean,"coach_id": string | null,"created_at": string,"exam_date": string | null,"field": Database["public"]['Enums']["student_field"] | null,"full_name": string,"grade": string | null,"id": string,"last_seen_at": string | null,"phone": string | null,"role": Database["public"]['Enums']["user_role"],"target": string | null,"updated_at": string,"week_start_day": number
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"coach_id"?: string | null,"created_at"?: string,"exam_date"?: string | null,"field"?: Database["public"]['Enums']["student_field"] | null,"full_name"?: string,"grade"?: string | null,"id": string,"last_seen_at"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"target"?: string | null,"updated_at"?: string,"week_start_day"?: number
                  }
                  Update: {
                    "archived"?: boolean,"coach_id"?: string | null,"created_at"?: string,"exam_date"?: string | null,"field"?: Database["public"]['Enums']["student_field"] | null,"full_name"?: string,"grade"?: string | null,"id"?: string,"last_seen_at"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["user_role"],"target"?: string | null,"updated_at"?: string,"week_start_day"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"student_deletions": {
                  Row: {
                    "coach_id": string,"created_at": string,"deleted_at": string,"had_consent": boolean,"id": string,"photo_count": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id"?: string,"created_at"?: string,"deleted_at"?: string,"had_consent": boolean,"id"?: string,"photo_count": number,"updated_at"?: string
                  }
                  Update: {
                    "coach_id"?: string,"created_at"?: string,"deleted_at"?: string,"had_consent"?: boolean,"id"?: string,"photo_count"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_deletions_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"submission_photos": {
                  Row: {
                    "created_at": string,"height": number | null,"id": string,"storage_path": string,"submission_id": string,"updated_at": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"height"?: number | null,"id"?: string,"storage_path": string,"submission_id": string,"updated_at"?: string,"width"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"height"?: number | null,"id"?: string,"storage_path"?: string,"submission_id"?: string,"updated_at"?: string,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "submission_photos_submission_id_fkey"
      columns: ["submission_id"]
isOneToOne: false
      referencedRelation: "submissions"
      referencedColumns: ["id"]
    }
                  ]
                },"submissions": {
                  Row: {
                    "blank": number | null,"correct": number | null,"created_at": string,"id": string,"minutes": number | null,"net": number | null,"note": string | null,"reason_if_failed": string | null,"solved": number | null,"submitted_at": string,"task_id": string,"updated_at": string,"wrong": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "blank"?: number | null,"correct"?: number | null,"created_at"?: string,"id"?: string,"minutes"?: number | null,"net"?: never,"note"?: string | null,"reason_if_failed"?: string | null,"solved"?: number | null,"submitted_at"?: string,"task_id": string,"updated_at"?: string,"wrong"?: number | null
                  }
                  Update: {
                    "blank"?: number | null,"correct"?: number | null,"created_at"?: string,"id"?: string,"minutes"?: number | null,"net"?: never,"note"?: string | null,"reason_if_failed"?: string | null,"solved"?: number | null,"submitted_at"?: string,"task_id"?: string,"updated_at"?: string,"wrong"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "submissions_task_id_fkey"
      columns: ["task_id"]
isOneToOne: true
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "created_at": string,"date": string,"description": string,"exam": Database["public"]['Enums']["exam_type"] | null,"id": string,"photo_required": boolean,"repeated_from": string | null,"resource": string | null,"review_status": Database["public"]['Enums']["review_status"] | null,"sort_order": number,"status": Database["public"]['Enums']["task_status"],"student_activity_at": string | null,"student_id": string,"subject": string,"target_minutes": number | null,"target_questions": number | null,"topic": string | null,"type": Database["public"]['Enums']["task_type"],"updated_at": string,"week_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date": string,"description": string,"exam"?: Database["public"]['Enums']["exam_type"] | null,"id"?: string,"photo_required"?: boolean,"repeated_from"?: string | null,"resource"?: string | null,"review_status"?: Database["public"]['Enums']["review_status"] | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["task_status"],"student_activity_at"?: string | null,"student_id": string,"subject": string,"target_minutes"?: number | null,"target_questions"?: number | null,"topic"?: string | null,"type"?: Database["public"]['Enums']["task_type"],"updated_at"?: string,"week_id": string
                  }
                  Update: {
                    "created_at"?: string,"date"?: string,"description"?: string,"exam"?: Database["public"]['Enums']["exam_type"] | null,"id"?: string,"photo_required"?: boolean,"repeated_from"?: string | null,"resource"?: string | null,"review_status"?: Database["public"]['Enums']["review_status"] | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["task_status"],"student_activity_at"?: string | null,"student_id"?: string,"subject"?: string,"target_minutes"?: number | null,"target_questions"?: number | null,"topic"?: string | null,"type"?: Database["public"]['Enums']["task_type"],"updated_at"?: string,"week_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_repeated_from_fkey"
      columns: ["repeated_from"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_week_id_fkey"
      columns: ["week_id"]
isOneToOne: false
      referencedRelation: "weeks"
      referencedColumns: ["id"]
    }
                  ]
                },"week_coach_notes": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"updated_at": string,"week_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: string,"updated_at"?: string,"week_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"updated_at"?: string,"week_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "week_coach_notes_week_id_fkey"
      columns: ["week_id"]
isOneToOne: true
      referencedRelation: "weeks"
      referencedColumns: ["id"]
    }
                  ]
                },"weeks": {
                  Row: {
                    "created_at": string,"goals": string | null,"id": string,"start_date": string,"status": Database["public"]['Enums']["week_status"],"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"goals"?: string | null,"id"?: string,"start_date": string,"status"?: Database["public"]['Enums']["week_status"],"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"goals"?: string | null,"id"?: string,"start_date"?: string,"status"?: Database["public"]['Enums']["week_status"],"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "weeks_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "auth_audit_log_count":
{ Args: { "p_email"?: string,"p_user": string }; Returns: number
                           },
"coach_student_stats":
{ Args: Record<PropertyKey, never>; Returns: {
              "archived": boolean,"last_activity_at": string,"pending_reviews": number,"student_id": string,"unread_comments": number
            }[]
                           },
"copy_previous_week":
{ Args: { "p_append"?: boolean,"p_start": string,"p_student": string }; Returns: number
                           },
"delete_submission_photo":
{ Args: { "p_photo": string }; Returns: string
                           },
"mark_comments_read":
{ Args: { "p_task": string }; Returns: number
                           },
"open_submission":
{ Args: { "p_task": string }; Returns: string
                           },
"orphan_photo_objects":
{ Args: { "p_older_than"?: string }; Returns: string[]
                           },
"purge_auth_audit_log":
{ Args: { "p_email"?: string,"p_user": string }; Returns: number
                           },
"recovery_link_email":
{ Args: { "p_token_hash": string }; Returns: string
                           },
"review_task":
{ Args: { "p_comment"?: string,"p_copy_date"?: string,"p_result": Database["public"]['Enums']["review_status"],"p_seen"?: string,"p_task": string }; Returns: string
                           },
"save_push_subscription":
{ Args: { "p_auth": string,"p_endpoint": string,"p_p256dh": string }; Returns: undefined
                           },
"set_task_status":
{ Args: { "p_details"?: Json,"p_reason"?: string,"p_status": Database["public"]['Enums']["task_status"],"p_task": string }; Returns: undefined
                           },
"today_tr":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"touch_last_seen":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           }
          }
          Enums: {
            "exam_type": "TYT"|"AYT"|"YDT","review_status": "onaylandi"|"tekrar_et","student_field": "SAY"|"EA"|"SOZ"|"DIL","task_status": "bekliyor"|"tamamlandi"|"kismen"|"yapilamadi","task_type": "konu_calisma"|"soru_cozumu"|"tekrar"|"video_ders"|"deneme"|"paragraf_okuma"|"diger","user_role": "coach"|"student"|"parent","week_status": "draft"|"published"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "exam_type": ["TYT", "AYT", "YDT"],"review_status": ["onaylandi", "tekrar_et"],"student_field": ["SAY", "EA", "SOZ", "DIL"],"task_status": ["bekliyor", "tamamlandi", "kismen", "yapilamadi"],"task_type": ["konu_calisma", "soru_cozumu", "tekrar", "video_ders", "deneme", "paragraf_okuma", "diger"],"user_role": ["coach", "student", "parent"],"week_status": ["draft", "published"]
          }
        }
} as const

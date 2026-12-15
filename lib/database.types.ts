// Hand-written to match supabase/schema.sql.
// Can be regenerated with: npx supabase gen types typescript --project-id <id> > lib/database.types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type TaskStatus = "todo" | "in_progress" | "done";
export type UserRole = "user" | "super_admin";
export type HabitKind = "units" | "check" | "avoid";
export type MoneyAccountKind = "cash" | "mfs" | "bank" | "card" | "savings";
export type MoneyEntryKind = "income" | "expense" | "transfer";
export type Repeat = "daily" | "weekly" | "monthly" | "yearly";
export type MoneyRepeat = "weekly" | "monthly" | "yearly";
export type Emotion =
  | "joy" | "victory" | "proud" | "excited" | "grateful" | "hopeful" | "calm"
  | "love" | "in_love" | "missing" | "heartbreak"
  | "islamic" | "alhamdulillah" | "masjid" | "dhikr" | "quran" | "ramadan"
  | "sad" | "sorrow" | "lonely" | "anxious" | "stressed" | "angry" | "tired";
export type HabitStatus = "kept" | "partial" | "missed" | "rest";

export type AdminUserRow = {
  id: string;
  email: string;
  display_name: string | null;
  role: UserRole;
  created_at: string;
  last_sign_in_at: string | null;
  task_count: number;
  done_count: number;
  tracked_seconds: number;
  tracked_seconds_30d: number;
  last_active_at: string | null;
};
export type SessionSource = "timer" | "manual";
export type JobStatus = "preli" | "written" | "viva" | "practical" | "not_appeared";
export type JobResult = "pass" | "fail";

export type Database = {
  public: {
    Tables: {
      categories: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          color?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
        Relationships: [];
      };
      subcategories: {
        Row: {
          id: string;
          user_id: string;
          category_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          category_id: string;
          name: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["subcategories"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "subcategories_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          category_id: string;
          subcategory_id: string | null;
          title: string;
          description: string | null;
          planned_date: string;
          estimated_minutes: number;
          status: TaskStatus;
          sort_order: number;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          category_id: string;
          subcategory_id?: string | null;
          title: string;
          description?: string | null;
          planned_date: string;
          estimated_minutes: number;
          status?: TaskStatus;
          sort_order?: number;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["tasks"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "tasks_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "tasks_subcategory_id_category_id_fkey";
            columns: ["subcategory_id", "category_id"];
            isOneToOne: false;
            referencedRelation: "subcategories";
            referencedColumns: ["id", "category_id"];
          },
        ];
      };
      money_accounts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          kind: MoneyAccountKind;
          opening_poisha: number;
          color: string | null;
          sort_order: number;
          archived_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          kind?: MoneyAccountKind;
          opening_poisha?: number;
          color?: string | null;
          sort_order?: number;
          archived_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["money_accounts"]["Insert"]>;
        Relationships: [];
      };
      money_categories: {
        Row: { id: string; user_id: string; name: string; kind: "income" | "expense"; color: string | null; created_at: string };
        Insert: { id?: string; user_id?: string; name: string; kind: "income" | "expense"; color?: string | null };
        Update: Partial<Database["public"]["Tables"]["money_categories"]["Insert"]>;
        Relationships: [];
      };
      money_entries: {
        Row: {
          id: string;
          user_id: string;
          kind: MoneyEntryKind;
          amount_poisha: number;
          fee_poisha: number;
          account_id: string;
          to_account_id: string | null;
          category_id: string | null;
          day: string;
          note: string | null;
          created_at: string;
          /** Set when a repeating entry made it (009_repeats.sql). */
          recurring_id?: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          kind: MoneyEntryKind;
          amount_poisha: number;
          fee_poisha?: number;
          account_id: string;
          to_account_id?: string | null;
          category_id?: string | null;
          day: string;
          note?: string | null;
          recurring_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["money_entries"]["Insert"]>;
        Relationships: [];
      };
      money_recurring: {
        Row: {
          id: string;
          user_id: string;
          kind: MoneyEntryKind;
          amount_poisha: number;
          fee_poisha: number;
          account_id: string;
          to_account_id: string | null;
          category_id: string | null;
          note: string | null;
          every: MoneyRepeat;
          anchor_day: number;
          next_day: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          kind: MoneyEntryKind;
          amount_poisha: number;
          fee_poisha?: number;
          account_id: string;
          to_account_id?: string | null;
          category_id?: string | null;
          note?: string | null;
          every: MoneyRepeat;
          anchor_day: number;
          next_day: string;
        };
        Update: Partial<Database["public"]["Tables"]["money_recurring"]["Insert"]>;
        Relationships: [];
      };
      money_budgets: {
        Row: { id: string; user_id: string; category_id: string; limit_poisha: number; created_at: string };
        Insert: { id?: string; user_id?: string; category_id: string; limit_poisha: number };
        Update: Partial<Database["public"]["Tables"]["money_budgets"]["Insert"]>;
        Relationships: [];
      };
      todos: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          notes: string | null;
          priority: number;
          due_date: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
          /** 009_repeats.sql; missing on older databases. */
          repeat?: Repeat | null;
          spawned_from?: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          title: string;
          notes?: string | null;
          priority?: number;
          due_date?: string | null;
          completed_at?: string | null;
          repeat?: Repeat | null;
          spawned_from?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["todos"]["Insert"]>;
        Relationships: [];
      };
      notes: {
        Row: {
          id: string;
          user_id: string;
          day: string;
          title: string;
          body: string;
          mood: number | null;
          /** 010_habit_kinds_emotions.sql; replaces mood. */
          emotion?: Emotion | null;
          pinned: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: { id?: string; user_id?: string; day: string; title?: string; body?: string; mood?: number | null; emotion?: Emotion | null; pinned?: boolean };
        Update: Partial<Database["public"]["Tables"]["notes"]["Insert"]>;
        Relationships: [];
      };
      habits: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          kind: HabitKind;
          target: number;
          unit: string | null;
          /** Do by unit: the units' names, e.g. Fajr…Isha (010_habit_kinds_emotions.sql). */
          units?: string[] | null;
          days: number;
          color: string | null;
          sort_order: number;
          archived_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          kind: HabitKind;
          target?: number;
          unit?: string | null;
          units?: string[] | null;
          days?: number;
          color?: string | null;
          sort_order?: number;
          archived_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["habits"]["Insert"]>;
        Relationships: [];
      };
      habit_logs: {
        Row: {
          id: string;
          user_id: string;
          habit_id: string;
          day: string;
          status: HabitStatus;
          value: number;
          detail: Json;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          habit_id: string;
          day: string;
          status: HabitStatus;
          value?: number;
          detail?: Json;
          note?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["habit_logs"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_user_id_fkey";
            columns: ["habit_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string | null;
          role: UserRole;
          /** Daily study goal; needs supabase/012_study_goal.sql. */
          study_goal_minutes?: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          display_name?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: { display_name?: string | null; study_goal_minutes?: number | null };
        Relationships: [];
      };
      time_sessions: {
        Row: {
          id: string;
          user_id: string;
          task_id: string;
          started_at: string;
          ended_at: string | null;
          source: SessionSource;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          task_id: string;
          started_at?: string;
          ended_at?: string | null;
          source?: SessionSource;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["time_sessions"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "time_sessions_task_id_user_id_fkey";
            columns: ["task_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      job_applications: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          organization: string;
          post_name: string;
          /** Post number from the circular (011_job_post_no_emotions.sql). */
          post_no?: string | null;
          /** Study category for the exam (013_job_prep_category.sql). */
          prep_category_id?: string | null;
          grade: number | null;
          apply_date: string;
          status: JobStatus;
          result: JobResult | null;
          exam_date: string | null;
          circular_url: string | null;
          notes: string | null;
          /** Per-user code: Job#1, Job#2, … assigned by the database. */
          serial: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          title: string;
          organization: string;
          post_name: string;
          post_no?: string | null;
          /** Study category for the exam (013_job_prep_category.sql). */
          prep_category_id?: string | null;
          grade?: number | null;
          apply_date: string;
          status?: JobStatus;
          result?: JobResult | null;
          exam_date?: string | null;
          circular_url?: string | null;
          notes?: string | null;
          serial?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["job_applications"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      start_timer: { Args: { p_task_id: string }; Returns: undefined };
      pause_timer: { Args: Record<PropertyKey, never>; Returns: undefined };
      complete_task: { Args: { p_task_id: string }; Returns: undefined };
      stop_timer_at: { Args: { p_ended_at: string }; Returns: undefined };
      reorder_tasks: { Args: { p_status: string; p_ids: string[] }; Returns: undefined };
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      set_task_actual: { Args: { p_task_id: string; p_seconds: number; p_anchor: string }; Returns: undefined };
      /** 014_speed.sql */
      study_totals: {
        Args: { p_today: string; p_week_start: string; p_tz: string };
        Returns: { all_seconds: number; today_seconds: number; week_seconds: number; active_days: number; first_day: string | null }[];
      };
      admin_user_overview: { Args: Record<PropertyKey, never>; Returns: AdminUserRow[] };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Category = Database["public"]["Tables"]["categories"]["Row"];
export type Subcategory = Database["public"]["Tables"]["subcategories"]["Row"];
export type Task = Database["public"]["Tables"]["tasks"]["Row"];
export type TimeSession = Database["public"]["Tables"]["time_sessions"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type JobApplication = Database["public"]["Tables"]["job_applications"]["Row"];
export type Habit = Database["public"]["Tables"]["habits"]["Row"];
export type HabitLog = Database["public"]["Tables"]["habit_logs"]["Row"];
export type MoneyAccount = Database["public"]["Tables"]["money_accounts"]["Row"];
export type MoneyCategory = Database["public"]["Tables"]["money_categories"]["Row"];
export type MoneyEntry = Database["public"]["Tables"]["money_entries"]["Row"];
export type MoneyBudget = Database["public"]["Tables"]["money_budgets"]["Row"];
export type MoneyRecurring = Database["public"]["Tables"]["money_recurring"]["Row"];
export type Todo = Database["public"]["Tables"]["todos"]["Row"];
export type Note = Database["public"]["Tables"]["notes"]["Row"];

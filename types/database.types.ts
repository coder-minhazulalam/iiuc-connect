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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      event_attendees: {
        Row: {
          event_id: string
          joined_at: string
          state: Database["public"]["Enums"]["attendance_state"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          joined_at?: string
          state: Database["public"]["Enums"]["attendance_state"]
          user_id: string
        }
        Update: {
          event_id?: string
          joined_at?: string
          state?: Database["public"]["Enums"]["attendance_state"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_attendees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_decisions: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          event_id: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          event_id: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          event_id?: string
          id?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_decisions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_decisions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_links: {
        Row: {
          event_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          url: string
        }
        Update: {
          event_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_links_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          approved_at: string | null
          audience: Database["public"]["Enums"]["audience_kind"]
          batch: string | null
          created_at: string
          department: string | null
          description: string
          ends_at: string
          going_count: number
          id: string
          online: boolean
          organiser_id: string | null
          place: string | null
          reminded_at: string | null
          seats: number | null
          section_gender: string | null
          section_letter: string | null
          speaker: string | null
          starts_at: string
          status: Database["public"]["Enums"]["event_status"]
          title: string
          topic: string | null
          type: Database["public"]["Enums"]["event_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          audience: Database["public"]["Enums"]["audience_kind"]
          batch?: string | null
          created_at?: string
          department?: string | null
          description: string
          ends_at: string
          going_count?: number
          id?: string
          online: boolean
          organiser_id?: string | null
          place?: string | null
          reminded_at?: string | null
          seats?: number | null
          section_gender?: string | null
          section_letter?: string | null
          speaker?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["event_status"]
          title: string
          topic?: string | null
          type: Database["public"]["Enums"]["event_type"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          audience?: Database["public"]["Enums"]["audience_kind"]
          batch?: string | null
          created_at?: string
          department?: string | null
          description?: string
          ends_at?: string
          going_count?: number
          id?: string
          online?: boolean
          organiser_id?: string | null
          place?: string | null
          reminded_at?: string | null
          seats?: number | null
          section_gender?: string | null
          section_letter?: string | null
          speaker?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["event_status"]
          title?: string
          topic?: string | null
          type?: Database["public"]["Enums"]["event_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_organiser_id_fkey"
            columns: ["organiser_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          applicant_id: string
          created_at: string
          cv_path: string | null
          id: string
          job_id: string
          message: string | null
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id?: string
          created_at?: string
          cv_path?: string | null
          id?: string
          job_id: string
          message?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Update: {
          applicant_id?: string
          created_at?: string
          cv_path?: string | null
          id?: string
          job_id?: string
          message?: string | null
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_applicant_id_fkey"
            columns: ["applicant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          closes_on: string | null
          company: string
          created_at: string
          description: string
          id: string
          job_type: Database["public"]["Enums"]["job_type"]
          location: string | null
          poster_id: string
          status: Database["public"]["Enums"]["job_status"]
          take_down_reason: string | null
          taken_down_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closes_on?: string | null
          company: string
          created_at?: string
          description: string
          id?: string
          job_type: Database["public"]["Enums"]["job_type"]
          location?: string | null
          poster_id?: string
          status?: Database["public"]["Enums"]["job_status"]
          take_down_reason?: string | null
          taken_down_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          closes_on?: string | null
          company?: string
          created_at?: string
          description?: string
          id?: string
          job_type?: Database["public"]["Enums"]["job_type"]
          location?: string | null
          poster_id?: string
          status?: Database["public"]["Enums"]["job_status"]
          take_down_reason?: string | null
          taken_down_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_poster_id_fkey"
            columns: ["poster_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      member_sections: {
        Row: {
          confirmed_at: string
          section_gender: string
          section_letter: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string
          section_gender: string
          section_letter: string
          user_id: string
        }
        Update: {
          confirmed_at?: string
          section_gender?: string
          section_letter?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_sections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_availability_rules: {
        Row: {
          created_at: string
          end_time: string
          id: string
          mentor_id: string
          start_time: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          mentor_id?: string
          start_time: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          mentor_id?: string
          start_time?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "mentor_availability_rules_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_profiles: {
        Row: {
          accepting_requests: boolean
          bio: string | null
          created_at: string
          expertise_areas: string[]
          id: string
          max_sessions_per_week: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepting_requests?: boolean
          bio?: string | null
          created_at?: string
          expertise_areas?: string[]
          id?: string
          max_sessions_per_week?: number
          updated_at?: string
        }
        Update: {
          accepting_requests?: boolean
          bio?: string | null
          created_at?: string
          expertise_areas?: string[]
          id?: string
          max_sessions_per_week?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_slots: {
        Row: {
          created_at: string
          id: string
          mentor_id: string
          starts_at: string
          status: Database["public"]["Enums"]["slot_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mentor_id: string
          starts_at: string
          status?: Database["public"]["Enums"]["slot_status"]
        }
        Update: {
          created_at?: string
          id?: string
          mentor_id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["slot_status"]
        }
        Relationships: [
          {
            foreignKeyName: "mentor_slots_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentorship_requests: {
        Row: {
          created_at: string
          duration_minutes: number
          expires_at: string
          goal: string
          id: string
          meeting_url: string | null
          mentee_id: string
          mentor_id: string
          question_1: string
          question_2: string | null
          responded_at: string | null
          slot_id: string
          status: Database["public"]["Enums"]["request_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_minutes: number
          expires_at?: string
          goal: string
          id?: string
          meeting_url?: string | null
          mentee_id?: string
          mentor_id?: string
          question_1: string
          question_2?: string | null
          responded_at?: string | null
          slot_id: string
          status?: Database["public"]["Enums"]["request_status"]
        }
        Update: {
          created_at?: string
          duration_minutes?: number
          expires_at?: string
          goal?: string
          id?: string
          meeting_url?: string | null
          mentee_id?: string
          mentor_id?: string
          question_1?: string
          question_2?: string | null
          responded_at?: string | null
          slot_id?: string
          status?: Database["public"]["Enums"]["request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "mentorship_requests_mentee_id_fkey"
            columns: ["mentee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentorship_requests_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentorship_requests_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "mentor_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          email_attempts: number
          email_claimed_at: string | null
          emailed_at: string | null
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          link: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_attempts?: number
          email_claimed_at?: string | null
          emailed_at?: string | null
          id?: string
          kind: Database["public"]["Enums"]["notification_kind"]
          link: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email_attempts?: number
          email_claimed_at?: string | null
          emailed_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          link?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      placement_events: {
        Row: {
          actor_id: string | null
          cause: Database["public"]["Enums"]["placement_cause"]
          created_at: string
          id: string
          new_batch: string | null
          new_section: string | null
          old_batch: string | null
          old_section: string | null
          reason: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          cause: Database["public"]["Enums"]["placement_cause"]
          created_at?: string
          id?: string
          new_batch?: string | null
          new_section?: string | null
          old_batch?: string | null
          old_section?: string | null
          reason?: string | null
          user_id?: string | null
        }
        Update: {
          actor_id?: string | null
          cause?: Database["public"]["Enums"]["placement_cause"]
          created_at?: string
          id?: string
          new_batch?: string | null
          new_section?: string | null
          old_batch?: string | null
          old_section?: string | null
          reason?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "placement_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "placement_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_private: {
        Row: {
          created_at: string
          institutional_email: string | null
          personal_email: string | null
          phone: string | null
          student_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          institutional_email?: string | null
          personal_email?: string | null
          phone?: string | null
          student_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          institutional_email?: string | null
          personal_email?: string | null
          phone?: string | null
          student_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_private_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          affiliation: Database["public"]["Enums"]["affiliation"] | null
          avatar_path: string | null
          batch: string | null
          bio: string | null
          company: string | null
          created_at: string
          department: string | null
          embedding: string | null
          embedding_stale: boolean
          full_name: string
          github_url: string | null
          graduation_year: number | null
          headline: string | null
          id: string
          industry: string | null
          job_title: string | null
          linkedin_url: string | null
          location: string | null
          onboarded_at: string | null
          portfolio_url: string | null
          reputation_score: number
          role: Database["public"]["Enums"]["user_role"]
          search_text: string
          search_vector: unknown
          skills: string[]
          updated_at: string
          verification_status: Database["public"]["Enums"]["verification_status"]
          visibility: Database["public"]["Enums"]["profile_visibility"]
        }
        ComputedFields: never
        Insert: {
          affiliation?: Database["public"]["Enums"]["affiliation"] | null
          avatar_path?: string | null
          batch?: string | null
          bio?: string | null
          company?: string | null
          created_at?: string
          department?: string | null
          embedding?: string | null
          embedding_stale?: boolean
          full_name?: string
          github_url?: string | null
          graduation_year?: number | null
          headline?: string | null
          id: string
          industry?: string | null
          job_title?: string | null
          linkedin_url?: string | null
          location?: string | null
          onboarded_at?: string | null
          portfolio_url?: string | null
          reputation_score?: number
          role?: Database["public"]["Enums"]["user_role"]
          search_text?: string
          search_vector: unknown
          skills?: string[]
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          visibility?: Database["public"]["Enums"]["profile_visibility"]
        }
        Update: {
          affiliation?: Database["public"]["Enums"]["affiliation"] | null
          avatar_path?: string | null
          batch?: string | null
          bio?: string | null
          company?: string | null
          created_at?: string
          department?: string | null
          embedding?: string | null
          embedding_stale?: boolean
          full_name?: string
          github_url?: string | null
          graduation_year?: number | null
          headline?: string | null
          id?: string
          industry?: string | null
          job_title?: string | null
          linkedin_url?: string | null
          location?: string | null
          onboarded_at?: string | null
          portfolio_url?: string | null
          reputation_score?: number
          role?: Database["public"]["Enums"]["user_role"]
          search_text?: string
          search_vector?: unknown
          skills?: string[]
          updated_at?: string
          verification_status?: Database["public"]["Enums"]["verification_status"]
          visibility?: Database["public"]["Enums"]["profile_visibility"]
        }
        Relationships: []
      }
      reports: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          closing_note: string | null
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["report_kind"]
          note: string | null
          reason: Database["public"]["Enums"]["report_reason"]
          reported_id: string
          reporter_id: string | null
          snapshot: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          closing_note?: string | null
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["report_kind"]
          note?: string | null
          reason: Database["public"]["Enums"]["report_reason"]
          reported_id: string
          reporter_id?: string | null
          snapshot: string
          target_id: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          closing_note?: string | null
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["report_kind"]
          note?: string | null
          reason?: Database["public"]["Enums"]["report_reason"]
          reported_id?: string
          reporter_id?: string | null
          snapshot?: string
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reported_id_fkey"
            columns: ["reported_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      session_feedback: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          rating: number
          reviewee_id: string
          reviewer_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          reviewee_id?: string
          reviewer_id?: string
          session_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          reviewee_id?: string
          reviewer_id?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_feedback_reviewee_id_fkey"
            columns: ["reviewee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_feedback_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "session_feedback_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          asked_at: string | null
          closed_by: string | null
          created_at: string
          duration_minutes: number
          id: string
          meeting_url: string
          mentee_id: string
          mentor_id: string
          outcome_at: string | null
          reminded_day_at: string | null
          reminded_soon_at: string | null
          request_id: string
          starts_at: string
          status: Database["public"]["Enums"]["session_status"]
        }
        ComputedFields: never
        Insert: {
          asked_at?: string | null
          closed_by?: string | null
          created_at?: string
          duration_minutes: number
          id?: string
          meeting_url: string
          mentee_id: string
          mentor_id: string
          outcome_at?: string | null
          reminded_day_at?: string | null
          reminded_soon_at?: string | null
          request_id: string
          starts_at: string
          status?: Database["public"]["Enums"]["session_status"]
        }
        Update: {
          asked_at?: string | null
          closed_by?: string | null
          created_at?: string
          duration_minutes?: number
          id?: string
          meeting_url?: string
          mentee_id?: string
          mentor_id?: string
          outcome_at?: string | null
          reminded_day_at?: string | null
          reminded_soon_at?: string | null
          request_id?: string
          starts_at?: string
          status?: Database["public"]["Enums"]["session_status"]
        }
        Relationships: [
          {
            foreignKeyName: "sessions_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_mentee_id_fkey"
            columns: ["mentee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sessions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "mentorship_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      student_directory: {
        Row: {
          batch: string
          department: string
          full_name: string
          section_gender: string
          section_letter: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch: string
          department?: string
          full_name: string
          section_gender: string
          section_letter: string
          student_id: string
          updated_at?: string
        }
        Update: {
          batch?: string
          department?: string
          full_name?: string
          section_gender?: string
          section_letter?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      suspensions: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          earlier_status: Database["public"]["Enums"]["verification_status"]
          id: number
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          earlier_status: Database["public"]["Enums"]["verification_status"]
          id?: never
          reason: string
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          earlier_status?: Database["public"]["Enums"]["verification_status"]
          id?: never
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "suspensions_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suspensions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_documents: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["document_kind"]
          purged_at: string | null
          request_id: string
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["document_kind"]
          purged_at?: string | null
          request_id: string
          storage_path: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["document_kind"]
          purged_at?: string | null
          request_id?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_documents_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "verification_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_documents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_events: {
        Row: {
          actor_id: string | null
          created_at: string
          evidence_ref: string | null
          from_status: Database["public"]["Enums"]["verification_status"]
          id: string
          notes: string | null
          to_status: Database["public"]["Enums"]["verification_status"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          evidence_ref?: string | null
          from_status: Database["public"]["Enums"]["verification_status"]
          id?: string
          notes?: string | null
          to_status: Database["public"]["Enums"]["verification_status"]
          user_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          evidence_ref?: string | null
          from_status?: Database["public"]["Enums"]["verification_status"]
          id?: string
          notes?: string | null
          to_status?: Database["public"]["Enums"]["verification_status"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verification_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_requests: {
        Row: {
          claimed_affiliation: Database["public"]["Enums"]["affiliation"]
          claimed_batch: string | null
          claimed_department: string | null
          claimed_graduation_year: number | null
          claimed_section_gender: string | null
          claimed_section_letter: string | null
          claimed_student_id: string | null
          created_at: string
          decided_at: string | null
          id: string
          method: Database["public"]["Enums"]["verification_method"]
          review_notes: string | null
          reviewer_id: string | null
          status: Database["public"]["Enums"]["verification_request_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_affiliation: Database["public"]["Enums"]["affiliation"]
          claimed_batch?: string | null
          claimed_department?: string | null
          claimed_graduation_year?: number | null
          claimed_section_gender?: string | null
          claimed_section_letter?: string | null
          claimed_student_id?: string | null
          created_at?: string
          decided_at?: string | null
          id?: string
          method: Database["public"]["Enums"]["verification_method"]
          review_notes?: string | null
          reviewer_id?: string | null
          status?: Database["public"]["Enums"]["verification_request_status"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          claimed_affiliation?: Database["public"]["Enums"]["affiliation"]
          claimed_batch?: string | null
          claimed_department?: string | null
          claimed_graduation_year?: number | null
          claimed_section_gender?: string | null
          claimed_section_letter?: string | null
          claimed_student_id?: string | null
          created_at?: string
          decided_at?: string | null
          id?: string
          method?: Database["public"]["Enums"]["verification_method"]
          review_notes?: string | null
          reviewer_id?: string | null
          status?: Database["public"]["Enums"]["verification_request_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verification_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_directory_placement: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      cancel_event: {
        Args: { p_event: string; p_note?: string }
        Returns: undefined
      }
      check_purge_secret: { Args: { p_secret: string }; Returns: undefined }
      claim_emails: {
        Args: { p_limit?: number; p_secret: string }
        Returns: {
          email: string
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          link: string
        }[]
      }
      close_report: {
        Args: { p_note: string; p_report: string }
        Returns: undefined
      }
      correct_batch: {
        Args: { p_batch: string; p_reason: string; p_user_id: string }
        Returns: undefined
      }
      create_event: {
        Args: {
          p_audience: Database["public"]["Enums"]["audience_kind"]
          p_description: string
          p_ends_at: string
          p_link?: string
          p_place?: string
          p_seats?: number
          p_speaker?: string
          p_starts_at: string
          p_title: string
          p_topic?: string
          p_type: Database["public"]["Enums"]["event_type"]
        }
        Returns: string
      }
      cv_purge_candidates: {
        Args: { p_limit?: number }
        Returns: {
          path: string
          reason: string
        }[]
      }
      decide_event: {
        Args: { p_approve: boolean; p_event: string; p_note?: string }
        Returns: undefined
      }
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: string }
      directory_differences: {
        Args: Record<PropertyKey, never>
        Returns: {
          confirmed: boolean
          directory_batch: string
          directory_name: string
          directory_section: string
          member_batch: string
          member_name: string
          member_section: string
          student_id: string
          user_id: string
        }[]
      }
      directory_filter_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          field: string
          value: string
        }[]
      }
      event_people: {
        Args: { p_event: string }
        Returns: {
          full_name: string
          open_profile: boolean
          state: Database["public"]["Enums"]["attendance_state"]
          user_id: string
        }[]
      }
      evidence_purge_candidates: {
        Args: { p_limit?: number; p_retention_days?: number }
        Returns: {
          document_id: string
          path: string
          reason: string
        }[]
      }
      import_student_directory: { Args: { p_rows: Json }; Returns: Json }
      join_event: {
        Args: { p_event: string }
        Returns: Database["public"]["Enums"]["attendance_state"]
      }
      leave_event: { Args: { p_event: string }; Returns: undefined }
      mark_emailed: {
        Args: { p_ids: string[]; p_secret: string }
        Returns: undefined
      }
      mark_evidence_purged: {
        Args: { p_document_ids: string[] }
        Returns: number
      }
      my_groups: {
        Args: Record<PropertyKey, never>
        Returns: {
          batch: string
          department: string
          section_gender: string
          section_letter: string
          section_waiting: boolean
        }[]
      }
      my_place_in_line: { Args: { p_event: string }; Returns: number }
      my_suspension: {
        Args: Record<PropertyKey, never>
        Returns: {
          reason: string
          since: string
        }[]
      }
      purge_finished: { Args: { p_secret: string }; Returns: undefined }
      purge_is_late: { Args: Record<PropertyKey, never>; Returns: boolean }
      restore_member: {
        Args: { p_note: string; p_user: string }
        Returns: undefined
      }
      search_members: {
        Args: {
          p_filters?: Json
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_who?: Database["public"]["Enums"]["affiliation"]
        }
        Returns: {
          affiliation: Database["public"]["Enums"]["affiliation"]
          batch: string
          company: string
          department: string
          full_name: string
          graduation_year: number
          headline: string
          id: string
          job_title: string
          location: string
          rank: number
          skills: string[]
          total: number
        }[]
      }
      search_members_hybrid: {
        Args: {
          p_embedding: string
          p_filters?: Json
          p_limit?: number
          p_min_centred?: number
          p_min_similarity?: number
          p_offset?: number
          p_query: string
          p_who?: Database["public"]["Enums"]["affiliation"]
        }
        Returns: {
          affiliation: Database["public"]["Enums"]["affiliation"]
          batch: string
          company: string
          department: string
          full_name: string
          graduation_year: number
          headline: string
          id: string
          job_title: string
          location: string
          match_kind: string
          rank: number
          skills: string[]
          total: number
        }[]
      }
      send_report: {
        Args: {
          p_kind: Database["public"]["Enums"]["report_kind"]
          p_note?: string
          p_reason: Database["public"]["Enums"]["report_reason"]
          p_target: string
        }
        Returns: undefined
      }
      suspend_member: {
        Args: { p_reason: string; p_user: string }
        Returns: undefined
      }
      take_down_job: {
        Args: { p_job: string; p_reason: string }
        Returns: undefined
      }
      try_my_password: { Args: { p_password: string }; Returns: undefined }
      update_event: {
        Args: {
          p_ends_at: string
          p_event: string
          p_link?: string
          p_place?: string
          p_seats?: number
          p_starts_at: string
        }
        Returns: undefined
      }
    }
    Enums: {
      affiliation: "student" | "alumni"
      application_status: "submitted" | "shortlisted" | "rejected" | "withdrawn"
      attendance_state: "going" | "waiting"
      audience_kind: "community" | "batch" | "section"
      document_kind: "student_id_card" | "certificate" | "transcript" | "other"
      event_status:
        | "waiting"
        | "approved"
        | "rejected"
        | "expired"
        | "cancelled"
      event_type: "gathering" | "workshop" | "other"
      job_status: "active" | "closed"
      job_type: "full_time" | "part_time" | "internship" | "contract"
      notification_kind:
        | "request_received"
        | "request_accepted"
        | "request_declined"
        | "request_cancelled"
        | "request_expired"
        | "application_received"
        | "application_shortlisted"
        | "application_rejected"
        | "application_withdrawn"
        | "event_approved"
        | "event_rejected"
        | "event_expired"
        | "event_changed"
        | "event_cancelled"
        | "event_place_free"
        | "event_reminder"
        | "event_new"
        | "verification_approved"
        | "verification_rejected"
        | "verification_waiting"
        | "event_waiting"
        | "session_reminder"
        | "session_soon"
        | "session_ended"
        | "account_suspended"
        | "account_restored"
        | "report_waiting"
        | "report_closed"
        | "job_closed"
      placement_cause:
        | "approval"
        | "directory_import"
        | "admin_applied"
        | "batch_corrected"
      profile_visibility: "public" | "iiuc_community" | "private"
      report_kind: "member" | "job" | "event"
      report_reason:
        | "harassment"
        | "false_identity"
        | "spam"
        | "offensive"
        | "other"
      request_status:
        | "pending"
        | "accepted"
        | "declined"
        | "expired"
        | "cancelled"
      session_status: "scheduled" | "completed" | "cancelled" | "no_show"
      slot_status: "open" | "held" | "booked" | "cancelled"
      user_role: "member" | "admin"
      verification_method: "institutional_email" | "document"
      verification_request_status:
        | "pending"
        | "approved"
        | "rejected"
        | "cancelled"
      verification_status:
        | "unverified"
        | "email_verified"
        | "affiliation_pending"
        | "verified_student"
        | "verified_alumni"
        | "trusted_member"
        | "suspended"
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
      affiliation: ["student", "alumni"],
      application_status: ["submitted", "shortlisted", "rejected", "withdrawn"],
      attendance_state: ["going", "waiting"],
      audience_kind: ["community", "batch", "section"],
      document_kind: ["student_id_card", "certificate", "transcript", "other"],
      event_status: ["waiting", "approved", "rejected", "expired", "cancelled"],
      event_type: ["gathering", "workshop", "other"],
      job_status: ["active", "closed"],
      job_type: ["full_time", "part_time", "internship", "contract"],
      notification_kind: [
        "request_received",
        "request_accepted",
        "request_declined",
        "request_cancelled",
        "request_expired",
        "application_received",
        "application_shortlisted",
        "application_rejected",
        "application_withdrawn",
        "event_approved",
        "event_rejected",
        "event_expired",
        "event_changed",
        "event_cancelled",
        "event_place_free",
        "event_reminder",
        "event_new",
        "verification_approved",
        "verification_rejected",
        "verification_waiting",
        "event_waiting",
        "session_reminder",
        "session_soon",
        "session_ended",
        "account_suspended",
        "account_restored",
        "report_waiting",
        "report_closed",
        "job_closed",
      ],
      placement_cause: [
        "approval",
        "directory_import",
        "admin_applied",
        "batch_corrected",
      ],
      profile_visibility: ["public", "iiuc_community", "private"],
      report_kind: ["member", "job", "event"],
      report_reason: [
        "harassment",
        "false_identity",
        "spam",
        "offensive",
        "other",
      ],
      request_status: [
        "pending",
        "accepted",
        "declined",
        "expired",
        "cancelled",
      ],
      session_status: ["scheduled", "completed", "cancelled", "no_show"],
      slot_status: ["open", "held", "booked", "cancelled"],
      user_role: ["member", "admin"],
      verification_method: ["institutional_email", "document"],
      verification_request_status: [
        "pending",
        "approved",
        "rejected",
        "cancelled",
      ],
      verification_status: [
        "unverified",
        "email_verified",
        "affiliation_pending",
        "verified_student",
        "verified_alumni",
        "trusted_member",
        "suspended",
      ],
    },
  },
} as const

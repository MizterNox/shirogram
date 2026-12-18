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
      academy_events: {
        Row: {
          category: string
          created_at: string
          created_by: string
          description: string
          group_id: string | null
          id: string
          is_cancelled: boolean
          location: string
          starts_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by: string
          description?: string
          group_id?: string | null
          id?: string
          is_cancelled?: boolean
          location?: string
          starts_at: string
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          description?: string
          group_id?: string | null
          id?: string
          is_cancelled?: boolean
          location?: string
          starts_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "academy_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      academy_groups: {
        Row: {
          created_at: string
          created_by: string
          description: string
          hashtag: string
          id: string
          kind: string
          leader_profile_id: string | null
          meeting_info: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string
          hashtag?: string
          id?: string
          kind: string
          leader_profile_id?: string | null
          meeting_info?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string
          hashtag?: string
          id?: string
          kind?: string
          leader_profile_id?: string | null
          meeting_info?: string
          name?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "academy_groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academy_groups_leader_profile_id_fkey"
            columns: ["leader_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_reads: {
        Row: {
          last_read_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          last_read_at?: string
          profile_id: string
        }
        Update: {
          last_read_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_reads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      character_links: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          relation_type: string
          requester_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          relation_type: string
          requester_id: string
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          relation_type?: string
          requester_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_links_addressee_id_fkey"
            columns: ["addressee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_links_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      close_friends: {
        Row: {
          created_at: string
          friend_id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          friend_id: string
          owner_id: string
        }
        Update: {
          created_at?: string
          friend_id?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "close_friends_friend_id_fkey"
            columns: ["friend_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "close_friends_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          profile_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_likes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contest_entries: {
        Row: {
          caption: string
          contest_id: string
          created_at: string
          id: string
          image_url: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          caption?: string
          contest_id: string
          created_at?: string
          id?: string
          image_url: string
          profile_id: string
        }
        Update: {
          caption?: string
          contest_id?: string
          created_at?: string
          id?: string
          image_url?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contest_entries_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "photo_contests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contest_entries_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contest_votes: {
        Row: {
          contest_id: string
          created_at: string
          entry_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          contest_id: string
          created_at?: string
          entry_id: string
          profile_id: string
        }
        Update: {
          contest_id?: string
          created_at?: string
          entry_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contest_votes_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "photo_contests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contest_votes_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "contest_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contest_votes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          a_last_read_at: string
          b_last_read_at: string
          created_at: string
          id: string
          last_message_at: string
          last_message_preview: string
          last_sender_id: string | null
          participant_a: string
          participant_b: string
        }
        ComputedFields: never
        Insert: {
          a_last_read_at?: string
          b_last_read_at?: string
          created_at?: string
          id?: string
          last_message_at?: string
          last_message_preview?: string
          last_sender_id?: string | null
          participant_a: string
          participant_b: string
        }
        Update: {
          a_last_read_at?: string
          b_last_read_at?: string
          created_at?: string
          id?: string
          last_message_at?: string
          last_message_preview?: string
          last_sender_id?: string | null
          participant_a?: string
          participant_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_last_sender_id_fkey"
            columns: ["last_sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_participant_a_fkey"
            columns: ["participant_a"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_participant_b_fkey"
            columns: ["participant_b"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      direct_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          image_url: string | null
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "direct_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "direct_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      event_rsvps: {
        Row: {
          created_at: string
          event_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "academy_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_rsvps_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      highlight_items: {
        Row: {
          bg_style: string
          caption: string
          created_at: string
          highlight_id: string
          id: string
          image_url: string | null
          kind: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          bg_style?: string
          caption?: string
          created_at?: string
          highlight_id: string
          id?: string
          image_url?: string | null
          kind: string
          profile_id: string
        }
        Update: {
          bg_style?: string
          caption?: string
          created_at?: string
          highlight_id?: string
          id?: string
          image_url?: string | null
          kind?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "highlight_items_highlight_id_fkey"
            columns: ["highlight_id"]
            isOneToOne: false
            referencedRelation: "story_highlights"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "highlight_items_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mentions: {
        Row: {
          actor_profile_id: string | null
          comment_id: string | null
          created_at: string
          id: string
          mentioned_profile_id: string
          post_id: string
          source_kind: string
        }
        ComputedFields: never
        Insert: {
          actor_profile_id?: string | null
          comment_id?: string | null
          created_at?: string
          id?: string
          mentioned_profile_id: string
          post_id: string
          source_kind: string
        }
        Update: {
          actor_profile_id?: string | null
          comment_id?: string | null
          created_at?: string
          id?: string
          mentioned_profile_id?: string
          post_id?: string
          source_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentions_actor_profile_id_fkey"
            columns: ["actor_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentions_mentioned_profile_id_fkey"
            columns: ["mentioned_profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mentions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_log: {
        Row: {
          action: string
          created_at: string
          details: NonNullable<Json>
          id: string
          staff_id: string
          target_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          staff_id: string
          target_id: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          staff_id?: string
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_log_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      news_articles: {
        Row: {
          author_id: string
          body: string
          cover_image_url: string | null
          created_at: string
          id: string
          is_archived: boolean
          is_featured: boolean
          section: string
          summary: string
          title: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          cover_image_url?: string | null
          created_at?: string
          id?: string
          is_archived?: boolean
          is_featured?: boolean
          section: string
          summary?: string
          title: string
        }
        Update: {
          author_id?: string
          body?: string
          cover_image_url?: string | null
          created_at?: string
          id?: string
          is_archived?: boolean
          is_featured?: boolean
          section?: string
          summary?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_articles_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      news_comments: {
        Row: {
          article_id: string
          content: string
          created_at: string
          id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          content: string
          created_at?: string
          id?: string
          profile_id: string
        }
        Update: {
          article_id?: string
          content?: string
          created_at?: string
          id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_comments_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_comments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      news_reactions: {
        Row: {
          article_id: string
          created_at: string
          kind: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          kind: string
          profile_id: string
        }
        Update: {
          article_id?: string
          created_at?: string
          kind?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_reactions_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "news_reactions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_contests: {
        Row: {
          created_at: string
          created_by: string
          cycle: string
          id: string
          status: string
          theme: string
          title: string
          winner_entry_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          cycle: string
          id?: string
          status?: string
          theme: string
          title: string
          winner_entry_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string
          cycle?: string
          id?: string
          status?: string
          theme?: string
          title?: string
          winner_entry_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "photo_contests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_bookmarks: {
        Row: {
          created_at: string
          post_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_bookmarks_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_bookmarks_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          parent_id: string | null
          post_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id: string
          profile_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          post_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          profile_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_likes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_media: {
        Row: {
          created_at: string
          id: string
          image_url: string
          position: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          position: number
          post_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          position?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          caption: string
          category: string
          created_at: string
          hashtags: string[]
          id: string
          image_url: string
          is_anonymous: boolean
          location: string
          pinned_at: string | null
          profile_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          caption?: string
          category: string
          created_at?: string
          hashtags?: string[]
          id?: string
          image_url: string
          is_anonymous?: boolean
          location?: string
          pinned_at?: string | null
          profile_id?: string | null
          updated_at?: string | null
        }
        Update: {
          caption?: string
          category?: string
          created_at?: string
          hashtags?: string[]
          id?: string
          image_url?: string
          is_anonymous?: boolean
          location?: string
          pinned_at?: string | null
          profile_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_badges: {
        Row: {
          awarded_by: string | null
          code: string
          created_at: string
          icon: string
          id: string
          label: string
          note: string
          profile_id: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          awarded_by?: string | null
          code: string
          created_at?: string
          icon?: string
          id?: string
          label: string
          note?: string
          profile_id: string
          revoked_at?: string | null
        }
        Update: {
          awarded_by?: string | null
          code?: string
          created_at?: string
          icon?: string
          id?: string
          label?: string
          note?: string
          profile_id?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_badges_awarded_by_fkey"
            columns: ["awarded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_badges_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          accepted_ic_rules: boolean
          avatar_url: string | null
          banner_url: string | null
          bio: string
          campus_status: string
          character_age: number | null
          club: string
          created_at: string
          full_name: string
          gang: string | null
          grade_course: string
          id: string
          is_featured: boolean
          is_news_editor: boolean
          is_verified: boolean
          role: string
          rules_accepted_at: string | null
          rules_version: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          accepted_ic_rules?: boolean
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string
          campus_status?: string
          character_age?: number | null
          club?: string
          created_at?: string
          full_name?: string
          gang?: string | null
          grade_course?: string
          id?: string
          is_featured?: boolean
          is_news_editor?: boolean
          is_verified?: boolean
          role?: string
          rules_accepted_at?: string | null
          rules_version?: string | null
          username: string
        }
        Update: {
          accepted_ic_rules?: boolean
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string
          campus_status?: string
          character_age?: number | null
          club?: string
          created_at?: string
          full_name?: string
          gang?: string | null
          grade_course?: string
          id?: string
          is_featured?: boolean
          is_news_editor?: boolean
          is_verified?: boolean
          role?: string
          rules_accepted_at?: string | null
          rules_version?: string | null
          username?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          id: string
          post_id: string
          reason: string
          reporter_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          reason: string
          reporter_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          reason?: string
          reporter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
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
      sanctions: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          profile_id: string
          reason: string
          revoked_at: string | null
          revoked_by: string | null
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          kind: string
          profile_id: string
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
          staff_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          profile_id?: string
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanctions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sanctions_revoked_by_fkey"
            columns: ["revoked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sanctions_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      shiro_notes: {
        Row: {
          content: string
          created_at: string
          expires_at: string
          mood: string
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          expires_at?: string
          mood?: string
          profile_id: string
        }
        Update: {
          content?: string
          created_at?: string
          expires_at?: string
          mood?: string
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shiro_notes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stories: {
        Row: {
          audience: string
          bg_style: string
          caption: string
          created_at: string
          expires_at: string
          id: string
          image_url: string | null
          kind: string
          poll_options: string[] | null
          poll_question: string | null
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          bg_style?: string
          caption?: string
          created_at?: string
          expires_at?: string
          id?: string
          image_url?: string | null
          kind: string
          poll_options?: string[] | null
          poll_question?: string | null
          profile_id: string
        }
        Update: {
          audience?: string
          bg_style?: string
          caption?: string
          created_at?: string
          expires_at?: string
          id?: string
          image_url?: string | null
          kind?: string
          poll_options?: string[] | null
          poll_question?: string | null
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stories_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_highlights: {
        Row: {
          created_at: string
          icon: string
          id: string
          profile_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          profile_id: string
          title: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          profile_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_highlights_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_poll_votes: {
        Row: {
          created_at: string
          option_index: number
          profile_id: string
          story_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          option_index: number
          profile_id: string
          story_id: string
        }
        Update: {
          created_at?: string
          option_index?: number
          profile_id?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_poll_votes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_poll_votes_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_views: {
        Row: {
          profile_id: string
          story_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          profile_id: string
          story_id: string
          viewed_at?: string
        }
        Update: {
          profile_id?: string
          story_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_views_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_views_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      yearbook_entries: {
        Row: {
          created_at: string
          cycle: string
          id: string
          image_url: string
          is_archived: boolean
          profile_id: string
          quote: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle: string
          id?: string
          image_url: string
          is_archived?: boolean
          profile_id: string
          quote?: string
          title: string
        }
        Update: {
          created_at?: string
          cycle?: string
          id?: string
          image_url?: string
          is_archived?: boolean
          profile_id?: string
          quote?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "yearbook_entries_profile_id_fkey"
            columns: ["profile_id"]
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
      add_yearbook_entry: {
        Args: {
          p_cycle: string
          p_media: string
          p_quote?: string
          p_title: string
        }
        Returns: string
      }
      apply_sanction: {
        Args: {
          p_hours?: number
          p_kind: string
          p_profile: string
          p_reason: string
        }
        Returns: string
      }
      archive_news: { Args: { p_article: string }; Returns: undefined }
      archive_yearbook_entry: { Args: { p_entry: string }; Returns: undefined }
      award_badge: {
        Args: {
          p_code: string
          p_icon?: string
          p_label: string
          p_note?: string
          p_profile: string
        }
        Returns: string
      }
      cancel_academy_event: { Args: { p_event: string }; Returns: undefined }
      clear_banner: { Args: Record<PropertyKey, never>; Returns: undefined }
      close_photo_contest: { Args: { p_contest: string }; Returns: string }
      complete_onboarding: {
        Args: {
          p_accept: boolean
          p_age: number
          p_course: string
          p_name: string
          p_rules_version?: string
          p_username: string
        }
        Returns: undefined
      }
      count_incidents: { Args: Record<PropertyKey, never>; Returns: number }
      create_academy_event: {
        Args: {
          p_category?: string
          p_description?: string
          p_group_id?: string
          p_location?: string
          p_starts_at?: string
          p_title: string
        }
        Returns: string
      }
      create_carousel_post: {
        Args: {
          p_anonymous: boolean
          p_caption: string
          p_category: string
          p_location: string
          p_media_ids: string[]
        }
        Returns: string
      }
      create_photo_contest: {
        Args: { p_cycle: string; p_theme: string; p_title: string }
        Returns: string
      }
      create_post: {
        Args: {
          p_anonymous: boolean
          p_caption: string
          p_category: string
          p_location: string
          p_media: string
        }
        Returns: string
      }
      create_story: {
        Args: {
          p_audience?: string
          p_bg?: string
          p_caption?: string
          p_kind: string
          p_media?: string
          p_options?: string[]
          p_question?: string
        }
        Returns: string
      }
      delete_academy_group: { Args: { p_id: string }; Returns: undefined }
      delete_highlight: { Args: { p_highlight: string }; Returns: undefined }
      delete_own_direct_message: {
        Args: { p_message: string }
        Returns: undefined
      }
      delete_own_post: { Args: { p_post: string }; Returns: undefined }
      delete_story: { Args: { p_story: string }; Returns: undefined }
      edit_own_post: {
        Args: { p_caption: string; p_location?: string; p_post: string }
        Returns: undefined
      }
      get_following_post_ids: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          post_id: string
        }[]
      }
      get_my_insights: { Args: Record<PropertyKey, never>; Returns: Json }
      get_popular_post_ids: {
        Args: {
          p_category?: string
          p_hashtag?: string
          p_limit?: number
          p_offset?: number
        }
        Returns: {
          comments_count: number
          likes_count: number
          post_id: string
          score: number
        }[]
      }
      get_tagged_post_ids: {
        Args: { p_limit?: number; p_offset?: number; p_profile: string }
        Returns: {
          post_id: string
        }[]
      }
      get_unread_counts: { Args: Record<PropertyKey, never>; Returns: Json }
      incident_mail_authorize: { Args: { p_token: string }; Returns: boolean }
      incident_mail_claim: { Args: Record<PropertyKey, never>; Returns: Json }
      incident_mail_finish: {
        Args: {
          p_digest: string
          p_error?: string
          p_provider_id?: string
          p_retryable?: boolean
          p_status: string
        }
        Returns: undefined
      }
      is_close_friend_of: { Args: { p_owner: string }; Returns: boolean }
      is_muted: { Args: { p_profile?: string }; Returns: boolean }
      is_news_editor: { Args: { p_profile?: string }; Returns: boolean }
      is_ready: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_suspended: { Args: { p_profile?: string }; Returns: boolean }
      list_incidents: {
        Args: { p_search?: string; p_status?: string }
        Returns: Json
      }
      mark_activity_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mark_conversation_read: {
        Args: { p_conversation: string }
        Returns: undefined
      }
      media_cleanup_authorize: { Args: { p_token: string }; Returns: boolean }
      media_cleanup_done: { Args: { p_id: string }; Returns: undefined }
      media_cleanup_list: { Args: Record<PropertyKey, never>; Returns: Json }
      media_get: { Args: { p_id: string; p_profile: string }; Returns: Json }
      media_ready: {
        Args: { p_id: string; p_key: string; p_profile: string; p_url: string }
        Returns: undefined
      }
      media_reserve: {
        Args: { p_mime: string; p_profile: string; p_size: number }
        Returns: Json
      }
      moderate: {
        Args: { p_action: string; p_target: string; p_value?: boolean }
        Returns: undefined
      }
      my_profile_id: { Args: Record<PropertyKey, never>; Returns: string }
      open_conversation: { Args: { p_other: string }; Returns: string }
      publish_news: {
        Args: {
          p_body: string
          p_featured?: boolean
          p_media?: string
          p_section: string
          p_summary: string
          p_title: string
        }
        Returns: string
      }
      remove_character_link: { Args: { p_link: string }; Returns: undefined }
      report_incident: {
        Args: {
          p_code: string
          p_kind?: string
          p_operation: string
          p_route: string
          p_source?: string
        }
        Returns: string
      }
      request_character_link: {
        Args: { p_relation: string; p_target: string }
        Returns: string
      }
      respond_character_link: {
        Args: { p_accept: boolean; p_link: string }
        Returns: undefined
      }
      revoke_badge: { Args: { p_badge: string }; Returns: undefined }
      revoke_sanction: { Args: { p_sanction: string }; Returns: undefined }
      save_academy_group: {
        Args: {
          p_description?: string
          p_hashtag?: string
          p_id?: string
          p_kind?: string
          p_leader?: string
          p_meeting_info?: string
          p_name?: string
          p_slug?: string
        }
        Returns: string
      }
      save_story_to_highlight: {
        Args: { p_icon?: string; p_story: string; p_title: string }
        Returns: string
      }
      send_direct_message: {
        Args: { p_content?: string; p_conversation: string; p_media?: string }
        Returns: string
      }
      set_avatar: { Args: { p_media: string }; Returns: undefined }
      set_banner: { Args: { p_media: string }; Returns: undefined }
      set_news_editor: {
        Args: { p_profile: string; p_value: boolean }
        Returns: undefined
      }
      set_shiro_note: {
        Args: { p_content: string; p_mood?: string }
        Returns: undefined
      }
      staff_author: { Args: { p_post: string }; Returns: string }
      submit_contest_entry: {
        Args: { p_caption?: string; p_contest: string; p_media: string }
        Returns: string
      }
      toggle_pin_post: { Args: { p_post: string }; Returns: boolean }
      update_incident: {
        Args: { p_id: string; p_note?: string; p_status: string }
        Returns: undefined
      }
      vote_contest_entry: { Args: { p_entry: string }; Returns: undefined }
      vote_story_poll: {
        Args: { p_option: number; p_story: string }
        Returns: undefined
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


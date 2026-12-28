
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
            "affiliate_links": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"kind": string,"network": string | null,"offer_id": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"kind"?: string,"network"?: string | null,"offer_id": string,"url": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"kind"?: string,"network"?: string | null,"offer_id"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "affiliate_links_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"analytics_events": {
                  Row: {
                    "affiliate": boolean | null,"created_at": string,"device": string | null,"id": number,"kind": string,"offer_id": string | null,"path": string,"query": string | null,"referrer_host": string | null,"results": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "affiliate"?: boolean | null,"created_at"?: string,"device"?: string | null,"id"?: never,"kind": string,"offer_id"?: string | null,"path": string,"query"?: string | null,"referrer_host"?: string | null,"results"?: number | null
                  }
                  Update: {
                    "affiliate"?: boolean | null,"created_at"?: string,"device"?: string | null,"id"?: never,"kind"?: string,"offer_id"?: string | null,"path"?: string,"query"?: string | null,"referrer_host"?: string | null,"results"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "analytics_events_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"articles": {
                  Row: {
                    "body": string,"created_at": string,"description": string,"id": string,"published_at": string | null,"reviewed_on": string | null,"slug": string,"sort": number,"sources": NonNullable<Json>,"status": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"description"?: string,"id"?: string,"published_at"?: string | null,"reviewed_on"?: string | null,"slug": string,"sort"?: number,"sources"?: NonNullable<Json>,"status"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"description"?: string,"id"?: string,"published_at"?: string | null,"reviewed_on"?: string | null,"slug"?: string,"sort"?: number,"sources"?: NonNullable<Json>,"status"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor": string | null,"after": Json | null,"before": Json | null,"created_at": string,"entity": string,"entity_id": string | null,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity": string,"entity_id"?: string | null,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity"?: string,"entity_id"?: string | null,"id"?: never
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "active": boolean,"description": string,"id": string,"is_business": boolean,"name": string,"short_name": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"description"?: string,"id": string,"is_business"?: boolean,"name": string,"short_name": string,"sort"?: number
                  }
                  Update: {
                    "active"?: boolean,"description"?: string,"id"?: string,"is_business"?: boolean,"name"?: string,"short_name"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"experience_votes": {
                  Row: {
                    "created_at": string,"experience_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"experience_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"experience_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "experience_votes_experience_id_fkey"
      columns: ["experience_id"]
isOneToOne: false
      referencedRelation: "experiences"
      referencedColumns: ["id"]
    }
                  ]
                },"experiences": {
                  Row: {
                    "author_name": string,"body": string,"created_at": string,"days_to_payout": number | null,"deposit_source": string | null,"helpful_count": number,"id": string,"offer_id": string,"outcome": string,"status": Database["public"]['Enums']["moderation_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "author_name"?: string,"body": string,"created_at"?: string,"days_to_payout"?: number | null,"deposit_source"?: string | null,"helpful_count"?: number,"id"?: string,"offer_id": string,"outcome": string,"status"?: Database["public"]['Enums']["moderation_status"],"user_id"?: string
                  }
                  Update: {
                    "author_name"?: string,"body"?: string,"created_at"?: string,"days_to_payout"?: number | null,"deposit_source"?: string | null,"helpful_count"?: number,"id"?: string,"offer_id"?: string,"outcome"?: string,"status"?: Database["public"]['Enums']["moderation_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "experiences_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"institutions": {
                  Row: {
                    "active": boolean,"brand_color": string | null,"created_at": string,"description": string | null,"id": string,"kind": string,"logo_url": string | null,"name": string,"slug": string,"updated_at": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"brand_color"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"kind"?: string,"logo_url"?: string | null,"name": string,"slug": string,"updated_at"?: string,"website"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"brand_color"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"kind"?: string,"logo_url"?: string | null,"name"?: string,"slug"?: string,"updated_at"?: string,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"job_runs": {
                  Row: {
                    "error": string | null,"finished_at": string | null,"id": number,"job": string,"started_at": string,"stats": NonNullable<Json>,"status": string,"trigger": string
                  }
                  ComputedFields: never
                  Insert: {
                    "error"?: string | null,"finished_at"?: string | null,"id"?: never,"job": string,"started_at"?: string,"stats"?: NonNullable<Json>,"status"?: string,"trigger"?: string
                  }
                  Update: {
                    "error"?: string | null,"finished_at"?: string | null,"id"?: never,"job"?: string,"started_at"?: string,"stats"?: NonNullable<Json>,"status"?: string,"trigger"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notification_preferences": {
                  Row: {
                    "deadlines": boolean,"eligibility": boolean,"email_enabled": boolean,"expiring": boolean,"new_offers": boolean,"newsletter": boolean,"payouts": boolean,"push_enabled": boolean,"saved_filter_matches": boolean,"state_offers": boolean,"unsubscribe_token": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "deadlines"?: boolean,"eligibility"?: boolean,"email_enabled"?: boolean,"expiring"?: boolean,"new_offers"?: boolean,"newsletter"?: boolean,"payouts"?: boolean,"push_enabled"?: boolean,"saved_filter_matches"?: boolean,"state_offers"?: boolean,"unsubscribe_token"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "deadlines"?: boolean,"eligibility"?: boolean,"email_enabled"?: boolean,"expiring"?: boolean,"new_offers"?: boolean,"newsletter"?: boolean,"payouts"?: boolean,"push_enabled"?: boolean,"saved_filter_matches"?: boolean,"state_offers"?: boolean,"unsubscribe_token"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"dedupe_key": string,"email_attempts": number,"email_status": string,"emailed_at": string | null,"id": number,"kind": string,"path": string,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"dedupe_key": string,"email_attempts"?: number,"email_status"?: string,"emailed_at"?: string | null,"id"?: never,"kind": string,"path"?: string,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"dedupe_key"?: string,"email_attempts"?: number,"email_status"?: string,"emailed_at"?: string | null,"id"?: never,"kind"?: string,"path"?: string,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"offer_changes": {
                  Row: {
                    "actor": string | null,"created_at": string,"field": string,"id": number,"new_value": Json | null,"offer_id": string,"old_value": Json | null,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor"?: string | null,"created_at"?: string,"field": string,"id"?: never,"new_value"?: Json | null,"offer_id": string,"old_value"?: Json | null,"source"?: string
                  }
                  Update: {
                    "actor"?: string | null,"created_at"?: string,"field"?: string,"id"?: never,"new_value"?: Json | null,"offer_id"?: string,"old_value"?: Json | null,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "offer_changes_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"offer_reports": {
                  Row: {
                    "created_at": string,"field": string | null,"id": number,"message": string,"offer_id": string,"status": Database["public"]['Enums']["moderation_status"],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"field"?: string | null,"id"?: never,"message": string,"offer_id": string,"status"?: Database["public"]['Enums']["moderation_status"],"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"field"?: string | null,"id"?: never,"message"?: string,"offer_id"?: string,"status"?: Database["public"]['Enums']["moderation_status"],"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "offer_reports_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"offer_sources": {
                  Row: {
                    "active": boolean,"collector": string,"consecutive_failures": number,"content_hash": string | null,"created_at": string,"etag": string | null,"facts": Json | null,"id": string,"institution_id": string | null,"interval_hours": number,"kind": string,"label": string | null,"last_checked_at": string | null,"last_http_status": number | null,"last_modified": string | null,"last_outcome": string | null,"next_check_at": string,"offer_id": string | null,"seen": NonNullable<Json>,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"collector"?: string,"consecutive_failures"?: number,"content_hash"?: string | null,"created_at"?: string,"etag"?: string | null,"facts"?: Json | null,"id"?: string,"institution_id"?: string | null,"interval_hours"?: number,"kind"?: string,"label"?: string | null,"last_checked_at"?: string | null,"last_http_status"?: number | null,"last_modified"?: string | null,"last_outcome"?: string | null,"next_check_at"?: string,"offer_id"?: string | null,"seen"?: NonNullable<Json>,"url": string
                  }
                  Update: {
                    "active"?: boolean,"collector"?: string,"consecutive_failures"?: number,"content_hash"?: string | null,"created_at"?: string,"etag"?: string | null,"facts"?: Json | null,"id"?: string,"institution_id"?: string | null,"interval_hours"?: number,"kind"?: string,"label"?: string | null,"last_checked_at"?: string | null,"last_http_status"?: number | null,"last_modified"?: string | null,"last_outcome"?: string | null,"next_check_at"?: string,"offer_id"?: string | null,"seen"?: NonNullable<Json>,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "offer_sources_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offer_sources_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"offers": {
                  Row: {
                    "access": string,"annual_fee": number | null,"apy_note": string | null,"balance_hold_days": number | null,"bonus_amount": number | null,"bonus_cash_value": number | null,"bonus_is_up_to": boolean,"bonus_min": number | null,"bonus_type": Database["public"]['Enums']["bonus_type"],"category_id": string,"chex_note": string | null,"chexsystems": string,"created_at": string,"direct_deposit_amount": number | null,"direct_deposit_note": string | null,"direct_deposit_required": boolean | null,"discovery_url": string | null,"early_closure_fee": number | null,"early_closure_note": string | null,"eligibility_note": string | null,"evidence": NonNullable<Json>,"expires_on": string | null,"extra_categories": (string)[],"fee_waiver": string | null,"field_status": NonNullable<Json>,"geo_note": string | null,"household_note": string | null,"id": string,"inquiry": Database["public"]['Enums']["tri_inquiry"],"institution_id": string,"keep_open_days": number | null,"last_verified_at": string | null,"link_ok": boolean | null,"membership_note": string | null,"min_opening_deposit": number | null,"monthly_fee": number | null,"name": string,"nationwide": boolean | null,"needs_review": boolean,"new_customer_only": boolean | null,"official_url": string,"online_opening": boolean | null,"payout_days": number | null,"payout_note": string | null,"previous_bonus_note": string | null,"promo_apy": number | null,"promo_code": string | null,"published_at": string | null,"qualification_days": number | null,"repeat_months": number | null,"required_balance": number | null,"required_transactions": number | null,"slug": string,"spend_amount": number | null,"standard_apy": number | null,"starts_on": string | null,"states": (string)[],"status": Database["public"]['Enums']["offer_status"],"summary": string,"terms_url": string | null,"tiers": NonNullable<Json>,"transactions_note": string | null,"updated_at": string,"verification": Database["public"]['Enums']["verification_level"],"verification_note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "access"?: string,"annual_fee"?: number | null,"apy_note"?: string | null,"balance_hold_days"?: number | null,"bonus_amount"?: number | null,"bonus_cash_value"?: number | null,"bonus_is_up_to"?: boolean,"bonus_min"?: number | null,"bonus_type"?: Database["public"]['Enums']["bonus_type"],"category_id": string,"chex_note"?: string | null,"chexsystems"?: string,"created_at"?: string,"direct_deposit_amount"?: number | null,"direct_deposit_note"?: string | null,"direct_deposit_required"?: boolean | null,"discovery_url"?: string | null,"early_closure_fee"?: number | null,"early_closure_note"?: string | null,"eligibility_note"?: string | null,"evidence"?: NonNullable<Json>,"expires_on"?: string | null,"extra_categories"?: (string)[],"fee_waiver"?: string | null,"field_status"?: NonNullable<Json>,"geo_note"?: string | null,"household_note"?: string | null,"id"?: string,"inquiry"?: Database["public"]['Enums']["tri_inquiry"],"institution_id": string,"keep_open_days"?: number | null,"last_verified_at"?: string | null,"link_ok"?: boolean | null,"membership_note"?: string | null,"min_opening_deposit"?: number | null,"monthly_fee"?: number | null,"name": string,"nationwide"?: boolean | null,"needs_review"?: boolean,"new_customer_only"?: boolean | null,"official_url": string,"online_opening"?: boolean | null,"payout_days"?: number | null,"payout_note"?: string | null,"previous_bonus_note"?: string | null,"promo_apy"?: number | null,"promo_code"?: string | null,"published_at"?: string | null,"qualification_days"?: number | null,"repeat_months"?: number | null,"required_balance"?: number | null,"required_transactions"?: number | null,"slug": string,"spend_amount"?: number | null,"standard_apy"?: number | null,"starts_on"?: string | null,"states"?: (string)[],"status"?: Database["public"]['Enums']["offer_status"],"summary"?: string,"terms_url"?: string | null,"tiers"?: NonNullable<Json>,"transactions_note"?: string | null,"updated_at"?: string,"verification"?: Database["public"]['Enums']["verification_level"],"verification_note"?: string | null
                  }
                  Update: {
                    "access"?: string,"annual_fee"?: number | null,"apy_note"?: string | null,"balance_hold_days"?: number | null,"bonus_amount"?: number | null,"bonus_cash_value"?: number | null,"bonus_is_up_to"?: boolean,"bonus_min"?: number | null,"bonus_type"?: Database["public"]['Enums']["bonus_type"],"category_id"?: string,"chex_note"?: string | null,"chexsystems"?: string,"created_at"?: string,"direct_deposit_amount"?: number | null,"direct_deposit_note"?: string | null,"direct_deposit_required"?: boolean | null,"discovery_url"?: string | null,"early_closure_fee"?: number | null,"early_closure_note"?: string | null,"eligibility_note"?: string | null,"evidence"?: NonNullable<Json>,"expires_on"?: string | null,"extra_categories"?: (string)[],"fee_waiver"?: string | null,"field_status"?: NonNullable<Json>,"geo_note"?: string | null,"household_note"?: string | null,"id"?: string,"inquiry"?: Database["public"]['Enums']["tri_inquiry"],"institution_id"?: string,"keep_open_days"?: number | null,"last_verified_at"?: string | null,"link_ok"?: boolean | null,"membership_note"?: string | null,"min_opening_deposit"?: number | null,"monthly_fee"?: number | null,"name"?: string,"nationwide"?: boolean | null,"needs_review"?: boolean,"new_customer_only"?: boolean | null,"official_url"?: string,"online_opening"?: boolean | null,"payout_days"?: number | null,"payout_note"?: string | null,"previous_bonus_note"?: string | null,"promo_apy"?: number | null,"promo_code"?: string | null,"published_at"?: string | null,"qualification_days"?: number | null,"repeat_months"?: number | null,"required_balance"?: number | null,"required_transactions"?: number | null,"slug"?: string,"spend_amount"?: number | null,"standard_apy"?: number | null,"starts_on"?: string | null,"states"?: (string)[],"status"?: Database["public"]['Enums']["offer_status"],"summary"?: string,"terms_url"?: string | null,"tiers"?: NonNullable<Json>,"transactions_note"?: string | null,"updated_at"?: string,"verification"?: Database["public"]['Enums']["verification_level"],"verification_note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "offers_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "offers_institution_id_fkey"
      columns: ["institution_id"]
isOneToOne: false
      referencedRelation: "institutions"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"id": string,"plan": string,"role": Database["public"]['Enums']["user_role"],"state": string | null,"suspended": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"id": string,"plan"?: string,"role"?: Database["public"]['Enums']["user_role"],"state"?: string | null,"suspended"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"id"?: string,"plan"?: string,"role"?: Database["public"]['Enums']["user_role"],"state"?: string | null,"suspended"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"review_queue": {
                  Row: {
                    "created_at": string,"dedupe_key": string,"id": number,"kind": Database["public"]['Enums']["queue_kind"],"offer_id": string | null,"payload": NonNullable<Json>,"reviewed_at": string | null,"reviewed_by": string | null,"source_id": string | null,"status": Database["public"]['Enums']["moderation_status"],"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"dedupe_key": string,"id"?: never,"kind": Database["public"]['Enums']["queue_kind"],"offer_id"?: string | null,"payload"?: NonNullable<Json>,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_id"?: string | null,"status"?: Database["public"]['Enums']["moderation_status"],"title": string
                  }
                  Update: {
                    "created_at"?: string,"dedupe_key"?: string,"id"?: never,"kind"?: Database["public"]['Enums']["queue_kind"],"offer_id"?: string | null,"payload"?: NonNullable<Json>,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source_id"?: string | null,"status"?: Database["public"]['Enums']["moderation_status"],"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_queue_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_queue_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "offer_sources"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_filters": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"notify": boolean,"query": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"notify"?: boolean,"query": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"notify"?: boolean,"query"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"saved_offers": {
                  Row: {
                    "created_at": string,"offer_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"offer_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"offer_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_offers_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"sponsored_placements": {
                  Row: {
                    "active": boolean,"created_at": string,"ends_on": string,"id": string,"offer_id": string,"sponsor": string,"starts_on": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"ends_on": string,"id"?: string,"offer_id": string,"sponsor": string,"starts_on": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"ends_on"?: string,"id"?: string,"offer_id"?: string,"sponsor"?: string,"starts_on"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sponsored_placements_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"submissions": {
                  Row: {
                    "bonus_amount": number | null,"category_id": string | null,"created_at": string,"details": string | null,"expires_on": string | null,"id": number,"institution_name": string,"moderator_note": string | null,"offer_id": string | null,"offer_name": string,"status": Database["public"]['Enums']["moderation_status"],"url": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bonus_amount"?: number | null,"category_id"?: string | null,"created_at"?: string,"details"?: string | null,"expires_on"?: string | null,"id"?: never,"institution_name": string,"moderator_note"?: string | null,"offer_id"?: string | null,"offer_name": string,"status"?: Database["public"]['Enums']["moderation_status"],"url": string,"user_id"?: string | null
                  }
                  Update: {
                    "bonus_amount"?: number | null,"category_id"?: string | null,"created_at"?: string,"details"?: string | null,"expires_on"?: string | null,"id"?: never,"institution_name"?: string,"moderator_note"?: string | null,"offer_id"?: string | null,"offer_name"?: string,"status"?: Database["public"]['Enums']["moderation_status"],"url"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "submissions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "submissions_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"system_errors": {
                  Row: {
                    "context": NonNullable<Json>,"created_at": string,"id": number,"message": string,"resolved": boolean,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "context"?: NonNullable<Json>,"created_at"?: string,"id"?: never,"message": string,"resolved"?: boolean,"source": string
                  }
                  Update: {
                    "context"?: NonNullable<Json>,"created_at"?: string,"id"?: never,"message"?: string,"resolved"?: boolean,"source"?: string
                  }
                  Relationships: [
                    
                  ]
                },"tracked_entries": {
                  Row: {
                    "amount": number | null,"created_at": string,"id": string,"kind": Database["public"]['Enums']["entry_kind"],"note": string | null,"occurred_on": string,"tracked_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["entry_kind"],"note"?: string | null,"occurred_on"?: string,"tracked_id": string,"user_id"?: string
                  }
                  Update: {
                    "amount"?: number | null,"created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["entry_kind"],"note"?: string | null,"occurred_on"?: string,"tracked_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tracked_entries_tracked_id_fkey"
      columns: ["tracked_id"]
isOneToOne: false
      referencedRelation: "tracked_offers"
      referencedColumns: ["id"]
    }
                  ]
                },"tracked_offers": {
                  Row: {
                    "closed_on": string | null,"created_at": string,"deadline_on": string | null,"expected_bonus": number,"expected_payout_on": string | null,"id": string,"institution_name": string,"keep_open_until": string | null,"min_balance": number | null,"next_eligible_on": string | null,"notes": string | null,"offer_id": string | null,"opened_on": string | null,"status": Database["public"]['Enums']["tracker_status"],"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "closed_on"?: string | null,"created_at"?: string,"deadline_on"?: string | null,"expected_bonus"?: number,"expected_payout_on"?: string | null,"id"?: string,"institution_name": string,"keep_open_until"?: string | null,"min_balance"?: number | null,"next_eligible_on"?: string | null,"notes"?: string | null,"offer_id"?: string | null,"opened_on"?: string | null,"status"?: Database["public"]['Enums']["tracker_status"],"title": string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "closed_on"?: string | null,"created_at"?: string,"deadline_on"?: string | null,"expected_bonus"?: number,"expected_payout_on"?: string | null,"id"?: string,"institution_name"?: string,"keep_open_until"?: string | null,"min_balance"?: number | null,"next_eligible_on"?: string | null,"notes"?: string | null,"offer_id"?: string | null,"opened_on"?: string | null,"status"?: Database["public"]['Enums']["tracker_status"],"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tracked_offers_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    }
                  ]
                },"tracked_requirements": {
                  Row: {
                    "completed_on": string | null,"due_on": string | null,"id": string,"kind": string,"label": string,"sort": number,"target": number | null,"tracked_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_on"?: string | null,"due_on"?: string | null,"id"?: string,"kind"?: string,"label": string,"sort"?: number,"target"?: number | null,"tracked_id": string,"user_id"?: string
                  }
                  Update: {
                    "completed_on"?: string | null,"due_on"?: string | null,"id"?: string,"kind"?: string,"label"?: string,"sort"?: number,"target"?: number | null,"tracked_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tracked_requirements_tracked_id_fkey"
      columns: ["tracked_id"]
isOneToOne: false
      referencedRelation: "tracked_offers"
      referencedColumns: ["id"]
    }
                  ]
                },"verification_checks": {
                  Row: {
                    "checked_at": string,"findings": NonNullable<Json>,"http_status": number | null,"id": number,"offer_id": string | null,"outcome": string,"run_id": number | null,"source_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_at"?: string,"findings"?: NonNullable<Json>,"http_status"?: number | null,"id"?: never,"offer_id"?: string | null,"outcome": string,"run_id"?: number | null,"source_id": string
                  }
                  Update: {
                    "checked_at"?: string,"findings"?: NonNullable<Json>,"http_status"?: number | null,"id"?: never,"offer_id"?: string | null,"outcome"?: string,"run_id"?: number | null,"source_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "verification_checks_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "offers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verification_checks_run_id_fkey"
      columns: ["run_id"]
isOneToOne: false
      referencedRelation: "job_runs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "verification_checks_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "offer_sources"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_analytics":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"admin_list_users":
{ Args: { "p_limit"?: number,"p_search"?: string }; Returns: {
              "created_at": string,"display_name": string,"email": string,"id": string,"last_sign_in_at": string,"plan": string,"role": Database["public"]['Enums']["user_role"],"suspended": boolean,"tracked_count": number
            }[]
                           },
"admin_run_job":
{ Args: { "p_job": string }; Returns: undefined
                           },
"admin_set_user":
{ Args: { "p_plan"?: string,"p_role"?: Database["public"]['Enums']["user_role"],"p_suspended"?: boolean,"p_user": string }; Returns: undefined
                           },
"delete_my_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"report_offer":
{ Args: { "p_field"?: string,"p_message": string,"p_offer": string }; Returns: number
                           },
"submit_offer":
{ Args: { "p_amount"?: number,"p_category"?: string,"p_details"?: string,"p_expires"?: string,"p_institution": string,"p_name": string,"p_url": string }; Returns: number
                           },
"track_event":
{ Args: { "p_affiliate"?: boolean,"p_device"?: string,"p_kind": string,"p_offer"?: string,"p_path": string,"p_query"?: string,"p_referrer"?: string,"p_results"?: number }; Returns: undefined
                           },
"unsubscribe_email":
{ Args: { "p_token": string }; Returns: boolean
                           },
"verify_cron_secret":
{ Args: { "p_secret": string }; Returns: boolean
                           }
          }
          Enums: {
            "bonus_type": "cash"|"points"|"miles"|"stock"|"crypto"|"match"|"statement_credit"|"apy","entry_kind": "direct_deposit"|"transaction"|"balance"|"fee"|"bonus"|"note","moderation_status": "pending"|"approved"|"rejected","offer_status": "draft"|"active"|"expired"|"archived","queue_kind": "new_offer"|"changed"|"expired"|"broken_link"|"blocked"|"stale"|"duplicate","tracker_status": "interested"|"opened"|"in_progress"|"completed"|"awaiting_bonus"|"bonus_received"|"closed","tri_inquiry": "none"|"soft"|"hard"|"unknown","user_role": "user"|"moderator"|"admin","verification_level": "verified"|"partial"|"unverified"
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
            "bonus_type": ["cash", "points", "miles", "stock", "crypto", "match", "statement_credit", "apy"],"entry_kind": ["direct_deposit", "transaction", "balance", "fee", "bonus", "note"],"moderation_status": ["pending", "approved", "rejected"],"offer_status": ["draft", "active", "expired", "archived"],"queue_kind": ["new_offer", "changed", "expired", "broken_link", "blocked", "stale", "duplicate"],"tracker_status": ["interested", "opened", "in_progress", "completed", "awaiting_bonus", "bonus_received", "closed"],"tri_inquiry": ["none", "soft", "hard", "unknown"],"user_role": ["user", "moderator", "admin"],"verification_level": ["verified", "partial", "unverified"]
          }
        }
} as const

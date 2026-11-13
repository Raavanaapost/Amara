CREATE TYPE "public"."archive_tier" AS ENUM('free', 'heritage', 'family');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('pending_payment', 'paid', 'confirmed', 'completed', 'cancelled', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."cause_category" AS ENUM('natural_old_age', 'heart_disease', 'stroke', 'cancer', 'infection', 'respiratory', 'kidney_liver', 'diabetes', 'road_accident', 'other_accident', 'conflict', 'other', 'prefer_not_to_say');--> statement-breakpoint
CREATE TYPE "public"."cause_visibility" AS ENUM('private', 'family', 'public');--> statement-breakpoint
CREATE TYPE "public"."content_status" AS ENUM('draft', 'pending', 'published', 'hidden', 'removed');--> statement-breakpoint
CREATE TYPE "public"."date_precision" AS ENUM('day', 'month', 'year');--> statement-breakpoint
CREATE TYPE "public"."gender" AS ENUM('female', 'male', 'other', 'unspecified');--> statement-breakpoint
CREATE TYPE "public"."life_event_kind" AS ENUM('born', 'lived', 'studied', 'worked', 'married', 'migrated', 'died', 'rested', 'other');--> statement-breakpoint
CREATE TYPE "public"."media_kind" AS ENUM('photo', 'video', 'audio', 'document');--> statement-breakpoint
CREATE TYPE "public"."media_status" AS ENUM('pending_upload', 'processing', 'published', 'hidden', 'removed');--> statement-breakpoint
CREATE TYPE "public"."memorial_visibility" AS ENUM('public', 'unlisted');--> statement-breakpoint
CREATE TYPE "public"."notice_kind" AS ENUM('obituary', 'remembrance', 'thank_you', 'funeral');--> statement-breakpoint
CREATE TYPE "public"."order_product" AS ENUM('pooja_booking', 'heritage_archive', 'family_archive');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('pending', 'paid', 'failed', 'cancelled', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."outbox_status" AS ENUM('logged', 'sent', 'failed');--> statement-breakpoint
CREATE TYPE "public"."partner_status" AS ENUM('partner', 'listed');--> statement-breakpoint
CREATE TYPE "public"."payment_provider" AS ENUM('demo', 'stripe');--> statement-breakpoint
CREATE TYPE "public"."place_kind" AS ENUM('country', 'region', 'city', 'town', 'village', 'locality');--> statement-breakpoint
CREATE TYPE "public"."remembrance_calendar" AS ENUM('tamil_solar', 'gregorian');--> statement-breakpoint
CREATE TYPE "public"."remembrance_kind" AS ENUM('thivasam', 'death_anniversary');--> statement-breakpoint
CREATE TYPE "public"."repeated_thithi" AS ENUM('second', 'first');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('open', 'resolved', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."temple_choice" AS ENUM('listed', 'family_temple', 'any');--> statement-breakpoint
CREATE TYPE "public"."thithi_reference" AS ENUM('aparahna', 'sunrise');--> statement-breakpoint
CREATE TYPE "public"."tribute_kind" AS ENUM('message', 'lamp', 'flower');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('member', 'admin');--> statement-breakpoint
CREATE TABLE "archives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"tier" "archive_tier" NOT NULL,
	"order_id" uuid,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"quota_bytes" bigint NOT NULL,
	"custodian_user_id" uuid NOT NULL,
	"successor_name" text,
	"successor_email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"action" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" uuid,
	"detail" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cause_of_death" (
	"person_id" uuid PRIMARY KEY NOT NULL,
	"category" "cause_category" NOT NULL,
	"detail_encrypted" text,
	"visibility" "cause_visibility" DEFAULT 'private' NOT NULL,
	"consented_by_user_id" uuid NOT NULL,
	"consented_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "death_details" (
	"person_id" uuid PRIMARY KEY NOT NULL,
	"death_at" timestamp with time zone NOT NULL,
	"time_known" boolean NOT NULL,
	"time_zone" text NOT NULL,
	"thithi" smallint NOT NULL,
	"paksha" text NOT NULL,
	"tamil_month" smallint NOT NULL,
	"tamil_day" smallint NOT NULL,
	"nakshatram" smallint NOT NULL,
	"thithi_start" timestamp with time zone NOT NULL,
	"thithi_end" timestamp with time zone NOT NULL,
	"near_thithi_change" boolean NOT NULL,
	"engine_version" text NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"to" text NOT NULL,
	"subject" text NOT NULL,
	"html" text NOT NULL,
	"text" text NOT NULL,
	"kind" text NOT NULL,
	"status" "outbox_status" NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "life_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"kind" "life_event_kind" NOT NULL,
	"title" text NOT NULL,
	"place_id" uuid,
	"year" smallint,
	"story" text,
	"media_id" uuid,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"uploaded_by_user_id" uuid,
	"kind" "media_kind" DEFAULT 'photo' NOT NULL,
	"storage_key" text NOT NULL,
	"content_type" text NOT NULL,
	"bytes" bigint,
	"width" integer,
	"height" integer,
	"variants" jsonb,
	"caption" text,
	"taken_year" smallint,
	"sha256" text,
	"status" "media_status" DEFAULT 'pending_upload' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"kind" "notice_kind" NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"event_at" timestamp with time zone,
	"venue" text,
	"address" text,
	"livestream_url" text,
	"status" "content_status" DEFAULT 'published' NOT NULL,
	"created_by_user_id" uuid,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"product" "order_product" NOT NULL,
	"person_id" uuid,
	"booking_id" uuid,
	"amount_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"provider" "payment_provider" NOT NULL,
	"provider_session_id" text,
	"provider_payment_id" text,
	"status" "order_status" DEFAULT 'pending' NOT NULL,
	"description" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "persons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"full_name" text NOT NULL,
	"name_tamil" text,
	"nickname" text,
	"maiden_name" text,
	"gender" "gender" DEFAULT 'unspecified' NOT NULL,
	"birth_date" date,
	"birth_date_precision" date_precision DEFAULT 'day' NOT NULL,
	"death_date" date NOT NULL,
	"death_date_precision" date_precision DEFAULT 'day' NOT NULL,
	"death_time" text,
	"birth_place_id" uuid,
	"death_place_id" uuid,
	"resting_place_id" uuid,
	"resting_place_note" text,
	"native_place_id" uuid,
	"kula_deivam" text,
	"gothram" text,
	"nakshatram" smallint,
	"bio" text,
	"portrait_media_id" uuid,
	"status" "content_status" DEFAULT 'published' NOT NULL,
	"visibility" "memorial_visibility" DEFAULT 'public' NOT NULL,
	"archive_tier" "archive_tier" DEFAULT 'free' NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"search_text" text NOT NULL,
	"search_key" text NOT NULL,
	"is_sample" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"ascii_name" text NOT NULL,
	"alt_names" text,
	"kind" "place_kind" DEFAULT 'city' NOT NULL,
	"region" text,
	"country_code" text NOT NULL,
	"country_name" text NOT NULL,
	"location" geometry(Point, 4326) NOT NULL,
	"time_zone" text NOT NULL,
	"population" integer,
	"source" text DEFAULT 'user' NOT NULL,
	"source_id" text,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pooja_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"person_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"package_id" uuid NOT NULL,
	"temple_choice" "temple_choice" NOT NULL,
	"temple_id" uuid,
	"family_temple_name" text,
	"family_temple_town" text,
	"requested_date" date NOT NULL,
	"sankalpam" jsonb NOT NULL,
	"contact_name" text NOT NULL,
	"contact_email" text NOT NULL,
	"contact_phone" text,
	"amount_minor" integer NOT NULL,
	"currency" text NOT NULL,
	"status" "booking_status" DEFAULT 'pending_payment' NOT NULL,
	"order_id" uuid,
	"proof_media_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"admin_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pooja_packages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"name_tamil" text,
	"description" text NOT NULL,
	"includes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"prices" jsonb NOT NULL,
	"proof" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "remembrance_dates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"kind" "remembrance_kind" NOT NULL,
	"anniversary" integer NOT NULL,
	"date" date NOT NULL,
	"tamil_month" smallint,
	"tamil_day" smallint,
	"thithi" smallint,
	"notes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"needs_confirmation" boolean DEFAULT false NOT NULL,
	"family_date" date,
	"confirmed_at" timestamp with time zone,
	"confirmed_by_user_id" uuid
);
--> statement-breakpoint
CREATE TABLE "remembrance_rules" (
	"person_id" uuid PRIMARY KEY NOT NULL,
	"calendar" "remembrance_calendar" DEFAULT 'tamil_solar' NOT NULL,
	"thithi_at" "thithi_reference" DEFAULT 'aparahna' NOT NULL,
	"when_twice" "repeated_thithi" DEFAULT 'second' NOT NULL,
	"rites_place_id" uuid,
	"updated_by_user_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminder_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subscription_id" uuid NOT NULL,
	"ref" text NOT NULL,
	"target_date" date NOT NULL,
	"lead_days" integer NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reminder_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"user_id" uuid,
	"email" text NOT NULL,
	"name" text,
	"lead_days" integer[] DEFAULT '{30,7,1}'::integer[] NOT NULL,
	"include_ancestor_days" boolean DEFAULT true NOT NULL,
	"token" text NOT NULL,
	"confirmed_at" timestamp with time zone,
	"unsubscribed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"person_id" uuid,
	"reporter_user_id" uuid,
	"reporter_email" text,
	"reason" text NOT NULL,
	"status" "report_status" DEFAULT 'open' NOT NULL,
	"resolved_by_user_id" uuid,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "temples" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"deity" text,
	"place_id" uuid,
	"address" text,
	"location" geometry(Point, 4326),
	"partner_status" "partner_status" DEFAULT 'listed' NOT NULL,
	"website" text,
	"description" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tributes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"author_user_id" uuid,
	"author_name" text NOT NULL,
	"author_email" text,
	"relationship" text,
	"kind" "tribute_kind" DEFAULT 'message' NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"status" "content_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text,
	"display_name" text NOT NULL,
	"role" "user_role" DEFAULT 'member' NOT NULL,
	"auth_provider" text DEFAULT 'local' NOT NULL,
	"auth_provider_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "archives" ADD CONSTRAINT "archives_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "archives" ADD CONSTRAINT "archives_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "archives" ADD CONSTRAINT "archives_custodian_user_id_users_id_fk" FOREIGN KEY ("custodian_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cause_of_death" ADD CONSTRAINT "cause_of_death_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cause_of_death" ADD CONSTRAINT "cause_of_death_consented_by_user_id_users_id_fk" FOREIGN KEY ("consented_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "death_details" ADD CONSTRAINT "death_details_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "life_events" ADD CONSTRAINT "life_events_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "life_events" ADD CONSTRAINT "life_events_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "life_events" ADD CONSTRAINT "life_events_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_uploaded_by_user_id_users_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notices" ADD CONSTRAINT "notices_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notices" ADD CONSTRAINT "notices_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persons" ADD CONSTRAINT "persons_birth_place_id_places_id_fk" FOREIGN KEY ("birth_place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persons" ADD CONSTRAINT "persons_death_place_id_places_id_fk" FOREIGN KEY ("death_place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persons" ADD CONSTRAINT "persons_resting_place_id_places_id_fk" FOREIGN KEY ("resting_place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persons" ADD CONSTRAINT "persons_native_place_id_places_id_fk" FOREIGN KEY ("native_place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persons" ADD CONSTRAINT "persons_portrait_media_id_media_id_fk" FOREIGN KEY ("portrait_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persons" ADD CONSTRAINT "persons_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pooja_bookings" ADD CONSTRAINT "pooja_bookings_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pooja_bookings" ADD CONSTRAINT "pooja_bookings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pooja_bookings" ADD CONSTRAINT "pooja_bookings_package_id_pooja_packages_id_fk" FOREIGN KEY ("package_id") REFERENCES "public"."pooja_packages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pooja_bookings" ADD CONSTRAINT "pooja_bookings_temple_id_temples_id_fk" FOREIGN KEY ("temple_id") REFERENCES "public"."temples"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pooja_bookings" ADD CONSTRAINT "pooja_bookings_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remembrance_dates" ADD CONSTRAINT "remembrance_dates_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remembrance_dates" ADD CONSTRAINT "remembrance_dates_confirmed_by_user_id_users_id_fk" FOREIGN KEY ("confirmed_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remembrance_rules" ADD CONSTRAINT "remembrance_rules_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remembrance_rules" ADD CONSTRAINT "remembrance_rules_rites_place_id_places_id_fk" FOREIGN KEY ("rites_place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "remembrance_rules" ADD CONSTRAINT "remembrance_rules_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_deliveries" ADD CONSTRAINT "reminder_deliveries_subscription_id_reminder_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."reminder_subscriptions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_subscriptions" ADD CONSTRAINT "reminder_subscriptions_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reminder_subscriptions" ADD CONSTRAINT "reminder_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_user_id_users_id_fk" FOREIGN KEY ("reporter_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_resolved_by_user_id_users_id_fk" FOREIGN KEY ("resolved_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "temples" ADD CONSTRAINT "temples_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tributes" ADD CONSTRAINT "tributes_person_id_persons_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tributes" ADD CONSTRAINT "tributes_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "archives_person_key" ON "archives" USING btree ("person_id");--> statement-breakpoint
CREATE INDEX "audit_log_target_idx" ON "audit_log" USING btree ("target_type","target_id","created_at");--> statement-breakpoint
CREATE INDEX "email_outbox_created_idx" ON "email_outbox" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "life_events_person_idx" ON "life_events" USING btree ("person_id","sort_order");--> statement-breakpoint
CREATE INDEX "media_person_idx" ON "media" USING btree ("person_id","created_at");--> statement-breakpoint
CREATE INDEX "notices_person_idx" ON "notices" USING btree ("person_id","published_at");--> statement-breakpoint
CREATE INDEX "orders_user_idx" ON "orders" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_provider_session_key" ON "orders" USING btree ("provider_session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "persons_slug_key" ON "persons" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "persons_search_text_trgm_idx" ON "persons" USING gin ("search_text" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "persons_search_key_trgm_idx" ON "persons" USING gin ("search_key" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "persons_death_place_idx" ON "persons" USING btree ("death_place_id");--> statement-breakpoint
CREATE INDEX "persons_published_idx" ON "persons" USING btree ("status","visibility","published_at");--> statement-breakpoint
CREATE INDEX "persons_owner_idx" ON "persons" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "places_location_idx" ON "places" USING gist ("location");--> statement-breakpoint
CREATE INDEX "places_ascii_name_trgm_idx" ON "places" USING gin ("ascii_name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "places_alt_names_trgm_idx" ON "places" USING gin ("alt_names" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "places_country_idx" ON "places" USING btree ("country_code");--> statement-breakpoint
CREATE UNIQUE INDEX "places_source_key" ON "places" USING btree ("source","source_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pooja_bookings_reference_key" ON "pooja_bookings" USING btree ("reference");--> statement-breakpoint
CREATE INDEX "pooja_bookings_user_idx" ON "pooja_bookings" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "pooja_bookings_status_idx" ON "pooja_bookings" USING btree ("status","requested_date");--> statement-breakpoint
CREATE UNIQUE INDEX "pooja_packages_code_key" ON "pooja_packages" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "remembrance_dates_key" ON "remembrance_dates" USING btree ("person_id","kind","anniversary");--> statement-breakpoint
CREATE INDEX "remembrance_dates_date_idx" ON "remembrance_dates" USING btree ("date");--> statement-breakpoint
CREATE UNIQUE INDEX "reminder_deliveries_key" ON "reminder_deliveries" USING btree ("subscription_id","ref","target_date","lead_days");--> statement-breakpoint
CREATE UNIQUE INDEX "reminder_subscriptions_person_email_key" ON "reminder_subscriptions" USING btree ("person_id","email");--> statement-breakpoint
CREATE UNIQUE INDEX "reminder_subscriptions_token_key" ON "reminder_subscriptions" USING btree ("token");--> statement-breakpoint
CREATE INDEX "reports_status_idx" ON "reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "temples_location_idx" ON "temples" USING gist ("location");--> statement-breakpoint
CREATE INDEX "tributes_person_idx" ON "tributes" USING btree ("person_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_key" ON "users" USING btree ("email");
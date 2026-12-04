CREATE TABLE "calendar_busy_block" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"provider" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calendar_connection" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"provider" text NOT NULL,
	"status" text NOT NULL,
	"feed_ciphertext" text,
	"feed_host" text,
	"synced_at" timestamp with time zone,
	"attempted_at" timestamp with time zone,
	"sync_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calendar_event_cache" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"provider" text NOT NULL,
	"external_id" text NOT NULL,
	"title" text NOT NULL,
	"location" text,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"all_day" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "google_calendar" (
	"user_id" text NOT NULL,
	"calendar_id" text NOT NULL,
	"summary" text NOT NULL,
	"primary" boolean DEFAULT false NOT NULL,
	"selected" boolean DEFAULT false NOT NULL,
	CONSTRAINT "google_calendar_user_id_calendar_id_pk" PRIMARY KEY("user_id","calendar_id")
);
--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "calendar_source_key" text;--> statement-breakpoint
ALTER TABLE "calendar_busy_block" ADD CONSTRAINT "calendar_busy_block_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_connection" ADD CONSTRAINT "calendar_connection_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_event_cache" ADD CONSTRAINT "calendar_event_cache_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "google_calendar" ADD CONSTRAINT "google_calendar_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "calendar_busy_user_start_idx" ON "calendar_busy_block" USING btree ("user_id","starts_at");--> statement-breakpoint
CREATE INDEX "calendar_busy_user_provider_idx" ON "calendar_busy_block" USING btree ("user_id","provider");--> statement-breakpoint
CREATE UNIQUE INDEX "calendar_connection_user_provider_idx" ON "calendar_connection" USING btree ("user_id","provider");--> statement-breakpoint
CREATE INDEX "calendar_connection_user_idx" ON "calendar_connection" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "calendar_event_cache_identity_idx" ON "calendar_event_cache" USING btree ("user_id","provider","external_id");--> statement-breakpoint
CREATE INDEX "calendar_event_cache_user_start_idx" ON "calendar_event_cache" USING btree ("user_id","starts_at");--> statement-breakpoint
CREATE INDEX "google_calendar_user_idx" ON "google_calendar" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "event_host_source_idx" ON "event" USING btree ("host_id","calendar_source_key");
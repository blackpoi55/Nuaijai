CREATE TABLE "stream_cards" (
	"id" serial PRIMARY KEY NOT NULL,
	"streamer_id" integer NOT NULL,
	"kind" text NOT NULL,
	"params" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"cooldown_sec" integer DEFAULT 5 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"last_fired_at" timestamp with time zone,
	"fire_count" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 100 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stream_link_codes" (
	"code" text PRIMARY KEY NOT NULL,
	"roblox_id" bigint NOT NULL,
	"name" text,
	"display_name" text,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stream_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"streamer_id" integer,
	"card_id" integer,
	"kind" text DEFAULT '' NOT NULL,
	"result" text NOT NULL,
	"source" text DEFAULT 'hook' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stream_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"streamer_id" integer NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"fires" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "streamers" (
	"id" serial PRIMARY KEY NOT NULL,
	"roblox_id" bigint NOT NULL,
	"name" text,
	"display_name" text,
	"token" text NOT NULL,
	"live" boolean DEFAULT false NOT NULL,
	"live_since" timestamp with time zone,
	"last_fire_at" timestamp with time zone,
	"last_log_at" timestamp with time zone,
	"fire_count" integer DEFAULT 0 NOT NULL,
	"blocked" boolean DEFAULT false NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "streamers_roblox_id_unique" UNIQUE("roblox_id")
);
--> statement-breakpoint
ALTER TABLE "stream_cards" ADD CONSTRAINT "stream_cards_streamer_id_streamers_id_fk" FOREIGN KEY ("streamer_id") REFERENCES "public"."streamers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream_log" ADD CONSTRAINT "stream_log_streamer_id_streamers_id_fk" FOREIGN KEY ("streamer_id") REFERENCES "public"."streamers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream_sessions" ADD CONSTRAINT "stream_sessions_streamer_id_streamers_id_fk" FOREIGN KEY ("streamer_id") REFERENCES "public"."streamers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "stream_cards_owner_idx" ON "stream_cards" USING btree ("streamer_id");--> statement-breakpoint
CREATE INDEX "stream_codes_roblox_idx" ON "stream_link_codes" USING btree ("roblox_id");--> statement-breakpoint
CREATE INDEX "stream_log_owner_idx" ON "stream_log" USING btree ("streamer_id","id");--> statement-breakpoint
CREATE INDEX "stream_log_created_idx" ON "stream_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "stream_sessions_owner_idx" ON "stream_sessions" USING btree ("streamer_id","id");--> statement-breakpoint
CREATE INDEX "streamers_live_idx" ON "streamers" USING btree ("live");
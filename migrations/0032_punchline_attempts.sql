CREATE TABLE "labs"."games_punchline_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"hominem_user_id" text NOT NULL,
	"date_utc" date NOT NULL,
	"changes" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp,
	"solved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "games_punchline_attempts_user_date_idx" ON "labs"."games_punchline_attempts" USING btree ("hominem_user_id","date_utc");
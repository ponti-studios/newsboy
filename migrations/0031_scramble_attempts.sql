CREATE TABLE "labs"."games_scramble_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"hominem_user_id" text NOT NULL,
	"date_utc" date NOT NULL,
	"number" integer NOT NULL,
	"misses" integer DEFAULT 0 NOT NULL,
	"solved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "games_scramble_attempts_user_date_number_idx" ON "labs"."games_scramble_attempts" USING btree ("hominem_user_id","date_utc","number");
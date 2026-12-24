CREATE TABLE "labs"."games_scramble_puzzles" (
	"id" serial PRIMARY KEY NOT NULL,
	"date_utc" date NOT NULL,
	"number" integer NOT NULL,
	"clue" text NOT NULL,
	"final_answer" text NOT NULL,
	"words" jsonb NOT NULL,
	"source_url" text NOT NULL,
	"source_title" text NOT NULL,
	"model" text NOT NULL,
	"cost_usd" double precision,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "games_scramble_puzzles_date_number_idx" ON "labs"."games_scramble_puzzles" USING btree ("date_utc","number");
CREATE TABLE "labs"."games_puzzle_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"puzzle_id" integer NOT NULL,
	"mistakes" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp,
	"solved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "labs"."games_word_puzzles" (
	"id" serial PRIMARY KEY NOT NULL,
	"game" text NOT NULL,
	"date_utc" date NOT NULL,
	"number" integer DEFAULT 1 NOT NULL,
	"content" jsonb,
	"model" text,
	"cost_usd" double precision,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "labs"."games_puzzle_attempts" ADD CONSTRAINT "games_puzzle_attempts_puzzle_id_games_word_puzzles_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "labs"."games_word_puzzles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "games_puzzle_attempts_user_puzzle_idx" ON "labs"."games_puzzle_attempts" USING btree ("user_id","puzzle_id");--> statement-breakpoint
CREATE UNIQUE INDEX "games_word_puzzles_game_date_number_idx" ON "labs"."games_word_puzzles" USING btree ("game","date_utc","number");
--> statement-breakpoint
INSERT INTO "labs"."games_word_puzzles" ("game", "date_utc", "number", "content", "model", "cost_usd", "created_at")
SELECT 'scramble', "date_utc", "number",
  jsonb_build_object('clue', "clue", 'finalAnswer', "final_answer", 'words', "words",
    'source', jsonb_build_object('title', "source_title", 'url', "source_url")),
  "model", "cost_usd", "created_at"
FROM "labs"."games_scramble_puzzles"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Solves of a backup nobody saved still need a puzzle to hang off.
INSERT INTO "labs"."games_word_puzzles" ("game", "date_utc", "number")
SELECT 'scramble', "date_utc", "number" FROM "labs"."games_scramble_attempts"
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO "labs"."games_puzzle_attempts" ("user_id", "puzzle_id", "mistakes", "solved_at", "created_at")
SELECT a."hominem_user_id", p."id", a."misses", a."solved_at", a."created_at"
FROM "labs"."games_scramble_attempts" a
JOIN "labs"."games_word_puzzles" p
  ON p."game" = 'scramble' AND p."date_utc" = a."date_utc" AND p."number" = a."number"
ON CONFLICT DO NOTHING;

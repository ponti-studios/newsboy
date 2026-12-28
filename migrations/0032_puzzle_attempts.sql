CREATE TABLE "labs"."games_puzzle_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"hominem_user_id" text NOT NULL,
	"game" text NOT NULL,
	"date_utc" date NOT NULL,
	"number" integer DEFAULT 1 NOT NULL,
	"mistakes" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp,
	"solved_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "games_puzzle_attempts_user_game_date_number_idx" ON "labs"."games_puzzle_attempts" USING btree ("hominem_user_id","game","date_utc","number");
--> statement-breakpoint
INSERT INTO "labs"."games_puzzle_attempts" ("hominem_user_id", "game", "date_utc", "number", "mistakes", "solved_at", "created_at")
SELECT "hominem_user_id", 'scramble', "date_utc", "number", "misses", "solved_at", "created_at"
FROM "labs"."games_scramble_attempts"
ON CONFLICT DO NOTHING;

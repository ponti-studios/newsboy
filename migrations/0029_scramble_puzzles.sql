CREATE TABLE "labs"."games_scramble_puzzles" (
	"id" serial PRIMARY KEY NOT NULL,
	"date_utc" date NOT NULL,
	"clue" text NOT NULL,
	"final_answer" text NOT NULL,
	"words" jsonb NOT NULL,
	"article_id" integer NOT NULL,
	"model" text NOT NULL,
	"cost_usd" double precision,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "labs"."games_scramble_puzzles" ADD CONSTRAINT "games_scramble_puzzles_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "labs"."articles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "games_scramble_puzzles_date_idx" ON "labs"."games_scramble_puzzles" USING btree ("date_utc");
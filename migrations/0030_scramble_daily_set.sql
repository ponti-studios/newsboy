ALTER TABLE "labs"."games_scramble_puzzles" DROP CONSTRAINT "games_scramble_puzzles_article_id_articles_id_fk";
--> statement-breakpoint
DROP INDEX "labs"."games_scramble_puzzles_date_idx";--> statement-breakpoint
ALTER TABLE "labs"."games_scramble_puzzles" ADD COLUMN "number" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "labs"."games_scramble_puzzles" ADD COLUMN "source_url" text NOT NULL;--> statement-breakpoint
ALTER TABLE "labs"."games_scramble_puzzles" ADD COLUMN "source_title" text NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "games_scramble_puzzles_date_number_idx" ON "labs"."games_scramble_puzzles" USING btree ("date_utc","number");--> statement-breakpoint
ALTER TABLE "labs"."games_scramble_puzzles" DROP COLUMN "article_id";
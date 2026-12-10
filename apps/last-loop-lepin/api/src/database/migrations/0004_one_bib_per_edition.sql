-- Two runners of one edition never share a bib. Two creations of the same bib
-- sent at once both read it free, so the read cannot hold the rule. A claim row
-- keyed by the edition and the bib, written in the same transaction as the
-- runner, holds it: the primary key refuses the second claim from the first
-- write, where a unique index on Aurora DSQL is built asynchronously.
--
-- A runner created without a bib writes no claim, so any number of runners may
-- still carry none. Production held no two runners of one edition with the
-- same bib on 2026-12-10, so the backfill claims every bib already given.
CREATE TABLE "runner_bib_claims" (
	"edition_slug" text NOT NULL,
	"bib" integer NOT NULL,
	"runner_slug" text NOT NULL,
	CONSTRAINT "runner_bib_claims_edition_slug_bib_pk" PRIMARY KEY("edition_slug","bib")
);
--> statement-breakpoint
INSERT INTO "runner_bib_claims" ("edition_slug", "bib", "runner_slug") SELECT "edition_slug", "bib", "slug" FROM "runners" WHERE "bib" IS NOT NULL ON CONFLICT DO NOTHING;

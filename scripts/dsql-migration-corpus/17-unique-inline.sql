-- dsql-lint: clean
-- dsql-compat: accepted
CREATE TABLE "t" ("id" text PRIMARY KEY, "e" text, CONSTRAINT "t_e_unique" UNIQUE("e"));

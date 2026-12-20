-- dsql-lint: clean
-- dsql-compat: refused
CREATE TABLE "s" ("id" text PRIMARY KEY, "u" text REFERENCES "u"("id"));

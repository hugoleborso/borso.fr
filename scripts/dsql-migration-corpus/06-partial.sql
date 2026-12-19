-- dsql-lint: clean
-- dsql-compat: refused
CREATE INDEX ASYNC "i" ON "t" ("c") WHERE "c" IS NOT NULL;

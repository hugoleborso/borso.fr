-- dsql-lint: index_using
-- dsql-compat: accepted
CREATE INDEX ASYNC "i" ON "t" USING btree ("c");

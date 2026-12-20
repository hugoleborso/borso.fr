-- dsql-lint: at_unsupported_add_unique
-- dsql-compat: accepted
ALTER TABLE "t" ADD CONSTRAINT "t_c_unique" UNIQUE("c");

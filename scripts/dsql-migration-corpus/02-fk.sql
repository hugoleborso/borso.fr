-- dsql-lint: foreign_key_not_valid
-- dsql-compat: refused
ALTER TABLE "s" ADD CONSTRAINT "s_u_fk" FOREIGN KEY ("u") REFERENCES "public"."u"("id") ON DELETE cascade ON UPDATE no action;

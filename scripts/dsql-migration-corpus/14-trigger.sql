-- dsql-lint: unsupported_create_trigger
-- dsql-compat: accepted
CREATE TRIGGER trg BEFORE INSERT ON t FOR EACH ROW EXECUTE FUNCTION f();

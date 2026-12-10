import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { changeOperationSchema } from './memory-changes.schema';
import { describeOperationCatalogue } from './operation-catalogue.core';

// @FollowsBlueprint test-pure-unit
describe('describeOperationCatalogue', () => {
  it('names each operation with its fields, the optional ones ending in ?', () => {
    const union = z.discriminatedUnion('op', [
      z.object({ op: z.literal('todo.add'), text: z.string(), dueDate: z.string().optional() }),
      z.object({ op: z.literal('todo.remove'), id: z.string() }),
    ]);
    expect(describeOperationCatalogue(union)).toBe('todo.add(text,dueDate?); todo.remove(id)');
  });

  it('lists every operation of the change pipeline exactly once', () => {
    const catalogue = describeOperationCatalogue(changeOperationSchema);
    const listedNames = catalogue.split('; ').map((entry) => entry.slice(0, entry.indexOf('(')));
    const operationNames = changeOperationSchema.options.map((option) => option.shape.op.value);
    expect(listedNames).toEqual(operationNames);
    expect(catalogue).toContain('document.append(slug,line)');
  });

  it('names an option without an operation literal by nothing', () => {
    expect(describeOperationCatalogue({ options: [{ shape: { op: z.string() } }] })).toBe('()');
  });
});

import { addWideEventFields } from '@borso/shared/observability/wide-event';

export type ProductEventField = string | number | boolean | null | readonly string[];

export interface ProductEvent {
  readonly event: string;
  readonly [field: string]: ProductEventField;
}

// @FollowsBlueprint adapter-external-service
export function recordProductEvent(productEvent: ProductEvent): void {
  process.stdout.write(`${JSON.stringify(productEvent)}\n`);
  addWideEventFields({ 'product.events': [productEvent.event] });
}

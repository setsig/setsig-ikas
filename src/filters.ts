import type {
  IkasFilterConfig,
  IkasFilterResult,
  IkasOrderLineItem,
} from './types/index.js';

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function filterIkasOrderItems(
  lineItems: readonly IkasOrderLineItem[],
  config: IkasFilterConfig,
): IkasFilterResult {
  const allowedCategories = new Set(config.eligibleCategories.map(normalize));
  const allowedTags = new Set(config.eligibleTags.map(normalize));

  const matchedItems: IkasOrderLineItem[] = [];
  const skippedItems: IkasOrderLineItem[] = [];
  const matchedReasons: string[] = [];

  for (const item of lineItems) {
    const matchedCategory = item.categories.map(normalize).find((cat) => allowedCategories.has(cat));
    if (matchedCategory) {
      matchedItems.push(item);
      matchedReasons.push(`${item.productId}:category:${matchedCategory}`);
      continue;
    }

    const matchedTag = item.tags.map(normalize).find((tag) => allowedTags.has(tag));
    if (matchedTag) {
      matchedItems.push(item);
      matchedReasons.push(`${item.productId}:tag:${matchedTag}`);
      continue;
    }

    skippedItems.push(item);
  }

  return {
    eligible: matchedItems.length > 0,
    matchedItems,
    skippedItems,
    matchedReasons,
  };
}

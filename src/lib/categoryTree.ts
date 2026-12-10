import type { Category, CategoryKind } from '../types';

export interface CategoryOption {
  id: string;
  name: string;
  depth: number;
  parentName: string | null;
  color: string;
  icon: string;
}

export function buildCategoryOptions(
  categories: Category[],
  kind: CategoryKind,
): CategoryOption[] {
  const filtered = categories.filter((c) => c.kind === kind);
  const byParent = new Map<string | null, Category[]>();
  for (const category of filtered) {
    const key = category.parentId ?? null;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key)!.push(category);
  }
  for (const list of byParent.values()) list.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  const result: CategoryOption[] = [];
  const walk = (parentId: string | null, depth: number, parentName: string | null) => {
    const list = byParent.get(parentId) ?? [];
    for (const category of list) {
      result.push({
        id: category.id,
        name: category.name,
        depth,
        parentName,
        color: category.color,
        icon: category.icon,
      });
      if (depth < 3) walk(category.id, depth + 1, category.name);
    }
  };
  walk(null, 0, null);
  return result;
}

export function flattenCategories(categories: Category[], kind?: CategoryKind): Category[] {
  const filtered = kind ? categories.filter((c) => c.kind === kind) : categories;
  return [...filtered].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function categoryNameById(categories: Category[], id: string | null): string | null {
  if (!id) return null;
  return categories.find((c) => c.id === id)?.name ?? null;
}

export function categoryById(categories: Category[], id: string | null): Category | undefined {
  if (!id) return undefined;
  return categories.find((c) => c.id === id);
}

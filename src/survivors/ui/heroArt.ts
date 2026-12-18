import type { ClassId } from '../data/index';

export function heroFull(classId: ClassId): string {
  return `/assets/heroes-menu/hero_${classId}.webp`;
}

export function heroBust(classId: ClassId): string {
  return `/assets/cards/${classId}.webp`;
}

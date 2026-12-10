import { TODO_LISTS, type TodoListName } from '@domain/todo-list.core';

export type DiscussionSubjectReference =
  | { readonly kind: 'todo' | 'todos'; readonly list: TodoListName }
  | { readonly kind: 'focus' }
  | { readonly kind: 'scan' }
  | { readonly kind: 'relations' }
  | { readonly kind: 'recurring' }
  | { readonly kind: 'proposal' | 'draft'; readonly slug: string }
  | { readonly kind: 'review'; readonly week: string }
  | { readonly kind: 'journal'; readonly date: string }
  | { readonly kind: 'commitment' | 'page'; readonly path: string }
  | { readonly kind: 'folder'; readonly path: string };

export type DiscussionSubjectKind = DiscussionSubjectReference['kind'];

const STATE_KEYS = {
  scan: 'last_scan',
  relations: 'anniversaires',
  recurring: 'recurring',
} as const;

// @FollowsBlueprint core-view-intent
export function selectSubjectReference(subject: DiscussionSubjectReference): string {
  switch (subject.kind) {
    case 'todo':
    case 'todos':
      return `todo: ${TODO_LISTS[subject.list].memoryList}`;
    case 'focus':
      return 'focus';
    case 'scan':
    case 'relations':
    case 'recurring':
      return `état: ${STATE_KEYS[subject.kind]}`;
    case 'proposal':
      return `proposition: etat/propositions/${subject.slug}`;
    case 'draft':
      return `brouillon: etat/brouillons/${subject.slug}`;
    case 'review':
      return `journal: journal/${subject.week}-hebdo`;
    case 'journal':
      return `journal: journal/${subject.date}`;
    case 'folder':
      return `dossier: ${subject.path}/`;
    case 'commitment':
      return `engagement: ${subject.path}`;
    case 'page':
      return `page: ${subject.path}`;
  }
}

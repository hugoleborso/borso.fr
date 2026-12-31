import type { TodoListName } from '@domain/todo-list.core';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readApiError, isResponseSuccessful } from '../api.client';
import { toIsoDay } from '../calendar-day.utils';
import { restoreCaches, writeOverSnapshot } from './cache-snapshot.queries';
import {
  applyTodoPatch,
  buildPendingTodo,
  insertAt,
  removeById,
  replaceTodo,
  type TodoPatch,
} from './cache-updates.core';
import { useMutationToasts } from '../toast.hook';
import {
  selectTodoReversal,
  selectTodoUpdateToast,
  TODO_ADDED_TOAST,
  TODO_DELETED_TOAST,
  TODO_RESTORED_TOAST,
} from './mutation-toasts.core';
import { nameTodos } from './named-texts.core';

const TODOS_WRITE_SCOPE = { id: 'todos-writes' } as const;

export const todoKeys = {
  all: ['todos'] as const,
  list: (list: TodoListName) => [...todoKeys.all, list, 'list'] as const,
};

function selectTodoEndpoint(list: TodoListName) {
  return list === 'work' ? api.api['work-todos'] : api.api.todos;
}

type TodosResponse = InferResponseType<typeof api.api.todos.$get, 200>;
export type NamedTodo = ReturnType<
  typeof nameTodos<TodosResponse['items'][number]>
>['items'][number];
type TodoCreation = Parameters<typeof api.api.todos.$post>[0]['json'];
type TodoRestoration = Parameters<typeof api.api.todos.restorations.$post>[0]['json'];

/**
 * @Blueprint query-module
 * @BlueprintName Query Module
 * @BlueprintUsage Use for every call from a front end to its own API. One module per domain, holding the key factory and the hooks.
 * @BlueprintDescription Declares the query keys of the to-do lists in one typed factory so no caller invents a key, and wraps each call in useQuery or useMutation over the Hono client, so the request and response types come from the API router type rather than a hand-written fetcher. Mutations reconcile from the mutation response and roll back in onError. A list pragma keeps on the phone is read through `query-band-read` instead.
 */
export function useTodos(list: TodoListName) {
  return useQuery({
    queryKey: todoKeys.list(list),
    select: nameTodos,
    queryFn: async () => {
      const response = await selectTodoEndpoint(list).$get();
      if (!response.ok) throw new ApiError(response.status, `todos ${response.status}`, null);
      return await response.json();
    },
  });
}

/**
 * @Blueprint query-optimistic-insert
 * @BlueprintName Optimistic Insert
 * @BlueprintUsage Use for an insert, where the only thing the client cannot predict is the identifier the server assigns.
 * @BlueprintDescription Writes the row under an identifier the client generates, keeps that identifier in the mutation context, and swaps the row for the one the response carries in `onSuccess`, so the insert settles from its own answer. That is what lets it drop the `onSettled` refetch every other write dropped: a `GET` fired straight after the `POST` can be served by another connection that has not seen the commit, and it would take the new row back out of the list it was just added to.
 */
export function useCreateTodo(list: TodoListName) {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  return useMutation({
    scope: TODOS_WRITE_SCOPE,
    mutationFn: async (variables: TodoCreation) => {
      const response = await selectTodoEndpoint(list).$post({ json: variables });
      if (!isResponseSuccessful(response)) throw await readApiError(response, 'todo');
      return await response.json();
    },
    onMutate: async (variables) => {
      const listKey = todoKeys.list(list);
      const temporaryId = crypto.randomUUID();
      const pendingTodo = buildPendingTodo(
        temporaryId,
        variables.text,
        variables.dueDate,
        toIsoDay(new Date()),
      );
      const snapshot = await writeOverSnapshot(queryClient, [listKey], () => {
        queryClient.setQueryData<TodosResponse>(listKey, (old) => {
          if (old === undefined) return old;
          return { items: [...old.items, pendingTodo] };
        });
      });
      return { snapshot, temporaryId };
    },
    onSuccess: (savedTodo, _variables, context) => {
      toasts.confirm(TODO_ADDED_TOAST);
      queryClient.setQueryData<TodosResponse>(todoKeys.list(list), (old) => {
        if (old === undefined) return old;
        return { items: replaceTodo(old.items, context.temporaryId, savedTodo) };
      });
    },
    onError: (failure, _variables, context) => {
      toasts.fail(failure, 'todo.error');
      restoreCaches(queryClient, context?.snapshot);
    },
  });
}

/**
 * @Blueprint query-optimistic-mutation
 * @BlueprintName Optimistic Mutation
 * @BlueprintUsage Use for a write whose new state the client can predict, so the change shows before the server answers.
 * @BlueprintDescription Cancels the in flight reads for the key it is about to touch, snapshots it, writes the predicted rows, and returns the snapshot as the mutation context so `onError` can put it back verbatim. `onSuccess` then overwrites the row with the one the response carries, which is not the same thing as refetching: a `GET` fired at this moment can be served by a connection that has not seen the commit and would undo the write the user is looking at, whereas the response is the commit. It declares the file's write `scope`, so a second write waits for the first answer instead of racing it to the database, while its `onMutate` still runs at once.
 */
export function useUpdateTodo(list: TodoListName) {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  const updateTodo = useMutation({
    scope: TODOS_WRITE_SCOPE,
    mutationFn: async (variables: { id: string } & TodoPatch) => {
      const { id, ...patch } = variables;
      const response = await selectTodoEndpoint(list)[':id'].$patch({ param: { id }, json: patch });
      if (!response.ok) throw await readApiError(response, 'todo');
      return await response.json();
    },
    onMutate: async (variables) => {
      const listKey = todoKeys.list(list);
      return await writeOverSnapshot(queryClient, [listKey], () => {
        const { id, ...patch } = variables;
        const today = toIsoDay(new Date());
        queryClient.setQueryData<TodosResponse>(listKey, (old) => {
          if (old === undefined) return old;
          return { items: applyTodoPatch(old.items, id, patch, today) };
        });
      });
    },
    onSuccess: (savedTodo, variables) => {
      const reversal = selectTodoReversal(variables);
      toasts.confirm(
        selectTodoUpdateToast(variables),
        reversal === null
          ? undefined
          : { labelKey: 'toast.undo', onAction: () => updateTodo.mutate(reversal) },
      );
      queryClient.setQueryData<TodosResponse>(todoKeys.list(list), (old) => {
        if (old === undefined) return old;
        return { items: replaceTodo(old.items, variables.id, savedTodo) };
      });
    },
    onError: (failure, _variables, snapshot) => {
      toasts.fail(failure, 'todo.error');
      restoreCaches(queryClient, snapshot);
    },
  });
  return updateTodo;
}

export function useRestoreTodo(list: TodoListName) {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  return useMutation({
    mutationFn: async (variables: TodoRestoration) => {
      const response = await selectTodoEndpoint(list).restorations.$post({
        json: { line: variables.line, position: variables.position },
      });
      if (!isResponseSuccessful(response)) throw await readApiError(response, 'todo');
      return await response.json();
    },
    onSuccess: (restoredTodo, variables) => {
      toasts.confirm(TODO_RESTORED_TOAST);
      queryClient.setQueryData<TodosResponse>(todoKeys.list(list), (old) => {
        if (old === undefined) return old;
        return { items: insertAt(old.items, variables.position, restoredTodo) };
      });
    },
    onError: (failure) => {
      toasts.fail(failure, 'todo.error');
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteTodo(list: TodoListName) {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  const restoreTodo = useRestoreTodo(list);
  return useMutation({
    scope: TODOS_WRITE_SCOPE,
    mutationFn: async (variables: { readonly id: string }) => {
      const response = await selectTodoEndpoint(list)[':id'].$delete({
        param: { id: variables.id },
      });
      if (!response.ok) throw await readApiError(response, 'todo');
      return await response.json();
    },
    onMutate: async (variables) => {
      const listKey = todoKeys.list(list);
      return await writeOverSnapshot(queryClient, [listKey], () => {
        queryClient.setQueryData<TodosResponse>(listKey, (old) => {
          if (old === undefined) return old;
          return { items: removeById(old.items, variables.id) };
        });
      });
    },
    onSuccess: (removal) => {
      toasts.confirm(TODO_DELETED_TOAST, {
        labelKey: 'toast.undo',
        onAction: () => {
          restoreTodo.mutate({
            line: removal.line,
            position: removal.position,
          });
        },
      });
    },
    onError: (failure, _variables, snapshot) => {
      toasts.fail(failure, 'todo.error');
      restoreCaches(queryClient, snapshot);
    },
  });
}

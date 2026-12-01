import { useMemo } from 'react';
import { useObservable } from '../../../hooks/useObservable.js';
import { getTagService } from '../services/tagService.js';

/** Active tags by name; with includeDeleted, deleted ones too (to resolve song tag ids). */
export function useTagList(options) {
  const includeDeleted = options?.includeDeleted ?? false;
  const observable = useMemo(() => getTagService().observeTags({ includeDeleted }), [includeDeleted]);
  return useObservable(observable);
}

/** Map of active tags by id, empty until loaded. */
export function useTagsById() {
  const { data } = useTagList();
  return useMemo(() => new Map((data ?? []).map((tag) => [tag.id, tag])), [data]);
}

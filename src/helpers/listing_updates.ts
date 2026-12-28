import {
  keepOwnFavorite,
  setFavoriteState,
  subscribeOwnFavorites,
} from "@/helpers/favorites";
import { api } from "@/plugins/api";
import { itemSupportsPlayLog } from "@/plugins/api/helpers";
import {
  EventType,
  type EventMessage,
  type MediaItemType,
} from "@/plugins/api/interfaces";

/**
 * Keep the rows of a listing current when their items are updated, removed,
 * played or liked. The rows are changed in place.
 *
 * :param getItems: Returns the rows, read again for every event.
 * :return: The function that ends the updates.
 */
export function subscribeListingUpdates(
  getItems: () => MediaItemType[],
): () => void {
  const unsubscribeMediaEvents = api.subscribe_multi(
    [
      EventType.MEDIA_ITEM_UPDATED,
      EventType.MEDIA_ITEM_DELETED,
      EventType.MEDIA_ITEM_PLAYED,
    ],
    (evt: EventMessage) => applyMediaItemEvent(getItems(), evt),
  );
  // the user's own like or dislike, wherever they made it. A listing can hold
  // the same item on more than one row (a playlist listing a track twice), and
  // every one of them shows the state.
  const unsubscribeFavorites = subscribeOwnFavorites((update) => {
    for (const item of getItems()) {
      if (item.uri == update.uri) setFavoriteState(item, update.favorite);
    }
  });
  return () => {
    unsubscribeMediaEvents();
    unsubscribeFavorites();
  };
}

function applyMediaItemEvent(items: MediaItemType[], evt: EventMessage) {
  if (evt.event == EventType.MEDIA_ITEM_DELETED) {
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i].uri == evt.object_id) items.splice(i, 1);
    }
    return;
  }
  const idx = items.findIndex((i) => i.uri == evt.object_id);
  if (idx < 0) return;
  if (evt.event == EventType.MEDIA_ITEM_UPDATED) {
    items[idx] = keepOwnFavorite(evt.data as MediaItemType, items[idx]);
  } else if (evt.event == EventType.MEDIA_ITEM_PLAYED) {
    const item = items[idx];
    if (!itemSupportsPlayLog(item)) return;
    const playData = evt.data as Record<string, unknown>;
    item.fully_played = playData["fully_played"] as boolean;
    item.resume_position_ms =
      ((playData["seconds_played"] as number) ?? 0) * 1000;
  }
}

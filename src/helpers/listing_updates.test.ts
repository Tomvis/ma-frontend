import {
  EventType,
  type EventMessage,
  type MediaItemType,
} from "@/plugins/api/interfaces";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { podcastEpisode } from "../../tests/fixtures/podcastEpisode";
import { track } from "../../tests/fixtures/track";
import { subscribeListingUpdates } from "./listing_updates";

type Listener = (evt: EventMessage) => void;

const { apiMock, storeMock, listeners } = vi.hoisted(() => {
  const listeners = new Set<Listener>();
  const listen = (_types: unknown, listener: Listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    apiMock: { subscribe: listen, subscribe_multi: listen },
    storeMock: { currentUser: { user_id: "me" } },
    listeners,
  };
});

vi.mock("@/plugins/api", () => ({ api: apiMock }));
vi.mock("@/plugins/store", () => ({ store: storeMock }));

function emit(event: EventType, object_id: string, data: unknown) {
  for (const listener of listeners) {
    listener({ event, object_id, data } as EventMessage);
  }
}

describe("subscribeListingUpdates", () => {
  beforeEach(() => listeners.clear());

  it("shows an updated item and keeps the user's own favorite", () => {
    const items: MediaItemType[] = [track({ item_id: "1", favorite: true })];
    subscribeListingUpdates(() => items);

    emit(
      EventType.MEDIA_ITEM_UPDATED,
      items[0].uri,
      track({ item_id: "1", name: "New name", favorite: null }),
    );

    expect(items[0]).toMatchObject({ name: "New name", favorite: true });
  });

  it("removes every row of a deleted item from the same array", () => {
    const items: MediaItemType[] = [
      track({ item_id: "1" }),
      track({ item_id: "2" }),
      track({ item_id: "1" }),
    ];
    subscribeListingUpdates(() => items);

    emit(EventType.MEDIA_ITEM_DELETED, items[0].uri, undefined);

    expect(items.map((item) => item.item_id)).toEqual(["2"]);
  });

  it("shows how far an episode was played", () => {
    const items: MediaItemType[] = [podcastEpisode()];
    subscribeListingUpdates(() => items);

    emit(EventType.MEDIA_ITEM_PLAYED, items[0].uri, {
      fully_played: true,
      seconds_played: 12,
    });

    expect(items[0]).toMatchObject({
      fully_played: true,
      resume_position_ms: 12000,
    });
  });

  it("shows the user's like on every row of the item", () => {
    const items = [track({ item_id: "1" }), track({ item_id: "1" })];
    subscribeListingUpdates(() => items);

    emit(EventType.FAVORITE_UPDATED, items[0].uri, {
      uri: items[0].uri,
      favorite: true,
      user_id: "me",
    });

    expect(items.map((item) => item.favorite)).toEqual([true, true]);
  });

  it("changes nothing once it is ended", () => {
    const items: MediaItemType[] = [track({ item_id: "1" })];
    subscribeListingUpdates(() => items)();

    emit(EventType.MEDIA_ITEM_DELETED, items[0].uri, undefined);

    expect(items).toHaveLength(1);
    expect(listeners.size).toBe(0);
  });
});

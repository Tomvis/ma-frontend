import ListenLaterButton from "@/components/album/ListenLaterButton.vue";
import { useListenLater } from "@/composables/useListenLater";
import { flushPromises, mount } from "@vue/test-utils";
import { toast } from "vue-sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { album } from "../../fixtures/album";

vi.mock("@/plugins/breakpoint", () => ({ isPhoneSizedScreen: () => false }));
vi.mock("@/plugins/i18n", () => ({ $t: (key: string) => key }));
vi.mock("vue-sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const listenLater = {
  isSaved: vi.fn(),
  prime: vi.fn(),
  toggle: vi.fn(),
  add: vi.fn(),
  remove: vi.fn(),
};
vi.mock("@/composables/useListenLater", () => ({
  useListenLater: vi.fn(() => listenLater),
}));

function mountButton(saved: boolean) {
  listenLater.isSaved.mockReturnValue(saved);
  return mount(ListenLaterButton, { props: { album: album() } });
}

describe("ListenLaterButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useListenLater).mockReturnValue(listenLater);
  });

  // a hero toggle, like the other album hero actions
  it("renders as a hero button that reports the saved state", () => {
    const unsaved = mountButton(false).get("button");
    expect(unsaved.classes()).toContain("detail-hero-button");
    expect(unsaved.attributes("aria-pressed")).toBe("false");
    expect(unsaved.attributes("aria-label")).toBe("listen_later.add");
    expect(unsaved.get("svg").classes()).toContain("lucide-bookmark-plus");

    const saved = mountButton(true).get("button");
    expect(saved.attributes("aria-pressed")).toBe("true");
    expect(saved.get("svg").classes()).toContain("lucide-bookmark-check");
  });

  it("primes the cache from the album it is given", () => {
    const wrapper = mountButton(false);
    expect(listenLater.prime.mock.calls[0][0]).toEqual(wrapper.props("album"));
  });

  it("toggles and toasts the result", async () => {
    listenLater.toggle.mockResolvedValue(true);
    const wrapper = mountButton(false);

    await wrapper.get("button").trigger("click");
    await flushPromises();

    expect(listenLater.toggle).toHaveBeenCalledWith(wrapper.props("album"));
    expect(toast.success).toHaveBeenCalledWith("listen_later.toast_added");
  });

  it("toasts a failed toggle", async () => {
    listenLater.toggle.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    await mountButton(true).get("button").trigger("click");
    await flushPromises();

    expect(toast.error).toHaveBeenCalledWith(
      "listen_later.toast_toggle_failed",
    );
  });
});

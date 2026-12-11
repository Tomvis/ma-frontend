<template>
  <DetailHeroButton
    :icon="saved ? BookmarkCheck : BookmarkPlus"
    :label="$t('listen_later.add')"
    :pressed="saved"
    @click="onClick"
  />
</template>

<script setup lang="ts">
import DetailHeroButton from "@/components/details/DetailHeroButton.vue";
import { useListenLater } from "@/composables/useListenLater";
import type { Album } from "@/plugins/api/interfaces";
import { $t } from "@/plugins/i18n";
import { BookmarkCheck, BookmarkPlus } from "@lucide/vue";
import { computed, watch } from "vue";
import { toast } from "vue-sonner";

// enhanced: the album hero's Listen Later toggle

interface Props {
  album: Album;
}
const props = defineProps<Props>();

const { isSaved, toggle, prime } = useListenLater();

// the server's flag is authoritative; the cache covers the optimistic flip so
// the icon changes on click
const saved = computed(() => isSaved(props.album));

// a watcher, not a one-shot prime: the hero is reused across album-to-album
// navigation
watch(() => props.album, prime, { immediate: true });

async function onClick() {
  try {
    const nowSaved = await toggle(props.album);
    toast.success(
      nowSaved
        ? $t("listen_later.toast_added")
        : $t("listen_later.toast_removed"),
    );
  } catch (err) {
    console.error(err);
    toast.error($t("listen_later.toast_toggle_failed"));
  }
}
</script>

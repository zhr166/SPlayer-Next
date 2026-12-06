<script setup lang="ts">
import { useSettingsStore } from "@/stores/settings";
import { useLiquidGlassEl } from "@/composables/useLiquidGlassEl";
import { useKaraokeVocal } from "@/composables/useKaraokeVocal";

const { t } = useI18n();
const settings = useSettingsStore();
const { enabled: karaokeEnabled, sliderValue, setSliderValue, toggle } = useKaraokeVocal();

const open = ref(false);
const rootRef = ref<HTMLElement | null>(null);
useLiquidGlassEl(rootRef, { filterId: "lgIos27Circle" });

/** 关闭弹层：点击外部或 Esc */
const onDocumentPointerDown = (event: PointerEvent): void => {
  if (!open.value) return;
  const root = rootRef.value;
  if (root && !root.contains(event.target as Node)) open.value = false;
};
const onKeydown = (event: KeyboardEvent): void => {
  if (event.key === "Escape") open.value = false;
};

onMounted(() => {
  document.addEventListener("pointerdown", onDocumentPointerDown, true);
  document.addEventListener("keydown", onKeydown);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocumentPointerDown, true);
  document.removeEventListener("keydown", onKeydown);
});

/** 切换歌词辅助显示 */
const toggleTranslation = (): void => {
  settings.lyric.showTranslation = !settings.lyric.showTranslation;
};
const toggleRomanization = (): void => {
  settings.lyric.showRomanization = !settings.lyric.showRomanization;
};

/** K 歌滑杆输入 */
const onVocalInput = (event: Event): void => {
  const value = Number((event.target as HTMLInputElement).value);
  if (Number.isFinite(value)) setSliderValue(value);
};
</script>

<template>
  <div ref="rootRef" class="relative flex flex-col items-center gap-2">
    <SButton
      type="cover"
      variant="secondary"
      circle
      :size="38"
      class="shadow-lg backdrop-blur-xl"
      :class="open || karaokeEnabled ? 'text-primary' : 'text-cover/80'"
      :title="t('player.lyricTools')"
      :aria-label="t('player.lyricTools')"
      :aria-expanded="open"
      @click="open = !open"
    >
      <template #icon><IconLucideWandSparkles /></template>
    </SButton>

    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-1 scale-95"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0 translate-y-1 scale-95"
    >
      <div
        v-if="open"
        class="absolute right-0 top-11 z-30 w-64 rounded-2xl border border-on-surface/15 bg-surface-panel/90 p-3 text-on-surface shadow-2xl backdrop-blur-2xl"
      >
        <p class="px-1 pb-2 text-xs font-medium text-on-surface/55">
          {{ t("player.lyricTools") }}
        </p>

        <button
          type="button"
          class="flex w-full items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-on-surface/10"
          @click="toggleTranslation"
        >
          <span>{{ t("settings.showTranslation.label") }}</span>
          <span
            class="h-5 w-9 rounded-full p-0.5 transition-colors"
            :class="settings.lyric.showTranslation ? 'bg-primary' : 'bg-on-surface/20'"
          >
            <span
              class="block size-4 rounded-full bg-white transition-transform"
              :class="settings.lyric.showTranslation ? 'translate-x-4' : 'translate-x-0'"
            />
          </span>
        </button>

        <button
          type="button"
          class="flex w-full items-center justify-between rounded-lg px-2 py-2 text-sm hover:bg-on-surface/10"
          @click="toggleRomanization"
        >
          <span>{{ t("settings.showRomanization.label") }}</span>
          <span
            class="h-5 w-9 rounded-full p-0.5 transition-colors"
            :class="settings.lyric.showRomanization ? 'bg-primary' : 'bg-on-surface/20'"
          >
            <span
              class="block size-4 rounded-full bg-white transition-transform"
              :class="settings.lyric.showRomanization ? 'translate-x-4' : 'translate-x-0'"
            />
          </span>
        </button>

        <div class="mt-2 border-t border-on-surface/10 pt-2">
          <div class="flex items-center justify-between px-1">
            <span class="text-sm">{{ t("settings.karaokeEnabled.label") }}</span>
            <button
              type="button"
              class="rounded-full px-3 py-1 text-xs"
              :class="
                karaokeEnabled ? 'bg-primary text-white' : 'bg-on-surface/15 text-on-surface/70'
              "
              @click="toggle()"
            >
              {{ karaokeEnabled ? "ON" : "OFF" }}
            </button>
          </div>
          <div v-if="karaokeEnabled" class="mt-2 flex items-center gap-2 px-1">
            <IconLucideMic2 class="size-4 shrink-0 text-on-surface/55" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              :value="sliderValue"
              class="h-1.5 w-full cursor-pointer accent-primary"
              :aria-label="t('settings.karaokeEnabled.label')"
              @input="onVocalInput"
            />
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

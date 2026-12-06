<script setup lang="ts">
import { useSettingsStore } from "@/stores/settings";
import { useLiquidGlassEl } from "@/composables/useLiquidGlassEl";
import { applyExactGlass, clearExactGlass } from "@/composables/useLiquidGlassWidget";
import IconSpAmTranslate from "~icons/sp/am-translate";
import { useKaraokeVocal } from "@/composables/useKaraokeVocal";

const { t } = useI18n();
const settings = useSettingsStore();
const { enabled: karaokeEnabled, sliderValue, setSliderValue, toggle, disable } = useKaraokeVocal();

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

/** K 歌胶囊：按压拖动调节，轻点切换 */
const pillRef = ref<HTMLElement | null>(null);
const translationButtonRef = ref<HTMLElement | null>(null);
let pillPressing = false;
let wasEnabledOnDown = false;
let pillStartY = 0;
let pillDragged = false;

/** 按指针垂直位置更新人声音量 */
const updateFromPointer = (event: PointerEvent): void => {
  const rect = pillRef.value?.getBoundingClientRect();
  if (!rect || rect.height <= 0) return;
  setSliderValue(1 - (event.clientY - rect.top) / rect.height);
};

/** 释放指针捕获 */
const releasePillCapture = (event: PointerEvent): void => {
  const target = event.currentTarget as HTMLElement | null;
  if (target?.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId);
};

const onPillDown = (event: PointerEvent): void => {
  if (event.button !== 0) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  pillPressing = true;
  wasEnabledOnDown = karaokeEnabled.value;
  pillStartY = event.clientY;
  pillDragged = false;
};

const onPillMove = (event: PointerEvent): void => {
  if (!pillPressing || !wasEnabledOnDown) return;
  if (!pillDragged && Math.abs(event.clientY - pillStartY) > 5) pillDragged = true;
  if (pillDragged) updateFromPointer(event);
};

const onPillUp = (event: PointerEvent): void => {
  if (!pillPressing) return;
  pillPressing = false;
  releasePillCapture(event);
  if (!wasEnabledOnDown) toggle();
  else if (!pillDragged) disable();
  pillDragged = false;
};

/** K 歌胶囊的液态玻璃光学参数 */
const PILL_GLASS_OPTS = {
  bezel: 8,
  thick: 160,
  ior: 1.62,
  blur: 16,
  sat: 4.8,
  specOp: 1.22,
  refr: 2.3,
  rimBoost: 1.4,
  rimStyle: "vertical",
  fixed: true,
} as const;

let pillGlassTimer: ReturnType<typeof setTimeout> | undefined;
let translationGlassTimer: ReturnType<typeof setTimeout> | undefined;

/** 当前是否有翻译/音译开启 */
const subLyricActive = computed(
  () => settings.lyric.showTranslation || settings.lyric.showRomanization,
);

/** 按开启态同步 K 歌按钮/胶囊的精确折射 */
const syncPillGlass = (): void => {
  const el = pillRef.value;
  if (!el) return;
  if (settings.appearance.uiStyle !== "liquidGlass") {
    clearExactGlass(el);
    return;
  }
  applyExactGlass(el, karaokeEnabled.value ? "amKaraokePill" : "amKaraokeBtn", PILL_GLASS_OPTS);
};

/** 等展开/收起过渡结束后再测量，避免逐帧重建滤镜 */
const schedulePillGlassSync = (): void => {
  clearTimeout(pillGlassTimer);
  pillGlassTimer = setTimeout(syncPillGlass, 280);
};

/** 同步翻译按钮的精确折射 */
const syncTranslationGlass = (): void => {
  const el = translationButtonRef.value;
  if (!el) return;
  if (settings.appearance.uiStyle !== "liquidGlass") {
    clearExactGlass(el);
    return;
  }
  applyExactGlass(
    el,
    subLyricActive.value ? "amTranslateActive" : "amTranslateBtn",
    PILL_GLASS_OPTS,
  );
};

const scheduleTranslationGlassSync = (): void => {
  clearTimeout(translationGlassTimer);
  translationGlassTimer = setTimeout(syncTranslationGlass, 120);
};

watch(
  [translationButtonRef, subLyricActive, () => settings.appearance.uiStyle],
  scheduleTranslationGlassSync,
  { immediate: true, flush: "post" },
);

watch([pillRef, karaokeEnabled, () => settings.appearance.uiStyle], schedulePillGlassSync, {
  immediate: true,
  flush: "post",
});

onBeforeUnmount(() => {
  clearTimeout(pillGlassTimer);
  clearTimeout(translationGlassTimer);
  clearExactGlass(pillRef.value);
  clearExactGlass(translationButtonRef.value);
});

const onPillCancel = (event: PointerEvent): void => {
  pillPressing = false;
  pillDragged = false;
  releasePillCapture(event);
};
</script>

<template>
  <div ref="rootRef" class="relative flex flex-col items-center gap-2">
    <div
      ref="pillRef"
      tabindex="0"
      class="relative touch-none select-none cursor-pointer overflow-hidden rounded-full border-0 bg-white/10 text-white shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.96),inset_0_-1px_0.5px_rgba(255,255,255,0.86),0_6px_18px_rgba(0,0,0,0.24)] outline-none backdrop-blur-xl transition-[width,height,background-color] duration-250 ease-out"
      :class="karaokeEnabled ? 'h-24 w-10' : 'size-10'"
      :role="karaokeEnabled ? 'slider' : 'button'"
      :aria-orientation="karaokeEnabled ? 'vertical' : undefined"
      :aria-label="t('player.karaoke')"
      :title="t('player.karaoke')"
      :aria-pressed="karaokeEnabled"
      :aria-valuenow="karaokeEnabled ? Math.round(sliderValue * 100) : undefined"
      :aria-valuemin="karaokeEnabled ? 0 : undefined"
      :aria-valuemax="karaokeEnabled ? 100 : undefined"
      @pointerdown="onPillDown"
      @pointermove="onPillMove"
      @pointerup="onPillUp"
      @pointercancel="onPillCancel"
      @contextmenu.prevent="disable()"
    >
      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 bg-white/95 transition-[height,opacity] duration-150"
        :class="karaokeEnabled ? 'opacity-100' : 'opacity-0'"
        :style="{ height: `${Math.round(sliderValue * 100)}%` }"
      />
      <IconSpAmKaraoke
        class="pointer-events-none absolute bottom-1.5 left-1/2 size-6 -translate-x-1/2"
        :class="karaokeEnabled && sliderValue >= 0.22 ? 'text-[#3f3b38]' : 'text-white'"
      />
    </div>

    <div ref="translationButtonRef" class="rounded-full">
      <SButton
        type="cover"
        variant="secondary"
        circle
        :size="38"
        :class="[
          open || subLyricActive ? 'text-primary' : 'text-cover/80',
          settings.appearance.uiStyle === 'liquidGlass'
            ? 'bg-transparent! shadow-none'
            : 'shadow-lg backdrop-blur-xl',
        ]"
        :title="t('player.lyricTranslationToggle')"
        :aria-label="t('player.lyricTranslationToggle')"
        :aria-expanded="open"
        @click="open = !open"
      >
        <template #icon><IconSpAmTranslate /></template>
      </SButton>
    </div>

    <Transition
      enter-active-class="transition-[opacity,transform,backdrop-filter] duration-300 ease-[cubic-bezier(0.22,1.2,0.36,1)]"
      enter-from-class="origin-top-right scale-88 translate-y-2 opacity-0 backdrop-blur-none"
      leave-active-class="transition-[opacity,transform,backdrop-filter] duration-180 ease-in"
      leave-to-class="origin-top-right scale-94 -translate-y-1 opacity-0 backdrop-blur-none"
    >
      <div
        v-if="open"
        class="absolute right-0 top-11 z-30 w-64 origin-top-right rounded-2xl border border-on-surface/15 bg-surface-panel/72 p-3 text-on-surface backdrop-saturate-150 shadow-2xl backdrop-blur-2xl will-change-transform"
      >
        <p class="px-1 pb-2 text-xs font-medium text-on-surface/55">
          {{ t("player.lyricTools") }}
        </p>

        <button
          type="button"
          class="flex w-full appearance-none items-center justify-between rounded-xl border border-solid border-white/15 bg-white/10 px-2.5 py-2 text-sm text-on-surface transition-colors hover:bg-white/15"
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
          class="flex w-full appearance-none items-center justify-between rounded-xl border border-solid border-white/15 bg-white/10 px-2.5 py-2 text-sm text-on-surface transition-colors hover:bg-white/15"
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
      </div>
    </Transition>
  </div>
</template>

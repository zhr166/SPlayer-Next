<script setup lang="ts">
import { useSettingsStore } from "@/stores/settings";
import { useLiquidGlassEl } from "@/composables/useLiquidGlassEl";
import { useKaraokeVocal } from "@/composables/useKaraokeVocal";
import { applyExactGlass, clearExactGlass } from "@/composables/useLiquidGlassWidget";

const { t } = useI18n();
const settings = useSettingsStore();
const { enabled: karaokeEnabled, sliderValue, setSliderValue, toggle, disable } = useKaraokeVocal();

const rootRef = ref<HTMLElement | null>(null);
useLiquidGlassEl(rootRef, { filterId: "lgIos27Circle" });

/** K 歌胶囊：按压拖动调节，轻点切换 */
const pillRef = ref<HTMLElement | null>(null);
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

const onPillCancel = (event: PointerEvent): void => {
  pillPressing = false;
  pillDragged = false;
  releasePillCapture(event);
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

watch(
  [
    pillRef,
    karaokeEnabled,
    () => settings.appearance.uiStyle,
    () => settings.appearance.liquidGlassPerformance,
  ],
  schedulePillGlassSync,
  {
    immediate: true,
    flush: "post",
  },
);

onBeforeUnmount(() => {
  clearTimeout(pillGlassTimer);
  clearExactGlass(pillRef.value);
});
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
  </div>
</template>

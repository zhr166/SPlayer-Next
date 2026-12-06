<script setup lang="ts">
import { useStatusStore } from "@/stores/status";
import { useMediaStore } from "@/stores/media";
import { useSettingsStore } from "@/stores/settings";
import { usePortraitMode } from "@/composables/usePortraitMode";
import { useSwipeGesture } from "@/composables/useSwipeGesture";
import { setPlayerExpanded } from "@/services/playerTransition";
import * as player from "@/core/player";
import PlayerComments from "../../shared/PlayerComments.vue";
import AppleBarIcons from "./AppleBarIcons.vue";
import AppleLyricTools from "./AppleLyricTools.vue";
import "./amllMediaButton.css";

const status = useStatusStore();
const media = useMediaStore();
const settings = useSettingsStore();
const { isPortrait } = usePortraitMode();
const portraitCoverRef = ref<HTMLElement | null>(null);
const collapseHandleRef = ref<HTMLElement | null>(null);
const portraitMotionReady = ref(false);
const landscapeMotionReady = ref(false);

/** 竖屏封面手势：左右切歌，下滑收起播放器 */
useSwipeGesture(collapseHandleRef, {
  threshold: 42,
  ignoreInteractiveTargets: false,
  onSwipe: (direction) => {
    if (direction === "down") setPlayerExpanded(false);
  },
});

useSwipeGesture(portraitCoverRef, {
  threshold: 52,
  onSwipe: (direction) => {
    if (direction === "down") setPlayerExpanded(false);
    else if (direction === "left") void player.nextTrack();
    else if (direction === "right") void player.prevTrack();
  },
});
const { showLyric, isPlaying } = storeToRefs(status);

const hasLyric = computed(() => media.parsedLyric.length > 0 || media.lyricLoading);

/** 不看队列时信息列是否居中 */
const centeredWithoutQueue = computed(() => !showLyric.value || !hasLyric.value);

/** 歌词隐藏或无歌词时，信息列平移到屏幕中央 */
const infoCentered = computed(() => !status.fullQueueOpen && centeredWithoutQueue.value);

const lyricVisible = computed(() => showLyric.value && hasLyric.value && !status.fullQueueOpen);

/** 竖屏沉浸封面：always 或 dynamic 且存在动态封面时生效 */
const portraitImmersive = computed(
  () =>
    settings.player.portraitImmersiveCover !== "off" &&
    (settings.player.portraitImmersiveCover === "always" || portraitMotionReady.value),
);

/** 横屏沉浸封面：always 或 dynamic 且存在动态封面时生效 */
const landscapeImmersive = computed(
  () =>
    settings.player.landscapeImmersiveCover !== "off" &&
    (settings.player.landscapeImmersiveCover === "always" || landscapeMotionReady.value),
);

/** 全屏内嵌评论布局：off 关闭、half 左半屏、full 全屏 */
const commentsMode = computed<"off" | "half" | "full">(() => {
  if (!status.fullCommentsOpen) return "off";
  return media.parsedLyric.length > 0 && showLyric.value ? "half" : "full";
});

/** 歌词面板正在过渡：只有这段时间才给合成层提示，空闲时保持可混合 */
const lyricTransitioning = ref(false);
let lyricTransitionTimer: ReturnType<typeof setTimeout> | undefined;

watch(lyricVisible, () => {
  lyricTransitioning.value = true;
  if (lyricTransitionTimer) clearTimeout(lyricTransitionTimer);
  lyricTransitionTimer = setTimeout(() => {
    lyricTransitioning.value = false;
    lyricTransitionTimer = undefined;
  }, 520);
});

onBeforeUnmount(() => {
  if (lyricTransitionTimer) clearTimeout(lyricTransitionTimer);
});
</script>

<template>
  <template v-if="isPortrait">
    <PlayerTopBar />
    <div class="absolute inset-0 flex flex-col px-5 pb-28 pt-16">
      <div class="relative flex min-h-0 flex-1 items-center justify-center">
        <Transition name="am-portrait-fade" mode="out-in">
          <div v-if="lyricVisible" key="lyrics" class="size-full">
            <PlayerLyric :visible="lyricVisible" />
            <LyricActions />
          </div>
          <div
            v-else
            key="cover"
            ref="portraitCoverRef"
            class="portrait-cover-stage touch-pan-y"
            :data-immersive="portraitImmersive ? 'true' : 'false'"
          >
            <PlayerCover
              class="size-full [transition:transform_500ms_cubic-bezier(0.34,1.56,0.64,1),box-shadow_500ms_ease-out]"
              :class="[
                portraitImmersive
                  ? 'rounded-none'
                  : 'rounded-2xl shadow-[0_0_20px_10px_rgba(0,0,0,0.1)]',
                isPlaying ? 'scale-100' : 'scale-90',
              ]"
              @motion-ready="portraitMotionReady = $event"
            />
            <div
              class="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/35 transition-opacity duration-500"
              :class="portraitImmersive ? 'opacity-100' : 'opacity-0'"
            />
          </div>
        </Transition>
      </div>
      <div class="shrink-0 pt-3">
        <AppleControls />
      </div>
    </div>
    <Transition name="am-portrait-queue">
      <div
        v-if="status.fullQueueOpen"
        class="absolute inset-0 z-30 flex flex-col bg-black/40 px-3 pb-24 pt-14 backdrop-blur-xl"
      >
        <div class="min-h-0 flex-1">
          <QueuePanel compact @close="status.fullQueueOpen = false" />
        </div>
      </div>
    </Transition>
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex h-24 items-start px-6 pt-2"
    >
      <AppleBarIcons class="pointer-events-auto" mode="portrait" />
    </div>
  </template>
  <template v-else>
    <PlayerTopBar />
    <!-- 收起把手：与主分支一致，窗口顶部居中 -->
    <div class="app-no-drag absolute top-4 left-1/2 -translate-x-1/2 z-20">
      <AppleThumb />
    </div>
    <div class="landscape-root absolute inset-0">
      <!-- 左侧可变形封面舞台：方形卡片 ↔ 左上角羽化沉浸封面 -->
      <div
        class="landscape-cover-stage pointer-events-none"
        :data-immersive="landscapeImmersive ? 'true' : 'false'"
        :data-solo="!landscapeImmersive && infoCentered ? 'true' : 'false'"
        :data-paused="!landscapeImmersive && !isPlaying ? 'true' : 'false'"
        :class="status.fullCommentsOpen ? 'opacity-0' : 'opacity-100'"
      >
        <div
          class="landscape-cover-mask relative size-full overflow-hidden rounded-[inherit]"
          :class="{ 'landscape-cover-mask--active': landscapeImmersive }"
          :data-immersive="landscapeImmersive ? 'true' : 'false'"
        >
          <PlayerCover
            class="size-full [&_img]:!object-cover [&_video]:!object-cover [transition:transform_500ms_cubic-bezier(0.34,1.56,0.64,1),box-shadow_500ms_ease-out]"
            :class="[
              landscapeImmersive
                ? 'rounded-none'
                : 'rounded-xl shadow-[0_0_20px_10px_rgba(0,0,0,0.1)]',
              !landscapeImmersive && !isPlaying ? 'scale-90' : 'scale-100',
            ]"
            @motion-ready="landscapeMotionReady = $event"
          />
          <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent via-45% to-black/50 transition-opacity duration-600"
            :class="landscapeImmersive ? 'opacity-100' : 'opacity-0'"
          />
        </div>
      </div>

      <!-- 左侧播控栏：沉浸态下移到底缘 -->
      <div
        class="landscape-controls-stage"
        :data-immersive="landscapeImmersive ? 'true' : 'false'"
        :data-solo="!landscapeImmersive && infoCentered ? 'true' : 'false'"
        :class="status.fullCommentsOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'"
      >
        <AppleControls />
      </div>
      <!-- 右侧工具、歌词、评论与队列 -->
      <div class="pointer-events-none absolute inset-x-0 top-14 bottom-16 z-10">
        <!-- 右上歌词工具 -->
        <div class="pointer-events-auto absolute top-0 right-3.5 z-30">
          <AppleLyricTools />
        </div>
        <!-- 右侧歌词 -->
        <div
          class="group absolute inset-y-0 right-0 w-[55%] pr-20 flex flex-col transition-opacity duration-500 ease-[cubic-bezier(0.5,0,0.5,1)]"
          :class="[
            lyricVisible && commentsMode !== 'full'
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none',
            lyricTransitioning && '[will-change:opacity]',
          ]"
        >
          <PlayerLyric :visible="lyricVisible" />
          <LyricActions />
        </div>
        <!-- 全屏内嵌评论：AM 布局与经典模式一致 -->
        <PlayerComments
          class="pointer-events-auto"
          :mode="commentsMode === 'full' ? 'full' : 'half'"
          width="45%"
        />
        <!-- 播放队列 -->
        <div
          class="absolute inset-y-0 right-0 w-[55%] pl-4 py-6 flex items-center"
          :class="status.fullQueueOpen ? 'pointer-events-auto' : 'pointer-events-none'"
        >
          <!-- 封面需移开时延后淡入 -->
          <Transition
            :enter-active-class="`transition-opacity duration-500 ${centeredWithoutQueue ? 'delay-250' : ''}`"
            enter-from-class="opacity-0"
            leave-active-class="transition-opacity duration-500"
            leave-to-class="opacity-0"
          >
            <div v-if="status.fullQueueOpen" class="w-full h-full">
              <QueuePanel @close="status.fullQueueOpen = false" />
            </div>
          </Transition>
        </div>
      </div>
    </div>
    <!-- 底部功能栏：隔空投送 / 评论 / 歌词 / 播放列表 -->
    <div class="pointer-events-none absolute inset-x-0 bottom-4 z-10 h-16 px-9">
      <AppleBarIcons class="pointer-events-auto" mode="landscape" />
    </div>
  </template>
</template>

<style scoped>
.landscape-immersive-bg {
  overflow: hidden;
  border-radius: 0 24px 24px 0;
  mask-image: linear-gradient(to right, black 0%, black 45%, transparent 100%);
}

.landscape-immersive-bg :deep(img) {
  transform: scale(1.08);
  filter: saturate(1.15) brightness(0.72) blur(2px);
}

.portrait-cover-stage {
  position: relative;
  width: min(86vw, 46vh);
  aspect-ratio: 1;
  transition:
    width 520ms cubic-bezier(0.22, 1, 0.36, 1),
    height 520ms cubic-bezier(0.22, 1, 0.36, 1),
    border-radius 520ms cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 520ms ease;
}

.portrait-cover-stage[data-immersive="true"] {
  width: 100%;
  flex: 1;
  aspect-ratio: auto;
  border-radius: 0;
  mask-image: linear-gradient(to bottom, black 0%, black 58%, transparent 100%);
}

.am-portrait-fade-enter-active,
.am-portrait-fade-leave-active {
  transition:
    opacity 260ms ease,
    transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.am-portrait-fade-enter-from {
  opacity: 0;
  transform: translateY(8px) scale(0.985);
}

.am-portrait-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.99);
}

.am-portrait-queue-enter-active,
.am-portrait-queue-leave-active {
  transition:
    opacity 240ms ease,
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.am-portrait-queue-enter-from,
.am-portrait-queue-leave-to {
  opacity: 0;
  transform: translateY(14px);
}

/* AM 布局按钮去掉圆角、背景色块与模糊合成层 */
:deep(.s-button) {
  border-radius: 0 !important;
  background: transparent !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  box-shadow: none !important;
}
</style>

<style scoped>
.landscape-root {
  --apple-left-inset: clamp(44px, 5vw, 84px);
  --apple-col-w: min(48vh, 34vw);
  --apple-stack-top: max(
    56px,
    calc(56px + (100% - 120px - var(--apple-col-w) - 3.2vh - 220px) / 2)
  );
  --apple-solo-shift: calc(50vw - var(--apple-col-w) / 2 - var(--apple-left-inset));
}

.landscape-cover-stage {
  position: absolute;
  top: var(--apple-stack-top);
  left: var(--apple-left-inset);
  width: var(--apple-col-w);
  height: var(--apple-col-w);
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.38);
  z-index: 10;
  transition:
    top 620ms cubic-bezier(0.22, 1, 0.36, 1),
    left 620ms cubic-bezier(0.22, 1, 0.36, 1),
    width 620ms cubic-bezier(0.22, 1, 0.36, 1),
    height 620ms cubic-bezier(0.22, 1, 0.36, 1),
    border-radius 620ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 520ms cubic-bezier(0.5, 0, 0.5, 1);
}

.landscape-cover-stage[data-solo="true"] {
  transform: translateX(var(--apple-solo-shift));
}

.landscape-cover-stage[data-paused="true"] {
  transform: translateX(0) scale(0.91);
}

.landscape-cover-stage[data-solo="true"][data-paused="true"] {
  transform: translateX(var(--apple-solo-shift)) scale(0.91);
}

.landscape-cover-stage[data-immersive="true"] {
  top: 0;
  left: 0;
  width: min(52%, 76vh);
  height: 72%;
  border-radius: 0;
  box-shadow: none;
  transform: none;
  z-index: 0;
}

.landscape-cover-mask {
  --immersive-feather: 0;
  transition: --immersive-feather 620ms cubic-bezier(0.22, 1, 0.36, 1);
}

.landscape-cover-mask[data-immersive="true"] {
  --immersive-feather: 1;
}

.landscape-cover-mask--active {
  mask-image:
    linear-gradient(
      to right,
      rgb(0 0 0 / 1) 0%,
      rgb(0 0 0 / 1) 66%,
      rgb(0 0 0 / calc(1 - 0.32 * var(--immersive-feather))) 80%,
      rgb(0 0 0 / calc(1 - 0.78 * var(--immersive-feather))) 92%,
      rgb(0 0 0 / calc(1 - var(--immersive-feather))) 100%
    ),
    linear-gradient(
      to bottom,
      rgb(0 0 0 / 1) 0%,
      rgb(0 0 0 / 1) 54%,
      rgb(0 0 0 / calc(1 - 0.3 * var(--immersive-feather))) 72%,
      rgb(0 0 0 / calc(1 - 0.78 * var(--immersive-feather))) 88%,
      rgb(0 0 0 / calc(1 - var(--immersive-feather))) 100%
    );
  mask-composite: intersect;
}

.landscape-controls-stage {
  position: absolute;
  top: calc(var(--apple-stack-top) + var(--apple-col-w) + 3.2vh);
  left: var(--apple-left-inset);
  width: var(--apple-col-w);
  z-index: 10;
  transition:
    top 620ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 500ms cubic-bezier(0.5, 0, 0.5, 1);
}

.landscape-controls-stage[data-solo="true"] {
  transform: translateX(var(--apple-solo-shift));
}

.landscape-controls-stage[data-immersive="true"] {
  top: calc(100% - clamp(84px, 10.5vh, 112px) - 220px);
  transform: none;
}
</style>

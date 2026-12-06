<script setup lang="ts">
import { useStatusStore } from "@/stores/status";
import { useMediaStore } from "@/stores/media";
import { useSettingsStore } from "@/stores/settings";
import { useFullPlayer } from "../../context";
import PlayerComments from "../../shared/PlayerComments.vue";
import "./amllMediaButton.css";

const status = useStatusStore();
const media = useMediaStore();
const settings = useSettingsStore();
const { showLyric, isPlaying } = storeToRefs(status);
const { onBarEnter, onBarLeave } = useFullPlayer();

const hasLyric = computed(() => media.parsedLyric.length > 0 || media.lyricLoading);

/** 不看队列时信息列是否居中 */
const centeredWithoutQueue = computed(() => !showLyric.value || !hasLyric.value);

/** 歌词隐藏或无歌词时，信息列平移到屏幕中央 */
const infoCentered = computed(() => !status.fullQueueOpen && centeredWithoutQueue.value);

const lyricVisible = computed(() => showLyric.value && hasLyric.value && !status.fullQueueOpen);

const hasTrack = computed(() => !!media.track);
/** 横屏沉浸封面：always 或 dynamic 且存在动态封面时生效 */
const landscapeImmersive = computed(
  () =>
    settings.player.landscapeImmersiveCover !== "off" &&
    (settings.player.landscapeImmersiveCover === "always" ||
      settings.player.motionCoverSource !== "off"),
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

const toggleLyric = (): void => {
  if (status.fullQueueOpen) {
    status.fullQueueOpen = false;
    showLyric.value = true;
  } else {
    showLyric.value = !showLyric.value;
  }
};

/** 切换播放队列 */
const toggleQueue = (): void => {
  status.fullQueueOpen = !status.fullQueueOpen;
};
</script>

<template>
  <PlayerTopBar />
  <!-- 收起把手：与主分支一致，窗口顶部居中 -->
  <div class="app-no-drag absolute top-4 left-1/2 -translate-x-1/2 z-20">
    <AppleThumb />
  </div>
  <div class="landscape-root absolute top-14 inset-x-0 bottom-16">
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
          class="size-full [&_img]:!object-cover [&_video]:!object-cover"
          :class="!landscapeImmersive && !isPlaying ? 'scale-95' : 'scale-100'"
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
    <!-- 右侧歌词 -->
    <div
      class="group absolute inset-y-0 right-0 w-[55%] pr-20 flex flex-col transition-opacity duration-500 ease-[cubic-bezier(0.5,0,0.5,1)]"
      :class="[
        lyricVisible && commentsMode !== 'full' ? 'opacity-100' : 'opacity-0 pointer-events-none',
        lyricTransitioning && '[will-change:opacity]',
      ]"
    >
      <PlayerLyric :visible="lyricVisible" />
      <LyricActions />
    </div>
    <!-- 全屏内嵌评论：AM 布局与经典模式一致 -->
    <PlayerComments :mode="commentsMode === 'full' ? 'full' : 'half'" width="45%" />
    <!-- 播放队列 -->
    <div
      class="absolute inset-y-0 right-0 w-[55%] pl-4 py-6 flex items-center"
      :class="status.fullQueueOpen ? '' : 'pointer-events-none'"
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
  <!-- 右下角开关 -->
  <div
    data-player-layout="bottom-bar"
    class="absolute bottom-4 right-0 h-16 z-10 flex items-center gap-9 pr-9"
    @mouseenter="onBarEnter"
    @mouseleave="onBarLeave"
  >
    <SButton
      type="cover"
      :variant="status.fullCommentsOpen ? 'tertiary' : 'text'"
      size="auto"
      class="opacity-45 hover:opacity-80"
      :disabled="!hasTrack"
      @click="status.toggleFullComments"
    >
      <IconLucideMessageCircle class="size-9" />
    </SButton>
    <SButton
      type="cover"
      variant="text"
      size="auto"
      class="opacity-45 hover:opacity-80"
      :disabled="!hasLyric"
      @click="toggleLyric"
    >
      <IconSpAmLyricsActive v-if="lyricVisible" class="size-9" />
      <IconSpAmLyrics v-else class="size-9" />
    </SButton>
    <!-- FM模式下无播放列表，应禁用此按钮 -->
    <SButton
      v-if="!status.fmMode"
      type="cover"
      variant="text"
      size="auto"
      class="opacity-45 hover:opacity-80"
      @click="toggleQueue"
    >
      <IconSpAmPlaylistActive v-if="status.fullQueueOpen" class="size-9" />
      <IconSpAmPlaylist v-else class="size-9" />
    </SButton>
  </div>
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
</style>

<style scoped>
.landscape-root {
  --apple-left-inset: clamp(44px, 5vw, 84px);
  --apple-col-w: min(48vh, 34vw);
  --apple-stack-top: max(40px, calc(40px + (100% - 80px - var(--apple-col-w) - 3.2vh - 220px) / 2));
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

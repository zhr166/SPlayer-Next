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
  <div class="absolute top-14 inset-x-0 bottom-16">
    <!-- 横屏沉浸封面背景 -->
    <div v-if="landscapeImmersive" class="landscape-immersive-bg absolute inset-0 -z-1">
      <SImg
        v-if="media.track?.cover"
        :src="media.track.cover"
        :alt="media.track.title ?? ''"
        class="size-full object-cover"
      />
      <div class="absolute inset-0 bg-gradient-to-r from-black/25 via-black/45 to-surface/95" />
    </div>
    <!-- 左侧封面与控制 -->
    <div
      class="absolute inset-y-0 left-0 w-[45%] flex items-center justify-center transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.5,0,0.5,1)]"
      :class="status.fullCommentsOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'"
      :style="{ transform: infoCentered ? 'translateX(calc(50vw - 50%))' : undefined }"
    >
      <div class="w-[min(50vh,38vw)] flex flex-col items-center gap-[4vh]">
        <PlayerCover
          class="w-full aspect-square rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.3)] [transition:transform_500ms_cubic-bezier(0.34,1.56,0.64,1),box-shadow_500ms_ease-out]"
          :class="isPlaying ? 'scale-100' : 'scale-90'"
        />
        <AppleControls />
      </div>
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

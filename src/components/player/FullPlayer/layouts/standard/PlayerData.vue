<script setup lang="ts">
import type { Artist } from "@shared/types/player";
import type { SSelectOption } from "@/components/ui/SSelect.vue";
import type { QualityLevel } from "@/utils/quality";
import { useLyricTrackManagerDialog } from "@/composables/useLyricTrackManagerDialog";
import { useMotionCoverManagerDialog } from "@/composables/useMotionCoverManagerDialog";
import { useMediaStore } from "@/stores/media";
import { useSettingsStore } from "@/stores/settings";
import { useStatusStore } from "@/stores/status";
import { getQualityLabel, getQualityLevel } from "@/utils/quality";
import {
  canNavigateToResource,
  navigateToResource,
  type ResourceNavigationTarget,
} from "@/utils/navigate";
import { getValidArtists } from "@shared/utils/track";
import * as player from "@/core/player";

const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    /** 对齐方式 */
    align?: "center" | "left" | "right";
    /** 简单模式 */
    simple?: boolean;
  }>(),
  {
    align: "center",
    simple: false,
  },
);

const media = useMediaStore();
const settings = useSettingsStore();
const status = useStatusStore();
const lyricManager = useLyricTrackManagerDialog();
const motionCoverManager = useMotionCoverManagerDialog();

/** 加载中的歌曲 */
const displayTrack = computed(() => media.track ?? status.currentTrack);
const artists = computed(() => getValidArtists(displayTrack.value?.artists));

/** 生成歌手详情页跳转目标 */
const artistTarget = (artist: Artist): ResourceNavigationTarget => ({
  type: "artist",
  source: displayTrack.value?.source,
  id: artist.id,
  name: artist.name,
});

/** 歌手是否可跳转 */
const isArtistLinkable = (artist: Artist): boolean => canNavigateToResource(artistTarget(artist));

/** 当前专辑详情页跳转目标 */
const albumTarget = computed<ResourceNavigationTarget | null>(() => {
  const track = displayTrack.value;
  if (!track?.album?.name) return null;
  return {
    type: "album",
    source: track.source,
    id: track.album.id,
    name: track.album.name,
  };
});

/** 专辑是否可跳转 */
const isAlbumLinkable = computed(() =>
  albumTarget.value ? canNavigateToResource(albumTarget.value) : false,
);

/** 跳转成功后收起全屏播放器 */
const goToResource = (target: ResourceNavigationTarget | null): void => {
  if (target && navigateToResource(target)) status.isPlayerExpanded = false;
};

/** 来源标签 */
const sourceLabel = computed(() => {
  if (displayTrack.value?.cloud) return "CLOUD";
  const source = displayTrack.value?.source;
  if (!source) return "LOCAL";
  if (source === "local") return "LOCAL";
  if (source === "streaming") return "STREAMING";
  return source.toUpperCase();
});

/** 音质等级标签 */
const quality = computed(() => media.detail?.quality ?? displayTrack.value?.quality);
const qualityLabel = computed(() => getQualityLabel(quality.value));

/** 是否支持切换在线音质。 */
const canSwitchQuality = computed(
  () => displayTrack.value?.source === "netease" && !displayTrack.value.cloud,
);

/** 是否在播放页显示快捷音质切换。 */
const showQualitySwitch = computed(
  () => settings.appearance.showQualitySwitch && canSwitchQuality.value,
);

/** 音质偏好下拉选项。 */
const qualityOptions = computed<SSelectOption[]>(() => [
  { value: "lq", label: t("settings.songLevel.lq") },
  { value: "sq", label: t("settings.songLevel.sq") },
  { value: "hq", label: t("settings.songLevel.hq") },
  { value: "lossless", label: t("settings.songLevel.lossless") },
  { value: "hi-res", label: t("settings.songLevel.hi-res") },
]);

/** 切换当前歌曲的在线音质。 */
const onQualityChange = (value: string | number | boolean): void => {
  settings.player.songLevel = value as QualityLevel;
  void player.reloadCurrentTrack();
};

/** 是否为无损级别（显示图标） */
const showLosslessIcon = computed(() => {
  const level = getQualityLevel(quality.value);
  return level === "hi-res" || level === "lossless";
});

/** 声道描述 */
const channelText = computed(() => {
  const ch = quality.value?.channels ?? 0;
  if (ch === 2) return t("quality.stereo");
  if (ch === 1) return t("quality.mono");
  return t("quality.multiChannel");
});

/** 当前展示内容的自动生成来源 */
const generatedLyricLabels = computed(() => {
  const labels: string[] = [];
  if (media.parsedLyric.some((line) => line.generatedTranslation))
    labels.push(t("settings.lyricEnhancement.generatedTranslation"));
  if (media.parsedLyric.some((line) => line.generatedPronunciation?.method === "llm"))
    labels.push(t("settings.lyricEnhancement.generatedPronunciation"));
  if (media.parsedLyric.some((line) => line.generatedPronunciation?.method === "dictionary"))
    labels.push(t("settings.lyricEnhancement.dictionaryPronunciation"));
  // 仅当逐字与逐行混排时才提示逐行回退；整份歌词统一为逐行时不再提示
  const hasWordAlignment = media.parsedLyric.some(
    (line) => line.generatedPronunciation?.alignment === "word",
  );
  const hasLineAlignment = media.parsedLyric.some(
    (line) => line.generatedPronunciation?.alignment === "line",
  );
  if (hasWordAlignment && hasLineAlignment)
    labels.push(t("settings.lyricEnhancement.lineFallback"));
  return labels;
});

/** 当前歌词来源标签 */
const lyricLabel = computed(() => {
  const lyric = media.activeLyric;
  if (!lyric) return "NO-LRC";
  if (lyric.source === "managed") return t("lyricManager.sourceDisplay.managed");
  if (lyric.provider === "amll") return t("lyricManager.sourceDisplay.amll");
  if (lyric.provider === "localTtml") return t("lyricManager.sourceDisplay.localTtml");
  if (lyric.provider === "appleMusic") return t("lyricManager.sourceDisplay.appleMusic");
  if (lyric.source === "online" && lyric.platform) {
    return t(`lyricManager.sourceDisplay.${lyric.platform}`);
  }
  return t(`lyricManager.sourceDisplay.${lyric.source}`);
});

/** 当前歌曲是否手动选择过歌词，此时来源偏好不生效 */
const manualPicked = ref(false);

// 歌词每次重新加载（切歌、应用或恢复手动选择）都会变，借此刷新
watch(
  () => media.activeLyric,
  async () => {
    const track = media.track;
    const picked = track ? Boolean(await window.api.lyrics.getManualMatch(toRaw(track))) : false;
    if (track === media.track) manualPicked.value = picked;
  },
  { immediate: true },
);

/** 打开当前歌曲的歌词管理面板。 */
const openLyricManager = (): void => {
  const track = displayTrack.value;
  if (track) lyricManager.show(toRaw(track), "player");
};

/** 专辑文本 */
const albumText = computed(() => displayTrack.value?.album?.name ?? "");

/** 当前实际加载歌曲的播放来源 */
const playbackSource = computed(() => media.playbackContext);
const playbackSourceTarget = computed<ResourceNavigationTarget | null>(() => {
  const context = playbackSource.value;
  const name = context?.originName?.trim();
  if (!context || !name || context.originType === "track") return null;
  if (context.originType === "page") {
    return { type: "page", id: context.originId, name };
  }
  if (!context.provider) return null;
  return {
    type: context.originType,
    source: context.provider,
    id: context.originId,
    name,
  };
});
const playbackSourceText = computed(() => playbackSourceTarget.value?.name ?? "");
const isPlaybackSourceLinkable = computed(() =>
  playbackSourceTarget.value ? canNavigateToResource(playbackSourceTarget.value) : false,
);

const alignItems = computed(() => {
  if (props.align === "left") return "items-start";
  if (props.align === "right") return "items-end";
  return "items-center";
});
</script>

<template>
  <div
    v-if="displayTrack"
    class="w-full flex flex-col gap-[0.5em] overflow-x-clip overflow-y-visible px-2"
    style="font-size: clamp(12px, calc(14 / 1080 * 100vh), 16px)"
    :class="alignItems"
  >
    <!-- 标题 -->
    <SMarquee fit class="max-w-full text-[2em] font-semibold leading-[1.4]">
      {{ displayTrack.title }}
      <IconSpExplicit
        v-if="displayTrack.explicit && !settings.preset.hideExplicitTag"
        :aria-label="t('songList.explicitTagLabel')"
        class="shrink-0 ml-1.5 size-[0.75em] translate-y-[0.04em] text-cover/75"
      />
    </SMarquee>
    <!-- 副标题/注释 -->
    <div
      v-if="!simple && displayTrack.comment"
      class="max-w-full text-[1.4em] text-cover/40 truncate"
    >
      {{ displayTrack.comment }}
    </div>
    <!-- 元信息标签行 -->
    <div class="flex items-center gap-1.5 text-[1em] my-1 text-cover/60">
      <span
        class="inline-flex items-center justify-center leading-none px-1.5 py-1.2 rounded-md border border-solid border-cover/30"
      >
        {{ sourceLabel }}
      </span>
      <SPopselect
        v-if="showQualitySwitch"
        :model-value="settings.player.songLevel"
        :options="qualityOptions"
        side="top"
        :side-offset="8"
        cover
        @update:model-value="onQualityChange"
      >
        <template #header>
          <div class="w-0 min-w-full px-2.5 pt-2 pb-1.5 border-b border-b-solid border-b-white/10">
            <div class="mb-0.5 text-sm font-medium text-cover">
              {{ t("settings.songLevel.switchTitle") }}
            </div>
            <div class="text-xs leading-snug text-cover/55">
              {{ t("settings.songLevel.switchHint") }}
            </div>
            <div v-if="quality" class="mt-2 pt-2 border-t border-t-solid border-t-white/10 text-xs">
              <div class="flex flex-col gap-1.5 text-cover/70">
                <div class="flex justify-between gap-4">
                  <span class="text-cover/40">{{ t("quality.codec") }}</span>
                  <span>{{ quality.codec.toUpperCase() }}</span>
                </div>
                <div class="flex justify-between gap-4">
                  <span class="text-cover/40">{{ t("quality.sampleRate") }}</span>
                  <span>{{ (quality.sampleRate / 1000).toFixed(1) }} kHz</span>
                </div>
                <div v-if="quality.bitsPerSample > 0" class="flex justify-between gap-4">
                  <span class="text-cover/40">{{ t("quality.bitDepth") }}</span>
                  <span>{{ quality.bitsPerSample }} bit</span>
                </div>
                <div class="flex justify-between gap-4">
                  <span class="text-cover/40">{{ t("quality.bitRate") }}</span>
                  <span>{{ Math.round(quality.bitRate / 1000) }} kbps</span>
                </div>
                <div class="flex justify-between gap-4">
                  <span class="text-cover/40">{{ t("quality.channels") }}</span>
                  <span>{{ channelText }} · {{ quality.channels }}</span>
                </div>
              </div>
            </div>
          </div>
        </template>
        <template #trigger>
          <span
            class="inline-flex items-center gap-1 leading-none px-1.5 py-1.2 rounded-md border border-solid border-cover/30 cursor-pointer transition-colors hover:border-cover/60"
          >
            <IconSpLossless v-if="showLosslessIcon" class="text-[1.4em] -my-[0.4em]" />
            {{ qualityLabel }}
          </span>
        </template>
      </SPopselect>
      <SPopover v-else side="top" :side-offset="8" cover trigger="hover">
        <template #trigger>
          <span
            class="inline-flex items-center gap-1 leading-none px-1.5 py-1.2 rounded-md border border-solid border-cover/30 cursor-pointer transition-colors hover:border-cover/60"
          >
            <IconSpLossless v-if="showLosslessIcon" class="text-[1.4em] -my-[0.4em]" />
            {{ qualityLabel }}
          </span>
        </template>
        <div v-if="quality" class="min-w-48 text-xs">
          <div class="font-medium text-sm mb-2 text-cover">{{ t("quality.details") }}</div>
          <div class="flex flex-col gap-1.5 text-cover/70">
            <div class="flex justify-between">
              <span class="text-cover/40">{{ t("quality.codec") }}</span>
              <span>{{ quality.codec.toUpperCase() }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-cover/40">{{ t("quality.sampleRate") }}</span>
              <span>{{ (quality.sampleRate / 1000).toFixed(1) }} kHz</span>
            </div>
            <div v-if="quality.bitsPerSample > 0" class="flex justify-between">
              <span class="text-cover/40">{{ t("quality.bitDepth") }}</span>
              <span>{{ quality.bitsPerSample }} bit</span>
            </div>
            <div class="flex justify-between">
              <span class="text-cover/40">{{ t("quality.bitRate") }}</span>
              <span>{{ Math.round(quality.bitRate / 1000) }} kbps</span>
            </div>
            <div class="flex justify-between">
              <span class="text-cover/40">{{ t("quality.channels") }}</span>
              <span>{{ channelText }} · {{ quality.channels }}</span>
            </div>
          </div>
        </div>
      </SPopover>
      <SPopover side="top" :side-offset="8" cover trigger="hover">
        <template #trigger>
          <button
            type="button"
            class="appearance-none bg-transparent text-inherit font-inherit inline-flex items-center justify-center leading-none px-1.5 py-1.2 rounded-md border border-solid border-cover/30 cursor-pointer transition-colors hover:border-cover/60"
            @click="openLyricManager"
          >
            {{ lyricLabel }}
          </button>
        </template>
        <div class="max-w-56 text-xs text-cover/70">
          {{
            manualPicked
              ? t("player.lyricMatch.preferenceIgnored")
              : t("lyricManager.sourceDisplayHint")
          }}
        </div>
      </SPopover>
    </div>
    <!-- 封面管理 -->
    <div class="max-w-full flex items-center gap-1.5 text-[1.2em] text-cover/60">
      <IconLucideClapperboard class="shrink-0 translate-y-px text-cover/40" />
      <button
        type="button"
        class="cursor-pointer border-0 bg-transparent p-0 font-inherit text-inherit transition-colors hover:text-cover"
        @click="motionCoverManager.show(displayTrack, displayTrack.title)"
      >
        {{ t("motionCoverManager.open") }}
      </button>
    </div>
    <!-- 歌手 -->
    <div class="max-w-full flex items-center gap-1.5 text-[1.2em] text-cover/60">
      <IconLucideMic class="shrink-0 translate-y-px text-cover/40" />
      <span class="truncate">
        <template v-if="artists.length">
          <template v-for="(artist, index) in artists" :key="artist.id ?? index">
            <span
              :class="
                isArtistLinkable(artist) ? 'cursor-pointer transition-colors hover:text-cover' : ''
              "
              @click="goToResource(artistTarget(artist))"
            >
              {{ artist.name }}
            </span>
            <span v-if="index < artists.length - 1" class="mx-0.5 opacity-50">/</span>
          </template>
        </template>
        <span v-else class="opacity-50">{{ t("playlist.unknownArtist") }}</span>
      </span>
    </div>
    <!-- 专辑 -->
    <div v-if="albumText" class="max-w-full flex items-center gap-1.5 text-[1.2em] text-cover/60">
      <IconLucideDisc3 class="shrink-0 translate-y-px text-cover/40" />
      <span
        class="truncate"
        :class="isAlbumLinkable ? 'cursor-pointer transition-colors hover:text-cover' : ''"
        @click="goToResource(albumTarget)"
      >
        {{ albumText }}
      </span>
    </div>
    <div
      v-if="
        !simple &&
        (generatedLyricLabels.length ||
          media.lyricEnhancementPending ||
          media.lyricEnhancementWarnings.length)
      "
      class="flex max-w-full flex-wrap items-center gap-1.5 text-xs text-cover/70"
      aria-live="polite"
    >
      <span
        v-for="label in generatedLyricLabels"
        :key="label"
        class="rounded border border-solid border-cover/25 px-1.5 py-0.5"
      >
        {{ label }}
      </span>
      <span v-if="media.lyricEnhancementPending">
        {{ t("settings.lyricEnhancement.processing") }}
      </span>
      <span
        v-if="media.lyricEnhancementWarnings.length"
        :title="media.lyricEnhancementWarnings.join(' · ')"
      >
        {{ t("settings.lyricEnhancement.failed") }}
      </span>
    </div>
    <!-- 播放来源 -->
    <div
      v-if="!simple && settings.player.showPlaybackSource && playbackSourceText"
      class="max-w-full flex items-center gap-1.5 text-[1.2em] text-cover/60"
    >
      <IconLucideLink2 class="shrink-0 translate-y-px text-cover/40" />
      <span
        class="truncate"
        :class="isPlaybackSourceLinkable ? 'cursor-pointer transition-colors hover:text-cover' : ''"
        @click="goToResource(playbackSourceTarget)"
      >
        {{ playbackSourceText }}
      </span>
    </div>
  </div>
</template>

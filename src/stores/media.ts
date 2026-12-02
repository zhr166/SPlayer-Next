import type { MediaInfo, PlaybackContext, Track, TrackDetail } from "@shared/types/player";
import type { LyricData, LyricFormat, LyricInput, LyricLine } from "@shared/types/lyrics";
import { isPlatform } from "@shared/types/platform";
import { findLyricIndex } from "@shared/utils/lyric";
import { useSettingsStore } from "@/stores/settings";
import { watchLyricPreference } from "@/services/lyric/loader";
import { parseLyric } from "@/utils/lyric/parse";
import { applyLyricLanguages } from "@/utils/lyric/language";
import { applyTimestampOffset } from "lyric-kit";
import {
  extractLyricAuthorInfo,
  extractNeteaseCreators,
  type LyricAuthorKind,
} from "@/utils/lyric/author";
import { neteaseCall } from "@/apis/netease";
import { useUserStore } from "@/stores/user";
import { applyLyricExclude } from "@/utils/lyric/lyricStripper";
import { normalizeLyricLines } from "@/utils/lyric/normalize";
import { applyProfanityUncensor } from "@/utils/preset/profanity";
import { getValidArtists } from "@shared/utils/track";
import { applyLyricCjkTransform } from "@/utils/lyric/cjkTransform";
import { buildLyricEnhancementRequest } from "@/services/lyric/enhancement";
import { hideChinesePronunciation } from "@/utils/lyric/hideChinesePronunciation";

export const useMediaStore = defineStore("media", () => {
  watchLyricPreference();

  /** 当前歌曲轻量信息 */
  const track = shallowRef<Track | null>(null);

  /** 当前播放的来源上下文 */
  const playbackContext = shallowRef<PlaybackContext>();

  /** 当前歌曲详细信息 */
  const detail = shallowRef<TrackDetail | null>(null);

  /** 当前选中的歌词数据 */
  const activeLyric = ref<LyricData>(null);

  /** 当前歌词原始内容 */
  const lyricContent = ref<LyricInput | null>(null);

  /** 歌词是否正在加载 */
  const lyricLoading = ref(false);

  /** 当前版本的后台增强状态，不阻塞原歌词显示 */
  const lyricEnhancementPending = ref(false);
  const lyricEnhancementWarnings = ref<string[]>([]);

  /** 当前歌词行索引，-1 表示无匹配 */
  const lyricIndex = ref(-1);

  /** 当前歌词格式 */
  const lyricFormat = computed((): LyricFormat | null => activeLyric.value?.format ?? null);

  /** 当前歌词解析结果 */
  const parsedLyric = shallowRef<LyricLine[]>([]);

  /** 当前歌词文件制作者列表 */
  const lyricAuthors = ref<string[]>([]);
  /** 当前歌词是否带逐字时间轴 */
  const wordTimed = computed(() => activeLyric.value?.wordTimed ?? false);
  const lyricAuthorKind = ref<LyricAuthorKind | null>(null);
  const onlineCreators = ref<string[] | null>(null);
  let creatorToken = 0;
  let creatorRequestKey = "";

  /**
   * 刷新当前网易云歌曲的创作者信息
   * @param currentTrack - 发起请求时的歌曲，用于避免切歌后的旧响应覆盖
   */
  const refreshOnlineCreators = async (currentTrack: Track | null): Promise<void> => {
    if (!currentTrack || currentTrack.source !== "netease") return;
    const user = useUserStore();
    if (!user.isLoggedIn) return;
    const requestKey = `${currentTrack.source}:${currentTrack.id}`;
    if (creatorRequestKey === requestKey) return;
    const token = ++creatorToken;
    creatorRequestKey = requestKey;
    try {
      const body = await neteaseCall(
        "ugc_song_get",
        { id: currentTrack.id },
        {
          notifyAuthFailure: false,
        },
      );
      if (
        token !== creatorToken ||
        track.value?.source !== currentTrack.source ||
        track.value.id !== currentTrack.id
      ) {
        return;
      }
      const creators = extractNeteaseCreators(body);
      if (creators.length > 0) {
        onlineCreators.value = creators;
        lyricAuthors.value = creators;
        lyricAuthorKind.value = "creator";
      }
    } catch {
      // 在线创作者信息仅用于补充展示，请求失败时保留歌词文件作者。
    } finally {
      if (token === creatorToken) creatorRequestKey = "";
    }
  };

  /** 同步当前歌词源到主进程 */
  const syncToMain = (): void => {
    try {
      const payload = {
        track: track.value ? toRaw(track.value) : null,
        lyric: toRaw(parsedLyric.value),
        source: activeLyric.value ? toRaw(activeLyric.value) : null,
      };
      // 歌词类型里多了本地格式（lqe/lrcn 等），运行时与 lyric-kit 结构一致
      window.api.nowPlaying.update(
        payload as unknown as Parameters<typeof window.api.nowPlaying.update>[0],
      );
    } catch (error) {
      console.error("[media] syncToMain failed", error);
    }
  };

  /**
   * 更新 track
   * @param newTrack - 新的歌曲信息
   * @param newDetail - 新的歌曲详细信息；省略则保留现有 detail
   */
  const setTrack = (newTrack: Track, newDetail?: TrackDetail): void => {
    transformToken++;
    lyricEnhancementPending.value = false;
    lyricEnhancementWarnings.value = [];
    creatorToken++;
    creatorRequestKey = "";
    track.value = newTrack;
    lyricAuthors.value = [];
    lyricAuthorKind.value = null;
    onlineCreators.value = null;
    void refreshOnlineCreators(newTrack);
    if (newDetail) detail.value = newDetail;
  };

  /**
   * 更新当前播放的来源上下文
   * @param context - 播放来源上下文
   */
  const setPlaybackContext = (context?: PlaybackContext): void => {
    playbackContext.value = context;
  };

  /**
   * 把 audio-engine 解析出的元数据合并到当前 Track 上
   * 保留身份字段（id/source/serverId/originalId/platform/path）
   * 对未设置/空值的展示字段做兜底填充（duration），并以引擎实际解码出的 quality 为准
   * streaming 源的 cover/title/artist/album 已经是服务器返回的权威值，绝不被引擎覆盖
   */
  const enrichTrack = (info: MediaInfo, newDetail?: TrackDetail): void => {
    if (!track.value) return;
    const isStreaming = track.value.source === "streaming";
    // 标题为文件名去后缀派生（如拖拽播放）时，让位给引擎提取的内嵌标签标题
    const fileName = track.value.path?.split(/[\\/]/).pop() ?? "";
    const stem = fileName.replace(/\.[^.]+$/, "");
    const hasExplicitTitle = !!track.value.title && track.value.title !== stem;
    const hasExplicitArtists = track.value.artists && track.value.artists.length > 0;
    track.value = {
      ...track.value,
      title: hasExplicitTitle ? track.value.title : info.title || track.value.title,
      artists: hasExplicitArtists
        ? track.value.artists
        : info.artists && info.artists.length > 0
          ? info.artists
          : track.value.artists,
      album: track.value.album ?? info.album,
      duration: track.value.duration > 0 ? track.value.duration : info.duration,
      cover: isStreaming ? track.value.cover : (track.value.cover ?? info.cover),
      quality: info.quality ?? track.value.quality,
    };
    if (newDetail) detail.value = newDetail;
  };

  /**
   * 兜底封面：当前 track 无封面时把插件命中的远端 URL 填进去
   * 同时写 cover 与 coverOriginal，使全屏大图与背景/取色一并补上；已有封面不覆盖
   * @param url - 封面图片 URL
   */
  const patchCover = (url: string): void => {
    if (!track.value) return;
    if (track.value.cover && track.value.coverOriginal) return;
    track.value = {
      ...track.value,
      cover: track.value.cover || url,
      coverOriginal: track.value.coverOriginal || url,
    };
  };

  /** 重置歌词状态 */
  const resetLyricState = (): void => {
    transformToken++;
    lyricEnhancementPending.value = false;
    lyricEnhancementWarnings.value = [];
    activeLyric.value = null;
    lyricContent.value = null;
    parsedLyric.value = [];
    lyricAuthors.value = onlineCreators.value ?? [];
    lyricAuthorKind.value = onlineCreators.value ? "creator" : null;
    if (!onlineCreators.value) void refreshOnlineCreators(track.value);
    lyricIndex.value = -1;
    lyricLoading.value = true;
    syncToMain();
  };

  /** 异步展示转换的竞态代次，防止切歌和关闭过滤后旧结果回写。 */
  let transformToken = 0;

  // 展示设置变化后从原始输入重建，关闭过滤时才能恢复原有发音。
  watch(
    () => [
      useSettingsStore().lyric.chineseScriptPreference,
      useSettingsStore().lyric.hideChinesePronunciation,
      useSettingsStore().preset.uncensorProfanity,
      useSettingsStore().lyric.llmTranslation,
      useSettingsStore().lyric.pronunciationOptimization,
      useSettingsStore().locale,
    ],
    () => {
      if (activeLyric.value && lyricContent.value) {
        setLyric(activeLyric.value, lyricContent.value);
      }
    },
  );

  /**
   * 原子写入歌词
   * @param source - 歌词源
   * @param input - 主歌词 + 可选翻译 / 音译；传 null 即清空
   */
  // 当前封面写入 CSS 变量，供弹层做不依赖 backdrop-filter 的模糊底
  watch(
    () => track.value?.cover,
    (cover) => {
      const root = document.documentElement;
      if (cover) root.style.setProperty("--s-track-cover", `url("${cover}")`);
      else root.style.removeProperty("--s-track-cover");
    },
    { immediate: true },
  );

  const setLyric = (source: LyricData, input: LyricInput | null): void => {
    const currentTransformToken = ++transformToken;
    lyricEnhancementPending.value = false;
    lyricEnhancementWarnings.value = [];
    let nextLines: LyricLine[] = [];
    const settings = useSettingsStore();
    if (source && input) {
      try {
        const startedAt = performance.now();
        const lines = parseLyric(input, source.format, settings.locale, {
          detectBackground: settings.lyric.detectBackgroundLyrics,
          fallbackTranslation: settings.lyric.fallbackTranslation,
          normalizeNonStandardHan: settings.lyric.normalizeNonStandardHan,
          platform:
            source.platform ?? (isPlatform(track.value?.source) ? track.value.source : undefined),
        });
        nextLines = applyLyricExclude(lines, track.value);
        normalizeLyricLines(nextLines);
        // 候选与基准对比得出的时间校正量
        if (source?.timeShiftMs)
          applyTimestampOffset(
            nextLines as Parameters<typeof applyTimestampOffset>[0],
            source.timeShiftMs,
          );
        // Fuck Mode
        if (settings.preset.uncensorProfanity) {
          applyProfanityUncensor(nextLines);
        }
        applyLyricLanguages(nextLines);
        void window.api.lyrics.log(
          "info",
          `[perf] setLyric parse=${Math.round(performance.now() - startedAt)}ms lines=${nextLines.length}`,
        );
      } catch (e) {
        console.error("[media] parse lyric failed:", e);
        nextLines = [];
      }
    }
    // 解析后无有效行视作无歌词
    const hasContent = nextLines.length > 0;
    const hasWordTiming = nextLines.some(
      (line) => line.words.length > 1 && line.words.some((word) => word.endTime > word.startTime),
    );
    activeLyric.value = hasContent && source ? { ...source, wordTimed: hasWordTiming } : null;
    lyricContent.value = hasContent ? input : null;
    // 先让歌词立刻上屏，过滤发音在后台完成后替换；避免开着「隐藏中文发音」时整页空白等待
    parsedLyric.value = nextLines;
    if (onlineCreators.value) {
      lyricAuthors.value = onlineCreators.value;
      lyricAuthorKind.value = "creator";
    } else if (hasContent && source && input) {
      const authorInfo = extractLyricAuthorInfo(input.content, source.format);
      if (authorInfo.authors.length > 0) {
        lyricAuthors.value = authorInfo.authors;
        lyricAuthorKind.value = authorInfo.kind;
      } else {
        lyricAuthors.value = getValidArtists(track.value?.artists).map((artist) =>
          artist.name.trim(),
        );
        lyricAuthorKind.value = lyricAuthors.value.length > 0 ? "song-production" : null;
      }
    } else {
      lyricAuthors.value = [];
      lyricAuthorKind.value = null;
    }
    lyricIndex.value = -1;
    lyricLoading.value = false;
    syncToMain();

    // 原歌词先展示，较慢的网络增强完成后再替换展示副本
    const chineseScriptPreference = settings.lyric.chineseScriptPreference;
    const hidePronunciation = settings.lyric.hideChinesePronunciation;
    const enhancementRequest = buildLyricEnhancementRequest(
      nextLines,
      source,
      track.value,
      settings.locale,
      settings.lyric.llmTranslation,
      settings.lyric.pronunciationOptimization,
    );
    const enhancement = enhancementRequest
      ? window.api.lyricEnhancement.enhance(enhancementRequest).catch(() => ({
          lines: nextLines,
          warnings: [
            settings.locale.startsWith("zh")
              ? "歌词增强失败，请检查模型和词典配置"
              : "Lyric enhancement failed; check model and dictionary settings",
          ],
        }))
      : null;
    lyricEnhancementPending.value = enhancement !== null;
    if (hasContent && (hidePronunciation || chineseScriptPreference !== "default" || enhancement)) {
      const displayLines = hidePronunciation
        ? hideChinesePronunciation(nextLines)
        : Promise.resolve(nextLines);
      displayLines
        .then((lines) =>
          chineseScriptPreference === "default"
            ? lines
            : applyLyricCjkTransform(lines, chineseScriptPreference),
        )
        .then(async (transformed) => {
          if (currentTransformToken !== transformToken) return;
          parsedLyric.value = transformed;
          lyricLoading.value = false;
          syncToMain();
          if (!enhancement) return;
          const result = await enhancement;
          if (currentTransformToken !== transformToken) return;
          let enhanced = hidePronunciation
            ? await hideChinesePronunciation(result.lines)
            : result.lines;
          if (chineseScriptPreference !== "default")
            enhanced = await applyLyricCjkTransform(enhanced, chineseScriptPreference);
          if (currentTransformToken !== transformToken) return;
          parsedLyric.value = enhanced;
          lyricEnhancementWarnings.value = result.warnings;
          lyricEnhancementPending.value = false;
          syncToMain();
        })
        .catch((error) => {
          if (currentTransformToken !== transformToken) return;
          console.warn("[media] lyric display transform failed", error);
          parsedLyric.value = nextLines;
          lyricLoading.value = false;
          lyricEnhancementPending.value = false;
          syncToMain();
        });
    }
  };

  useEventListener(window, "lyric-enhancement:changed", () => {
    if (activeLyric.value && lyricContent.value) setLyric(activeLyric.value, lyricContent.value);
  });

  /**
   * 根据播放时间更新歌词行索引
   * @param time - 播放时间
   */
  const updateLyricIndex = (time: number): void => {
    lyricIndex.value = findLyricIndex(parsedLyric.value, time, lyricIndex.value);
  };

  /** 清空所有状态 */
  const clear = (): void => {
    transformToken++;
    lyricEnhancementPending.value = false;
    lyricEnhancementWarnings.value = [];
    track.value = null;
    playbackContext.value = undefined;
    detail.value = null;
    activeLyric.value = null;
    lyricContent.value = null;
    parsedLyric.value = [];
    lyricAuthors.value = [];
    lyricAuthorKind.value = null;
    onlineCreators.value = null;
    creatorToken++;
    creatorRequestKey = "";
    lyricLoading.value = false;
    lyricIndex.value = -1;
    syncToMain();
  };

  return {
    track,
    playbackContext,
    detail,
    activeLyric,
    lyricContent,
    lyricFormat,
    parsedLyric,
    lyricAuthors,
    lyricAuthorKind,
    wordTimed,
    lyricLoading,
    lyricEnhancementPending,
    lyricEnhancementWarnings,
    lyricIndex,
    setTrack,
    setPlaybackContext,
    enrichTrack,
    patchCover,
    resetLyricState,
    setLyric,
    updateLyricIndex,
    clear,
  };
});

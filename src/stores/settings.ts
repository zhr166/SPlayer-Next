import type {
  ChineseScriptPreference,
  PlayerSettings,
  LyricSettings,
  AppearanceSettings,
  SidebarNavGroup,
  SidebarPlaylistOrder,
  SpringPreset,
  PresetSettings,
} from "@/types/settings";
import {
  DEFAULT_LYRIC_FORMAT_ORDER,
  DEFAULT_LYRIC_SOURCE_ORDER,
  DEFAULT_SIDEBAR_NAV_GROUPS,
  SIDEBAR_GROUP_MY_PLAYLISTS,
  SIDEBAR_GROUP_SUBSCRIBED,
  SPRING_PRESETS,
} from "@/types/settings";
import type { SystemConfig, LocaleCode } from "@shared/types/settings";
import { usePreferredReducedMotion } from "@vueuse/core";
import { defaultSystemConfig } from "@shared/defaults/settings";
import { DEFAULT_SKIP_TRACK_KEYWORDS } from "@/utils/preset/skipKeywords";
import { setByPath } from "@shared/utils/path";

/**
 * 对账有序集合：保留存档中仍有效的项（顺序不变），
 * 末尾补上完整集合里缺失的新项，剔除已失效的项
 * 用于平台/格式偏好——新增平台或格式时无需用户手动重置即可生效
 * @param stored - 存档顺序
 * @param all - 当前完整集合
 * @returns 对账后的顺序
 */
const reconcileOrder = <T>(stored: T[], all: readonly T[]): T[] => {
  const known = stored.filter((item) => all.includes(item));
  const missing = all.filter((item) => !known.includes(item));
  return [...known, ...missing];
};

/**
 * 对账侧边栏导航分组：仅保留已知导航项并去重（空组保留），
 * 新增的导航项补到末组，存档无效时回退默认分组
 * @param stored - 存档分组
 * @returns 对账后的分组
 */
const reconcileNavGroups = (stored: unknown): SidebarNavGroup[] => {
  const all = DEFAULT_SIDEBAR_NAV_GROUPS.flatMap((group) => group.keys);
  const seen = new Set<string>();
  const groups: SidebarNavGroup[] = [];
  for (const raw of Array.isArray(stored) ? stored : []) {
    const record = raw as Partial<SidebarNavGroup> | null;
    if (!Array.isArray(record?.keys)) continue;
    const keys: string[] = [];
    for (const key of record.keys) {
      if (!all.includes(key) || seen.has(key)) continue;
      seen.add(key);
      keys.push(key);
    }
    groups.push({
      name: typeof record.name === "string" ? record.name : "",
      showName: record.showName === true,
      keys,
    });
  }
  if (groups.length === 0)
    return DEFAULT_SIDEBAR_NAV_GROUPS.map((group) => ({ ...group, keys: [...group.keys] }));
  const missing = all.filter((key) => !seen.has(key));
  if (missing.length > 0) groups[groups.length - 1].keys.push(...missing);
  return groups;
};

/**
 * 对账侧边栏隐藏键：仅保留有效的导航项、歌单分组与歌单路由键，首页不可隐藏
 * @param stored - 存档隐藏键
 * @returns 对账后的隐藏键
 */
const reconcileHiddenKeys = (stored: string[]): string[] => {
  const valid = new Set([
    ...DEFAULT_SIDEBAR_NAV_GROUPS.flatMap((group) => group.keys),
    SIDEBAR_GROUP_MY_PLAYLISTS,
    SIDEBAR_GROUP_SUBSCRIBED,
  ]);
  return stored.filter((key) => key !== "/" && (valid.has(key) || key.startsWith("/collection/")));
};

/**
 * 对账侧边栏歌单顺序：剔除非法存档，保证各字段均为字符串数组
 * @param stored - 存档顺序
 * @returns 对账后的顺序
 */
const reconcilePlaylistOrder = (stored: unknown): SidebarPlaylistOrder => {
  const record = (stored ?? {}) as Partial<Record<keyof SidebarPlaylistOrder, unknown>>;
  const orderOf = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((key) => typeof key === "string") : [];
  return {
    myLocal: orderOf(record.myLocal),
    myOnline: orderOf(record.myOnline),
    subscribed: orderOf(record.subscribed),
  };
};

export const useSettingsStore = defineStore(
  "settings",
  () => {
    /** 界面语言 */
    const locale = ref<LocaleCode>("zh-CN");

    /** 外观 */
    const appearance = reactive<AppearanceSettings>({
      uiStyle: "native",
      liquidGlassOpacity: 0.5,
      liquidGlassFollowThemeColor: true,
      liquidGlassAccentColor: "multicolor",
      liquidGlassPerformance: false,
      layoutMode: "default",
      routeTransition: "fade",
      sidebarCollapsed: false,
      sidebarShortcutToggle: false,
      sidebarPlaylistCover: false,
      sidebarNavGroups: DEFAULT_SIDEBAR_NAV_GROUPS.map((group) => ({
        ...group,
        keys: [...group.keys],
      })),
      sidebarHiddenKeys: [],
      sidebarKeepEmptyDivider: false,
      sidebarNameWithDivider: false,
      sidebarPlaylistOrder: { myLocal: [], myOnline: [], subscribed: [] },
      showStatsInSidebar: true,
      showQualitySwitch: false,
      closeAction: "hide",
      rememberCloseChoice: false,
      fontFamily: "",
      showPerformanceMonitor: false,
      seamlessTransition: false,
      songListStyle: "comfortable",
      reduceMotion: false,
      marqueeScroll: true,
    });

    /** 播放器 */
    const player = reactive<PlayerSettings>({
      layout: "classic",
      barLyricMode: "translation",
      playerBgType: "blur",
      playerBgRenderer: "mesh",
      playerBgLightWave: false,
      playerBgIsolationDithering: true,
      playerBgIsolationPalette: "auto",
      playerBgTitaniumGrain: 0.7,
      playerBgTitaniumSparkle: 0.75,
      playerBgTitaniumSheen: 0.5,
      playerBgTitaniumMetalness: 0.35,
      playerBgTitaniumCrestShiftMs: 2000,
      playerBgFps: 30,
      playerBgFlowSpeed: 4,
      playerBgRenderScale: 0.5,
      playerBgFreezeOnPause: false,
      playerBgBeat: false,
      coverLayout: "default",
      coverLyricRatio: 0.45,
      autoCenterCover: true,
      showPlaybackSource: false,
      followCoverColor: true,
      motionCoverSource: "off",
      autoImmersive: true,
      portraitImmersiveCover: "always",
      landscapeImmersiveCover: "dynamic",
      karaokeEnabled: false,
      karaokeVocalGain: 0.12,
      outputDevice: null,
      pauseOnDeviceSwitch: false,
      enableSpectrum: false,
      spectrumBarWidth: 4,
      reverseSpectrum: false,
      songLevel: "hq",
      allowTrialPlay: false,
      timeFormat: "current-total",
      showProgressTooltip: true,
      showProgressLyric: false,
      snapToLyric: false,
      followLyricOnProgressDrag: false,
      showLyricInBar: true,
      preloadNextTrack: false,
      searchPlayBehavior: "current",
      appleMusicStorefront: "us",
      rememberDeviceVolume: false,
      transitionMode: "none",
      transitionPreference: "standard",
      automixCrossfadeFallback: true,
      songListPlayBehavior: "current",
    });

    /** 强迫症设置 */
    const preset = reactive<PresetSettings>({
      fuckDjMode: false,
      uncensorProfanity: false,
      hideVipTag: false,
      hideQualityTag: false,
      hideExplicitTag: false,
      showSubtitle: true,
      skipKeywordsSongs: false,
      skipTrackKeywords: [...DEFAULT_SKIP_TRACK_KEYWORDS],
    });

    /** 歌词 */
    const lyric = reactive<LyricSettings>({
      llmTranslation: false,
      pronunciationOptimization: "off",
      pronunciationAlignment: "auto",
      lyricSourcePreference: "auto",
      lyricSourceOrder: [...DEFAULT_LYRIC_SOURCE_ORDER],
      lyricFormatOrder: [...DEFAULT_LYRIC_FORMAT_ORDER],
      smartPreferOnline: true,
      preferPluginLyric: false,
      detectBackgroundLyrics: true,
      chineseScriptPreference: "default",
      adaptiveFontSize: true,
      translationFontSizeFollowMain: true,
      translationFontSize: 24,
      autoGenerateWordByWord: false,
      amllTextAutospace: false,
      fontSize: 48,
      fontWeight: 700,
      lyricBlendMode: "normal",
      swapTranslationPronunciation: false,
      largerLyricText: "lyrics",
      forceLinePronunciationAsMain: false,
      fontFamily: "",
      fontFamilyLatin: "",
      fontFamilyJapanese: "",
      fontFamilyKorean: "",
      fontFamilyChinese: "",
      showTranslation: true,
      fallbackTranslation: true,
      showRomanization: true,
      hideChinesePronunciation: false,
      amllShowLineRomanization: true,
      amllShowWordRomanization: true,
      forceSyllableSpacing: false,
      independentWordRomanizationProgress: false,
      normalizeNonStandardHan: true,
      showWordRomanization: true,
      enableScale: true,
      bgAlwaysBelow: false,
      enableBalancedWrap: true,
      enableWordHighlight: true,
      floatAnimationIntensity: "medium",
      enableEmphasizeEffect: false,
      disableCjkEmphasis: false,
      raiseAlignPositionOnOverlap: false,
      enableBlur: false,
      pauseClearBlur: false,
      hidePassedLines: false,
      springPreset: "default",
      springMass: 1,
      springDamping: 20,
      springStiffness: 50,
      alignPosition: 0.5,
      alignment: "auto",
      wordFadeWidth: 0.5,
      inactiveAlpha: 0.2,
      enableExcludeLyrics: true,
      excludeLyricsUserKeywords: [],
      excludeLyricsUserRegexes: [],
      engine: "amll",
      useAMSpring: true,
      // 过阻尼参数：滚动平滑无回弹，与官方 lyric-dom 的默认手感一致
      amllVerticalSpringMass: 1,
      amllVerticalSpringDamping: 20,
      amllVerticalSpringStiffness: 50,
      amllVerticalSpringSoft: false,
      amllScaleSpringMass: 1,
      amllScaleSpringDamping: 20,
      amllScaleSpringStiffness: 100,
      amllScaleSpringSoft: false,
      amllCleanUnintentionalOverlaps: true,
      amllTryAdvanceStartTime: true,
      amllConvertExcessiveBackgroundLines: true,
      amllSyncMainAndBackgroundLines: true,
      amllNormalizeSpaces: true,
      amllResetLineTimestamps: true,
    });

    /** 系统配置 - 传递主进程 */
    const system = reactive<SystemConfig>(structuredClone(defaultSystemConfig));

    /** 桌面歌词窗口是否打开；由主进程广播 */
    const isDesktopLyricOpen = ref(false);

    /** 灵动岛窗口是否打开；由主进程广播 */
    const isDynamicIslandOpen = ref(false);

    /** 任务栏歌词窗口是否打开；由主进程广播 */
    const isTaskbarLyricOpen = ref(false);

    /**
     * 深合并：嵌套对象原地 mutate，叶子值不变就不写
     * 避免浅 Object.assign 替换嵌套引用，导致依赖路径的 watcher 误触
     */
    const deepAssign = (target: Record<string, unknown>, source: Record<string, unknown>): void => {
      for (const key of Object.keys(source)) {
        const next = source[key];
        const cur = target[key];
        if (
          next &&
          typeof next === "object" &&
          !Array.isArray(next) &&
          cur &&
          typeof cur === "object" &&
          !Array.isArray(cur)
        ) {
          deepAssign(cur as Record<string, unknown>, next as Record<string, unknown>);
        } else if (
          Array.isArray(next) && Array.isArray(cur)
            ? JSON.stringify(cur) !== JSON.stringify(next)
            : cur !== next
        ) {
          target[key] = next;
        }
      }
    };

    /** 从主进程拉取后端配置 */
    const syncSystem = async (): Promise<void> => {
      try {
        deepAssign(
          system as unknown as Record<string, unknown>,
          (await window.api.config.getAll()) as unknown as Record<string, unknown>,
        );
      } catch {}
    };

    /** IPC 订阅取消回调集合 */
    const unsubscribers: Array<() => void> = [
      // 订阅桌面歌词配置变化：歌词窗口点锁定按钮等场景需要回流到主窗口设置页
      window.api.desktopLyric.onConfigChange((next) => {
        Object.assign(system.desktopLyric, next as object);
      }),
      // 订阅桌面歌词窗口开关状态
      window.api.window.onDesktopLyricVisibilityChange((open) => {
        isDesktopLyricOpen.value = open;
      }),
      // 订阅灵动岛配置变化
      window.api.dynamicIsland.onConfigChange((next) => {
        Object.assign(system.dynamicIsland, next as object);
      }),
      // 订阅灵动岛窗口开关状态
      window.api.window.onDynamicIslandVisibilityChange((open) => {
        isDynamicIslandOpen.value = open;
      }),
      // 订阅任务栏歌词窗口开关状态
      window.api.window.onTaskbarLyricVisibilityChange((open) => {
        isTaskbarLyricOpen.value = open;
      }),
    ];

    onScopeDispose(() => {
      for (const off of unsubscribers) off();
      unsubscribers.length = 0;
    });

    // 拉取窗口初始开关状态
    window.api.window
      .isDesktopLyricOpen()
      .then((open) => {
        isDesktopLyricOpen.value = open;
      })
      .catch(() => {});
    window.api.window
      .isDynamicIslandOpen()
      .then((open) => {
        isDynamicIslandOpen.value = open;
      })
      .catch(() => {});
    window.api.window
      .isTaskbarLyricOpen()
      .then((open) => {
        isTaskbarLyricOpen.value = open;
      })
      .catch(() => {});

    /**
     * 写入后端配置并同步本地
     * 先就地 mutate 叶子保证 UI 即时反馈，IPC 落盘异步执行
     */
    const setSystem = async (keyPath: string, value: unknown): Promise<void> => {
      setByPath(system, keyPath, value);
      try {
        await window.api.config.set(keyPath, value);
      } catch (err) {
        console.error("[settings] config.set failed", keyPath, err);
      }
      if (keyPath === "player.fadeEnabled" || keyPath === "player.fadeDuration") {
        await window.api.player.setFadeDuration(
          system.player.fadeEnabled ? system.player.fadeDuration : 0,
        );
      }
    };

    /** 本地配置写入后处理 */
    const afterLocalChange = (path: string, value: unknown): void => {
      if (path === "lyric.springPreset" && value !== "custom") {
        const params = SPRING_PRESETS[value as Exclude<SpringPreset, "custom">];
        lyric.springMass = params.mass;
        lyric.springDamping = params.damping;
        lyric.springStiffness = params.stiffness;
      }
    };

    /** 减少动态效果：用户设置或系统偏好二选一 */
    const systemReducedMotion = usePreferredReducedMotion();
    const reducedMotion = computed(
      () => appearance.reduceMotion || systemReducedMotion.value === "reduce",
    );

    return {
      locale,
      appearance,
      player,
      preset,
      lyric,
      system,
      reducedMotion,
      isDesktopLyricOpen,
      isDynamicIslandOpen,
      isTaskbarLyricOpen,
      syncSystem,
      setSystem,
      afterLocalChange,
    };
  },
  {
    persist: {
      storage: localStorage,
      omit: ["system"],
      afterHydrate: ({ store }) => {
        const { lyric, appearance, player, preset } = store as unknown as {
          lyric: LyricSettings;
          appearance: AppearanceSettings;
          player: PlayerSettings;
          preset: PresetSettings;
        };
        const legacyLyric = lyric as LyricSettings & { cjkTransform?: string };
        const legacyPreferenceMap: Record<string, ChineseScriptPreference> = {
          none: "default",
          t2s: "simplified",
          tw2s: "simplified",
          hk2s: "simplified",
          tw2sp: "simplified",
          s2t: "traditional",
          s2tw: "traditional",
          s2hk: "traditional",
          s2twp: "traditional",
        };
        if (legacyLyric.cjkTransform) {
          lyric.chineseScriptPreference =
            legacyPreferenceMap[legacyLyric.cjkTransform] ?? "default";
          delete legacyLyric.cjkTransform;
        }
        if (player.transitionMode !== "crossfade" && player.transitionMode !== "automix")
          player.transitionMode = "none";
        if (
          !(["default", "simplified", "traditional"] as const).includes(
            lyric.chineseScriptPreference,
          )
        ) {
          lyric.chineseScriptPreference = "default";
        }
        if (typeof player.automixCrossfadeFallback !== "boolean")
          player.automixCrossfadeFallback = true;
        // 流体背景渲染器只保留 mesh / pixi，旧配置回退到 mesh
        if (player.playerBgRenderer !== "mesh" && player.playerBgRenderer !== "pixi") {
          player.playerBgRenderer = "mesh";
        }
        if (typeof lyric.detectBackgroundLyrics !== "boolean") {
          lyric.detectBackgroundLyrics = true;
        }
        if (typeof lyric.llmTranslation !== "boolean") lyric.llmTranslation = false;
        if (!(["off", "llm", "dictionary"] as const).includes(lyric.pronunciationOptimization)) {
          lyric.pronunciationOptimization = "off";
        }
        if (!Array.isArray(preset.skipTrackKeywords)) {
          preset.skipTrackKeywords = [...DEFAULT_SKIP_TRACK_KEYWORDS];
        }
        if (typeof lyric.fallbackTranslation !== "boolean") {
          lyric.fallbackTranslation = true;
        }
        if (typeof lyric.swapTranslationPronunciation !== "boolean") {
          lyric.swapTranslationPronunciation = false;
        }
        if (!(["lyrics", "pronunciation"] as const).includes(lyric.largerLyricText)) {
          lyric.largerLyricText = "lyrics";
        }
        if (typeof lyric.forceSyllableSpacing !== "boolean") {
          lyric.forceSyllableSpacing = false;
        }
        if (typeof lyric.forceLinePronunciationAsMain !== "boolean") {
          lyric.forceLinePronunciationAsMain = false;
        }
        if (typeof lyric.hideChinesePronunciation !== "boolean") {
          lyric.hideChinesePronunciation = false;
        }
        if (typeof lyric.independentWordRomanizationProgress !== "boolean") {
          lyric.independentWordRomanizationProgress = false;
        }
        if (typeof lyric.normalizeNonStandardHan !== "boolean") {
          lyric.normalizeNonStandardHan = true;
        }
        if (typeof lyric.pauseClearBlur !== "boolean") {
          lyric.pauseClearBlur = false;
        }
        if (typeof lyric.disableCjkEmphasis !== "boolean") {
          lyric.disableCjkEmphasis = false;
        }
        if (typeof lyric.raiseAlignPositionOnOverlap !== "boolean") {
          lyric.raiseAlignPositionOnOverlap = false;
        }
        // 旧的 0.35 走 top 锚点，换行时几乎不动；迁到 0.5 以启用 center 锚点
        if (lyric.alignPosition === 0.35) {
          lyric.alignPosition = 0.5;
        }
        // 旧的默认弹簧（0.9/15/90）太硬，迁到官方 lyric-dom 的过阻尼参数
        if (
          lyric.springPreset === "default" &&
          lyric.springMass === 0.9 &&
          lyric.springDamping === 15 &&
          lyric.springStiffness === 90
        ) {
          lyric.springMass = SPRING_PRESETS.default.mass;
          lyric.springDamping = SPRING_PRESETS.default.damping;
          lyric.springStiffness = SPRING_PRESETS.default.stiffness;
        }
        // AMLL 垂直弹簧同样从 1/15/100 迁到过阻尼参数
        if (
          lyric.amllVerticalSpringMass === 1 &&
          lyric.amllVerticalSpringDamping === 15 &&
          lyric.amllVerticalSpringStiffness === 100 &&
          lyric.amllVerticalSpringSoft === false
        ) {
          lyric.amllVerticalSpringDamping = 20;
          lyric.amllVerticalSpringStiffness = 50;
        }
        if (typeof store.appearance.sidebarShortcutToggle !== "boolean") {
          store.appearance.sidebarShortcutToggle = false;
        }
        if (
          !(["low", "medium", "high", "very-high", "extreme"] as const).includes(
            lyric.floatAnimationIntensity,
          )
        ) {
          lyric.floatAnimationIntensity = "medium";
        }
        // 旧存档的 showExplicitTag 迁移为 hideExplicitTag；afterHydrate 早于持久化订阅注册，
        // 需手动写回一次，否则旧键留在存档中且每次启动重复迁移
        const legacyPreset = preset as unknown as { showExplicitTag?: unknown };
        if (typeof legacyPreset.showExplicitTag === "boolean") {
          preset.hideExplicitTag = !legacyPreset.showExplicitTag;
          delete legacyPreset.showExplicitTag;
          store.$persist();
        }
        lyric.lyricSourceOrder = reconcileOrder(lyric.lyricSourceOrder, DEFAULT_LYRIC_SOURCE_ORDER);
        lyric.lyricFormatOrder = reconcileOrder(lyric.lyricFormatOrder, DEFAULT_LYRIC_FORMAT_ORDER);
        appearance.sidebarNavGroups = reconcileNavGroups(appearance.sidebarNavGroups ?? []);
        appearance.sidebarHiddenKeys = reconcileHiddenKeys(appearance.sidebarHiddenKeys ?? []);
        appearance.sidebarPlaylistOrder = reconcilePlaylistOrder(appearance.sidebarPlaylistOrder);
      },
    },
  },
);

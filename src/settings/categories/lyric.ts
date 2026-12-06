import type { SettingCategory } from "@/types/settings-schema";
import { useSettingsStore } from "@/stores/settings";
import AmllDbServerConfig from "@/components/settings/custom/AmllDbServerConfig.vue";
import AppleMusicTTMLConfig from "@/components/settings/custom/AppleMusicTTMLConfig.vue";
import LocalLyricRepoConfig from "@/components/settings/custom/LocalLyricRepoConfig.vue";
import LyricSourceOrderConfig from "@/components/settings/custom/LyricSourceOrderConfig.vue";
import LyricFormatOrderConfig from "@/components/settings/custom/LyricFormatOrderConfig.vue";
import ExcludeLyricsConfig from "@/components/settings/custom/ExcludeLyricsConfig.vue";
import LyricEnhancementConfig from "@/components/settings/custom/LyricEnhancementConfig.vue";
import DbCacheManager from "@/components/settings/custom/DbCacheManager.vue";
import { desktopLyricSection, dynamicIslandSection, taskbarLyricSection } from "./externalLyric";
import IconLucideMic2 from "~icons/lucide/mic-2";
import { ALL_PLATFORMS } from "@shared/types/platform";

/** 来源偏好选项：auto + 全部平台（来自平台总表）+ self */
const lyricSourcePreferenceOptions = [
  { value: "auto", labelKey: "settings.lyricSourcePreference.auto" },
  ...ALL_PLATFORMS.map((platform) => ({
    value: platform,
    labelKey: `settings.lyricSourcePreference.${platform}`,
  })),
  { value: "self", labelKey: "settings.lyricSourcePreference.self" },
];

/** 当前歌词引擎 */
const lyricEngine = () => useSettingsStore().lyric.engine;

const lyricCategory: SettingCategory = {
  id: "lyric",
  icon: IconLucideMic2,
  sections: [
    {
      id: "lyricManagement",
      tag: { text: "Beta" },
      items: [{ key: "cacheManager", type: "custom", component: DbCacheManager, fullWidth: true }],
    },
    {
      id: "lyricContent",
      items: [
        {
          key: "lyricSourcePreference",
          type: "select",
          binding: { store: "settings", path: "lyric.lyricSourcePreference" },
          options: lyricSourcePreferenceOptions,
          defaultValue: "auto",
          childrenCondition: () => useSettingsStore().lyric.lyricSourcePreference === "auto",
          children: [
            {
              key: "smartPreferOnline",
              type: "switch",
              binding: { store: "settings", path: "lyric.smartPreferOnline" },
              defaultValue: true,
            },
          ],
        },
        {
          key: "preferPluginLyric",
          type: "switch",
          binding: { store: "settings", path: "lyric.preferPluginLyric" },
          defaultValue: false,
        },
        {
          key: "lyricSourceOrder",
          type: "custom",
          component: LyricSourceOrderConfig,
        },
        {
          key: "smartPreferOnline",
          type: "switch",
          binding: { store: "settings", path: "lyric.smartPreferOnline" },
          defaultValue: false,
        },
        {
          key: "lyricFormatOrder",
          type: "custom",
          component: LyricFormatOrderConfig,
        },
        {
          key: "detectBackgroundLyrics",
          type: "switch",
          binding: { store: "settings", path: "lyric.detectBackgroundLyrics" },
          defaultValue: true,
        },
        {
          key: "chineseScriptPreference",
          type: "select",
          binding: { store: "settings", path: "lyric.chineseScriptPreference" },
          options: [
            { value: "default", labelKey: "settings.chineseScriptPreference.default" },
            { value: "simplified", labelKey: "settings.chineseScriptPreference.simplified" },
            { value: "traditional", labelKey: "settings.chineseScriptPreference.traditional" },
          ],
          defaultValue: "default",
        },
        {
          key: "normalizeNonStandardHan",
          type: "switch",
          binding: { store: "settings", path: "lyric.normalizeNonStandardHan" },
          defaultValue: true,
          tag: { text: "Beta" },
        },
      ],
    },
    {
      id: "lyricTTML",
      items: [
        {
          key: "enableOnlineTTMLLyric",
          type: "switch",
          binding: { store: "settings", path: "system.lyric.enableOnlineTTMLLyric" },
          defaultValue: false,
          tag: { text: "Beta" },
          children: [
            {
              key: "amllDbServer",
              type: "custom",
              component: AmllDbServerConfig,
              binding: { store: "settings", path: "system.lyric.amllDbServer" },
            },
          ],
        },
        {
          key: "enableAppleMusicTTMLLyric",
          type: "switch",
          binding: { store: "settings", path: "system.lyric.enableAppleMusicTTMLLyric" },
          defaultValue: false,
          tag: { text: "Beta" },
          confirm: {
            when: (next) =>
              next === true && !useSettingsStore().system.lyric.appleMusicTTMLNoticeAcknowledged,
            titleKey: "settings.appleMusicTTMLNotice.title",
            contentKey: "settings.appleMusicTTMLNotice.content",
            type: "warning",
            confirmTextKey: "settings.appleMusicTTMLNotice.confirm",
          },
          action: async (value) => {
            if (value === true) {
              await useSettingsStore().setSystem("lyric.appleMusicTTMLNoticeAcknowledged", true);
            }
          },
          children: [
            {
              key: "appleMusicTTMLConfig",
              type: "custom",
              component: AppleMusicTTMLConfig,
              visible: () => useSettingsStore().system.lyric.enableAppleMusicTTMLLyric,
            },
          ],
        },
        {
          key: "enableLocalTTMLOverride",
          type: "switch",
          binding: { store: "settings", path: "system.localLyric.enableLocalTTMLOverride" },
          defaultValue: false,
          tag: { text: "Beta" },
          children: [
            {
              key: "localLyricRepoDir",
              type: "custom",
              component: LocalLyricRepoConfig,
              binding: { store: "settings", path: "system.localLyric.repoDir" },
            },
            {
              key: "localLyricMatchLevel",
              type: "select",
              binding: { store: "settings", path: "system.localLyric.matchLevel" },
              options: [
                { value: "strict", labelKey: "settings.localLyricMatchLevel.strict" },
                { value: "standard", labelKey: "settings.localLyricMatchLevel.standard" },
                { value: "loose", labelKey: "settings.localLyricMatchLevel.loose" },
              ],
              defaultValue: "standard",
            },
          ],
        },
      ],
    },
    {
      id: "lyricExclude",
      items: [
        {
          key: "enableExcludeLyrics",
          type: "switch",
          binding: { store: "settings", path: "lyric.enableExcludeLyrics" },
          defaultValue: true,
          children: [
            {
              key: "excludeLyricsRules",
              type: "custom",
              component: ExcludeLyricsConfig,
            },
          ],
        },
      ],
    },
    {
      id: "lyricGeneral",
      items: [
        {
          key: "engine",
          type: "select",
          binding: { store: "settings", path: "lyric.engine" },
          options: [
            { value: "physics", labelKey: "settings.lyricEngine.physics" },
            { value: "amll", labelKey: "settings.lyricEngine.amll" },
          ],
          defaultValue: "physics",
          confirm: {
            when: (next) => next === "amll",
            titleKey: "settings.confirm.highResourceTitle",
            contentKey: "settings.confirm.highResourceContent",
            type: "warning",
          },
        },
        {
          key: "adaptiveFontSize",
          type: "switch",
          binding: { store: "settings", path: "lyric.adaptiveFontSize" },
          defaultValue: true,
        },
        {
          key: "fontSize",
          type: "slider",
          binding: { store: "settings", path: "lyric.fontSize" },
          min: 30,
          max: 64,
          step: 1,
          defaultValue: 48,
          marks: { 30: "30", 48: "48", 64: "64" },
        },
        {
          key: "fontWeight",
          type: "slider",
          binding: { store: "settings", path: "lyric.fontWeight" },
          min: 100,
          max: 900,
          step: 100,
          defaultValue: 700,
          marks: { 100: "100", 400: "400", 700: "700", 900: "900" },
        },
        {
          key: "lyricBlendMode",
          type: "select",
          binding: { store: "settings", path: "lyric.lyricBlendMode" },
          options: [
            { value: "normal", labelKey: "settings.lyricBlendMode.normal" },
            { value: "screen", labelKey: "settings.lyricBlendMode.screen" },
            { value: "plus-lighter", labelKey: "settings.lyricBlendMode.plusLighter" },
          ],
          defaultValue: "normal",
        },
      ],
    },
    {
      id: "lyricTranslationPronunciation",
      items: [
        {
          key: "llmTranslation",
          type: "switch",
          binding: { store: "settings", path: "lyric.llmTranslation" },
          defaultValue: false,
          tag: { text: "Beta" },
        },
        {
          key: "pronunciationOptimization",
          type: "select",
          binding: { store: "settings", path: "lyric.pronunciationOptimization" },
          options: [
            { value: "off", labelKey: "settings.pronunciationOptimization.off" },
            { value: "llm", labelKey: "settings.pronunciationOptimization.llm" },
            { value: "dictionary", labelKey: "settings.pronunciationOptimization.dictionary" },
          ],
          defaultValue: "off",
          tag: { text: "Beta" },
        },
        {
          key: "pronunciationAlignment",
          type: "select",
          binding: { store: "settings", path: "lyric.pronunciationAlignment" },
          options: [
            { value: "auto", labelKey: "settings.pronunciationAlignment.auto" },
            { value: "word", labelKey: "settings.pronunciationAlignment.word" },
            { value: "line", labelKey: "settings.pronunciationAlignment.line" },
          ],
          defaultValue: "auto",
          disabled: () => useSettingsStore().lyric.pronunciationOptimization === "off",
        },
        {
          key: "lyricEnhancementConfig",
          type: "custom",
          component: LyricEnhancementConfig,
          fullWidth: true,
          searchable: false,
        },
        {
          key: "swapTranslationPronunciation",
          type: "switch",
          binding: { store: "settings", path: "lyric.swapTranslationPronunciation" },
          defaultValue: false,
          disabled: () =>
            !useSettingsStore().lyric.showTranslation || !useSettingsStore().lyric.showRomanization,
          tag: { text: "Beta" },
        },
        {
          key: "largerLyricText",
          type: "select",
          binding: { store: "settings", path: "lyric.largerLyricText" },
          options: [
            { value: "lyrics", labelKey: "settings.largerLyricText.lyrics" },
            { value: "pronunciation", labelKey: "settings.largerLyricText.pronunciation" },
          ],
          defaultValue: "lyrics",
          disabled: () => !useSettingsStore().lyric.showRomanization,
          tag: { text: "Beta" },
        },
        {
          key: "forceLinePronunciationAsMain",
          type: "switch",
          binding: { store: "settings", path: "lyric.forceLinePronunciationAsMain" },
          defaultValue: false,
          disabled: () => !useSettingsStore().lyric.showRomanization,
          tag: { text: "Beta" },
        },
        {
          key: "independentWordRomanizationProgress",
          type: "switch",
          binding: {
            store: "settings",
            path: "lyric.independentWordRomanizationProgress",
          },
          defaultValue: false,
          visible: () => lyricEngine() === "amll",
          disabled: () =>
            !useSettingsStore().lyric.showRomanization ||
            !useSettingsStore().lyric.amllShowWordRomanization,
          tag: { text: "Beta" },
        },
        {
          key: "lyricBlendMode",
          type: "select",
          binding: { store: "settings", path: "lyric.lyricBlendMode" },
          options: [
            { value: "normal", labelKey: "settings.lyricBlendMode.normal" },
            { value: "screen", labelKey: "settings.lyricBlendMode.screen" },
            { value: "plus-lighter", labelKey: "settings.lyricBlendMode.plusLighter" },
            { value: "apple-music", labelKey: "settings.lyricBlendMode.appleMusic" },
          ],
          defaultValue: "normal",
        },
        {
          key: "showTranslation",
          type: "switch",
          binding: { store: "settings", path: "lyric.showTranslation" },
          defaultValue: true,
        },
        {
          key: "fallbackTranslation",
          type: "switch",
          binding: { store: "settings", path: "lyric.fallbackTranslation" },
          defaultValue: true,
        },
        {
          key: "showRomanization",
          type: "switch",
          binding: { store: "settings", path: "lyric.showRomanization" },
          defaultValue: true,
        },
        {
          key: "amllShowLineRomanization",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllShowLineRomanization" },
          defaultValue: true,
          visible: () => lyricEngine() === "amll",
        },
        {
          key: "amllShowWordRomanization",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllShowWordRomanization" },
          defaultValue: true,
          visible: () => lyricEngine() === "amll",
        },
        {
          key: "forceSyllableSpacing",
          type: "switch",
          binding: { store: "settings", path: "lyric.forceSyllableSpacing" },
          defaultValue: false,
          disabled: () => !useSettingsStore().lyric.showRomanization,
        },
        {
          key: "hideChinesePronunciation",
          type: "switch",
          binding: { store: "settings", path: "lyric.hideChinesePronunciation" },
          defaultValue: false,
          tag: { text: "Beta" },
        },
      ],
    },
    {
      id: "lyricDisplay",
      items: [
        {
          key: "lyricAlignment",
          type: "select",
          binding: { store: "settings", path: "lyric.alignment" },
          options: [
            { value: "auto", labelKey: "settings.lyricAlignment.auto" },
            { value: "left", labelKey: "settings.lyricAlignment.left" },
            { value: "center", labelKey: "settings.lyricAlignment.center" },
            { value: "right", labelKey: "settings.lyricAlignment.right" },
          ],
          defaultValue: "auto",
          visible: () => lyricEngine() === "physics",
        },
        {
          key: "enableScale",
          type: "switch",
          binding: { store: "settings", path: "lyric.enableScale" },
          defaultValue: true,
        },
        {
          key: "bgAlwaysBelow",
          type: "switch",
          binding: { store: "settings", path: "lyric.bgAlwaysBelow" },
          defaultValue: false,
        },
        {
          key: "enableBalancedWrap",
          type: "switch",
          binding: { store: "settings", path: "lyric.enableBalancedWrap" },
          defaultValue: true,
          visible: () => lyricEngine() === "physics",
        },
        {
          key: "amllTextAutospace",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllTextAutospace" },
          defaultValue: false,
          visible: () => lyricEngine() === "amll",
        },
        {
          key: "autoGenerateWordByWord",
          type: "switch",
          binding: { store: "settings", path: "lyric.autoGenerateWordByWord" },
          defaultValue: false,
        },
        {
          key: "enableWordHighlight",
          type: "switch",
          binding: { store: "settings", path: "lyric.enableWordHighlight" },
          defaultValue: true,
        },
        {
          key: "floatAnimationIntensity",
          type: "select",
          binding: { store: "settings", path: "lyric.floatAnimationIntensity" },
          options: [
            { value: "low", labelKey: "settings.floatAnimationIntensity.low" },
            { value: "medium", labelKey: "settings.floatAnimationIntensity.medium" },
            { value: "high", labelKey: "settings.floatAnimationIntensity.high" },
            { value: "very-high", labelKey: "settings.floatAnimationIntensity.veryHigh" },
            { value: "extreme", labelKey: "settings.floatAnimationIntensity.extreme" },
          ],
          defaultValue: "medium",
        },
        {
          key: "enableEmphasizeEffect",
          type: "switch",
          binding: { store: "settings", path: "lyric.enableEmphasizeEffect" },
          defaultValue: false,
        },
        {
          key: "disableCjkEmphasis",
          type: "switch",
          binding: { store: "settings", path: "lyric.disableCjkEmphasis" },
          defaultValue: false,
          disabled: () => !useSettingsStore().lyric.enableEmphasizeEffect,
        },
        {
          key: "raiseAlignPositionOnOverlap",
          type: "switch",
          binding: { store: "settings", path: "lyric.raiseAlignPositionOnOverlap" },
          defaultValue: false,
          tag: { text: "Beta" },
        },
        {
          key: "followLyricOnProgressDrag",
          type: "switch",
          binding: { store: "settings", path: "player.followLyricOnProgressDrag" },
          defaultValue: false,
          tag: { text: "Beta" },
        },
        {
          key: "enableBlur",
          type: "switch",
          binding: { store: "settings", path: "lyric.enableBlur" },
          defaultValue: false,
        },
        {
          key: "pauseClearBlur",
          type: "switch",
          binding: { store: "settings", path: "lyric.pauseClearBlur" },
          defaultValue: false,
          disabled: () => !useSettingsStore().lyric.enableBlur,
        },
        {
          key: "hidePassedLines",
          type: "switch",
          binding: { store: "settings", path: "lyric.hidePassedLines" },
          defaultValue: false,
        },
      ],
    },
    {
      id: "lyricAMLLOptimize",
      visible: () => lyricEngine() === "amll",
      items: [
        {
          key: "amllCleanUnintentionalOverlaps",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllCleanUnintentionalOverlaps" },
          defaultValue: true,
        },
        {
          key: "amllTryAdvanceStartTime",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllTryAdvanceStartTime" },
          defaultValue: true,
        },
        {
          key: "amllConvertExcessiveBackgroundLines",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllConvertExcessiveBackgroundLines" },
          defaultValue: true,
        },
        {
          key: "amllSyncMainAndBackgroundLines",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllSyncMainAndBackgroundLines" },
          defaultValue: true,
        },
        {
          key: "amllNormalizeSpaces",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllNormalizeSpaces" },
          defaultValue: true,
        },
        {
          key: "amllResetLineTimestamps",
          type: "switch",
          binding: { store: "settings", path: "lyric.amllResetLineTimestamps" },
          defaultValue: true,
        },
      ],
    },
    {
      id: "lyricSpring",
      items: [
        {
          key: "springPreset",
          type: "select",
          binding: { store: "settings", path: "lyric.springPreset" },
          options: [
            { value: "default", labelKey: "settings.springPreset.default" },
            { value: "smooth", labelKey: "settings.springPreset.smooth" },
            { value: "responsive", labelKey: "settings.springPreset.responsive" },
            { value: "jello", labelKey: "settings.springPreset.jello" },
            { value: "heavy", labelKey: "settings.springPreset.heavy" },
            { value: "noBounce", labelKey: "settings.springPreset.noBounce" },
            { value: "custom", labelKey: "settings.springPreset.custom" },
          ],
          defaultValue: "default",
          visible: () => lyricEngine() === "physics",
          childrenCondition: () => useSettingsStore().lyric.springPreset === "custom",
          children: [
            {
              key: "springMass",
              type: "slider",
              binding: { store: "settings", path: "lyric.springMass" },
              min: 0.1,
              max: 5,
              step: 0.1,
              defaultValue: 0.9,
              marks: { 0.1: "0.1", 0.9: "0.9", 5: "5" },
            },
            {
              key: "springDamping",
              type: "slider",
              binding: { store: "settings", path: "lyric.springDamping" },
              min: 1,
              max: 50,
              step: 0.5,
              defaultValue: 15,
              marks: { 1: "1", 15: "15", 50: "50" },
            },
            {
              key: "springStiffness",
              type: "slider",
              binding: { store: "settings", path: "lyric.springStiffness" },
              min: 10,
              max: 300,
              step: 5,
              defaultValue: 90,
              marks: { 10: "10", 90: "90", 300: "300" },
            },
          ],
        },
        {
          key: "useAMSpring",
          type: "switch",
          binding: { store: "settings", path: "lyric.useAMSpring" },
          defaultValue: true,
          visible: () => lyricEngine() === "amll",
          hideChildren: true,
          childrenCondition: () => useSettingsStore().lyric.useAMSpring,
          children: [
            {
              key: "amllVerticalSpringMass",
              type: "slider",
              binding: { store: "settings", path: "lyric.amllVerticalSpringMass" },
              min: 0.1,
              max: 5,
              step: 0.1,
              defaultValue: 1,
              marks: { 0.1: "0.1", 1: "1", 5: "5" },
            },
            {
              key: "amllVerticalSpringDamping",
              type: "slider",
              binding: { store: "settings", path: "lyric.amllVerticalSpringDamping" },
              min: 0,
              max: 40,
              step: 0.5,
              defaultValue: 15,
              marks: { 0: "0", 15: "15", 40: "40" },
            },
            {
              key: "amllVerticalSpringStiffness",
              type: "slider",
              binding: { store: "settings", path: "lyric.amllVerticalSpringStiffness" },
              min: 1,
              max: 300,
              step: 1,
              defaultValue: 100,
              marks: { 1: "1", 100: "100", 300: "300" },
            },
            {
              key: "amllVerticalSpringSoft",
              type: "switch",
              binding: { store: "settings", path: "lyric.amllVerticalSpringSoft" },
              defaultValue: false,
            },
            {
              key: "amllScaleSpringMass",
              type: "slider",
              binding: { store: "settings", path: "lyric.amllScaleSpringMass" },
              min: 0.1,
              max: 5,
              step: 0.1,
              defaultValue: 1,
              marks: { 0.1: "0.1", 1: "1", 5: "5" },
            },
            {
              key: "amllScaleSpringDamping",
              type: "slider",
              binding: { store: "settings", path: "lyric.amllScaleSpringDamping" },
              min: 0,
              max: 40,
              step: 0.5,
              defaultValue: 20,
              marks: { 0: "0", 20: "20", 40: "40" },
            },
            {
              key: "amllScaleSpringStiffness",
              type: "slider",
              binding: { store: "settings", path: "lyric.amllScaleSpringStiffness" },
              min: 1,
              max: 300,
              step: 1,
              defaultValue: 100,
              marks: { 1: "1", 100: "100", 300: "300" },
            },
            {
              key: "amllScaleSpringSoft",
              type: "switch",
              binding: { store: "settings", path: "lyric.amllScaleSpringSoft" },
              defaultValue: false,
            },
          ],
        },
      ],
    },
    {
      id: "lyricLayout",
      items: [
        {
          key: "alignPosition",
          type: "slider",
          binding: { store: "settings", path: "lyric.alignPosition" },
          min: 0.1,
          max: 0.9,
          step: 0.05,
          defaultValue: 0.5,
          marks: { 0.1: "0.1", 0.5: "0.5", 0.9: "0.9" },
        },
        {
          key: "wordFadeWidth",
          type: "slider",
          binding: { store: "settings", path: "lyric.wordFadeWidth" },
          min: 0.1,
          max: 1,
          step: 0.1,
          defaultValue: 0.5,
          marks: { 0.1: "0.1", 0.5: "0.5", 1: "1" },
        },
        {
          key: "inactiveAlpha",
          type: "slider",
          binding: { store: "settings", path: "lyric.inactiveAlpha" },
          min: 0,
          max: 1,
          step: 0.05,
          defaultValue: 0.2,
          marks: { 0: "0", 0.2: "0.2", 1: "1" },
          visible: () => lyricEngine() === "physics",
        },
      ],
    },
    desktopLyricSection,
    dynamicIslandSection,
    ...(navigator.platform.startsWith("Win") ? [taskbarLyricSection] : []),
  ],
};

export default lyricCategory;

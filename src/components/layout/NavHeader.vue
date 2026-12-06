<script setup lang="ts">
import { useSettingsDialog } from "@/settings/useSettingsDialog";
import { useLiquidGlassEl } from "@/composables/useLiquidGlassEl";
import { useWindowControls } from "@/composables/useWindowControls";
import { useThemeStore } from "@/stores/theme";
import { useSettingsStore } from "@/stores/settings";
import { useUpdateStore } from "@/stores/update";
import type { DropdownMenuItem } from "@/components/ui/SDropdownMenu.vue";
import IconSun from "~icons/lucide/sun";
import IconMoon from "~icons/lucide/moon";
import IconMonitor from "~icons/lucide/monitor";
import IconRefreshCw from "~icons/lucide/refresh-cw";
import IconTerminal from "~icons/lucide/terminal";
import IconSettings from "~icons/lucide/settings";
import IconScaling from "~icons/lucide/scaling";

const router = useRouter();
const { t } = useI18n();
const { show: showSettings } = useSettingsDialog();
const theme = useThemeStore();
const settings = useSettingsStore();
const isLiquidGlass = computed(() => settings.appearance.uiStyle === "liquidGlass");
const navRef = ref<HTMLElement | null>(null);
useLiquidGlassEl(navRef, { filterId: "lgRow" });
const update = useUpdateStore();
const { isBorderless } = useWindowControls();

/** 界面缩放弹窗开关 */
const uiZoomOpen = ref(false);

const themeIcon = computed(() => {
  if (theme.mode === "light") return IconSun;
  if (theme.mode === "dark") return IconMoon;
  return IconMonitor;
});

const themeLabel = computed(() => {
  if (theme.mode === "light") return t("settings.themeMode.light");
  if (theme.mode === "dark") return t("settings.themeMode.dark");
  return t("settings.themeMode.system");
});

const menuItems = computed<DropdownMenuItem[]>(() => [
  { key: "uiZoom", label: t("uiZoom.title"), icon: IconScaling },
  { key: "reload", label: t("nav.reload"), icon: IconRefreshCw, separator: true },
  { key: "devtools", label: t("nav.devtools"), icon: IconTerminal },
  { key: "settings", label: t("nav.globalSettings"), icon: IconSettings },
]);

const onMenuSelect = (key: string): void => {
  if (key === "reload") location.reload();
  else if (key === "devtools") window.api.system.toggleDevTools();
  else if (key === "uiZoom") uiZoomOpen.value = true;
  else if (key === "settings") showSettings();
};
</script>

<template>
  <div
    ref="navRef"
    class="flex items-center justify-between flex-1 h-full min-w-0 app-drag-region"
    :class="isLiquidGlass && 'lg-nav-header'"
  >
    <!-- 左侧 -->
    <div class="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
      <SButton
        class="app-no-drag shrink-0"
        variant="tertiary"
        circle
        :size="40"
        :icon-size="20"
        @click="router.back()"
      >
        <template #icon><IconLucideChevronLeft /></template>
      </SButton>
      <SButton
        class="app-no-drag shrink-0"
        variant="tertiary"
        circle
        :size="40"
        :icon-size="20"
        @click="router.forward()"
      >
        <template #icon><IconLucideChevronRight /></template>
      </SButton>
      <NavSearch />
      <SButton
        v-if="update.hasUpdate"
        class="app-no-drag shrink-0 lt-md:hidden"
        variant="tertiary"
        circle
        :size="40"
        :icon-size="20"
        :title="t('update.dialogTitle')"
        @click="update.openDialog()"
      >
        <template #icon><IconLucideCircleArrowUp /></template>
      </SButton>
    </div>
    <!-- 中间 -->
    <div class="flex-1 h-full min-w-4" />
    <!-- 右侧 -->
    <div class="flex items-center gap-2 sm:gap-3 shrink-0">
      <NavUser />
      <SButton
        class="app-no-drag"
        variant="tertiary"
        circle
        :size="40"
        :icon-size="20"
        :disabled="theme.appearanceStyle === 'image'"
        :title="themeLabel"
        :aria-label="themeLabel"
        @click="theme.cycleMode()"
      >
        <template #icon><component :is="themeIcon" /></template>
      </SButton>
      <SDropdownMenu :items="menuItems" @select="onMenuSelect">
        <template #trigger>
          <SButton class="app-no-drag shrink-0" variant="tertiary" circle :size="40">
            <template #icon><IconLucideSettings /></template>
          </SButton>
        </template>
      </SDropdownMenu>
      <SDivider v-if="isBorderless" vertical />
      <WindowControls />
    </div>
    <UiZoomDialog v-model:open="uiZoomOpen" />
  </div>
</template>

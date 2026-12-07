<script setup lang="ts">
import { useSettingsStore } from "@/stores/settings";
import { LiquidGlassUI } from "@/vendor/liquid-glass-ui";

export interface SSwitchProps {
  modelValue?: boolean;
  disabled?: boolean;
  /** 是否圆形（默认）；false 为圆角矩形 */
  round?: boolean;
}

const props = withDefaults(defineProps<SSwitchProps>(), {
  modelValue: false,
  disabled: false,
  round: true,
});

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
}>();

const settings = useSettingsStore();
const isLiquidGlass = computed(() => settings.appearance.uiStyle === "liquidGlass");

const glassHostRef = ref<HTMLElement | null>(null);
let toggleView: ReturnType<typeof LiquidGlassUI.GlassToggle> | null = null;
let syncingFromProp = false;

/** Liquid Glass 模式下挂载 vendor 玻璃开关 */
const mountGlassToggle = (): void => {
  const host = glassHostRef.value;
  if (!host) return;
  host.innerHTML = "";
  toggleView = LiquidGlassUI.GlassToggle({
    isOn: Boolean(props.modelValue),
    onChange: (checked) => {
      if (syncingFromProp || props.disabled) return;
      emit("update:modelValue", checked);
    },
  });
  LiquidGlassUI.mount(host, toggleView);
  toggleView.el.style.transform = "scale(0.384)";
  toggleView.el.style.transformOrigin = "right center";
};

const unmountGlassToggle = (): void => {
  toggleView?.destroy?.();
  toggleView?.el.remove();
  toggleView = null;
  if (glassHostRef.value) glassHostRef.value.innerHTML = "";
};

watch(
  [glassHostRef, isLiquidGlass],
  ([host, lg]) => {
    if (lg && host) mountGlassToggle();
    else unmountGlassToggle();
  },
  { immediate: true, flush: "post" },
);

watch(
  () => props.modelValue,
  (val) => {
    if (!toggleView) return;
    syncingFromProp = true;
    toggleView.setChecked(Boolean(val));
    syncingFromProp = false;
  },
);

onBeforeUnmount(unmountGlassToggle);
</script>

<template>
  <div
    v-if="isLiquidGlass"
    class="lg-compact-toggle-host relative inline-flex h-[26px] w-[62px] shrink-0 items-center justify-end overflow-visible"
    :class="disabled ? 'pointer-events-none cursor-not-allowed opacity-40' : ''"
    role="switch"
    :aria-checked="modelValue"
    :aria-disabled="disabled"
  >
    <div ref="glassHostRef" class="flex h-[67px] w-[160px] shrink-0 items-center justify-end" />
  </div>
  <SwitchRoot
    v-else
    :model-value="modelValue"
    :disabled="disabled"
    class="group relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer items-center border-none p-0 outline-none transition-[background-color] duration-300 disabled:cursor-not-allowed disabled:opacity-40"
    :class="[
      modelValue ? 'bg-primary/80 hover:bg-primary/70' : 'bg-on-surface/20 hover:bg-on-surface/30',
      round ? 'rounded-full' : 'rounded-lg',
    ]"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <SwitchThumb
      class="block h-4 w-4 bg-white pointer-events-none transition-[transform,width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] group-active:w-5"
      :class="[
        modelValue ? 'translate-x-5.25 group-active:translate-x-4.25' : 'translate-x-0.75',
        round ? 'rounded-full' : 'rounded-md',
      ]"
    />
  </SwitchRoot>
</template>

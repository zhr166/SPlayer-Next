/** 桌面窄窗口进入竖屏布局的宽高比阈值 */
const DESKTOP_PORTRAIT_ASPECT_THRESHOLD = 0.85;

/**
 * 判断当前窗口是否处于竖屏比例
 * @returns 响应式的竖屏状态
 */
export const usePortraitMode = () => {
  const { width, height } = useWindowSize();
  const isPortrait = computed(
    () => height.value > 0 && width.value / height.value < DESKTOP_PORTRAIT_ASPECT_THRESHOLD,
  );
  return { isPortrait };
};

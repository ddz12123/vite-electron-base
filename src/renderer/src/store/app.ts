import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useAppStore = defineStore(
  'app',
  () => {
    const appName = import.meta.env.VITE_APP_TITLE;
    // Pinia 持久化示例字段，新项目可按业务需要替换或扩展
    const sidebarCollapsed = ref(false);

    return {
      appName,
      sidebarCollapsed,
    };
  },
  {
    persist: {
      pick: ['sidebarCollapsed'],
    },
  },
);

import { defineStore } from "pinia";
import { ref } from "vue";

export const useAppStore = defineStore("app", () => {
  const version = ref("0.1.0");
  const stage = ref("阶段0：项目初始化完成");
  const serverConnected = ref(false);

  function setServerConnected(status: boolean) {
    serverConnected.value = status;
  }

  function setVersion(v: string) {
    version.value = v;
  }

  return {
    version,
    stage,
    serverConnected,
    setServerConnected,
    setVersion,
  };
});

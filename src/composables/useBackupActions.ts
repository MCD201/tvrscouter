import { useI18n } from "vue-i18n";
import { useQuasar } from "quasar";
import { useBackupStore } from "@/stores/backup";

export function useBackupActions() {
  const { t } = useI18n({ useScope: "global" });
  const $q = useQuasar();
  const backup = useBackupStore();

  async function chooseFolder() {
    try {
      if (await backup.chooseFolder()) {
        $q.notify({
          type: "positive",
          message: t("backup.autoOn", { folder: backup.folder })
        });
      }
    } catch (error) {
      console.error(error);
      $q.notify({ type: "negative", message: t("backup.folderFailed") });
    }
  }

  return { chooseFolder };
}

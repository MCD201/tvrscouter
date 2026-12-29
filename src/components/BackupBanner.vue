<template>
  <q-banner
    v-if="!hidden && (problem || backup.reminderDue)"
    dense
    class="bg-amber-2 print-hide"
  >
    <template #avatar><q-icon name="warning" /></template>
    <template v-if="problem">
      {{
        t(
          backup.status === "permission"
            ? "backup.permission"
            : "backup.writeFailed",
          { folder: backup.folder }
        )
      }}
    </template>
    <template v-else>{{ t("backup.reminder") }}</template>

    <template #action>
      <template v-if="problem">
        <q-btn
          flat
          no-caps
          color="primary"
          :label="t('backup.resume')"
          @click="backup.resume()"
        />
        <q-btn
          v-if="backup.status === 'error'"
          flat
          no-caps
          color="primary"
          :label="t('backup.changeFolder')"
          @click="chooseFolder"
        />
      </template>
      <template v-else>
        <q-btn
          v-if="backup.supported"
          flat
          no-caps
          color="primary"
          :label="t('backup.setup')"
          @click="chooseFolder"
        />
        <q-btn
          flat
          no-caps
          color="primary"
          :label="t('backup.export')"
          @click="backup.exportManually()"
        />
      </template>
      <q-btn flat no-caps :label="t('update.later')" @click="hidden = true" />
    </template>
  </q-banner>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useBackupActions } from "@/composables/useBackupActions";
import { useBackupStore } from "@/stores/backup";

const { t } = useI18n();
const backup = useBackupStore();
const { chooseFolder } = useBackupActions();

const hidden = ref(false);
const problem = computed(
  () => backup.status === "permission" || backup.status === "error"
);
// Ein neues Problem erscheint auch nach "Später" wieder.
watch(
  () => backup.status,
  () => (hidden.value = false)
);
</script>

<script setup lang="ts">
import "../assets/resident.css";
import { computed } from "vue";
import { useNav } from "../router/residentNavigation.ts";
import AttemptScreen from "./completion/AttemptScreen.vue";
import AvailabilityScreen from "./availability/AvailabilityScreen.vue";
import ImageViewerScreen from "./completion/ImageViewerScreen.vue";
import PhotoPreviewScreen from "./completion/PhotoPreviewScreen.vue";
import PreferencesScreen from "./preferences/PreferencesScreen.vue";
import SwapScreen from "./swaps/SwapScreen.vue";
import SwapsScreen from "./swaps/SwapsScreen.vue";
import TaskDetailScreen from "./tasks/TaskDetailScreen.vue";

defineProps<{ canViewHouseholdAvailability?: boolean }>();
const { current: screen, photoDraft, scheduledAt } = useNav();
/** Key that changes on every navigation, so screens remount and reload their data. */
const screenKey = computed(() => JSON.stringify([screen.value, scheduledAt.value]));
</script>

<template>
  <div class="resident rs-cork">
    <main :key="screenKey" class="resident-main">
      <AvailabilityScreen v-if="screen.name === 'availability'" :can-view-household="canViewHouseholdAvailability" />
      <PreferencesScreen v-else-if="screen.name === 'prefs'" />
      <SwapsScreen v-else-if="screen.name === 'swaps'" />
      <TaskDetailScreen v-else-if="screen.name === 'task'" :task-id="screen.taskId" />
      <PhotoPreviewScreen
        v-else-if="screen.name === 'photo' && photoDraft"
        :task-id="screen.taskId" :file="photoDraft.file" :baseline="photoDraft.baseline" :criteria="photoDraft.criteria"
      />
      <AttemptScreen v-else-if="screen.name === 'attempt'" :task-id="screen.taskId" :attempt-id="screen.attemptId" />
      <ImageViewerScreen v-else-if="screen.name === 'baseline'" :task-id="screen.taskId" />
      <ImageViewerScreen v-else-if="screen.name === 'submittedPhoto'" :task-id="screen.taskId" :attempt-id="screen.attemptId" />
      <SwapScreen v-else-if="screen.name === 'swap'" :task-id="screen.taskId" :scheduled-at="scheduledAt" />
    </main>
  </div>
</template>

<style scoped>
.resident-main { flex: 1; display: flex; flex-direction: column; }
</style>

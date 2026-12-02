<script setup lang="ts">
import "../assets/resident.css";
import { computed, provide } from "vue";
import { calendarProofNav, residentNavigationKey, useNav } from "../router/residentNavigation.ts";
import AttemptScreen from "./completion/AttemptScreen.vue";
import AvailabilityScreen from "./availability/AvailabilityScreen.vue";
import ImageViewerScreen from "./completion/ImageViewerScreen.vue";
import PhotoPreviewScreen from "./completion/PhotoPreviewScreen.vue";
import PreferencesScreen from "./preferences/PreferencesScreen.vue";
import SwapScreen from "./swaps/SwapScreen.vue";
import SwapsScreen from "./swaps/SwapsScreen.vue";
import TaskDetailScreen from "./tasks/TaskDetailScreen.vue";

const props = defineProps<{ calendarProof?: boolean; canViewHouseholdAvailability?: boolean }>();
if (props.calendarProof) provide(residentNavigationKey, calendarProofNav);

const nav = props.calendarProof ? calendarProofNav : useNav();
const screen = computed(() => nav.current.value);
/** Key that changes on every navigation, so screens remount and reload their data. */
const screenKey = computed(() => `${nav.tab.value}:${JSON.stringify(screen.value, (k, v) => (k === "file" ? undefined : v))}`);
</script>

<template>
  <div class="resident rs-cork">
    <main :key="screenKey" class="resident-main">
      <AvailabilityScreen v-if="screen.name === 'availability'" :can-view-household="canViewHouseholdAvailability" />
      <PreferencesScreen v-else-if="screen.name === 'prefs'" />
      <SwapsScreen v-else-if="screen.name === 'swaps'" />
      <TaskDetailScreen v-else-if="screen.name === 'task'" :task-id="screen.taskId" />
      <PhotoPreviewScreen
        v-else-if="screen.name === 'photo'"
        :task-id="screen.taskId" :file="screen.file" :baseline="screen.baseline" :criteria="screen.criteria"
      />
      <AttemptScreen v-else-if="screen.name === 'attempt'" :task-id="screen.taskId" :attempt-id="screen.attemptId" />
      <ImageViewerScreen v-else-if="screen.name === 'image'" :url="screen.url" :label="screen.label" />
      <SwapScreen v-else-if="screen.name === 'swap'" :task="screen.task" />
    </main>
  </div>
</template>

<style scoped>
.resident-main { flex: 1; display: flex; flex-direction: column; }
</style>

<script setup lang="ts">
// Entry point for the resident side. App.vue renders this when the role switch is on "Resident view".
import "../assets/resident.css";
import { computed, onMounted, provide, ref } from "vue";
import TabBar from "../components/navigation/TabBar.vue";
import { calendarProofNav, residentNavigationKey, useNav } from "../router/residentNavigation.ts";
import AttemptScreen from "./completion/AttemptScreen.vue";
import AvailabilityFormScreen from "./availability/AvailabilityFormScreen.vue";
import AvailabilityScreen from "./availability/AvailabilityScreen.vue";
import CalendarScreen from "./schedule/CalendarScreen.vue";
import HouseholdSetupScreen from "./households/HouseholdSetupScreen.vue";
import ImageViewerScreen from "./completion/ImageViewerScreen.vue";
import MyTasksScreen from "./tasks/MyTasksScreen.vue";
import PhotoPreviewScreen from "./completion/PhotoPreviewScreen.vue";
import PreferencesScreen from "./preferences/PreferencesScreen.vue";
import SwapScreen from "./swaps/SwapScreen.vue";
import SwapsScreen from "./swaps/SwapsScreen.vue";
import TaskDetailScreen from "./tasks/TaskDetailScreen.vue";
import { useSession } from "../composables/useSession.ts";
import { api } from "../api/client.ts";

const props = defineProps<{ calendarProof?: boolean }>();
if (props.calendarProof) provide(residentNavigationKey, calendarProofNav);

const { household } = useSession();

// Wait for the household list before deciding to show the Welcome screen, so it doesn't flash.
const loaded = ref(!!household.value);
onMounted(async () => {
  if (loaded.value) return;
  const result = await api.households.mine();
  if (!("error" in result) && !household.value) household.value = result.households[0]?.household ?? "";
  loaded.value = true;
});

const nav = props.calendarProof ? calendarProofNav : useNav();
const screen = computed(() => nav.current.value);
/** Key that changes on every navigation, so screens remount and reload their data. */
const screenKey = computed(() => `${nav.tab.value}:${JSON.stringify(screen.value, (k, v) => (k === "file" ? undefined : v))}`);
</script>

<template>
  <div class="resident rs-cork">
    <div class="resident rs-cork">
      <section v-if="!loaded" class="rs-screen">
        <p class="rs-status-line rs-hand">Loading…</p>
      </section>
      <HouseholdSetupScreen v-else-if="!household" />
      <main v-else :key="screenKey" class="resident-main">
        <MyTasksScreen v-if="screen.name === 'tasks'" />
        <CalendarScreen v-else-if="screen.name === 'calendar'" />
        <AvailabilityScreen v-else-if="screen.name === 'availability'" />
        <PreferencesScreen v-else-if="screen.name === 'prefs'" :key="household" />
        <SwapsScreen v-else-if="screen.name === 'swaps'" />
        <TaskDetailScreen v-else-if="screen.name === 'task'" :task-id="screen.taskId" :calendar-preview="screen.calendarPreview" />
        <PhotoPreviewScreen
          v-else-if="screen.name === 'photo'"
          :task-id="screen.taskId" :file="screen.file" :baseline="screen.baseline" :criteria="screen.criteria"
        />
        <AttemptScreen v-else-if="screen.name === 'attempt'" :task-id="screen.taskId" :attempt-id="screen.attemptId" />
        <ImageViewerScreen v-else-if="screen.name === 'image'" :url="screen.url" :label="screen.label" />
        <AvailabilityFormScreen v-else-if="screen.name === 'availabilityForm'" />
        <SwapScreen v-else-if="screen.name === 'swap'" :task-id="screen.taskId" />
      </main>
      <TabBar v-if="household && nav.isTabScreen.value" />
    </div>
  </div>
</template>

<style scoped>
.resident-main { flex: 1; display: flex; flex-direction: column; }
</style>
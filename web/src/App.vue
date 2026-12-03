<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import TabBar from "./components/navigation/TabBar.vue";
import StickyNote from "./components/ui/StickyNote.vue";
import { useHouseholds } from "./composables/useHouseholds.ts";
import { useOverseerWorkspace } from "./composables/useOverseerWorkspace.ts";
import { useSession } from "./composables/useSession.ts";
import SignIn from "./views/auth/SignIn.vue";
import OverseerWorkspace from "./views/completion/OverseerWorkspace.vue";
import ResidentApp from "./views/ResidentApp.vue";
import HouseholdWorkspace from "./views/chores/HouseholdWorkspace.vue";
import HouseholdSetupScreen from "./views/households/HouseholdSetupScreen.vue";
import MeScreen from "./views/households/MeScreen.vue";
import MyTasksScreen from "./views/tasks/MyTasksScreen.vue";
import { useHouseholdWorkspace } from "./router/householdWorkspace.ts";
import { calendarProofNav, useNav, type AppTab } from "./router/residentNavigation.ts";

const { me, checked, load, signOut } = useSession();
onMounted(load);

const {
  household, households, selected, isOverseer, loading, problem, loadHouseholds, refreshHouseholds, createHousehold,
} = useHouseholds();
const workspace = useOverseerWorkspace(isOverseer);
const { saving } = workspace;
const householdWorkspace = useHouseholdWorkspace();
const { current: workspacePage } = householdWorkspace;
const residentNav = useNav();
const showHouseholdSetup = ref(false);
const calendarSelectionActive = ref(false);

const activeTab = computed<AppTab>(() => {
  if (workspacePage.value === "calendar") return "calendar";
  const tab = residentNav.tab.value;
  return tab === "me" || tab === "swaps" ? tab : "home";
});
const showingCalendarProof = computed(
  () => workspacePage.value === "calendar" && !calendarProofNav.isTabScreen.value,
);
const showingHome = computed(() =>
  activeTab.value === "home" && !workspacePage.value &&
  !showHouseholdSetup.value && residentNav.isTabScreen.value,
);

watch(workspacePage, (page) => {
  if (page !== "calendar") calendarSelectionActive.value = false;
});

watch([workspacePage, me], () => {
  if (!calendarProofNav.isTabScreen.value && (workspacePage.value !== "calendar" || !me.value)) {
    calendarProofNav.switchTab("calendar");
  }
}, { flush: "sync" });

watch(household, (_, previous) => {
  showHouseholdSetup.value = false;
  calendarSelectionActive.value = false;
  residentNav.switchTab("tasks");
  calendarProofNav.switchTab("calendar");
  if (previous && workspacePage.value) householdWorkspace.close({ replace: true });
});

watch([showingHome, isOverseer, household], ([visible, canReview]) => {
  if (visible && canReview) void workspace.refresh();
});

function openTab(tab: AppTab) {
  showHouseholdSetup.value = false;
  if (tab === "calendar") {
    calendarProofNav.switchTab("calendar");
    householdWorkspace.open("calendar");
    return;
  }
  if (workspacePage.value) householdWorkspace.close({ replace: true });
  residentNav.switchTab(tab === "home" ? "tasks" : tab);
}
</script>

<template>
  <p v-if="!checked">Loading…</p>

  <SignIn v-else-if="!me" />

  <div v-else class="app-shell">
    <MeScreen
      v-if="activeTab === 'me' && !workspacePage && residentNav.isTabScreen.value && !showHouseholdSetup"
      v-model:household="household" :user="me" :households="households" :household-controls-disabled="saving || loading"
      @new-household="showHouseholdSetup = true" @sign-out="signOut"
      @availability="residentNav.go({ name: 'availability' })" @preferences="residentNav.go({ name: 'prefs' })"
    />
    <main v-else-if="loading" class="workspace"><p role="status">Loading households…</p></main>
    <main v-else-if="problem" class="workspace">
      <p role="alert">{{ problem }}</p>
      <button type="button" class="button button-secondary" @click="loadHouseholds">Try again</button>
    </main>
    <div v-else-if="!selected || showHouseholdSetup" class="resident rs-cork">
      <HouseholdSetupScreen
        :can-cancel="showHouseholdSetup"
        :create-household="createHousehold"
        :refresh-households="refreshHouseholds"
        @cancel="showHouseholdSetup = false"
      />
    </div>
    <template v-else-if="workspacePage">
      <HouseholdWorkspace
        v-show="!showingCalendarProof"
        :key="household"
        :tab="workspacePage"
        @selection-active="calendarSelectionActive = $event"
      />
      <ResidentApp v-if="showingCalendarProof" calendar-proof />
    </template>
    <main v-else-if="showingHome" :key="household" class="resident rs-cork">
      <div class="rs-screen">
        <header class="home-heading">
          <h1 class="rs-title rs-heading">{{ selected.name }}</h1>
          <div class="home-actions">
            <StickyNote
              v-if="isOverseer"
              compact
              clickable
              color="var(--rs-submitted)"
              tilt="0.8deg"
              pin-key="home-manage-chores"
              @open="householdWorkspace.open('catalog')"
            >Manage Chores</StickyNote>
            <StickyNote
              compact
              clickable
              color="var(--rs-submitted)"
              tilt="-1deg"
              pin-key="home-view-chores"
              @open="openTab('calendar')"
            >View Chores</StickyNote>
          </div>
        </header>
        <MyTasksScreen />
        <OverseerWorkspace v-if="isOverseer" :workspace="workspace" />
      </div>
    </main>
    <ResidentApp v-else :key="household" :can-view-household-availability="isOverseer" />
    <TabBar
      :active="activeTab"
      :has-household="Boolean(selected)"
      :selection-emphasis="calendarSelectionActive && workspacePage === 'calendar'"
      @navigate="openTab"
    />
  </div>
</template>

<style scoped>
.home-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .75rem; }
.home-heading h1 { overflow-wrap: anywhere; }
.home-actions { display: flex; flex-wrap: wrap; gap: .65rem; }
</style>

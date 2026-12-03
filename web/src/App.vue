<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { api } from "./api/client.ts";
import TabBar from "./components/navigation/TabBar.vue";
import StickyNote from "./components/ui/StickyNote.vue";
import { useHouseholds } from "./composables/useHouseholds.ts";
import { useOverseerWorkspace } from "./composables/useOverseerWorkspace.ts";
import { useSession } from "./composables/useSession.ts";
import SignIn from "./views/auth/SignIn.vue";
import OverseerWorkspace from "./views/completion/OverseerWorkspace.vue";
import ResidentApp from "./views/ResidentApp.vue";
import HouseholdWorkspace from "./views/chores/HouseholdWorkspace.vue";
import HouseholdMembersScreen from "./views/households/HouseholdMembersScreen.vue";
import HouseholdSetupScreen from "./views/households/HouseholdSetupScreen.vue";
import MeScreen from "./views/households/MeScreen.vue";
import MyTasksScreen from "./views/tasks/MyTasksScreen.vue";
import { useNav, type WorkspaceTab } from "./router/residentNavigation.ts";

const { me, checked, load, signOut } = useSession();
onMounted(load);

const {
  household, households, selected, isOverseer, loading, problem, loadHouseholds, refreshHouseholds,
  createHousehold, removeHousehold, transferOwnership,
} = useHouseholds();
const workspace = useOverseerWorkspace(isOverseer);
const { saving } = workspace;
const nav = useNav();
const { current: page, activeTab, householdId } = nav;
const workspacePage = computed<WorkspaceTab | undefined>(() => {
  if (page.value.name === "catalog") return "catalog";
  if (activeTab.value === "calendar") return "calendar";
});
const showingCalendarDetail = computed(() => workspacePage.value === "calendar" && page.value.name !== "calendar");
const calendarSelectionActive = ref(false);
const showingHome = computed(() => page.value.name === "home");
const overseerUsername = ref<string | null>(null);

watch([showingHome, selected, me], async ([visible, home, user], _previous, onCleanup) => {
  overseerUsername.value = null;
  if (!visible || !home || !user) return;
  if (home.overseer === user.user) {
    overseerUsername.value = user.username;
    return;
  }

  const controller = new AbortController();
  onCleanup(() => controller.abort());
  const result = await api.households.residents({ household: home.household }, { signal: controller.signal });
  if (controller.signal.aborted || "error" in result) return;
  overseerUsername.value = result.residents.find(({ person }) => person === home.overseer)?.username ?? null;
});

watch([checked, me, page], ([isReady, user, screen]) => {
  if (!isReady) return;
  const auth = screen.name === "signIn" || screen.name === "register";
  if (!user && !auth) nav.openAuth("signIn", true);
  if (user && auth) nav.resumeAfterAuth();
});

watch([householdId, households], ([requested, homes]) => {
  if (requested && homes.some(home => home.household === requested)) household.value = requested;
});

watch([me, loading, selected, problem, page], ([user, isLoading, home, error, screen]) => {
  if (user && !isLoading && !home && !error && screen.name !== "me" && screen.name !== "newHousehold") {
    nav.go({ name: "newHousehold" }, { replace: true });
  }
});

watch([showingHome, isOverseer, household], ([visible, canReview]) => {
  if (visible && canReview) void workspace.refresh();
});

function selectHousehold(id: string) {
  household.value = id;
  nav.switchTab("home");
}

async function startHousehold(name: string) {
  await createHousehold(name);
  if (selected.value) nav.go({ name: "home" }, { replace: true });
}

async function joinHousehold() {
  const joined = await refreshHouseholds();
  if (joined) nav.go({ name: "home" }, { replace: true });
  return joined;
}
</script>

<template>
  <p v-if="!checked">Loading…</p>

  <SignIn v-else-if="!me" :creating="page.name === 'register'" @update:creating="nav.openAuth($event ? 'register' : 'signIn')" />

  <div v-else class="app-shell">
    <MeScreen
      v-if="page.name === 'me'"
      :household="household" :user="me" :households="households" :household-controls-disabled="saving || loading"
      :households-loading="loading" :household-load-error="problem" :remove-household="removeHousehold"
      @update:household="selectHousehold" @new-household="nav.go({ name: 'newHousehold' })" @sign-out="signOut"
      @availability="nav.go({ name: 'availability' }, { scope: 'me' })" @preferences="nav.go({ name: 'prefs' })" @retry-households="loadHouseholds"
    />
    <main v-else-if="loading" class="workspace"><p role="status">Loading households…</p></main>
    <main v-else-if="problem" class="workspace">
      <p role="alert">{{ problem }}</p>
      <button type="button" class="button button-secondary" @click="loadHouseholds">Try again</button>
    </main>
    <div v-else-if="!selected || page.name === 'newHousehold'" class="resident rs-cork">
      <HouseholdSetupScreen
        :can-cancel="Boolean(selected)"
        :create-household="startHousehold"
        :refresh-households="joinHousehold"
        @cancel="nav.back()"
      />
    </div>
    <HouseholdMembersScreen
      v-else-if="page.name === 'members'"
      :key="household"
      :home="selected"
      :can-transfer="isOverseer"
      :refresh-households="refreshHouseholds"
      :transfer-ownership="transferOwnership"
    />
    <template v-else-if="workspacePage">
      <HouseholdWorkspace
        v-show="!showingCalendarDetail" :key="household" :tab="workspacePage"
        @selection-active="calendarSelectionActive = $event"
      />
      <ResidentApp v-if="showingCalendarDetail" :key="household" />
    </template>
    <main v-else-if="showingHome" :key="household" class="resident rs-cork">
      <div class="rs-screen">
        <header class="home-heading">
          <div class="home-title">
            <h1 class="rs-title rs-heading">{{ selected.name }}</h1>
            <p v-if="overseerUsername" class="rs-body-text home-overseer">Overseer: {{ overseerUsername }}</p>
          </div>
          <div class="home-actions">
            <StickyNote
              compact
              clickable
              color="var(--rs-submitted)"
              tilt="0.8deg"
              pin-key="home-manage-chores"
              @open="nav.go({ name: 'catalog' })"
            >{{ isOverseer ? "Manage Chores" : "View Chores" }}</StickyNote>
            <StickyNote
              compact
              clickable
              color="var(--rs-submitted)"
              tilt="-1deg"
              pin-key="home-view-tasks"
              @open="nav.go({ name: 'calendar' }, { scope: 'everyone' })"
            >View Tasks</StickyNote>
            <StickyNote
              compact
              clickable
              color="var(--rs-todo)"
              tilt="1deg"
              pin-key="home-view-availability"
              @open="nav.go({ name: 'availability' }, { scope: 'everyone' })"
            >View Availabilities</StickyNote>
            <StickyNote
              compact
              clickable
              color="#f6c79a"
              tilt="0.85deg"
              pin-key="home-view-members"
              @open="nav.go({ name: 'members' })"
            >View Members</StickyNote>
          </div>
        </header>
        <MyTasksScreen />
        <OverseerWorkspace v-if="isOverseer" :workspace="workspace" />
      </div>
    </main>
    <main v-else-if="page.name === 'notFound'" class="resident rs-cork">
      <section class="rs-screen">
        <h1 class="rs-title rs-heading">Page not found</h1>
        <button type="button" class="button button-secondary" @click="nav.switchTab('home')">Go home</button>
      </section>
    </main>
    <ResidentApp v-else :key="household" :can-view-household-availability="isOverseer" />
    <TabBar
      :active="activeTab"
      :has-household="Boolean(selected)"
      :selection-emphasis="calendarSelectionActive && workspacePage === 'calendar'"
      @navigate="nav.switchTab"
    />
  </div>
</template>

<style scoped>
.home-heading { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .75rem; }
.home-title { min-width: 0; overflow-wrap: anywhere; }
.home-overseer { margin-top: .3rem; }
.home-actions { display: flex; flex-wrap: wrap; gap: .65rem; }
</style>

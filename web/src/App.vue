<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import PasswordForm from "./components/auth/PasswordForm.vue";
import { useOverseerWorkspace } from "./composables/useOverseerWorkspace.ts";
import { useSession } from "./composables/useSession.ts";
import SignIn from "./views/auth/SignIn.vue";
import OverseerWorkspace from "./views/completion/OverseerWorkspace.vue";
import ResidentApp from "./views/ResidentApp.vue";
import HouseholdWorkspace from "./views/chores/HouseholdWorkspace.vue";
import { useHouseholdWorkspace } from "./router/householdWorkspace.ts";
import { calendarProofNav } from "./router/residentNavigation.ts";

const { me, checked, load, signOut } = useSession();
onMounted(load);

const role = ref<"overseer" | "resident">("resident");
const workspace = useOverseerWorkspace(role);
const { setRole } = workspace;
const householdWorkspace = useHouseholdWorkspace();
const { current: workspacePage } = householdWorkspace;

const showingCalendarProof = computed(
  () => workspacePage.value === "calendar" && !calendarProofNav.isTabScreen.value,
);

watch([workspacePage, me], () => {
  if (!calendarProofNav.isTabScreen.value && (workspacePage.value !== "calendar" || !me.value)) {
    calendarProofNav.switchTab("calendar");
  }
}, { flush: "sync" });

function openDashboard(nextRole: "overseer" | "resident") {
  setRole(nextRole);
  if (workspacePage.value) householdWorkspace.close();
}
</script>

<template>
  <p v-if="!checked">Loading…</p>

  <SignIn v-else-if="!me" lead="Sign in to see your chores.">
    <PasswordForm />
  </SignIn>

  <template v-else>
    <header class="site-header">
      <div class="topbar">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true"><span class="check-icon"></span></span>
          <span>Shift Happens</span>
        </div>

        <nav class="role-switch" aria-label="View">
          <button type="button" :aria-pressed="role === 'overseer'" @click="openDashboard('overseer')">Overseer view</button>
          <button type="button" :aria-pressed="role === 'resident'" @click="openDashboard('resident')">Resident view</button>
        </nav>

        <div class="profile">
          <div class="profile-name">{{ me.username }}</div>
          <span class="avatar profile-avatar" aria-hidden="true">{{ me.username.slice(0, 2).toUpperCase() }}</span>
          <button type="button" class="button button-secondary" @click="signOut">Sign out</button>
        </div>
      </div>
    </header>

    <template v-if="workspacePage">
      <HouseholdWorkspace v-show="!showingCalendarProof" :tab="workspacePage" />
      <ResidentApp v-if="showingCalendarProof" calendar-proof />
    </template>
    <OverseerWorkspace v-else-if="role === 'overseer'" :workspace="workspace" />
    <ResidentApp v-else />
  </template>
</template>

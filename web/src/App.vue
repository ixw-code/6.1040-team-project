<script setup lang="ts">
import { onMounted, ref } from "vue";
import PasswordForm from "./components/auth/PasswordForm.vue";
import { useOverseerWorkspace } from "./composables/useOverseerWorkspace.ts";
import { useSession } from "./composables/useSession.ts";
import SignIn from "./views/auth/SignIn.vue";
import OverseerWorkspace from "./views/completion/OverseerWorkspace.vue";
import ResidentApp from "./views/ResidentApp.vue";
import HouseholdWorkspace from "./views/chores/HouseholdWorkspace.vue";
import { useHouseholdWorkspace } from "./router/householdWorkspace.ts";

const { me, checked, load, signOut } = useSession();
onMounted(load);

const role = ref<"overseer" | "resident">("resident");
const workspace = useOverseerWorkspace(role);
const { setRole } = workspace;
const householdWorkspace = useHouseholdWorkspace();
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
          <button type="button" :disabled="Boolean(householdWorkspace.current.value)" :aria-pressed="householdWorkspace.current.value ? undefined : role === 'overseer'" @click="setRole('overseer')">Overseer view</button>
          <button type="button" :disabled="Boolean(householdWorkspace.current.value)" :aria-pressed="householdWorkspace.current.value ? undefined : role === 'resident'" @click="setRole('resident')">Resident view</button>
        </nav>

        <div class="profile">
          <div class="profile-name">{{ me.username }}</div>
          <span class="avatar profile-avatar" aria-hidden="true">{{ me.username.slice(0, 2).toUpperCase() }}</span>
          <button type="button" class="button button-secondary" :disabled="Boolean(householdWorkspace.current.value)" @click="signOut">Sign out</button>
        </div>
      </div>
    </header>

    <HouseholdWorkspace v-if="householdWorkspace.current.value" :tab="householdWorkspace.current.value" />
    <OverseerWorkspace v-else-if="role === 'overseer'" :workspace="workspace" />
    <ResidentApp v-else />
  </template>
</template>

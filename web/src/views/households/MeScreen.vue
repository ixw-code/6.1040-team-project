<script setup lang="ts">
import { ref } from "vue";
import { pinOffset } from "../../components/resident/display.ts";
import StickyNote from "../../components/ui/StickyNote.vue";

defineProps<{
  user: { user: string; username: string };
  households: { household: string; name: string }[];
  householdControlsDisabled: boolean;
}>();
const household = defineModel<string>("household", { required: true });
defineEmits<{ newHousehold: []; signOut: []; availability: []; preferences: [] }>();
const copyStatus = ref("");

async function copyId(id: string) {
  try {
    await navigator.clipboard.writeText(id);
    copyStatus.value = "User ID copied.";
  } catch {
    copyStatus.value = "Select the user ID to copy it.";
  }
}
</script>

<template>
  <main class="resident rs-cork">
    <div class="rs-screen me-screen">
      <h1 class="rs-title rs-heading">Me</h1>
      <div class="rs-paper account-card identity-card cw-pin-paper" :style="{ '--pin-offset': pinOffset('me-account') }">
        <dl class="account-details">
          <dt class="rs-heading">Username</dt>
          <dd>{{ user.username }}</dd>
          <dt class="rs-heading">User ID</dt>
          <dd class="user-id">{{ user.user }}</dd>
        </dl>
        <StickyNote
          compact
          clickable
          color="#f6c79a"
          tilt="-0.8deg"
          pin-key="me-copy-id"
          @open="copyId(user.user)"
        >Copy ID</StickyNote>
        <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
      </div>

      <div class="rs-paper account-card household-card cw-pin-paper" :style="{ '--pin-offset': pinOffset('me-household') }">
        <label v-if="households.length" class="household-field">
          <span class="rs-heading">Current household</span>
          <select v-model="household" class="rs-select" :disabled="householdControlsDisabled">
            <option v-for="home in households" :key="home.household" :value="home.household">{{ home.name }}</option>
          </select>
        </label>
        <p v-else>No household selected.</p>
      </div>

      <div class="account-actions">
        <StickyNote
          class="action-note"
          square
          clickable
          color="var(--rs-submitted)"
          tilt="-1.6deg"
          pin-key="me-new-household"
          :disabled="householdControlsDisabled"
          @open="$emit('newHousehold')"
        >Create new household</StickyNote>
        <StickyNote
          v-if="household"
          class="action-note"
          square
          clickable
          color="var(--rs-todo)"
          tilt="1.35deg"
          pin-key="me-availability"
          @open="$emit('availability')"
        >Add availability</StickyNote>
        <StickyNote
          v-if="household"
          class="action-note"
          square
          clickable
          color="#d3bdee"
          tilt="-1deg"
          pin-key="me-preferences"
          @open="$emit('preferences')"
        >Add preferences</StickyNote>
      </div>

      <StickyNote
        compact
        clickable
        color="var(--rs-redo)"
        tilt="0.9deg"
        pin-key="me-sign-out"
        @open="$emit('signOut')"
      >Sign out</StickyNote>
    </div>
  </main>
</template>

<style scoped>
.me-screen { align-items: center; }
.account-card {
  width: min(100%, 36rem);
  display: grid;
  gap: .7rem;
  justify-items: center;
  transform-origin: calc(50% + var(--pin-offset)) top;
}
.identity-card { --paper-angle: -0.45deg; }
.household-card { --paper-angle: 0.3deg; }
.account-details { display: grid; grid-template-columns: max-content minmax(0, 1fr); align-items: baseline; gap: .35rem .85rem; margin: 0; width: 100%; }
.account-details dd { margin: 0; overflow-wrap: anywhere; }
.user-id { font-family: ui-monospace, monospace; font-size: .9rem; }
.household-field { display: grid; gap: .35rem; width: 100%; }
.account-actions {
  --note-gap: .85rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  width: min(100%, 24rem);
  gap: var(--note-gap);
  padding: .45rem .125rem .5rem;
}
.account-actions > .action-note {
  flex-shrink: 0;
  width: max(6rem, calc((100% - 2 * var(--note-gap)) / 3));
  font-size: clamp(1.05rem, 5.3vw, 1.25rem);
  align-items: center;
  justify-content: center;
  padding: 1rem .5rem .75rem;
  text-align: center;
}
.action-note:disabled { opacity: .6; cursor: default; }
</style>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import DeleteAccountDialog from "../../components/auth/DeleteAccountDialog.vue";
import { pinOffset } from "../../components/resident/display.ts";
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import OverseerCrown from "../../components/ui/OverseerCrown.vue";
import StickyNote from "../../components/ui/StickyNote.vue";
import TrashIcon from "../../components/ui/TrashIcon.vue";
import type { Household } from "../../composables/useHouseholds.ts";

const props = defineProps<{
  user: { user: string; username: string };
  household: string;
  households: Household[];
  householdControlsDisabled: boolean;
  householdsLoading: boolean;
  householdLoadError: string;
  removeHousehold: (id: string) => Promise<boolean>;
}>();
defineEmits<{
  "update:household": [id: string];
  newHousehold: []; signOut: []; availability: []; preferences: []; retryHouseholds: [];
}>();
const copyStatus = ref("");
const confirmation = ref<InstanceType<typeof ConfirmDialog>>();
const accountDeletion = ref<InstanceType<typeof DeleteAccountDialog>>();
const householdHeading = ref<HTMLHeadingElement>();
const deleting = ref("");
const deleteError = ref("");
const deleteStatus = ref("");
const householdActionsDisabled = computed(() => props.householdControlsDisabled || Boolean(deleting.value));
const deleteTilts = computed(() => new Map(
  props.households
    .filter(home => home.overseer === props.user.user)
    .map((home, index) => [home.household, index % 2 === 0 ? "-0.8deg" : "0.8deg"]),
));

async function copyIdentity(value: string, label: "Username" | "User ID") {
  try {
    await navigator.clipboard.writeText(value);
    copyStatus.value = `${label} copied.`;
  } catch {
    copyStatus.value = `Select the ${label.toLowerCase()} to copy it.`;
  }
}

async function confirmDelete(home: Household) {
  if (householdActionsDisabled.value) return;
  const confirmed = await confirmation.value?.ask({
    title: "Delete household?",
    message: `“${home.name}” will be deleted for everyone, including its memberships and categories.`,
    action: "Delete household",
    destructive: true,
  });
  if (!confirmed) return;

  deleting.value = home.household;
  deleteError.value = "";
  deleteStatus.value = "";
  try {
    if (await props.removeHousehold(home.household)) {
      deleteStatus.value = `${home.name} was deleted.`;
      await nextTick();
      householdHeading.value?.focus();
    }
  } catch (error) {
    deleteError.value = error instanceof Error ? error.message : "Couldn't delete the household. Try again.";
  } finally {
    deleting.value = "";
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
        <div class="account-actions">
          <StickyNote
            compact
            clickable
            color="#f6c79a"
            tilt="0.7deg"
            pin-key="me-copy-username"
            @open="copyIdentity(user.username, 'Username')"
          >Copy username</StickyNote>
          <StickyNote
            compact
            clickable
            color="#f6c79a"
            tilt="-0.8deg"
            pin-key="me-copy-id"
            @open="copyIdentity(user.user, 'User ID')"
          >Copy ID</StickyNote>
        </div>
        <p v-if="copyStatus" role="status">{{ copyStatus }}</p>
      </div>

      <section class="rs-paper account-card household-card cw-pin-paper" :style="{ '--pin-offset': pinOffset('me-household') }" aria-labelledby="me-households">
        <h2 id="me-households" ref="householdHeading" class="rs-heading" tabindex="-1">Households</h2>
        <p v-if="householdsLoading" role="status">Loading households…</p>
        <div v-else-if="householdLoadError" class="household-error">
          <p role="alert">{{ householdLoadError }}</p>
          <button type="button" class="button button-secondary" @click="$emit('retryHouseholds')">Try again</button>
        </div>
        <ul v-else-if="households.length" class="household-list">
          <li v-for="home in households" :key="home.household" class="household-row">
            <button
              type="button"
              class="household-name rs-heading"
              :aria-current="home.household === household ? 'true' : undefined"
              :disabled="householdActionsDisabled"
              @click="$emit('update:household', home.household)"
            >
              <span class="household-label">
                <span class="home-name">{{ home.name }}</span>
                <OverseerCrown v-if="home.overseer === user.user" />
              </span>
              <span v-if="home.household === household" class="current-home">Current</span>
            </button>
            <StickyNote
              v-if="home.overseer === user.user"
              class="delete-household"
              compact
              clickable
              color="var(--rs-redo)"
              :tilt="deleteTilts.get(home.household)"
              :pin-key="`delete-household-${home.household}`"
              :label="`Delete ${home.name}`"
              :disabled="householdActionsDisabled"
              @open="confirmDelete(home)"
            >
              <TrashIcon />
              {{ deleting === home.household ? "Deleting…" : "Delete" }}
            </StickyNote>
          </li>
        </ul>
        <p v-else>You haven’t joined a household yet.</p>
        <p v-if="deleteError" class="field-error" role="alert">{{ deleteError }}</p>
        <p v-if="deleteStatus" role="status">{{ deleteStatus }}</p>
      </section>
      <ConfirmDialog ref="confirmation" pinned />

      <div class="account-actions account-shortcuts">
        <StickyNote
          class="action-note"
          square
          clickable
          color="var(--rs-submitted)"
          tilt="-1.6deg"
          pin-key="me-new-household"
          :disabled="householdActionsDisabled"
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
          :disabled="householdActionsDisabled"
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
          :disabled="householdActionsDisabled"
          @open="$emit('preferences')"
        >Add preferences</StickyNote>
      </div>

      <div class="account-actions session-actions">
        <StickyNote
          compact
          clickable
          color="var(--rs-redo)"
          tilt="0.9deg"
          pin-key="me-sign-out"
          @open="$emit('signOut')"
        >Sign out</StickyNote>
        <StickyNote
          class="delete-account"
          compact
          clickable
          color="var(--rs-redo)"
          tilt="-0.8deg"
          pin-key="me-delete-account"
          @open="accountDeletion?.open()"
        >Delete account</StickyNote>
      </div>
      <DeleteAccountDialog ref="accountDeletion" />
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
.household-card { --paper-angle: 0deg; }
.account-details { display: grid; grid-template-columns: max-content minmax(0, 1fr); align-items: baseline; gap: .35rem .85rem; margin: 0; width: 100%; }
.account-details dd { margin: 0; overflow-wrap: anywhere; }
.user-id { font-family: ui-monospace, monospace; font-size: .9rem; }
.household-error { display: grid; gap: .5rem; justify-items: center; }
.household-list { width: 100%; list-style: none; padding: 0; margin: 0; }
.household-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: .6rem;
  padding: .35rem 0;
  border-top: 1px solid var(--rule);
}
.household-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .15rem .5rem;
  min-width: 0;
  min-height: 44px;
  padding: .35rem .45rem;
  border: 0;
  background: none;
  color: var(--ink);
  text-align: left;
}
.household-name:hover, .household-name[aria-current="true"] { background: var(--paper-wash); }
.household-label { display: inline-flex; align-items: center; gap: .35rem; min-width: 0; }
.home-name { overflow-wrap: anywhere; }
.current-home { font-size: .85rem; color: var(--muted); }
.household-row .delete-household {
  flex-direction: row;
  gap: .3rem;
  grid-column: 2;
  min-height: 44px;
  padding: .72rem .45rem .45rem;
  color: var(--red);
}
.household-name:disabled { opacity: .65; }
.account-actions {
  --note-gap: .85rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  width: min(100%, 32rem);
  gap: var(--note-gap);
  padding: .45rem .125rem .5rem;
}
.account-actions > .action-note {
  flex-shrink: 0;
  width: 7.3rem;
  font-size: clamp(1.05rem, 5.3vw, 1.25rem);
  align-items: center;
  justify-content: center;
  padding: 1rem .5rem .75rem;
  text-align: center;
}
.action-note:disabled { opacity: .6; cursor: default; }
.session-actions { width: 100%; }
.delete-account { color: var(--red); }
@media (max-width: 560px) {
  .account-shortcuts { width: min(100%, 16rem); }
}
</style>

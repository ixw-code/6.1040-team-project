<script setup lang="ts">
import { ref } from "vue";
import { pinOffset } from "../../components/resident/display.ts";
import StickyNote from "../../components/ui/StickyNote.vue";
import { useSession } from "../../composables/useSession.ts";

const props = defineProps<{
  canCancel: boolean;
  createHousehold: (name: string) => Promise<void>;
  refreshHouseholds: () => Promise<boolean>;
}>();
defineEmits<{ cancel: [] }>();
const { me } = useSession();

const name = ref("");
const creating = ref(false);
const checking = ref(false);
const copied = ref(false);
const message = ref("");

async function start() {
  if (creating.value || checking.value) return;
  const trimmed = name.value.trim();
  if (!trimmed) { message.value = "Give your household a name."; return; }
  creating.value = true;
  message.value = "";
  try {
    await props.createHousehold(trimmed);
  } catch {
    message.value = "Couldn't create the household. Try again.";
  } finally {
    creating.value = false;
  }
}

async function checkAgain() {
  if (creating.value || checking.value) return;
  checking.value = true;
  message.value = "";
  try {
    if (!await props.refreshHouseholds()) message.value = "Ask your overseer to add you, then check again.";
  } catch {
    message.value = "Couldn't check. Try again.";
  } finally {
    checking.value = false;
  }
}

async function copyUsername() {
  const username = me.value?.username;
  if (!username) return;
  copied.value = false;
  message.value = "";
  try {
    await navigator.clipboard.writeText(username);
    copied.value = true;
  } catch {
    message.value = "Select your username to copy it.";
  }
}
</script>

<template>
  <section class="rs-screen setup-screen">
    <h1 class="rs-title rs-heading">{{ canCancel ? "New household" : "Welcome" }}</h1>

    <form class="rs-paper card cw-pin-paper" :style="{ '--pin-offset': pinOffset('setup-start') }" @submit.prevent="start">
      <h2 v-if="!canCancel" class="rs-heading card-title">Start a Household</h2>
      <label class="field">
        <span class="rs-heading rs-label">Name:</span>
        <input v-model="name" class="rs-input" maxlength="60" placeholder="Maple House" autocomplete="off" />
      </label>
      <div class="buttons">
        <StickyNote
          compact
          clickable
          button-type="submit"
          color="var(--rs-submitted)"
          tilt="-0.8deg"
          pin-key="setup-create"
          :disabled="creating || checking"
        >
          {{ creating ? "Creating…" : "Create Household" }}
        </StickyNote>
        <StickyNote
          v-if="canCancel"
          compact
          clickable
          color="var(--rs-redo)"
          tilt="0.7deg"
          pin-key="setup-cancel"
          :disabled="creating"
          @open="$emit('cancel')"
        >Cancel</StickyNote>
      </div>
    </form>

    <section v-if="!canCancel" class="rs-paper card join-card cw-pin-paper" :style="{ '--pin-offset': pinOffset('setup-join') }">
      <h2 class="rs-heading card-title">Join a Household</h2>
      <p class="rs-body-text">Give your username to your household’s overseer so they can add you.</p>
      <p class="username">{{ me?.username }}</p>
      <div class="buttons">
        <StickyNote
          compact
          clickable
          color="#f6c79a"
          tilt="-0.7deg"
          pin-key="setup-copy-username"
          :disabled="!me?.username"
          @open="copyUsername"
        >{{ copied ? "Copied" : "Copy username" }}</StickyNote>
        <StickyNote
          compact
          clickable
          color="var(--rs-todo)"
          tilt="0.8deg"
          pin-key="setup-check"
          :disabled="creating || checking"
          @open="checkAgain"
        >
          {{ checking ? "Checking…" : "Check Again" }}
        </StickyNote>
      </div>
    </section>

    <p v-if="message" role="status" class="rs-status-line rs-hand">{{ message }}</p>
  </section>
</template>

<style scoped>
.setup-screen { align-items: center; text-align: center; }
.card {
  width: min(100%, 28.75rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: .75rem;
  transform-origin: calc(50% + var(--pin-offset)) top;
}
.join-card { --paper-angle: 0.35deg; }
.card-title { margin: 0; font-size: 30px; font-weight: 500; }
.field { display: grid; gap: .35rem; width: min(100%, 20rem); }
.field input { text-align: center; }
.username { width: min(100%, 20rem); margin: 0; padding: 8px 10px; background: var(--paper-field); border: 1px dashed var(--field-line); font: .9rem/1.5 ui-monospace, monospace; word-break: break-all; user-select: all; }
.buttons { display: flex; flex-wrap: wrap; justify-content: center; gap: .75rem; padding-top: .35rem; }
</style>

<script setup lang="ts">
import { ref } from "vue";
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

async function copyId() {
  await navigator.clipboard?.writeText(me.value?.user ?? "");
  copied.value = true;
}
</script>

<template>
  <section class="rs-screen">
    <h1 class="rs-title rs-heading">{{ canCancel ? "New household" : "Welcome" }}</h1>

    <form class="rs-paper card" @submit.prevent="start">
      <h2 v-if="!canCancel" class="rs-heading card-title">Start a Household</h2>
      <label class="field">
        <span class="rs-heading rs-label">Name:</span>
        <input v-model="name" class="rs-input" maxlength="60" placeholder="Maple House" autocomplete="off" />
      </label>
      <div class="buttons">
        <button type="submit" class="button button-primary" :disabled="creating || checking">
          {{ creating ? "Creating…" : "Create Household" }}
        </button>
        <button v-if="canCancel" type="button" class="button button-secondary" :disabled="creating" @click="$emit('cancel')">
          Cancel
        </button>
      </div>
    </form>

    <section v-if="!canCancel" class="rs-paper card">
      <h2 class="rs-heading card-title">Join a Household</h2>
      <p class="rs-body-text">Ask your household's overseer to add you with your ID:</p>
      <p class="id">{{ me?.user }}</p>
      <div class="buttons">
        <button type="button" class="button button-secondary" @click="copyId">{{ copied ? "Copied" : "Copy ID" }}</button>
        <button type="button" class="button button-secondary" :disabled="creating || checking" @click="checkAgain">
          {{ checking ? "Checking…" : "Check Again" }}
        </button>
      </div>
    </section>

    <p v-if="message" role="status" class="rs-status-line rs-hand">{{ message }}</p>
  </section>
</template>

<style scoped>
.card { max-width: 460px; display: flex; flex-direction: column; gap: 12px; }
.card-title { margin: 0; font-size: 30px; font-weight: 500; }
.field { display: grid; grid-template-columns: 60px 1fr; align-items: center; gap: 8px; }
.id { margin: 0; padding: 8px 10px; background: var(--paper-field); border: 1px dashed var(--field-line); font: .9rem/1.5 ui-monospace, monospace; word-break: break-all; user-select: all; }
.buttons { display: flex; gap: 10px; }
.buttons .button { flex: 1; }
</style>

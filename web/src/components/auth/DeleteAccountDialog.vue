<script setup lang="ts">
import { ref, useId } from "vue";
import { useSession } from "../../composables/useSession.ts";
import StickyNote from "../ui/StickyNote.vue";
import "../../assets/chore-workspace.css";

const { deleteAccount } = useSession();
const dialog = ref<HTMLDialogElement>();
const password = ref("");
const problem = ref<string>();
const saving = ref(false);
const titleId = useId();
const descriptionId = useId();

function reset() {
  password.value = "";
  problem.value = undefined;
}

function open() {
  reset();
  dialog.value?.showModal();
}

async function submit() {
  if (saving.value || !password.value) return;
  saving.value = true;
  problem.value = undefined;
  try {
    problem.value = await deleteAccount(password.value);
    if (!problem.value) dialog.value?.close();
  } finally {
    saving.value = false;
  }
}

defineExpose({ open });
</script>

<template>
  <dialog
    ref="dialog"
    class="cw-dialog cw-pin-paper delete-dialog"
    role="alertdialog"
    :aria-labelledby="titleId"
    :aria-describedby="descriptionId"
    @cancel="saving && $event.preventDefault()"
    @close="reset"
  >
    <form @submit.prevent="submit">
      <header>
        <h2 :id="titleId">Delete account?</h2>
      </header>
      <div class="cw-dialog-body">
        <p :id="descriptionId">This permanently deletes your account and signs you out on all devices. Completed chores and reviews stay in the household history.</p>
        <label class="password-field">
          Current password
          <input v-model="password" class="paper-input" type="password" autocomplete="current-password"
            required autofocus :readonly="saving" @input="problem = undefined" />
        </label>
        <p v-if="problem" class="field-error" role="alert">{{ problem }}</p>
      </div>
      <footer>
        <button type="button" class="cancel" :disabled="saving" @click="dialog?.close()">Cancel</button>
        <StickyNote
          class="delete-note" compact clickable button-type="submit"
          color="var(--rs-redo)" pin-key="confirm-delete-account" :disabled="saving"
        >{{ saving ? "Deleting…" : "Delete account" }}</StickyNote>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.delete-dialog:not([open]) { display: none; }
.delete-dialog {
  --paper-angle: 0deg;
  position: fixed;
  inset: 0;
  width: min(calc(100% - 28px), 420px);
  height: fit-content;
  margin: auto;
  padding: 0;
  overflow: visible;
  border-radius: var(--paper-radius);
  color: var(--ink);
}
.delete-dialog::backdrop { background: rgb(29 23 16 / 55%); }
.delete-dialog form { display: flex; flex-direction: column; max-height: inherit; }
.delete-dialog header, .delete-dialog footer { flex-shrink: 0; }
.password-field { display: grid; gap: .25rem; }
.cancel { min-height: 44px; padding-inline: .65rem; border: 0; background: none; color: var(--muted); }
.delete-note { color: var(--red); }
</style>

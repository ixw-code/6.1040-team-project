<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import StickyNote from "./StickyNote.vue";
import "../../assets/chore-workspace.css";

type Prompt = { title: string; message: string; action: string; destructive?: boolean };
defineProps<{ pinned?: boolean }>();

const dialog = ref<HTMLDialogElement>();
const prompt = ref<Prompt>();
let resolveAnswer: ((confirmed: boolean) => void) | undefined;

function ask(options: Prompt): Promise<boolean> {
  const element = dialog.value;
  if (!element || resolveAnswer) return Promise.resolve(false);

  prompt.value = options;
  element.returnValue = "";
  return new Promise((resolve) => {
    resolveAnswer = resolve;
    element.showModal();
  });
}

function finish() {
  const resolve = resolveAnswer;
  resolveAnswer = undefined;
  resolve?.(dialog.value?.returnValue === "confirm");
}

onBeforeUnmount(() => resolveAnswer?.(false));
defineExpose({ ask });
</script>

<template>
  <Teleport to="body" :disabled="pinned">
    <dialog
      ref="dialog"
      class="cw-dialog confirmation"
      :class="{ 'cw-pin-paper pinned': pinned }"
      :aria-label="prompt?.title"
      role="alertdialog"
      @close="finish"
      @click.self="dialog?.close()"
      @keydown.esc.stop
    >
      <form method="dialog">
        <header>
          <h2>{{ prompt?.title }}</h2>
        </header>
        <div class="cw-dialog-body">
          <p>{{ prompt?.message }}</p>
        </div>
        <footer>
          <button class="cancel" value="cancel" autofocus>Cancel</button>
          <StickyNote
            v-if="pinned && prompt"
            :class="{ 'confirm-note-danger': prompt.destructive }"
            compact
            clickable
            button-type="submit"
            :color="prompt.destructive ? 'var(--rs-redo)' : 'var(--rs-approved)'"
            value="confirm"
          >{{ prompt.action }}</StickyNote>
          <button v-else class="cw-primary" :class="{ destructive: prompt?.destructive }" value="confirm">
            {{ prompt?.action }}
          </button>
        </footer>
      </form>
    </dialog>
  </Teleport>
</template>

<style scoped>
.confirmation:not([open]) {
  display: none;
}

.confirmation {
  width: min(calc(100% - 28px), 420px);
  padding: 0;
  color: #211c16;
}

.confirmation::backdrop {
  background: rgb(29 23 16 / 55%);
}

.confirmation.pinned {
  --paper-angle: 0deg;
  position: fixed;
  inset: 0;
  height: fit-content;
  margin: auto;
  overflow: visible;
  border-radius: var(--paper-radius);
  color: var(--ink);
}

.pinned form { display: flex; flex-direction: column; max-height: inherit; }
.pinned header, .pinned footer { flex-shrink: 0; }
.pinned .cw-dialog-body { overflow-wrap: anywhere; }
.pinned .cw-dialog-body p { margin: 0; }
.pinned .cancel { min-height: 44px; padding-inline: .65rem; color: var(--muted); }
.pinned .confirm-note-danger { color: var(--red); }

.cancel {
  border: 0;
  background: none;
  color: #535b55;
}

.destructive {
  border-color: #8b241b;
  background: #a3312b;
}
</style>

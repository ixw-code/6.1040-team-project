<script setup lang="ts">
import { onBeforeUnmount, ref } from "vue";
import "../../assets/chore-workspace.css";

type Prompt = { title: string; message: string; action: string; destructive?: boolean };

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
  <Teleport to="body">
    <dialog
      ref="dialog"
      class="cw-dialog confirmation"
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
          <button class="cw-primary" :class="{ destructive: prompt?.destructive }" value="confirm">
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

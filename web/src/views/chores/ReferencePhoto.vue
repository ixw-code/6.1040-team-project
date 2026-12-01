<script setup lang="ts">
import { ref } from "vue";

defineProps<{ src: string; removable?: boolean; removed?: boolean; disabled?: boolean }>();
defineEmits<{ remove: []; undo: [] }>();

const viewer = ref<HTMLDialogElement>();
</script>

<template>
  <div class="reference-photo">
    <div v-if="removed" class="placeholder">
      <span>Photo Removed</span>
      <button type="button" class="undo" :disabled="disabled" @click="$emit('undo')">Undo</button>
    </div>
    <button v-else type="button" class="preview" aria-label="View reference photo" @click="viewer?.showModal()">
      <img :src="src" alt="Chore reference photo" />
      <span class="overlay" aria-hidden="true">View photo</span>
    </button>
    <button v-if="removable && !removed" :disabled="disabled" type="button" class="remove" aria-label="Remove reference photo" @click="$emit('remove')">
      ×
    </button>

    <Teleport to="body">
      <dialog ref="viewer" class="viewer" aria-label="Chore reference photo" @click.self="viewer?.close()" @keydown.esc.stop>
        <img :src="src" alt="Chore reference photo" />
      </dialog>
    </Teleport>
  </div>
</template>

<style scoped>
.reference-photo {
  position: relative;
}

.placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 120px;
  height: 85px;
  border: 1px dashed #d2b994;
  border-radius: 5px;
  background: #f5ebdc;
}

.undo {
  padding: 0;
  border: 0;
  background: none;
  color: #126644;
  text-decoration: underline;
}

.preview {
  position: relative;
  display: block;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 5px;
  background: none;
}

.preview img {
  display: block;
  width: 120px;
  height: 85px;
  object-fit: cover;
}

.overlay {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgb(0 0 0 / 58%);
  color: white;
  opacity: 0;
  transition: opacity .15s ease;
}

.preview:hover .overlay,
.preview:focus-visible .overlay {
  opacity: 1;
}

.remove {
  position: absolute;
  top: 0;
  left: 0;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  background: none;
  color: #a3312b;
  font-size: 22px;
  font-weight: 700;
  line-height: 1;
  transform: translate(-50%, -50%);
}

.viewer {
  max-width: 94vw;
  max-height: 92dvh;
  padding: 0;
  border: 0;
  background: transparent;
}

.viewer::backdrop {
  background: rgb(0 0 0 / 74%);
}

.viewer img {
  display: block;
  width: auto;
  height: auto;
  max-width: 94vw;
  max-height: 92dvh;
  object-fit: contain;
}
</style>

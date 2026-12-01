<script setup lang="ts">
defineProps<{ label: string; icon?: "edit" }>();
defineEmits<{ click: [] }>();
</script>

<template>
  <button type="button" class="quiet-action" @click="$emit('click')">
    <svg v-if="icon === 'edit'" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m4 16.5-.8 4.3 4.3-.8L19.8 7.7a2.1 2.1 0 0 0-3-3L4 16.5Z"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path d="m15.5 6 3 3" fill="none" stroke="currentColor" stroke-width="1.8" />
    </svg>
    {{ label }}
  </button>
</template>

<style scoped>
.quiet-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 2px;
  border: 0;
  background: transparent;
  color: #737873;
  font: inherit;
  cursor: pointer;
}
.quiet-action svg {
  width: 18px;
  height: 18px;
}
.quiet-action:hover {
  color: #343b36;
  text-decoration: underline;
}
</style>

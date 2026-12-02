<script setup lang="ts">
import BackLink from "../../components/navigation/BackLink.vue";
import PhotoBox from "../../components/completion/PhotoBox.vue";

defineProps<{ url: string | null; label: string }>();
</script>

<template>
  <section class="viewer">
    <div class="top"><BackLink label="Back" light /></div>
    <div class="image"><PhotoBox :url="url" :label="label" text="Image" /></div>
    <p class="caption">{{ label }}</p>
  </section>
</template>

<style scoped>
.viewer { flex: 1; display: flex; flex-direction: column; background: var(--ink); color: var(--paper); }
.top { padding: 14px 18px; }
.image { flex: 1; min-height: 0; display: flex; }
.image :deep(.photo) { object-fit: contain; background-color: #34291f; color: var(--paper); }
.caption { margin: 0; padding: 18px; text-align: center; font-size: 17px; }
</style>

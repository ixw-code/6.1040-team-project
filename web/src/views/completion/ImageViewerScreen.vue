<script setup lang="ts">
import { onMounted, ref } from "vue";
import { getTask } from "../../api/resident.ts";
import BackLink from "../../components/navigation/BackLink.vue";
import PhotoBox from "../../components/completion/PhotoBox.vue";

const props = defineProps<{ taskId: string; attemptId?: string }>();
const label = props.attemptId ? "Submitted photo" : "Baseline photo";
const url = ref<string | null>(null);
const loading = ref(true);
onMounted(async () => {
  try {
    const task = await getTask(props.taskId);
    const photo = props.attemptId
      ? task?.attempts.find(attempt => attempt.id === props.attemptId)?.photoUrl
      : task?.references[0];
    url.value = photo ?? null;
  } catch {
    // PhotoBox shows the unavailable state when the task cannot be read.
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <section class="viewer">
    <div class="top"><BackLink label="Back" light /></div>
    <div class="image">
      <p v-if="loading" role="status">Loading…</p>
      <PhotoBox v-else :url="url" :label="label" text="Photo unavailable" />
    </div>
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

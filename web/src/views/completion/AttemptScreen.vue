<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import BackLink from "../../components/navigation/BackLink.vue";
import PhotoBox from "../../components/completion/PhotoBox.vue";
import { ATTEMPT_COLOR, ATTEMPT_LABEL, formatDateTime } from "../../components/resident/display.ts";
import { useNav } from "../../router/residentNavigation.ts";
import { getTask } from "../../api/resident.ts";
import type { TaskDetail } from "../../types/resident.ts";

const props = defineProps<{ taskId: string; attemptId: string }>();
const nav = useNav();
const task = ref<TaskDetail | null>(null);
const loading = ref(true);
const failed = ref(false);
onMounted(async () => {
  try {
    task.value = await getTask(props.taskId);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
});
const attempt = computed(() => task.value?.attempts.find((a) => a.id === props.attemptId));
</script>

<template>
  <section class="page">
    <div class="rs-screen">
      <BackLink :label="task?.title ?? 'Task'" />
      <p v-if="loading" class="rs-status-line rs-hand">Loading…</p>
      <p v-else-if="failed" role="alert" class="rs-status-line rs-hand rs-error">Couldn't load this submission. Try again.</p>
      <p v-else-if="!attempt" class="rs-status-line rs-hand rs-error">This submission is no longer available.</p>
      <template v-else>
        <dl class="facts rs-paper">
          <dt class="rs-heading">Status:</dt>
          <dd class="rs-hand"><span class="attempt-status" :style="{ background: ATTEMPT_COLOR[attempt.status] }">{{ ATTEMPT_LABEL[attempt.status] }}</span></dd>
          <dt class="rs-heading">Submitted:</dt>
          <dd class="rs-hand">{{ formatDateTime(attempt.submittedAt) }}</dd>
          <template v-if="attempt.reviewedAt">
            <dt class="rs-heading">Reviewed:</dt>
            <dd class="rs-hand">{{ formatDateTime(attempt.reviewedAt) }}<template v-if="attempt.reviewer"> · {{ attempt.reviewer }}</template></dd>
          </template>
        </dl>
        <button type="button" class="photo" @click="nav.go({ name: 'image', url: attempt.photoUrl, label: 'Submitted photo' })">
          <PhotoBox :url="attempt.photoUrl" label="Submitted photo, view full screen" text="Submitted photo" />
        </button>
        <section v-if="attempt.comment" class="rs-paper">
          <h2 class="rs-heading sub">Comments:</h2>
          <p class="rs-body-text">{{ attempt.comment }}</p>
        </section>
      </template>
    </div>
  </section>
</template>

<style scoped>
.page { flex: 1; display: flex; color: var(--rs-ink); }
.facts { margin: 0; display: grid; grid-template-columns: max-content 1fr; column-gap: 12px; row-gap: 8px; align-items: baseline; }
.facts dt { font-size: 20px; }
.facts dd { margin: 0; font-size: 21px; }
.attempt-status { padding: .1rem .55rem; border-radius: var(--paper-radius); }
.photo { display: flex; width: 100%; max-width: 480px; aspect-ratio: 3 / 4; padding: 0; overflow: hidden; border: 1px solid var(--line); border-radius: var(--paper-radius); background: var(--paper-wash); cursor: pointer; }
.sub { margin: 0 0 4px; font-size: 20px; font-weight: 500; }
</style>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import StickyNote from "../../components/ui/StickyNote.vue";
import { STATUS_COLOR, STATUS_LABEL, formatDateTime, isOverdue, tilt } from "../../components/resident/display.ts";
import { useNav } from "../../router/residentNavigation.ts";
import { getMyTasks } from "../../api/resident.ts";
import type { Task } from "../../types/resident.ts";

const nav = useNav();
const tasks = ref<Task[] | null>(null);
const failed = ref(false);

onMounted(async () => {
  try {
    const list = await getMyTasks();
    // Open work first, then by deadline.
    const rank = { redo: 0, todo: 1, submitted: 2, approved: 3 } as const;
    tasks.value = list.sort((a, b) => rank[a.status] - rank[b.status] || a.due.localeCompare(b.due));
  } catch {
    failed.value = true;
  }
});
</script>

<template>
  <section aria-labelledby="assigned-chores-heading">
    <div class="section-heading">
      <h2 id="assigned-chores-heading" class="rs-section-title rs-heading">Assigned chores</h2>
      <StickyNote
        compact
        clickable
        color="var(--rs-submitted)"
        tilt="-1deg"
        pin-key="home-view-tasks"
        @open="nav.go({ name: 'calendar' }, { scope: 'everyone' })"
      >View All Tasks</StickyNote>
    </div>

    <p v-if="failed" class="rs-status-line rs-hand rs-error">Couldn't load your tasks. Try again.</p>
    <p v-else-if="!tasks" class="rs-status-line rs-hand">Loading…</p>
    <p v-else-if="tasks.length === 0" class="empty rs-hand">No tasks yet</p>

    <ul v-else class="board">
      <li v-for="task in tasks" :key="task.id">
        <StickyNote
          square
          clickable
          :color="STATUS_COLOR[task.status]"
          :tilt="tilt(task.id)"
          @open="nav.go({ name: 'task', taskId: task.id })"
        >
          <span>{{ task.title }}</span>
          <span :class="{ overdue: isOverdue(task) }">
            <span class="rs-heading label">{{ isOverdue(task) ? "Overdue:" : "Due:" }}</span> {{ formatDateTime(task.due) }}
          </span>
          <span><span class="rs-heading label">Status:</span> {{ STATUS_LABEL[task.status] }}</span>
        </StickyNote>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.section-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: .75rem;
}

.board { margin: 0; padding: 14px 2px 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 22px 18px; }
.label { font-size: 17px; }
.overdue { color: var(--rs-overdue); }
.empty { margin: 40px 0 0; text-align: center; font-size: 28px; }
</style>

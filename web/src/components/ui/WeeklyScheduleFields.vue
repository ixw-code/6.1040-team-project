<script setup lang="ts">
import { computed } from "vue";

const once = defineModel<boolean>("once", { required: true });
const from = defineModel<string>("from", { required: true });
const through = defineModel<string>("through", { required: true });

withDefaults(defineProps<{
  onceLabel?: string;
  showToggle?: boolean;
  disabled?: boolean;
}>(), { onceLabel: "Schedule just once", showToggle: true });

const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "long", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});

function formatDate(value: string, formatter: Intl.DateTimeFormat) {
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(+date) ? formatter.format(date) : "";
}

const weekday = computed(() => formatDate(from.value, weekdayFormat));
</script>

<template>
  <div v-if="showToggle" class="repeat-toggle">
    <label><input v-model="once" type="checkbox" :disabled="disabled" /> {{ onceLabel }}</label>
    <p v-if="once">Uncheck to set a weekly schedule.</p>
  </div>
  <fieldset v-if="!once" class="weekly-schedule">
    <legend>Weekly schedule</legend>
    <p v-if="weekday" class="repeat-summary">Repeats every {{ weekday }}<template v-if="through"> through {{ formatDate(through, dateFormat) }}</template>.</p>
    <div class="repeat-dates">
      <label>
        Repeat from
        <input v-model="from" type="date" :disabled="disabled" />
        <span>{{ formatDate(from, dateFormat) }}</span>
      </label>
      <label>
        Repeat through
        <input v-model="through" type="date" :min="from" :disabled="disabled" />
        <span>{{ formatDate(through, dateFormat) }}</span>
      </label>
    </div>
  </fieldset>
</template>

<style scoped>
.repeat-toggle,
.repeat-toggle label {
  display: flex;
  align-items: center;
  gap: 7px;
}

.repeat-toggle {
  justify-content: center;
  flex-wrap: wrap;
}

.repeat-toggle input {
  width: 14px;
  height: 14px;
  margin: 0;
}

.repeat-toggle p,
.repeat-dates label span {
  margin: 0;
  color: #61594f;
  font-size: .9rem;
}

.weekly-schedule {
  min-width: 0;
  padding: 12px;
  border: 1px solid #d2b994;
  border-radius: 8px;
  background: #fff8e9;
}

.repeat-summary {
  margin: 0 0 .6rem;
  text-align: center;
}

.repeat-dates {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: .7rem;
}

.repeat-dates label {
  display: grid;
  gap: .25rem;
  min-width: 0;
}

.repeat-dates input {
  min-width: 0;
  width: 100%;
}

@media (max-width: 600px) {
  .repeat-dates {
    grid-template-columns: 1fr;
  }
}
</style>

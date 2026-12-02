<script setup lang="ts">
import { choreCatalog, type CatalogChore } from "../../api/choreCatalog.ts";
import { pinOffset, tilt } from "../../components/resident/display.ts";

defineProps<{
  chore: CatalogChore;
  household: string;
  categoryName: string;
  colorIndex: number;
  canManage: boolean;
  selected: boolean;
}>();

defineEmits<{ activate: []; details: [] }>();
</script>

<template>
  <article
    class="cw-card"
    :class="[`cw-color-${colorIndex}`, { 'cw-selected': canManage && selected }]"
    :style="{ '--note-tilt': tilt(chore.chore), '--pin-offset': pinOffset(chore.chore) }"
  >
    <button
      type="button"
      class="cw-card-hit"
      :aria-pressed="canManage ? selected : undefined"
      :aria-label="canManage ? `Select ${chore.name}` : `View details for ${chore.name}`"
      @click="$emit('activate')"
    ></button>
    <div class="cw-card-body">
      <span class="cw-card-top"
        ><span>⌗ {{ categoryName }}</span
        ><span>Difficulty {{ chore.difficulty }}/10</span></span
      >
      <strong>{{ chore.name }}</strong>
      <span class="cw-description">{{ chore.description || "No description yet." }}</span>
      <img
        v-if="chore.references[0]"
        :src="choreCatalog.photoUrl(household, chore.chore, chore.references[0])"
        :alt="`Reference for ${chore.name}`"
      />
      <span v-else class="cw-photo-placeholder">No reference photo</span>
    </div>
    <div class="cw-card-actions"><button type="button" @click="$emit('details')">View details</button></div>
  </article>
</template>

<style scoped>
/* Set the angle and shadow of the chore note. */
.cw-card {
  position: relative;
  z-index: 1;
  min-width: 0;
  border-radius: 1px;
  color: #1f1a14;
  box-shadow:
    0 6px 10px #0005,
    inset 0 -10px 18px #0000000d;
  transform: rotate(var(--note-tilt));
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
  cursor: pointer;
}
.cw-card::before {
  content: "";
  position: absolute;
  z-index: 20;
  top: -7px;
  left: calc(50% - 9px + var(--pin-offset));
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: radial-gradient(circle at 38% 34%, #f3a093 0 2px, transparent 3px), #c8402f;
  box-shadow: 1px 2px 3px #0005;
  pointer-events: none;
}
/* Make the full note clickable. Keep View details as a separate button. */
.cw-card-hit {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  border: 0;
  background: transparent;
  cursor: pointer;
}
.cw-card:hover {
  z-index: 4;
  transform: translateY(-4px) rotate(var(--note-tilt)) scale(1.01);
  box-shadow:
    0 9px 14px #0006,
    inset 0 -10px 18px #0000000d;
}
/* Draw the selection border inside the edge of the note. */
.cw-card.cw-selected {
  outline: 4px solid var(--ink);
  outline-offset: -4px;
}
.cw-card-hit:focus-visible {
  outline-offset: -7px;
}
.cw-color-0 {
  background: #fff0a3;
}
.cw-color-1 {
  background: #bde8f9;
}
.cw-color-2 {
  background: #cdf0b2;
}
.cw-color-3 {
  background: #ffd0c9;
}
.cw-card-body {
  display: flex;
  flex-direction: column;
  gap: 11px;
  width: 100%;
  min-height: 250px;
  padding: 20px 17px 17px;
  color: inherit;
  text-align: left;
}
.cw-card-top {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.83rem;
  font-weight: 700;
}
.cw-card-top span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cw-card strong {
  font-family: "Patrick Hand", cursive;
  font-size: 1.65rem;
  line-height: 1.1;
}
.cw-description {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  line-height: 1.25;
}
.cw-card img,
.cw-photo-placeholder {
  display: grid;
  place-items: center;
  width: 100%;
  height: 120px;
  margin-top: auto;
  object-fit: cover;
  border-radius: 4px;
  background: #fff9e2a8;
}
.cw-photo-placeholder {
  border: 1px dashed #957c68;
  font-style: italic;
}
.cw-card-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  min-height: 46px;
  padding: 0 17px 10px;
  font-size: 0.84rem;
}
.cw-card-actions button {
  position: relative;
  z-index: 2;
  margin-left: auto;
  border: 1px solid var(--field-line);
  border-radius: 99px;
  padding: 4px 12px;
  background: var(--paper);
  color: var(--ink);
  font-weight: 700;
}
.cw-card-actions button:hover {
  border-color: var(--muted);
  background: var(--paper-wash);
  box-shadow: var(--paper-shadow);
}

@media (max-width: 540px) {
  .cw-card-body {
    min-height: 225px;
  }
}
</style>

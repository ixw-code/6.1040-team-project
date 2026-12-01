<script setup lang="ts">
import ReferencePhoto from "./ReferencePhoto.vue";
import { choreCatalog, type CatalogChore } from "../../api/choreCatalog.ts";

defineProps<{ chore: CatalogChore; household: string; categoryName: string }>();
</script>

<template>
  <div>
    <p><b>Category:</b> {{ categoryName }}</p>
    <p><b>Difficulty:</b> {{ chore.difficulty }}/10</p>
    <p>{{ chore.description || "No description." }}</p>
    <h3>Requirements</h3>
    <ul>
      <li v-for="item in chore.requirements" :key="item">{{ item }}</li>
    </ul>
    <p v-if="!chore.requirements.length">None listed.</p>
    <h3>Reference photos</h3>
    <div class="cw-previews">
      <ReferencePhoto
        v-for="photo in chore.references"
        :key="photo"
        :src="choreCatalog.photoUrl(household, chore.chore, photo)"
      />
    </div>
    <p v-if="!chore.references.length">No reference photos.</p>
  </div>
</template>

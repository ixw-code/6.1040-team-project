<script setup lang="ts">
import { choreCatalog, type CatalogChore, type Category, type ChoreFields } from "../../api/choreCatalog.ts";
import QuietAction from "../../components/ui/QuietAction.vue";
import TrashIcon from "../../components/ui/TrashIcon.vue";

defineProps<{
  mode: "details" | "create" | "edit";
  active: CatalogChore | null;
  household: string;
  categoryName: string;
  categories: Category[];
  canManage: boolean;
  saving: boolean;
  dirty: boolean;
  error: string;
}>();

const form = defineModel<ChoreFields>({ required: true });
defineEmits<{
  close: [];
  edit: [];
  save: [];
  remove: [];
  setRequirements: [event: Event];
  addPhoto: [event: Event];
}>();
</script>

<template>
  <div class="cw-overlay" @click.self="$emit('close')">
    <section
      class="cw-dialog"
      role="dialog"
      aria-modal="true"
      :aria-label="mode === 'create' ? 'Create chore' : active?.name"
      @keydown.esc.stop="$emit('close')"
    >
      <header>
        <h2>{{ mode === "create" ? "Create chore" : mode === "edit" ? "Edit chore" : active?.name }}</h2>
        <button type="button" aria-label="Close" @click="$emit('close')">×</button>
      </header>
      <div v-if="mode === 'details' && active" class="cw-dialog-body">
        <p><b>Category:</b> {{ categoryName }}</p>
        <p><b>Difficulty:</b> {{ active.difficulty }}/10</p>
        <p>{{ active.description || "No description." }}</p>
        <h3>Requirements</h3>
        <ul>
          <li v-for="item in active.requirements" :key="item">{{ item }}</li>
        </ul>
        <p v-if="!active.requirements.length">None listed.</p>
        <h3>Reference photos</h3>
        <div class="cw-previews">
          <img
            v-for="photo in active.references"
            :key="photo"
            :src="choreCatalog.photoUrl(household, active.chore, photo)"
            alt="Chore reference photo"
          />
        </div>
        <p v-if="!active.references.length">No reference photos.</p>
      </div>
      <form v-else class="cw-dialog-body cw-form" id="cw-chore-form" @submit.prevent="$emit('save')">
        <label>Name <input v-model="form.name" required maxlength="150" /></label>
        <label
          >Category
          <select v-model="form.category" required>
            <option value="" disabled>Choose category</option>
            <option v-for="category in categories" :key="category.category" :value="category.category">
              {{ category.name }}
            </option>
          </select></label
        >
        <label
          >Difficulty (1–10)
          <input v-model.number="form.difficulty" type="number" min="1" max="10" step="1" required
        /></label>
        <label>Description <textarea v-model="form.description" rows="4" /></label>
        <label
          >Requirements, one per line
          <textarea
            :value="form.requirements.join('\n')"
            rows="4"
            @input="$emit('setRequirements', $event)"
          />
        </label>
        <label
          >Reference photos
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            @change="$emit('addPhoto', $event)"
        /></label>
        <div class="cw-previews">
          <div v-for="photo in form.references" :key="photo">
            <img
              :src="
                active?.references.includes(photo)
                  ? choreCatalog.photoUrl(household, active.chore, photo)
                  : `/api/photos/${encodeURIComponent(photo)}`
              "
              alt="Chore reference photo"
            /><button
              type="button"
              :aria-label="`Remove reference photo ${photo}`"
              @click="form.references = form.references.filter((id) => id !== photo)"
            >
              Remove
            </button>
          </div>
        </div>
      </form>
      <p v-if="error" class="cw-error" role="alert">{{ error }}</p>
      <footer v-if="mode !== 'details' || canManage">
        <span v-if="mode === 'details'" class="cw-pending">Create Task: next update</span>
        <QuietAction v-if="mode === 'details'" label="Edit" icon="edit" @click="$emit('edit')" />
        <template v-else>
          <button
            v-if="mode === 'edit'"
            type="button"
            class="cw-danger-icon cw-footer-delete"
            :disabled="saving"
            aria-label="Delete chore"
            @click="$emit('remove')"
          >
            <TrashIcon />
          </button>
          <QuietAction label="Cancel" @click="$emit('close')" />
          <button
            type="submit"
            class="cw-primary"
            form="cw-chore-form"
            :disabled="saving || (mode === 'edit' && !dirty)"
          >
            {{ mode === "create" ? "Create" : "Save" }}
          </button>
        </template>
      </footer>
    </section>
  </div>
</template>

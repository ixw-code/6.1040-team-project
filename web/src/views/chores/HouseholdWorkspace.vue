<script setup lang="ts">
import { pinOffset } from "../../components/resident/display.ts";
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import StickyNote from "../../components/ui/StickyNote.vue";
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { choreCatalog, type CatalogChore, type Category, type ChoreFields } from "../../api/choreCatalog.ts";
import { useNav, type WorkspaceTab } from "../../router/residentNavigation.ts";
import { useSession } from "../../composables/useSession.ts";
import { api } from "../../api/client.ts";
import ChoreNote from "./ChoreNote.vue";
import TrashIcon from "../../components/ui/TrashIcon.vue";
import ChoreDialog from "./ChoreDialog.vue";
import TaskDialog from "../tasks/TaskDialog.vue";
import WeeklyCalendar from "../schedule/WeeklyCalendar.vue";
import "../../assets/chore-workspace.css";

const props = defineProps<{ tab: WorkspaceTab }>();
const emit = defineEmits<{ selectionActive: [active: boolean] }>();
const { household, me } = useSession();
const nav = useNav();
const name = ref("");
const canManage = ref(false);
const chores = ref<CatalogChore[]>([]);
const categories = ref<Category[]>([]);
const enabled = ref<string[]>([]);
const search = ref("");
const selected = ref<string | null>(null);
const taskEditor = ref<{ initialChore?: string; origin?: CatalogChore }>();
const calendarTimingSelection = ref(false);
const selectedChore = computed(() => chores.value.find(({ chore }) => chore === selected.value));
const active = ref<CatalogChore | null>(null);
const mode = ref<"details" | "create" | "edit" | null>(null);
const categoryPanel = ref(false);
const saving = ref(false);
const error = ref("");
const confirmation = ref<InstanceType<typeof ConfirmDialog>>();
const confirmDiscard = () =>
  confirmation.value?.ask({
    title: "Discard changes?",
    message: "Your unsaved chore changes will be lost.",
    action: "Discard",
    destructive: true,
  });
const notice = ref<{ message: string; tone: "success" | "deleted" | "partial" } | null>(null);

watch(calendarTimingSelection, (active) => emit("selectionActive", active), { flush: "sync" });
watch(() => props.tab, () => {
  calendarTimingSelection.value = false;
});

function showNotice(message: string, tone: "success" | "deleted" | "partial" = "success") {
  notice.value = { message, tone };
}
const form = ref<ChoreFields>(emptyForm());
const removedPhotos = ref<string[]>([]);
const draftFields = computed(() => ({
  ...form.value,
  references: form.value.references.filter((photo) => !removedPhotos.value.includes(photo)),
}));

function togglePhotoRemoval(photo: string) {
  if (saving.value) return;
  removedPhotos.value = removedPhotos.value.includes(photo)
    ? removedPhotos.value.filter((id) => id !== photo)
    : [...removedPhotos.value, photo];
}
const original = ref("");
const categoryName = ref("");
const renames = ref<Record<string, string>>({});

function emptyForm(): ChoreFields {
  return { name: "", category: "", difficulty: 1, description: "", requirements: [], references: [] };
}
const filtered = computed(() =>
  chores.value.filter(
    (chore) =>
      enabled.value.includes(chore.category) &&
      chore.name.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase()),
  ),
);
const dirty = computed(() =>
  mode.value === "create" || mode.value === "edit"
    ? JSON.stringify(draftFields.value) !== original.value
    : false,
);
const categoryNameFor = (id: string) =>
  categories.value.find((item) => item.category === id)?.name ?? "Uncategorized";

async function load() {
  const selectedHousehold = household.value;
  if (!selectedHousehold) return;
  error.value = "";
  try {
    const [loadedChores, loadedCategories, home] = await Promise.all([
      choreCatalog.list(selectedHousehold),
      choreCatalog.categories(selectedHousehold),
      api.households.get({ household: selectedHousehold }),
    ]);
    if (household.value !== selectedHousehold) return;
    if ("error" in home) throw new Error(home.error);
    name.value = home.household.name;
    canManage.value = home.household.overseer === me.value?.user;
    chores.value = loadedChores;
    const previous = new Set(categories.value.map((item) => item.category));
    const enabledBefore = new Set(enabled.value);
    categories.value = loadedCategories;
    enabled.value = loadedCategories
      .filter((item) => !previous.has(item.category) || enabledBefore.has(item.category))
      .map((item) => item.category);
    renames.value = Object.fromEntries(loadedCategories.map((item) => [item.category, item.name]));
  } catch (cause) {
    if (household.value !== selectedHousehold) return;
    canManage.value = false;
    error.value = `Could not load chores: ${String(cause)}`;
  }
}
function onEscape(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  if (mode.value) close();
  else if (categoryPanel.value) categoryPanel.value = false;
}
onMounted(() => {
  window.addEventListener("keydown", onEscape);
  void load();
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onEscape);
  emit("selectionActive", false);
});
watch(household, () => {
  canManage.value = false;
  name.value = "";
  chores.value = [];
  mode.value = null;
  active.value = null;
  categoryPanel.value = false;
  categories.value = [];
  enabled.value = [];
  selected.value = null;
  taskEditor.value = undefined;
  void load();
});

async function openTask(chore: CatalogChore | null | undefined, fromDetails = false) {
  if (!canManage.value || !chores.value.length) return;
  const home = household.value;
  await close();
  if (mode.value || household.value !== home || !canManage.value) return;
  taskEditor.value = undefined;
  nav.go({ name: "calendar" }, { taskSelection: { chore: chore?.chore } });
}

function closeTask() {
  taskEditor.value = undefined;
}

function cancelTask() {
  const origin = taskEditor.value?.origin;
  closeTask();
  if (origin) details(origin);
}

function taskSaved() {
  closeTask();
  showNotice("Task created.");
}

function toggle(category: string) {
  enabled.value = enabled.value.includes(category)
    ? enabled.value.filter((id) => id !== category)
    : [...enabled.value, category];
}
function choose(chore: CatalogChore) {
  selected.value = selected.value === chore.chore ? null : chore.chore;
}
function activate(chore: CatalogChore) {
  if (canManage.value) choose(chore);
  else details(chore);
}
function details(chore: CatalogChore) {
  active.value = chore;
  mode.value = "details";
  error.value = "";
}
function edit() {
  if (!active.value || !canManage.value) return;
  form.value = {
    name: active.value.name,
    category: active.value.category,
    difficulty: active.value.difficulty,
    description: active.value.description,
    requirements: [...active.value.requirements],
    references: [...active.value.references],
  };
  removedPhotos.value = [];
  original.value = JSON.stringify(form.value);
  mode.value = "edit";
}
function create() {
  if (!canManage.value) return;
  active.value = null;
  form.value = { ...emptyForm(), category: categories.value[0]?.category ?? "" };
  removedPhotos.value = [];
  original.value = JSON.stringify(form.value);
  mode.value = "create";
  error.value = "";
}
async function cancelChore() {
  if (mode.value !== "edit" || !active.value) {
    close();
    return;
  }
  if (dirty.value && !(await confirmDiscard())) return;
  details(active.value);
}
async function close() {
  if (dirty.value && !(await confirmDiscard())) return;
  mode.value = null;
  active.value = null;
  error.value = "";
}
function setRequirements(event: Event) {
  form.value.requirements = (event.target as HTMLTextAreaElement).value
    .split("\n")
    .map((text) => text.trim())
    .filter(Boolean);
}
async function addPhoto(event: Event) {
  const files = (event.target as HTMLInputElement).files;
  if (!files?.length) return;
  saving.value = true;
  error.value = "";
  try {
    for (const file of files) form.value.references.push(await choreCatalog.upload(file));
  } catch (cause) {
    error.value = `Could not upload reference photo: ${String(cause)}`;
  } finally {
    saving.value = false;
    (event.target as HTMLInputElement).value = "";
  }
}
async function save() {
  if (!canManage.value || saving.value || (mode.value === "edit" && !dirty.value)) return;
  error.value = "";
  if (
    !form.value.name.trim() ||
    !form.value.category ||
    !Number.isFinite(form.value.difficulty) ||
    form.value.difficulty < 1 ||
    form.value.difficulty > 10
  ) {
    error.value = "Enter a name, category, and difficulty from 1 to 10.";
    return;
  }
  if (
    (mode.value === "edit" || removedPhotos.value.length) &&
    !(await confirmation.value?.ask({
      title: "Save changes?",
      message: "Apply these changes to the chore and its reference photos?",
      action: "Save",
    }))
  )
    return;
  const fields = draftFields.value;
  saving.value = true;
  try {
    if (mode.value === "edit" && active.value)
      await choreCatalog.update(household.value, active.value.chore, fields);
    else await choreCatalog.create(household.value, fields);
    mode.value = null;
    active.value = null;
    await load();
    showNotice("Chore saved.");
  } catch (cause) {
    error.value = `Could not save chore: ${String(cause)}`;
  } finally {
    saving.value = false;
  }
}
async function remove() {
  if (
    !canManage.value ||
    !active.value ||
    !(await confirmation.value?.ask({
      title: "Delete chore?",
      message: `Delete ${active.value.name}? Existing tasks keep their details.`,
      action: "Delete",
      destructive: true,
    }))
  )
    return;
  saving.value = true;
  error.value = "";
  try {
    await choreCatalog.remove(household.value, active.value.chore);
    mode.value = null;
    active.value = null;
    selected.value = null;
    await load();
    showNotice("Chore deleted.", "deleted");
  } catch (cause) {
    error.value = `Could not delete chore: ${String(cause)}`;
  } finally {
    saving.value = false;
  }
}
async function addCategory() {
  if (!canManage.value || !categoryName.value.trim()) return;
  try {
    await choreCatalog.addCategory(household.value, categoryName.value.trim());
    categoryName.value = "";
    await load();
    showNotice("Category added.");
  } catch (cause) {
    error.value = `Could not add category: ${String(cause)}`;
  }
}
async function renameCategory(category: Category) {
  if (!canManage.value || !renames.value[category.category]?.trim()) return;
  try {
    await choreCatalog.renameCategory(
      household.value,
      category.category,
      renames.value[category.category]!.trim(),
    );
    await load();
    showNotice("Category renamed.");
  } catch (cause) {
    error.value = `Could not rename category: ${String(cause)}`;
  }
}
async function removeCategory(category: Category) {
  if (
    !canManage.value ||
    !(await confirmation.value?.ask({
      title: "Delete category?",
      message: `Delete ${category.name}?`,
      action: "Delete",
      destructive: true,
    }))
  )
    return;
  try {
    await choreCatalog.removeCategory(household.value, category.category);
    await load();
    showNotice("Category deleted.", "deleted");
  } catch (cause) {
    error.value = `Could not delete category: ${String(cause)}`;
  }
}
</script>

<template>
  <main class="chore-workspace rs-cork" :class="{ 'calendar-workspace': tab === 'calendar', 'timing-selection-active': calendarTimingSelection }">
    <ConfirmDialog ref="confirmation" />
    <div class="cw-shell">
      <header class="cw-header cw-pin-paper" :style="{ '--pin-offset': pinOffset(`heading-${tab}`) }">
        <button v-if="tab === 'catalog'" type="button" class="cw-back" @click="nav.back()">← Back to dashboard</button>
        <p class="cw-household">{{ name || "Household" }}</p>
        <div class="cw-heading-row">
          <h1 class="cw-title">{{ tab === "catalog" ? "Chore Catalog" : "Weekly Calendar" }}</h1>
          <div v-if="tab === 'catalog'" class="cw-heading-actions">
            <button type="button" class="cw-green-action" @click="nav.switchTab('calendar')">
              View task calendar
            </button>
            <button type="button" class="cw-green-action" @click="nav.go({ name: 'prefs' })">
              Set my preferences
            </button>
          </div>
        </div>
      </header>
      <div
        v-if="notice"
        class="cw-notice"
        :class="{ 'cw-notice-deleted': notice.tone !== 'success' }"
        role="status"
      >
        <span>{{ notice.message }}</span><button
          type="button"
          aria-label="Dismiss notification"
          @click="notice = null"
        >
          ×
        </button>
      </div>
      <p v-if="error" class="cw-error" role="alert">{{ error }}</p>
      <WeeklyCalendar v-if="tab === 'calendar'" :can-manage="canManage" @selection-active="calendarTimingSelection = $event" />
      <section v-else class="cw-catalog">
        <div class="cw-categories" :style="{ '--pin-offset': pinOffset('catalog-categories') }">
          <div class="cw-panel-heading">
            <h2>Categories</h2>
            <button v-if="canManage" type="button" @click="categoryPanel = true">⚙ Manage categories</button>
          </div>
          <div class="cw-chips" aria-label="Filter categories">
            <button
              v-for="category in categories"
              :key="category.category"
              type="button"
              :aria-pressed="enabled.includes(category.category)"
              @click="toggle(category.category)"
            >
              {{ category.name
              }}<span v-if="enabled.includes(category.category)" class="cw-chip-x" aria-hidden="true">×</span>
            </button>
            <p v-if="!categories.length">No categories yet.</p>
          </div>
        </div>
        <label class="cw-search"
          ><span class="cw-visually-hidden">Search chore names</span
          ><input v-model="search" type="search" placeholder="Search chores…"
        /></label>
        <div class="cw-results">
          <p v-if="!chores.length" class="cw-empty">No chores have been added yet.</p>
          <p v-else-if="!filtered.length" class="cw-empty cw-no-match">
            No chores match your search and categories.
          </p>
          <div v-else class="cw-grid">
            <ChoreNote
              v-for="(chore, index) in filtered"
              :key="chore.chore"
              :chore="chore"
              :household="household"
              :category-name="categoryNameFor(chore.category)"
              :color-index="index % 4"
              :can-manage="canManage"
              :selected="selected === chore.chore"
              @activate="activate(chore)"
              @details="details(chore)"
            />
          </div>
        </div>
        <div v-if="canManage" class="cw-floating-actions">
          <StickyNote
            compact
            clickable
            color="#f5e79a"
            tilt="-1deg"
            pin-key="catalog-create-task"
            :disabled="!chores.length"
            :title="chores.length ? 'Create a task' : 'Add a chore before creating a task'"
            @open="openTask(selectedChore)"
          >
            Create a task
          </StickyNote>
          <StickyNote
            class="cw-create"
            square
            clickable
            color="#b9d7f2"
            tilt="0.9deg"
            pin-key="catalog-add-chore"
            title="Add a new chore"
            label="Add a new chore"
            @open="create"
          >
            +
          </StickyNote>
        </div>
      </section>
    </div>
    <TaskDialog
      v-if="taskEditor"
      mode="create"
      :household="household"
      :chores="chores"
      :categories="categories"
      :initial-chore="taskEditor.initialChore"
      @close="closeTask"
      @cancel="cancelTask"
      @saved="taskSaved"
      @changed="
        showNotice('The task exists. Its assignment or other changes need attention.', 'partial')
      "
      @removed="
        closeTask();
        showNotice('Task deleted.', 'deleted');
      "
    />
    <ChoreDialog
      v-if="mode"
      v-model="form"
      :mode="mode"
      :active="active"
      :household="household"
      :categories="categories"
      :category-name="active ? categoryNameFor(active.category) : ''"
      :can-manage="canManage"
      :saving="saving"
      :dirty="dirty"
      :removed-photos="removedPhotos"
      :error="error"
      @close="close"
      @cancel="cancelChore"
      @edit="edit"
      @create-task="openTask(active, true)"
      @save="save"
      @remove="remove"
      @set-requirements="setRequirements"
      @add-photo="addPhoto"
      @toggle-photo-removal="togglePhotoRemoval"
    />
    <div v-if="categoryPanel" class="cw-overlay" @click.self="categoryPanel = false">
      <section
        class="cw-dialog cw-category-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Manage categories"
        @keydown.esc="categoryPanel = false"
      >
        <header>
          <h2>Manage categories</h2>
          <button type="button" aria-label="Close" @click="categoryPanel = false">×</button>
        </header>
        <p v-if="error" class="cw-error" role="alert">{{ error }}</p>
        <div class="cw-dialog-body">
          <form @submit.prevent="addCategory">
            <label>New category <input v-model="categoryName" required /></label
            ><button type="submit" class="cw-primary">Add</button>
          </form>
          <div v-for="category in categories" :key="category.category" class="cw-category-row">
            <input v-model="renames[category.category]" :aria-label="`Rename ${category.name}`" />
            <button
              type="button"
              class="cw-primary"
              :disabled="
                !renames[category.category]?.trim() || renames[category.category]?.trim() === category.name
              "
              @click="renameCategory(category)"
            >
              Save
            </button>
            <button
              type="button"
              class="cw-danger-icon"
              :aria-label="`Delete ${category.name}`"
              @click="removeCategory(category)"
            >
              <TrashIcon />
            </button>
          </div>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.timing-selection-active .cw-header {
  opacity: 0.35;
  pointer-events: none;
}
</style>
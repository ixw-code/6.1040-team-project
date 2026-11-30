<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { choreCatalog, type CatalogChore, type Category, type ChoreFields } from "../../api/choreCatalog.ts";
import { useHouseholdWorkspace, type WorkspaceTab } from "../../router/householdWorkspace.ts";
import { useSession } from "../../composables/useSession.ts";
import { api } from "../../api/client.ts";
import ChoreNote from "./ChoreNote.vue";
import TrashIcon from "../../components/ui/TrashIcon.vue";
import ChoreDialog from "./ChoreDialog.vue";
import "../../assets/chore-workspace.css";

defineProps<{ tab: WorkspaceTab }>();
const { household, me } = useSession();
const route = useHouseholdWorkspace();
const name = ref("");
const canManage = ref(false);
const chores = ref<CatalogChore[]>([]);
const categories = ref<Category[]>([]);
const enabled = ref<string[]>([]);
const search = ref("");
const selected = ref<string | null>(null);
const active = ref<CatalogChore | null>(null);
const mode = ref<"details" | "create" | "edit" | null>(null);
const categoryPanel = ref(false);
const saving = ref(false);
const error = ref("");
const notice = ref<{ message: string; tone: "success" | "deleted" } | null>(null);
const form = ref<ChoreFields>(emptyForm());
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
  mode.value === "create" || mode.value === "edit" ? JSON.stringify(form.value) !== original.value : false,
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
onBeforeUnmount(() => window.removeEventListener("keydown", onEscape));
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
  void load();
});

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
  original.value = JSON.stringify(form.value);
  mode.value = "edit";
}
function create() {
  if (!canManage.value) return;
  active.value = null;
  form.value = { ...emptyForm(), category: categories.value[0]?.category ?? "" };
  original.value = JSON.stringify(form.value);
  mode.value = "create";
  error.value = "";
}
function close() {
  if (dirty.value && !window.confirm("Discard your unsaved changes?")) return;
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
  saving.value = true;
  try {
    if (mode.value === "edit" && active.value)
      await choreCatalog.update(household.value, active.value.chore, form.value);
    else await choreCatalog.create(household.value, form.value);
    mode.value = null;
    active.value = null;
    await load();
    notice.value = { message: "Chore saved.", tone: "success" };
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
    !window.confirm(`Delete ${active.value.name}? Existing tasks keep their details.`)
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
    notice.value = { message: "Chore deleted.", tone: "deleted" };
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
    notice.value = { message: "Category added.", tone: "success" };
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
    notice.value = { message: "Category renamed.", tone: "success" };
  } catch (cause) {
    error.value = `Could not rename category: ${String(cause)}`;
  }
}
async function removeCategory(category: Category) {
  if (!canManage.value || !window.confirm(`Delete category ${category.name}?`)) return;
  try {
    await choreCatalog.removeCategory(household.value, category.category);
    await load();
    notice.value = { message: "Category deleted.", tone: "deleted" };
  } catch (cause) {
    error.value = `Could not delete category: ${String(cause)}`;
  }
}
</script>

<template>
  <main class="chore-workspace rs-cork">
    <div class="cw-shell">
      <header class="cw-header">
        <button type="button" class="cw-back" @click="route.close()">← Back to dashboard</button>
        <p class="cw-household">{{ name || "Household" }}</p>
        <h1 class="cw-title">{{ tab === "catalog" ? "Chore Catalog" : "Weekly Calendar" }}</h1>
      </header>
      <div
        v-if="notice"
        class="cw-notice"
        :class="{ 'cw-notice-deleted': notice.tone === 'deleted' }"
        role="status"
      >
        <span>{{ notice.message }}</span
        ><button type="button" aria-label="Dismiss notification" @click="notice = null">×</button>
      </div>
      <p v-if="error" class="cw-error" role="alert">{{ error }}</p>
      <section v-if="tab === 'calendar'" class="cw-empty cw-calendar-empty">
        <h2>Weekly calendar is coming next</h2>
        <p>Scheduling will be added in the next feature commit.</p>
      </section>
      <section v-else class="cw-catalog">
        <div class="cw-categories">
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
          <button
            type="button"
            class="cw-task-create"
            disabled
            title="Task creation is coming next"
            :aria-label="selected ? 'Create task is coming next' : 'Select a chore to create a task'"
          >
            Create task
          </button>
          <button
            type="button"
            class="cw-create"
            title="Add a new chore"
            aria-label="Add a new chore"
            @click="create"
          >
            +
          </button>
        </div>
      </section>
    </div>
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
      :error="error"
      @close="close"
      @edit="edit"
      @save="save"
      @remove="remove"
      @set-requirements="setRequirements"
      @add-photo="addPhoto"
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

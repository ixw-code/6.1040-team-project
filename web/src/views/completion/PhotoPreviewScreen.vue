<script setup lang="ts">
import { ref, shallowRef, watch } from "vue";
import BackLink from "../../components/navigation/BackLink.vue";
import { useNav } from "../../router/residentNavigation.ts";
import { submitPhoto, uploadPhoto } from "../../api/resident.ts";
import { prepareSubmissionPhoto } from "../../api/submissionPhoto.ts";

const props = defineProps<{ taskId: string; file: File; baseline: string | null; criteria: string }>();
const nav = useNav();
const file = shallowRef(props.file);
const preparedPhoto = shallowRef<File>();
const photoUrl = ref("");
const uploadedPhoto = ref<string>();
const preparing = ref(false);
const busy = ref(false);
const error = ref("");
const camera = ref<HTMLInputElement>();
const baselineUnavailable = ref(false);

watch(file, async (next, _, onCleanup) => {
  let active = true;
  let url: string | undefined;
  onCleanup(() => {
    active = false;
    if (url) URL.revokeObjectURL(url);
  });

  preparing.value = true;
  preparedPhoto.value = undefined;
  uploadedPhoto.value = undefined;
  photoUrl.value = "";
  error.value = "";
  try {
    const photo = await prepareSubmissionPhoto(next);
    if (!active) return;
    url = URL.createObjectURL(photo);
    photoUrl.value = url;
    preparedPhoto.value = photo;
  } catch (reason) {
    if (active) error.value = reason instanceof Error ? reason.message : "Couldn't prepare this photo.";
  } finally {
    if (active) preparing.value = false;
  }
}, { immediate: true });

function replacePhoto(event: Event) {
  const input = event.target as HTMLInputElement;
  const next = input.files?.[0];
  input.value = "";
  if (next && !busy.value) file.value = next;
}

async function submit() {
  if (!preparedPhoto.value || busy.value) return;
  const screen = nav.current.value;
  busy.value = true;
  error.value = "";
  try {
    uploadedPhoto.value ??= await uploadPhoto(preparedPhoto.value);
    await submitPhoto(props.taskId, uploadedPhoto.value);
    if (nav.current.value === screen) nav.back();
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : "Couldn't submit the photo. Try again.";
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="rs-screen preview">
    <header>
      <BackLink :disabled="busy" />
      <h1 class="rs-heading">Compare your photo</h1>
    </header>
    <div class="comparison">
      <figure class="panel">
        <figcaption>Your photo</figcaption>
        <div class="evidence">
          <img v-if="photoUrl" :src="photoUrl" alt="Your selected photo" />
          <p v-else-if="preparing" role="status">Preparing your photo…</p>
          <p v-else>Choose another photo to continue.</p>
        </div>
      </figure>
      <figure class="panel">
        <figcaption>Baseline photo</figcaption>
        <div class="evidence">
          <img v-if="baseline && !baselineUnavailable" :src="baseline" alt="Baseline photo" @error="baselineUnavailable = true" />
          <p v-else>{{ baseline ? "Baseline photo unavailable." : "No baseline photo was provided." }}</p>
        </div>
      </figure>
    </div>
    <section v-if="criteria" class="panel preview-criteria">
      <h2 class="rs-heading">Completion criteria</h2>
      <p class="criteria">{{ criteria }}</p>
    </section>
    <p v-if="error" role="alert" class="rs-hand error">{{ error }}</p>
    <div class="actions">
      <button type="button" class="button button-secondary" :disabled="busy" @click="camera?.click()">Retake or choose another</button>
      <button type="button" class="button button-primary" :disabled="busy || !preparedPhoto" @click="submit">
        {{ busy ? "Submitting…" : "Submit for review" }}
      </button>
      <input ref="camera" type="file" accept="image/*" capture="environment" hidden @change="replacePhoto" />
    </div>
  </section>
</template>

<style scoped>
.preview { gap: 18px; }
.preview h1 { margin-top: .45rem; font-size: clamp(1.75rem, 5vw, 2.5rem); }
.preview h2 { font-size: 19px; }
.comparison { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
figure { min-width: 0; padding: clamp(.45rem, 2vw, .85rem); }
figcaption { margin-bottom: 6px; font-weight: 500; }
.evidence { display: grid; place-items: center; height: clamp(10rem, 35vw, 25rem); border: 1px solid var(--rule); background: var(--paper-wash); }
.evidence img { width: 100%; height: 100%; min-height: 0; object-fit: contain; }
.evidence p { padding: 10px; text-align: center; }
.preview-criteria { padding: .75rem 1rem; }
.criteria { margin: 4px 0 0; white-space: pre-line; }
.actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: space-between; }
.error { align-self: flex-start; padding: .35rem .7rem; border-radius: var(--paper-radius); background: var(--paper); color: var(--red); font-size: 20px; }
</style>

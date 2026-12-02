<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from "vue";
import StickyNote from "../ui/StickyNote.vue";

const emit = defineEmits<{ capture: [photo: File]; cancel: [] }>();
const titleId = useId();
const dialog = ref<HTMLDialogElement>();
const video = ref<HTMLVideoElement>();
const opening = ref(false);
const ready = ref(false);
const capturing = ref(false);
const error = ref("");
let stream: MediaStream | undefined;
let request = 0;

function stopCamera() {
  stream?.getTracks().forEach(track => track.stop());
  stream = undefined;
  if (video.value) video.value.srcObject = null;
  ready.value = false;
}

function cameraError(reason: unknown) {
  const name = reason instanceof Error ? reason.name : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Allow camera access in your browser, then try again.";
  }
  if (name === "NotFoundError") return "No camera was found. Connect a camera and try again.";
  if (name === "NotReadableError") return "Couldn't start the camera. Close other apps using it and try again.";
  return "Couldn't open the camera. Try again.";
}

async function startCamera() {
  if (opening.value || !video.value) return;
  if (!window.isSecureContext) {
    error.value = "Open the app over HTTPS or on localhost to use the camera.";
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    error.value = "This browser doesn't support live photo capture.";
    return;
  }

  const attempt = ++request;
  const feed = video.value;
  stopCamera();
  opening.value = true;
  error.value = "";
  try {
    const next = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1200 } },
    });
    if (attempt !== request) {
      next.getTracks().forEach(track => track.stop());
      return;
    }
    stream = next;
    next.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (stream !== next) return;
      ++request;
      stopCamera();
      opening.value = false;
      capturing.value = false;
      error.value = "The camera stopped. Try again to reconnect it.";
    }, { once: true });
    feed.srcObject = next;
    await feed.play();
  } catch (reason) {
    if (attempt !== request) return;
    stopCamera();
    error.value = cameraError(reason);
  } finally {
    if (attempt === request) opening.value = false;
  }
}

async function capture() {
  const feed = video.value;
  if (!stream || !ready.value || capturing.value || !feed?.videoWidth || !feed.videoHeight) return;

  const attempt = request;
  capturing.value = true;
  error.value = "";
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1600 / Math.max(feed.videoWidth, feed.videoHeight));
    canvas.width = Math.max(1, Math.round(feed.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(feed.videoHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error();

    context.drawImage(feed, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", .85));
    if (attempt !== request) return;
    if (!photo?.size || photo.type !== "image/jpeg") throw new Error();

    stopCamera();
    emit("capture", new File([photo], "capture.jpg", { type: photo.type }));
  } catch {
    if (attempt === request) error.value = "Couldn't capture the photo. Try again.";
  } finally {
    if (attempt === request) capturing.value = false;
  }
}

onMounted(() => {
  dialog.value?.showModal();
  void startCamera();
});
onBeforeUnmount(() => {
  ++request;
  stopCamera();
  dialog.value?.close();
});
</script>

<template>
  <dialog ref="dialog" class="panel camera-dialog" :aria-labelledby="titleId" @cancel.prevent="emit('cancel')">
    <h2 :id="titleId" class="rs-heading">Camera</h2>
    <video
      v-show="!error || ready"
      ref="video"
      class="camera-preview"
      aria-label="Live camera preview"
      autoplay
      muted
      playsinline
      @playing="ready = Boolean(stream)"
      @waiting="ready = false"
      @pause="ready = false"
    ></video>
    <p v-if="opening" role="status">Starting the camera…</p>
    <p v-if="error" class="field-error" role="alert">{{ error }}</p>
    <div class="camera-actions">
      <StickyNote
        class="cancel-note"
        compact
        clickable
        color="var(--rs-redo)"
        tilt="0.8deg"
        pin-key="live-camera-cancel"
        autofocus
        @open="emit('cancel')"
      >Cancel</StickyNote>
      <button
        v-if="error && !ready && !opening && !stream"
        type="button"
        class="button button-secondary"
        @click="startCamera"
      >Try camera again</button>
      <StickyNote
        v-if="!error || ready"
        compact
        clickable
        color="var(--rs-submitted)"
        tilt="-0.8deg"
        pin-key="live-camera-capture"
        :disabled="!ready || opening || capturing"
        @open="capture"
      >Capture photo</StickyNote>
    </div>
  </dialog>
</template>

<style scoped>
.camera-dialog {
  width: min(calc(100% - 1.5rem), 40rem);
  max-height: calc(100dvh - 1.5rem);
  padding: 1rem;
}
.camera-dialog::backdrop { background: rgb(29 23 16 / 65%); }
.camera-dialog h2 { margin-bottom: .6rem; font-size: 1.55rem; }
.camera-preview {
  display: block;
  width: 100%;
  height: clamp(10rem, 50dvh, 24rem);
  object-fit: contain;
  border-radius: var(--paper-radius);
  background: var(--ink);
}
.camera-dialog p { margin-top: .5rem; }
.camera-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: .75rem; margin-top: .85rem; }
.camera-actions .cancel-note { color: var(--red); }
</style>

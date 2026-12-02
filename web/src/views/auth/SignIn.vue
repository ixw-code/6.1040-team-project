<script setup lang="ts">
import { useSession } from "../../composables/useSession.ts";

defineProps<{ lead?: string }>();
const { error } = useSession();
</script>

<template>
  <main class="sign-in rs-cork">
    <section class="panel form-card">
      <div>
        <h1 class="rs-title rs-heading">Sign in</h1>
        <p v-if="lead" class="lead">{{ lead }}</p>
      </div>
      <p v-if="error" class="field-error" role="alert">{{ error }}</p>
      <slot />
    </section>
  </main>
</template>

<style scoped>
.sign-in { min-height: 100dvh; display: grid; place-items: center; padding: 1.25rem; font-family: "Fira Sans Condensed", "Avenir Next", sans-serif; }
.form-card { width: min(100%, 25rem); display: grid; gap: 1.2rem; padding: clamp(1rem, 5vw, 2rem); }
.lead { margin-top: .4rem; color: var(--muted); }
</style>

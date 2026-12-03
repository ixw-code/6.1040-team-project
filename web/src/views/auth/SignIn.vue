<script setup lang="ts">
import PasswordForm from "../../components/auth/PasswordForm.vue";
import { pinOffset } from "../../components/resident/display.ts";
import { useSession } from "../../composables/useSession.ts";

const { error } = useSession();
const creating = defineModel<boolean>("creating", { required: true });
</script>

<template>
  <main class="resident sign-in rs-cork">
    <section class="panel form-card cw-pin-paper" :style="{ '--pin-offset': pinOffset('auth-form') }">
      <div>
        <h1 class="rs-title rs-heading">{{ creating ? "Create account" : "Sign in" }}</h1>
        <p class="lead">{{ creating ? "Create an account and log in to see your chores." : "Sign in to see your chores." }}</p>
      </div>
      <p v-if="error" class="field-error" role="alert">{{ error }}</p>
      <PasswordForm v-model:creating="creating" />
    </section>
  </main>
</template>

<style scoped>
.sign-in { min-height: 100dvh; display: grid; place-items: center; padding: 1.25rem; font-size: 1rem; }
.form-card {
  width: min(100%, 25rem);
  display: grid;
  gap: 1.2rem;
  padding: clamp(1rem, 5vw, 2rem);
  transform-origin: calc(50% + var(--pin-offset)) top;
}
.lead { margin-top: .4rem; color: var(--muted); }
</style>

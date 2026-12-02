<script setup lang="ts">
import { computed, ref } from "vue";
import { api } from "../../api/client.ts";
import { useSession } from "../../composables/useSession.ts";
import StickyNote from "../ui/StickyNote.vue";

const { enter, error } = useSession();
const creating = defineModel<boolean>("creating", { required: true });
const username = ref("");
const password = ref("");
const working = ref(false);
const words = computed(() =>
  creating.value
    ? { action: "Create account", other: "Have an account?", switchTo: "Sign in" }
    : { action: "Sign in", other: "New here?", switchTo: "Create an account" },
);

async function submit() {
  working.value = true;
  const name = username.value.trim();
  if (creating.value) {
    await enter(api.user.register({ username: name, password: password.value }), {
      CONFLICT: "That username is taken.",
      INVALID_REQUEST: "That username or password doesn't follow the rules under each box.",
    });
  } else {
    await enter(api.user.login({ username: name, password: password.value }), {
      UNAUTHORIZED: "The username or password is incorrect.",
    });
  }
  working.value = false;
}

function switchMode() {
  creating.value = !creating.value;
  error.value = null;
}
</script>

<template>
  <form class="password-form" @submit.prevent="submit">
    <label class="field">
      Username
      <!-- Browsers compile `pattern` with the v flag, which needs the hyphen escaped. -->
      <input
        v-model="username"
        class="paper-input"
        autocomplete="username"
        autocapitalize="off"
        spellcheck="false"
        required
        :pattern="creating ? '[A-Za-z0-9_\\-]{3,32}' : undefined"
      />
      <span v-if="creating" class="hint">3 to 32 letters, digits, _ or -</span>
    </label>
    <label class="field">
      Password
      <input
        v-model="password"
        class="paper-input"
        type="password"
        :autocomplete="creating ? 'new-password' : 'current-password'"
        required
        :minlength="creating ? 8 : undefined"
      />
      <span v-if="creating" class="hint">8 to 128 characters</span>
    </label>
    <StickyNote
      class="auth-submit"
      compact
      clickable
      button-type="submit"
      color="var(--rs-submitted)"
      tilt="-0.8deg"
      pin-key="auth-submit"
      :disabled="working"
    >{{ words.action }}</StickyNote>
    <p class="switch">
      {{ words.other }} <button type="button" class="text-button" @click="switchMode">{{ words.switchTo }}</button>
    </p>
  </form>
</template>

<style scoped>
.password-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.field { display: grid; gap: .25rem; }
.hint { color: var(--muted); font-size: .9rem; }
.auth-submit { align-self: center; }
.switch {
  text-align: center;
  color: var(--muted);
}
.text-button { border: 0; padding: .3rem .15rem; background: none; color: var(--ink); text-decoration: underline; }
</style>

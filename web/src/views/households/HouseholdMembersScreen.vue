<script setup lang="ts">
import { nextTick, onMounted, ref } from "vue";
import { api } from "../../api/client.ts";
import BackLink from "../../components/navigation/BackLink.vue";
import { pinOffset } from "../../components/resident/display.ts";
import ConfirmDialog from "../../components/ui/ConfirmDialog.vue";
import OverseerCrown from "../../components/ui/OverseerCrown.vue";
import StickyNote from "../../components/ui/StickyNote.vue";
import type { Household } from "../../composables/useHouseholds.ts";
import { useSession } from "../../composables/useSession.ts";

type Member = { person: string; username: string | null };

const props = defineProps<{
  home: Household;
  canTransfer: boolean;
  refreshHouseholds: () => Promise<boolean>;
  transferOwnership: (household: string, person: string) => Promise<boolean>;
}>();
const { sessionEnded } = useSession();
const members = ref<Member[] | null>(null);
const loading = ref(true);
const saving = ref(false);
const problem = ref("");
const status = ref("");
const confirmation = ref<InstanceType<typeof ConfirmDialog>>();
const heading = ref<HTMLHeadingElement>();

async function load() {
  loading.value = true;
  problem.value = "";
  try {
    const [result] = await Promise.all([
      api.households.residents({ household: props.home.household }),
      props.refreshHouseholds(),
    ]);
    if ("error" in result) {
      if (result.error === "UNAUTHORIZED") sessionEnded();
      throw new Error("Couldn't load household members.");
    }
    members.value = result.residents;
  } catch {
    problem.value = "Couldn't load household members. Try again.";
  } finally {
    loading.value = false;
  }
}

async function confirmTransfer(member: Member) {
  if (!props.canTransfer || saving.value || member.person === props.home.overseer || !member.username) return;
  const confirmed = await confirmation.value?.ask({
    title: "Transfer ownership?",
    message: `${member.username} will become the overseer of “${props.home.name}”. You’ll stay in the household as a resident.`,
    action: "Confirm",
  });
  if (!confirmed || !props.canTransfer) return;

  saving.value = true;
  problem.value = "";
  status.value = "";
  try {
    if (await props.transferOwnership(props.home.household, member.person)) {
      status.value = `${member.username} is now the overseer.`;
      await nextTick();
      heading.value?.focus();
    }
  } catch (error) {
    problem.value = error instanceof Error ? error.message : "Couldn't transfer ownership. Try again.";
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <main class="resident rs-cork">
    <div class="rs-screen members-screen">
      <BackLink />
      <section
        class="rs-paper cw-pin-paper members-card"
        :style="{ '--pin-offset': pinOffset('household-members') }"
        aria-labelledby="household-members-heading"
      >
        <header>
          <h1 id="household-members-heading" ref="heading" class="rs-heading" tabindex="-1">Members</h1>
          <p>{{ home.name }}</p>
        </header>
        <p v-if="loading" role="status">Loading members…</p>
        <ul v-else-if="members?.length" class="member-list">
          <li v-for="member in members" :key="member.person" class="member-row">
            <span class="member-name rs-heading">
              <span>{{ member.username ?? "Unknown member" }}</span>
              <OverseerCrown v-if="member.person === home.overseer" />
            </span>
            <StickyNote
              v-if="canTransfer && member.person !== home.overseer && member.username"
              compact
              clickable
              color="var(--rs-submitted)"
              tilt="-0.8deg"
              :pin-key="`transfer-ownership-${member.person}`"
              :label="`Transfer ownership to ${member.username}`"
              :disabled="saving"
              @open="confirmTransfer(member)"
            >Transfer ownership</StickyNote>
          </li>
        </ul>
        <p v-else-if="members">No household members found.</p>
        <p v-if="problem" class="field-error" role="alert">{{ problem }}</p>
        <button v-if="!members && !loading" type="button" class="button button-secondary" @click="load">Try again</button>
        <p v-if="status" role="status">{{ status }}</p>
      </section>
      <ConfirmDialog ref="confirmation" pinned />
    </div>
  </main>
</template>

<style scoped>
.members-screen { max-width: calc(36rem + 36px); }
.members-card {
  --paper-angle: 0deg;
  display: grid;
  gap: .7rem;
  justify-items: center;
  overflow-wrap: anywhere;
}
.members-card header { text-align: center; }
.members-card header h1 { font-size: 1.65rem; }
.members-card header p { color: var(--muted); }
.member-list { width: 100%; margin: 0; padding: 0; list-style: none; }
.member-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: .6rem;
  min-height: 54px;
  padding: .35rem .15rem;
  border-top: 1px solid var(--rule);
}
.member-name { display: flex; align-items: center; gap: .35rem; }
.member-row .compact { max-width: 8.5rem; }
</style>

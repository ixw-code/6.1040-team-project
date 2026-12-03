import { computed, ref, watch } from "vue";
import { api } from "../api/client.ts";
import { useSession } from "./useSession.ts";

export type Household = { household: string; name: string; overseer: string };

function selectionKey(user: string) {
  return `shift-happens.household.${user}`;
}

function previousSelection(user: string) {
  try {
    return sessionStorage.getItem(selectionKey(user));
  } catch {
    return null;
  }
}

export function useHouseholds() {
  const { me, household, sessionEnded } = useSession();
  const households = ref<Household[]>([]);
  const loading = ref(false);
  const problem = ref("");
  const selected = computed(() => households.value.find(home => home.household === household.value));
  const isOverseer = computed(() => Boolean(selected.value && selected.value.overseer === me.value?.user));

  async function refreshHouseholds() {
    const user = me.value;
    if (!user) return false;

    const result = await api.households.mine();
    if (me.value !== user) return false;
    if ("error" in result) {
      if (result.error === "UNAUTHORIZED") sessionEnded();
      throw new Error("Couldn't load your households. Try again.");
    }

    const preferred = household.value || previousSelection(user.user);
    households.value = result.households;
    household.value = households.value.find(home => home.household === preferred)?.household
      ?? households.value[0]?.household ?? "";
    return Boolean(household.value);
  }

  async function loadHouseholds() {
    const user = me.value;
    if (!user) return;
    loading.value = true;
    problem.value = "";
    try {
      await refreshHouseholds();
    } catch {
      if (me.value === user) problem.value = "Couldn't load your households.";
    } finally {
      if (me.value === user) loading.value = false;
    }
  }

  async function createHousehold(name: string) {
    const user = me.value;
    if (!user) return;

    const result = await api.households.create({ name });
    if (me.value !== user) return;
    if ("error" in result) {
      if (result.error === "UNAUTHORIZED") sessionEnded();
      throw new Error("Couldn't create the household. Try again.");
    }

    households.value.push({ household: result.household, name, overseer: user.user });
    household.value = result.household;
  }

  async function removeHousehold(id: string) {
    const user = me.value;
    if (!user) return false;

    const result = await api.households.remove({ household: id });
    if (me.value !== user) return false;
    if ("error" in result && result.error !== "NOT_FOUND") {
      if (result.error === "UNAUTHORIZED") {
        sessionEnded();
        return false;
      }
      if (result.error === "CONFLICT") {
        throw new Error("Delete the household’s chores, scheduled tasks, and availability before deleting the household.");
      }
      if (result.error === "FORBIDDEN") throw new Error("Only the household’s overseer can delete it.");
      throw new Error("Couldn't delete the household. Try again.");
    }

    households.value = households.value.filter(home => home.household !== id);
    if (household.value === id) household.value = households.value[0]?.household ?? "";
    return true;
  }

  async function transferOwnership(id: string, person: string) {
    const user = me.value;
    if (!user) return false;

    const result = await api.households.overseer({ household: id, person });
    if (me.value !== user) return false;
    if ("error" in result) {
      if (result.error === "UNAUTHORIZED") {
        sessionEnded();
        return false;
      }
      if (result.error === "FORBIDDEN") {
        await refreshHouseholds();
        throw new Error("Only the household’s current overseer can transfer ownership.");
      }
      if (result.error === "NOT_FOUND") throw new Error("That household or member is no longer available.");
      throw new Error("Couldn't transfer ownership. Try again.");
    }

    households.value = households.value.map(home =>
      home.household === id ? { ...home, overseer: person } : home,
    );
    return true;
  }

  watch(me, user => {
    household.value = "";
    households.value = [];
    problem.value = "";
    loading.value = false;
    if (user) void loadHouseholds();
  }, { immediate: true });

  watch(household, id => {
    if (!id || !me.value) return;
    try {
      sessionStorage.setItem(selectionKey(me.value.user), id);
    } catch {
      // Household selection still works if browser storage is unavailable.
    }
  });

  return {
    household, households, selected, isOverseer, loading, problem,
    refreshHouseholds, loadHouseholds, createHousehold, removeHousehold, transferOwnership,
  };
}

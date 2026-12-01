<script setup lang="ts">
import { computed } from "vue";
import { submissionBaselineImage } from "../../api/completion.ts";
import PhotoBox from "../../components/completion/PhotoBox.vue";
import type { useOverseerWorkspace } from "../../composables/useOverseerWorkspace.ts";
import type { ReviewStatus } from "../../types/review.ts";
import PreferencesOverview from "../preferences/PreferencesOverview.vue";
import { statusOf } from "./reviewStatus.ts";
import { useHouseholdWorkspace } from "../../router/householdWorkspace.ts";
import { useSession } from "../../composables/useSession.ts";

const { workspace } = defineProps<{ workspace: ReturnType<typeof useOverseerWorkspace> }>();
const householdWorkspace = useHouseholdWorkspace();
const { me } = useSession();
const {
  household, homes, householdName, memberId, createHousehold, addMember,
  busy, saving, problem, announcement,
  pending, reviewed, filter, queue, selected, chore, choresById, selectAttempt, showQueue,
  note, noteError, noteField, saveReview,
} = workspace;

const isOverseer = computed(() => homes.value.some(
  home => home.household === household.value && home.overseer === me.value?.user,
));

const statusLabels: Record<ReviewStatus | "unsubmitted", string> = {
  pending: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  unsubmitted: "Ready to submit",
};

const dateTime = new Intl.DateTimeFormat("en-US", {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});
</script>

<template>
  <main class="workspace">
    <div class="page-heading">
      <div>
        <select v-model="household" aria-label="Household" :disabled="busy || saving">
          <option value="" disabled>Select a household</option>
          <option v-for="home in homes" :key="home.household" :value="home.household">{{ home.name }}</option>
        </select>
        <h1>Review queue</h1>
        <p class="page-description">
          Compare resident photos with the baseline before making a decision.
        </p>
        <nav v-if="isOverseer" class="household-shortcuts" aria-label="Household workspace">
          <button type="button" class="button button-primary" @click="householdWorkspace.open('catalog')">Manage Chores</button>
          <button type="button" class="button button-secondary" @click="householdWorkspace.open('calendar')">Manage Calendar</button>
        </nav>
      </div>
    </div>

    <div class="notice" :class="{ 'notice-visible': announcement }" role="status">{{ announcement }}</div>

    <form @submit.prevent="createHousehold">
      <label>New household <input v-model="householdName" required /></label>
      <button type="submit" :disabled="busy || saving">Create household</button>
    </form>
    <form v-if="household" @submit.prevent="addMember">
      <label>Add member by ID <input v-model="memberId" autocomplete="off" required /></label>
      <button type="submit" :disabled="busy || saving">Add member</button>
    </form>
    <PreferencesOverview v-if="isOverseer" :key="household" :household="household" />
    <p v-if="problem" role="alert">{{ problem }}</p>
    <p v-if="busy" role="status">Loading…</p>
    <div v-else class="review-layout">
      <aside class="panel queue-panel" aria-labelledby="submissions-heading">
        <div class="queue-heading">
          <h2 id="submissions-heading">Submissions</h2>
          <div class="queue-filters" aria-label="Filter submissions">
            <button type="button" :aria-pressed="filter === 'pending'" @click="showQueue('pending')">
              Pending <span class="queue-count">{{ pending.length }}</span>
            </button>
            <button type="button" :aria-pressed="filter === 'reviewed'" @click="showQueue('reviewed')">Reviewed</button>
          </div>
        </div>

        <ul v-if="queue.length" class="queue-list">
          <li v-for="attempt in queue" :key="attempt.id">
            <button type="button" class="queue-item" :aria-pressed="selected?.id === attempt.id" @click="selectAttempt(attempt.id)">
              <span class="thumbnail"><PhotoBox :url="'url' in attempt.photo ? attempt.photo.url : null" :label="attempt.photo.alt" /></span>
              <span class="queue-item-info">
                <strong>{{ choresById[attempt.taskId].title }}</strong>
                <span>{{ choresById[attempt.taskId].resident }}</span>
                <span v-if="attempt.review" class="queue-item-status" :data-status="attempt.review.decision">
                  {{ statusLabels[attempt.review.decision] }}
                </span>
                <time v-else :datetime="attempt.submittedAt.toISOString()">{{ dateTime.format(attempt.submittedAt) }}</time>
              </span>
            </button>
          </li>
        </ul>
        <p v-else class="queue-empty">{{ filter === 'pending' ? 'No pending submissions.' : 'No reviewed submissions yet.' }}</p>
      </aside>

      <article v-if="selected && chore" class="panel detail-card" aria-labelledby="review-title">
        <div class="detail-heading">
          <div>
            <h2 id="review-title">{{ chore.title }}</h2>
            <div class="byline">
              <span class="avatar byline-avatar" aria-hidden="true">{{ chore.initials }}</span>
              <span>{{ chore.resident }}</span>
              <time :datetime="selected.submittedAt.toISOString()">{{ dateTime.format(selected.submittedAt) }}</time>
            </div>
          </div>
          <span class="status-badge" :data-status="statusOf(selected)">{{ statusLabels[statusOf(selected)] }}</span>
        </div>

        <div class="photo-grid">
          <figure>
            <figcaption>Submitted photo</figcaption>
            <PhotoBox :url="'url' in selected.photo ? selected.photo.url : null" :label="selected.photo.alt" />
          </figure>
          <figure>
            <figcaption>Baseline photo</figcaption>
            <PhotoBox :url="submissionBaselineImage(selected.id)" label="Baseline photo" text="Baseline photo unavailable" />
          </figure>
        </div>

        <section class="criteria-card" aria-label="Completion criteria">
          <span class="criteria-icon" aria-hidden="true"><span class="check-icon"></span></span>
          <div><h3>Completion criteria</h3><p>{{ chore.criteria }}</p></div>
        </section>

        <form v-if="!selected.review" class="review-form" @submit.prevent="saveReview('approved')">
          <div class="feedback-label">
            <label for="review-note">Feedback</label>
            <span id="feedback-hint">Required if rejecting</span>
          </div>
          <textarea
            id="review-note" ref="noteField" v-model="note" rows="2" maxlength="2000"
            placeholder="Add a note for the resident…"
            :aria-invalid="Boolean(noteError)" :aria-describedby="noteError ? 'feedback-error feedback-hint' : 'feedback-hint'"
            @input="noteError = ''"
          ></textarea>
          <p v-if="noteError" id="feedback-error" class="field-error" role="alert">{{ noteError }}</p>
          <div class="form-actions">
            <button class="button button-danger" type="button" @click="saveReview('rejected')"><span aria-hidden="true">×</span> Reject</button>
            <button class="button button-primary" type="submit"><span class="check-icon" aria-hidden="true"></span> Approve</button>
          </div>
        </form>

        <section v-else class="review-summary" aria-label="Review decision">
          <h3>Review decision</h3>
          <p>{{ selected.review.feedback || statusLabels[selected.review.decision] }}</p>
          <time :datetime="selected.review.reviewedAt.toISOString()">{{ dateTime.format(selected.review.reviewedAt) }}</time>
        </section>
      </article>

      <section v-else class="panel empty-state">
        <span class="criteria-icon" aria-hidden="true"><span class="check-icon"></span></span>
        <h2>{{ filter === 'pending' ? 'You’re all caught up' : 'No reviews yet' }}</h2>
        <p>{{ filter === 'pending' ? 'New resident submissions will appear here.' : 'Approved and rejected submissions will appear here.' }}</p>
        <button v-if="filter === 'pending' && reviewed.length" type="button" class="button button-secondary" @click="showQueue('reviewed')">See reviewed submissions</button>
      </section>
    </div>

  </main>
</template>

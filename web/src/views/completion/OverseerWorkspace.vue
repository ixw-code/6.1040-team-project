<script setup lang="ts">
import { submissionBaselineImage } from "../../api/completion.ts";
import PhotoBox from "../../components/completion/PhotoBox.vue";
import { pinOffset } from "../../components/resident/display.ts";
import StickyNote from "../../components/ui/StickyNote.vue";
import type { useOverseerWorkspace } from "../../composables/useOverseerWorkspace.ts";
import type { ReviewStatus } from "../../types/review.ts";
import { useNav } from "../../router/residentNavigation.ts";
import PreferencesOverview from "../preferences/PreferencesOverview.vue";
import { statusOf } from "./reviewStatus.ts";

const { workspace, canManage } = defineProps<{ workspace: ReturnType<typeof useOverseerWorkspace>; canManage: boolean }>();
const nav = useNav();
const {
  household, memberUsername, memberProblem, addMember,
  busy, saving, problem, announcement,
  pending, reviewed, filter, queue, selected, chore, choresById, selectAttempt, showQueue,
  note, noteError, noteField, saveReview,
} = workspace;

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
  <div class="review-home">
    <p v-if="canManage && problem" role="alert">{{ problem }}</p>
    <p v-if="canManage && busy" role="status">Loading…</p>
    <div v-else-if="canManage" class="review-layout">
      <aside class="panel queue-panel cw-pin-paper" :style="{ '--pin-offset': pinOffset('review-queue') }" aria-labelledby="submissions-heading">
        <div class="queue-heading">
          <h2 id="submissions-heading" class="rs-heading">Submission queue</h2>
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
              <span class="thumbnail"><PhotoBox :url="attempt.photo.url" :label="attempt.photo.alt" /></span>
              <span class="queue-item-info">
                <strong>{{ choresById[attempt.taskId].title }}</strong>
                <span>{{ attempt.submitter }}</span>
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

      <article v-if="selected && chore" class="panel detail-card cw-pin-paper" :style="{ '--pin-offset': pinOffset('review-detail') }" aria-labelledby="review-title">
        <div class="detail-heading">
          <div>
            <h2 id="review-title" class="rs-heading">{{ chore.title }}</h2>
            <div class="byline">
              <span>{{ selected.submitter }}</span>
              <time :datetime="selected.submittedAt.toISOString()">{{ dateTime.format(selected.submittedAt) }}</time>
            </div>
          </div>
          <span class="status-badge" :data-status="statusOf(selected)">{{ statusLabels[statusOf(selected)] }}</span>
        </div>

        <div class="photo-grid">
          <figure>
            <figcaption>Submitted photo</figcaption>
            <PhotoBox :url="selected.photo.url" :label="selected.photo.alt" />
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
            <StickyNote
              class="review-note reject-note"
              compact
              clickable
              color="var(--rs-redo)"
              tilt="-0.7deg"
              pin-key="review-reject"
              :disabled="saving"
              @open="saveReview('rejected')"
            ><span aria-hidden="true">×</span> Reject</StickyNote>
            <StickyNote
              class="review-note"
              compact
              clickable
              button-type="submit"
              color="var(--rs-submitted)"
              tilt="0.7deg"
              pin-key="review-approve"
              :disabled="saving"
            ><span class="check-icon" aria-hidden="true"></span> Approve</StickyNote>
          </div>
        </form>

        <section v-else class="review-summary" aria-label="Review decision">
          <h3>Review decision</h3>
          <p>{{ selected.review.feedback || statusLabels[selected.review.decision] }}</p>
          <time :datetime="selected.review.reviewedAt.toISOString()">{{ dateTime.format(selected.review.reviewedAt) }}</time>
        </section>
      </article>

      <section v-else class="panel empty-state cw-pin-paper" :style="{ '--pin-offset': pinOffset('review-detail') }">
        <span class="criteria-icon" aria-hidden="true"><span class="check-icon"></span></span>
        <h2 class="rs-heading">{{ filter === 'pending' ? 'You’re all caught up' : 'No reviews yet' }}</h2>
        <p>{{ filter === 'pending' ? 'New resident submissions will appear here.' : 'Approved and rejected submissions will appear here.' }}</p>
        <button v-if="filter === 'pending' && reviewed.length" type="button" class="button button-secondary" @click="showQueue('reviewed')">See reviewed submissions</button>
      </section>
    </div>

    <section
      class="panel member-panel cw-pin-paper"
      :style="{ '--pin-offset': pinOffset('add-member') }"
      aria-label="Household members"
    >
      <div class="member-actions">
        <form v-if="canManage" @submit.prevent="addMember">
          <label>Add member by username <input v-model.trim="memberUsername" class="paper-input" autocomplete="off" autocapitalize="none" spellcheck="false" required /></label>
          <StickyNote
            class="member-action"
            compact
            clickable
            button-type="submit"
            color="var(--rs-todo)"
            tilt="0.85deg"
            pin-key="home-submit-member"
            :disabled="busy || saving"
          >Add member</StickyNote>
        </form>
        <StickyNote
          class="member-action"
          compact
          clickable
          color="#f6c79a"
          tilt="0.85deg"
          pin-key="home-view-members"
          @open="nav.go({ name: 'members' })"
        >View Members</StickyNote>
      </div>
      <p v-if="canManage && memberProblem" class="field-error" role="alert">{{ memberProblem }}</p>
      <p v-if="canManage" role="status">{{ announcement }}</p>
    </section>
    <PreferencesOverview
      v-if="canManage"
      :key="household"
      :household="household"
      class="cw-pin-paper"
      :style="{ '--pin-offset': pinOffset('review-preferences') }"
    />
  </div>
</template>

<style scoped>
.review-home { --paper-angle: 0deg; color: var(--ink); }
.form-actions .review-note { flex-direction: row; gap: .4rem; }
.form-actions .reject-note { color: var(--red); }
.member-panel {
  --paper-angle: -0.65deg;
  margin-top: 1rem;
  padding: 1rem 1.25rem;
  transform-origin: calc(50% + var(--pin-offset)) top;
}
.member-actions,
.member-panel form {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: .5rem;
}

.member-actions {
  gap: .75rem;
}

.member-panel label { display: grid; gap: .2rem; max-width: 100%; font-weight: 650; }
.member-panel input { width: min(100%, 20rem); }
.member-action {
  min-height: 2.75rem;
  padding-block: .7rem .45rem;
}
.member-panel p:not(:empty) { margin-top: .4rem; }
</style>

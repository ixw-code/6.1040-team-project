# Shift Happens: Project Report

Shift Happens is a chore management webapp for household communities.

## Pinpointing the problem

Households often end up with one person, who we will call “the overseer,” taking on most of the administrative work. When no one wants to take on those responsibilities, chores may not get done at all.

One of our team members oversees their living community’s kitchen. In their community, residents submit photo proof of chores, which both keeps people accountable and ensures they get credit. Early on, they identified that this process is tedious. We considered automating this review with an AI agent, instead of manual checking. However, while brainstorming, we realized that this tediousness is not from actually reviewing the photo, but rather the rest of the pipeline: going through each form submission, opening the photo, updating records, and sometimes messaging the resident with feedback. If the overseer could flip through the photos efficiently, approving as they go, that would more significantly reduce the overseer’s job.

### Extending the problem

We felt from the start that photo verification on its own was very specific, and underscoped. Our first pitch in class acknowledged that, but compensating by bundling features, rather than really considering the relationship between the features. When shifting to focus on the pipeline experience, we saw that the components we needed naturally connected to other useful features, both from a user perspective and from an implementation perspective. Thus, Shift Happens took on two more bad situations: 

**Unfair chore distribution.** Shift Happens can automatically distribute the household’s chores based on residents’ availability, residents’ preferences, and fair distribution. The overseer doesn’t have to touch the resultant chore schedule, but can manually adjust it.
**Confusion about shift changes.** Residents can swap shifts through Shift Happens, so Shift Happens always shows the accurate responsibilities, rather than a static schedule with occasional unrecorded changes. The overseer does not need to manually account for swaps.

Though the overseer’s experience is most improved, we don’t want that to come at the cost of the other residents’ experiences. The resident interface has all the same tasks as before, just gathered into one webapp instead of periodic Google Forms, and adding a bit more agency should they choose to engage with it (swapping shifts and setting preferences).

# Design Choices and Changes Overtime

**We separated chores from tasks.** In our initial design, each task was entered by hand. But tasks weren't reusable, either in general or across specific time frames. So we defined a chore as a reusable job, such as "take out the trash," and a task as one instance of a chore, such as "Josh takes out the trash on Thursday." This way, the overseer can catalog a chore once and create multiple tasks from it, either ad hoc or scheduled week to week. Defining these terms also improved both our understanding.

**We merged scheduling and tracking concepts.** We had separate concepts for scheduling and tracking the completion of tasks, but as each operation worked with both concepts, we combined them into one `TaskScheduling` concept.

**We made availability its own concept.** Similar to chores and tasks, residents can set availability both ad hoc and week to week. In our initial design, availability could only be the same every week. Now, AvailabilityTracking stores weekly availability that repeats, such as every evening after class, along with one-time availability and exceptions for a specific day. This way, residents have the flexibility to change their schedules from week to week, without having to enter the same schedule every week.

**We moved preferences from categories to chores.* In our initial design, residents rated general categories such as “Kitchen” but this did not capture the nuance in preferences, which can different within and not just across categories. Now, residents rate individual chores, so someone can prefer washing dishes but avoid cleaning the stovetop (both of which are “Kitchen” chores). Our auto-assignment algorithm uses these preferences along with each chore's difficulty to balance workload.

**We separated preferences from households.** Although most things happen inside one household, we consider things that are persistent across households. We split chore preferences out of `HouseholdManaging` into their own concept, `ChorePreferring`, as they are persistent and not really relevant to managing a household.

**We designed auto-assignment around workload and preferences.** We designed the algorithm to process each available task and score the residents for each available task, based on the amount of work they already have and preference for that chore. On reflection, perhaps we should have normalized preferences so someone who “avoids” every chore has the same chance of receiving the chore as someone who “prefers” every chore.

**We made swaps a core feature.** We added trading to our initial design. In discussing our bad situation, swaps between two people that are not in a centralized system was a clear bad situation. So we added the `Trading` concept where residents can request and accept swaps, and have the schedule updated automatically. We also added safeguards, checking that both tasks are open and both people are available. This is something that may not be covered in a non-centralized system where a person does not have their calendar open and accidentally agrees to a task during a time that they are not available.


# Development Process in Alpha vs Beta

For the alpha, we siloed and enforced a split between the backend and the frontend. About 2.5 people worked on the backend and 1.5 people worked on the frontend. As a result, the backend was fully functional and the frontend was visually cohesive but they were not completely wired together. Many of the backend and frontend endpoints were different, and we needed to use mock data to bridge the gap.

For the beta, we changed our approach. Rather than horizontal slicing, we vertical sliced so each team member had one or two flows. As a result, the backend and frontend were fully connected by someone who understood what the frontend needed and backend provided. By then, we had a strong visual identity, so additional changes to and feature on the frontend were easy to design.

Our approach for the beta was better because the person designing the frontend had a better understanding of the backend and could better shape the flow. Still, having a strong, documented visual identity (through our design study and alpha) gave the frontend visual cohesion.

# User Testing and Changes

In user testing, we found that users struggled to find features because they were buried. As a result, we listed the features and added buttons and shortcuts. This way, the users could find them more quickly and from a more intuitive location. Specifically, we added buttons to directly open chore preferences (rather than navigating to the Me page) on two pages, the home page and the chore catalog. We added a shortcut to set availability from the calendar (rather than navigating to the Me page again). We also added a shortcut to enter rather than drag hours. This especially helped on mobile.

In retrospect, we should have more strongly considered the first few minutes of the user experience. Can the user immediately and intuitively find things? Additionally, this lends itself to mobile uses because the user needs a camera to submit photos, so we should have focused more on the mobile experience. We did at the beginning but as we programmed and tested on  a computer, we overlooked it.

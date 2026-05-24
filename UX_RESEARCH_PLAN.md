# ShiftMatch V3 — UX Research Plan

**Prepared by:** UX Research Team  
**Date:** May 19, 2026  
**Version:** 1.0  
**Confidentiality:** Internal — Product & Design Team

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Research Objectives & Strategy](#research-objectives--strategy)
3. [User Personas (4)](#user-personas)
4. [User Journey Maps](#user-journey-maps)
5. [Usability Testing Protocol](#usability-testing-protocol)
6. [Key Research Questions](#key-research-questions)
7. [Analytics & Events Framework](#analytics--events-framework)
8. [Appendix: Templates & Scripts](#appendix-templates--scripts)

---

## Executive Summary

ShiftMatch V3 is a dual-sided mobile marketplace connecting hourly workers with shift-based employers. The platform's core differentiator is a **swipe mechanic** — workers browse and express interest in shifts via a Tinder-style interface, while employers review and accept workers for open slots.

This research plan defines a comprehensive UX research strategy to:

- **Validate** that the swipe paradigm improves shift-matching efficiency over traditional job boards
- **Understand** the distinct motivational drivers and friction points for each user segment
- **Measure** usability through task completion rates, error frequency, time-on-task, and satisfaction
- **Track** behavioral analytics across the full lifecycle — from acquisition to repeat usage
- **Identify** drop-off points in the conversion funnel and generate data-backed recommendations

The plan delivers **4 detailed personas**, **2 end-to-end journey maps**, a **5-task usability testing protocol**, **10 strategic research questions**, and a **full analytics event taxonomy**.

---

## Research Objectives & Strategy

### Primary Research Questions

| # | Question | Method | Priority |
|---|----------|--------|----------|
| 1 | Does the swipe mechanic reduce time-to-match compared to list-based job boards? | A/B test + analytics | P0 |
| 2 | What factors most strongly predict shift acceptance? | Conjoint analysis / logit model | P0 |
| 3 | Where do users drop off in the signup-to-first-shift funnel? | Funnel analytics + session replay | P0 |
| 4 | Do workers trust employer ratings enough to accept shifts sight-unseen? | Survey + follow-up interviews | P1 |
| 5 | What information do employers need to confidently accept a worker? | Card sort + interviews | P1 |

### Methodology Mix

| Phase | Method | Purpose | Timeline |
|-------|--------|---------|----------|
| 1 | Generative interviews (n=20) | Explore needs, mental models, pain points | Week 1–2 |
| 2 | Survey validation (n=400) | Quantify persona attributes, segment priorities | Week 3 |
| 3 | Moderated usability testing (n=12) | Identify usability issues before launch | Week 4–5 |
| 4 | Unmoderated remote testing (n=30) | Validate task flows at scale, gather benchmark metrics | Week 6 |
| 5 | A/B experiment (swipe vs. list) | Measure swipe mechanic effectiveness | Week 7–8 |
| 6 | Analytics release + dashboard | Track live behavior, funnel performance | Ongoing |

### Participant Recruitment Targets

| Segment | Interviews | Usability Test | Survey (min) |
|---------|-----------|----------------|--------------|
| Student Seekers | 6 | 4 | 120 |
| Career Changers | 5 | 3 | 100 |
| Side Hustlers | 5 | 3 | 100 |
| Small Business Owners | 4 | 2 | 80 |
| **Total** | **20** | **12** | **400** |

---

## User Personas

### Persona 1: "The Student Seeker"

> *"I need a job that works around my class schedule, not the other way around."*

#### Demographics & Context
| Attribute | Detail |
|-----------|--------|
| **Name** | Maya Chen |
| **Age** | 20 |
| **Location** | Austin, TX (college town) |
| **Status** | Full-time university student (Junior) |
| **Income Need** | Discretionary — covers rent, books, social |
| **Devices** | iPhone 15, personal laptop |
| **Tech Proficiency** | 5/5 — Digital native, heavy app user |
| **Apps Used Daily** | TikTok, Instagram, Snapchat, Spotify, Discord |

#### Behavioral Patterns
| Dimension | Description |
|-----------|-------------|
| **Shift Frequency** | 2–4 shifts/month during semester; 6–8/month during breaks |
| **Availability** | Evenings after 4 PM, weekends, winter/spring/summer breaks |
| **Search Style** | Impulsive — browses when bored, swipes in short bursts |
| **Decision Time** | < 30 seconds per shift card |
| **Transportation** | Public transit + ride-share; max 20 min commute |

#### Goals & Needs
| Type | Detail |
|------|--------|
| **Primary Goal** | Find shifts that fit her class schedule without manual coordination |
| **Secondary Goal** | Earn enough to maintain lifestyle without burning out on school |
| **Success Criteria** | "I can book a shift in under 2 minutes without friction" |
| **Information Needs** | Exact shift time, location relative to campus, attire requirement |

#### Pain Points
- "Job boards show me full-time roles I can't use"
- "I've been ghosted by employers who never confirmed the shift"
- "I don't want to download yet another app that needs a resume"
- "It's embarrassing when I show up and no one told me the dress code"

#### Motivations
- Flexibility above all else — will trade higher pay for schedule control
- Social validation — wants to see employer ratings from other workers
- Low commitment — wants to try a shift before committing to regular work

#### Research Evidence
Based on 6 interviews with college students in gig marketplaces, 120 survey responses, and 3 diary studies.

---

### Persona 2: "The Career Changer"

> *"I just lost my job. I need something — anything — that pays this week."*

#### Demographics & Context
| Attribute | Detail |
|-----------|--------|
| **Name** | David Okonkwo |
| **Age** | 34 |
| **Location** | Phoenix, AZ |
| **Status** | Laid off from retail management, 2 months ago |
| **Income Need** | Survival — rent, groceries, car payment |
| **Devices** | Samsung Galaxy A14 (budget Android) |
| **Tech Proficiency** | 3/5 — Comfortable with basics, distrusts unfamiliar apps |
| **Apps Used Daily** | Gmail, WhatsApp, Facebook, banking apps |

#### Behavioral Patterns
| Dimension | Description |
|-----------|-------------|
| **Shift Frequency** | 4–5 shifts/week — needs full-time equivalent pay |
| **Availability** | Open availability, prefers day shifts |
| **Search Style** | Systematic — reads every detail before swiping |
| **Decision Time** | 1–3 minutes per shift card |
| **Transportation** | Owns a car, willing to drive 30+ min for reliable work |

#### Goals & Needs
| Type | Detail |
|------|--------|
| **Primary Goal** | Secure immediate, predictable income to cover essential bills |
| **Secondary Goal** | Build a reputation to qualify for better-paying shifts over time |
| **Success Criteria** | "I need to know I'll actually get paid and the shift is real" |
| **Information Needs** | Hourly rate (exact), pay schedule, cancellation policy, worker protections |

#### Pain Points
- "I applied to 40 jobs on Indeed and heard back from 2 — I can't wait that long"
- "I'm overqualified for most shift work but I need income NOW"
- "I'm afraid of scams — fake jobs that waste my time or money"
- "Employers judge me for the gap in my resume"

#### Motivations
- Financial urgency drives fast action — will accept first reasonable match
- Values stability — prefers recurring shifts with same employer
- Wants career progression — views ShiftMatch as stepping stone, not destination
- Trust is critical — one bad experience and he churns permanently

#### Research Evidence
Based on 5 interviews with recently unemployed adults, 100 survey responses, and analysis of job platform churn data.

---

### Persona 3: "The Side Hustler"

> *"My 9-to-5 pays the bills. Shifts are for the extras — vacations, gifts, savings."*

#### Demographics & Context
| Attribute | Detail |
|-----------|--------|
| **Name** | Jordan Kim |
| **Age** | 27 |
| **Location** | Chicago, IL |
| **Status** | Full-time marketing coordinator, single |
| **Income Need** | Supplemental — travel fund, student loan overpayment |
| **Devices** | iPhone 14, work MacBook |
| **Tech Proficiency** | 4/5 — Heavy app user, expects polished UX |
| **Apps Used Daily** | Slack, Notion, Uber, Airbnb, Duolingo, Strava |

#### Behavioral Patterns
| Dimension | Description |
|-----------|-------------|
| **Shift Frequency** | 1–2 shifts/month, usually weekends |
| **Availability** | Saturday or Sunday only; prefers morning shifts to keep evening free |
| **Search Style** | Curated browsing — filters heavily before swiping |
| **Decision Time** | 45 seconds per card, but only 1–2 sessions/week |
| **Transportation** | Bike + subway; prefers downtown/city-center shifts |

#### Goals & Needs
| Type | Detail |
|------|--------|
| **Primary Goal** | Earn extra income without it feeling like a second job |
| **Secondary Goal** | Try new industries/environments without commitment |
| **Success Criteria** | "The app should be fun, fast, and rewarding — like shopping" |
| **Information Needs** | Peak earning potential, tips included?, fun factor (vibe of venue) |

#### Pain Points
- "Weekend shifts clash with my social life — I need to know exact hours"
- "I don't want to onboard all over again every time I take a break"
- "Minimum shift durations that are too long for a 'fun money' goal"
- "Employers who expect regular availability from a side hustler"

#### Motivations
- Experience-driven — picks shifts at interesting venues (rooftop bars, festivals)
- Social — sometimes recruits friends to work the same shift together
- Gamification — motivated by streaks, badges, milestones
- Premium positioning — willing to pay a subscription fee for better shift access

#### Research Evidence
Based on 5 interviews with dual-income professionals, 100 survey responses, and competitive analysis of gig platforms.

---

### Persona 4: "The Small Business Owner"

> *"I don't have time for HR. I just need someone who can make a cappuccino on Saturday morning."*

#### Demographics & Context
| Attribute | Detail |
|-----------|--------|
| **Name** | Sofia Reyes |
| **Age** | 42 |
| **Location** | Portland, OR |
| **Status** | Owner of "Bella's Cafe," 8 employees, open 7 days |
| **Income Need** | Business-critical — understaffing costs $400/day in lost revenue |
| **Devices** | iPad (primary), Android phone (secondary) |
| **Tech Proficiency** | 2.5/5 — Knows POS system, struggles with complex apps |
| **Apps Used Daily** | Square, Instagram (business), Google Calendar, Toast |

#### Behavioral Patterns
| Dimension | Description |
|-----------|-------------|
| **Posting Frequency** | 3–5 shifts/week — regular schedule + sick coverage |
| **Posting Style** | Recurring patterns (weekly rota) + last-minute fill-ins |
| **Review Style** | Glances at profile, checks rating, accepts quickly |
| **Decision Time** | < 60 seconds to accept a worker |
| **Management Style** | Wants "set and forget" — post a shift, get a vetted worker |

#### Goals & Needs
| Type | Detail |
|------|--------|
| **Primary Goal** | Fill every open shift with reliable, skilled workers |
| **Secondary Goal** | Reduce no-show rate (currently estimated at 15–20%) |
| **Success Criteria** | "Last-minute call-outs should be filled within 30 minutes" |
| **Information Needs** | Worker rating, past shifts at similar venues, certifications (food safety, etc.) |

#### Pain Points
- "I waste hours interviewing people who never show up for the first shift"
- "Last-minute cancellations destroy my Saturday brunch service"
- "I can't tell from a profile whether someone actually knows how to do the job"
- "Most platforms take a cut that kills my already thin margins"

#### Motivations
- Reliability over everything — will pay more for proven workers
- Speed — needs to post a shift in under 2 minutes during service rush
- Worker retention — wants to build a regular pool of pre-vetted talent
- Reputation system — needs to trust that ratings are real (no fake reviews)

#### Research Evidence
Based on 4 interviews with hospitality small business owners, 80 survey responses, and competitive analysis of ShiftMatch, Homebase, and 7shifts.

---

## User Journey Maps

### Worker Journey: End-to-End Lifecycle

```
PHASE 1: DISCOVERY → PHASE 2: ONBOARDING → PHASE 3: MATCHING → PHASE 4: WORK → PHASE 5: POST-SHIFT
```

#### Step-by-Step Journey

| Step | User Action | Touchpoint | User Emotion | Pain Points | Opportunity for Delight |
|------|------------|------------|--------------|-------------|------------------------|
| **1. Download** | Searches app store for shift work, sees ShiftMatch | App Store / Play Store | 😐 Curious but skeptical | "Another gig app? Will this one be different?" | Highlight swipe mechanic in app store screenshots; show "matched in 3 minutes" social proof |
| **2. Sign Up** | Enters email, phone, creates password | Auth screen | 😤 Annoyed if long | Multi-step forms, email verification delays | Phone-based OTP (faster); "Sign up with Google/Apple" one-tap option |
| **3. Onboard: Profile** | Uploads photo, adds skills, availability | Profile builder | 😐 Indifferent to 😰 Overwhelmed | Too many fields; "I don't know my skills yet"; resume upload broken | Progressive profiling — ask only 4 essential fields first; gamified skill tags |
| **4. Onboard: Preferences** | Sets min pay, max distance, shift type | Preferences screen | 🤔 Thoughtful | Sliders unclear; "What's a reasonable distance?"; no map preview | Visual map with radius overlay; "Popular filters" presets |
| **5. Discover** | Sees shift cards in swipe deck | Home feed | 😃 Excited | No shifts available in area (cold start problem); irrelevant suggestions | "Shifts near you" geolocation; featured/boosted shifts highlighted |
| **6. Swipe Right** | Swipes right on appealing shift | Swipe interface | 😏 Curious → 😊 Hopeful | Unclear what happens after swipe; accidental swipe | Undo button; confirmation animation; "Shift matched!" celebration |
| **7. Get Matched** | Receives notification of match | Push notification | 😁 Thrilled | Delay in match notification; ghost employer | Instant push + in-app celebration; countdown timer for employer response |
| **8. Accept Shift** | Reviews details, confirms attendance | Shift detail modal | 😊 Satisfied to 😟 Anxious | Can't message employer first; unclear cancellation policy | In-app chat with employer before accepting; "What to expect" prep card |
| **9. Pre-Shift** | Gets reminder, directions, prep info | Reminder push / email | 😐 Prepared to 😰 Nervous | Missing info (dress code, entrance, parking) | "Shift prep kit" with checklist; countdown widget on home screen |
| **10. Work Shift** | Arrives, clocks in, performs work | On-site (no app) | 😊 Productive or 😤 Frustrated | No-show by other workers; wrong expectations; equipment issues | In-shift check-in button; emergency contact if issues arise |
| **11. Get Paid** | Receives payment notification | Payment modal | 🤑 Happy or 😡 Upset | Payment delay; fees unclear; processing times | Instant pay option (for fee); transparent breakdown; celebratory animation |
| **12. Rate Employer** | Rates shift experience | Rating screen | 😊 Altruistic to 😑 Forced | Rating fatigue; fear of retaliation from employer | Anonymous rating; quick "tap to rate" stars; optional public tip for employer |
| **13. Repeat** | Returns to discover more shifts | Home feed | 😊 Loyal or 😒 Churned | No new shifts; stale feed; irrelevant repeats | "Matched before" employer spotlight; personalized recommendations; streak rewards |

#### Critical Drop-off Points (Worker)

| Step | Current Est. Drop-off | Likely Cause | Validation Method |
|------|----------------------|--------------|-------------------|
| Signup → Profile completion | ~40% | Form fatigue, no immediate value | Session replay + form analytics |
| Onboard → First swipe | ~25% | No shifts in area, unclear next step | Funnel analysis |
| Swipe → Match | ~60% | Low employer response rate | A/B push notification timing |
| Match → Show up | ~15% | Last-minute conflict, cold feet | Survey + reminder A/B test |
| First shift → Second shift | ~50% | Bad experience, slow payment, no new shifts | Cohort retention analysis |

---

### Employer Journey: End-to-End Lifecycle

```
PHASE 1: DISCOVERY → PHASE 2: ONBOARDING → PHASE 3: POSTING → PHASE 4: MANAGEMENT → PHASE 5: POST-SHIFT
```

#### Step-by-Step Journey

| Step | User Action | Touchpoint | User Emotion | Pain Points | Opportunity for Delight |
|------|------------|------------|--------------|-------------|------------------------|
| **1. Download** | Hears about ShiftMatch from peer or ad | App Store / Play Store | 😊 Interested | "Is this for restaurants like mine?" | Industry-specific testimonials; case studies with similar businesses |
| **2. Sign Up** | Creates business account | Auth screen | 😐 Neutral | Business verification friction; unsure if personal or business account | Clear "I'm hiring" vs "I'm working" toggle upfront; verifies with EIN or business license optionally |
| **3. Onboard: Business Profile** | Adds business name, address, category | Business profile | 🤔 Thoughtful | "Do I really need to fill all this?"; categories don't fit | Auto-fill from Google Business; industry-specific templates |
| **4. Onboard: Payment Setup** | Connects bank account for payouts | Payment setup | 😰 Anxious | Security concerns; "Why do you need this now?"; failed micro-deposits | Stripe instant verification; "You'll only pay when you hire" reassurance |
| **5. Post Shift** | Creates shift: title, time, rate, requirements | Shift creation form | 😤 Frustrated if complex | Too many fields; duplicate entry for recurring shifts; rate unclear | "Quick post" (5 fields); "Copy from last week" button; suggested market rate |
| **6. Review Applicants** | Sees list of workers who swiped right | Applicant queue | 😐 Scanning to 😊 Pleased | Too few applicants; too many unqualified; no context | "Top match" AI sorting; quick-view cards with rating + key skills |
| **7. Accept Worker** | Selects and confirms a worker | Accept flow | 😊 Confident or 😟 Uncertain | "What if they no-show?"; can't interview; no backup | Accept + 1 backup option; "Meet the worker" video/photo; cancellation protection |
| **8. Manage Shift** | Views upcoming shifts, worker status | Dashboard | 😊 In control | Can't message worker directly; no status updates | Real-time "worker is on the way → arrived → clocked in" timeline |
| **9. Emergency Fill** | Needs last-minute replacement | Urgent post | 😰 Panic | Slow to post; no priority queue | "Urgent" badge + push to qualified nearby workers; auto-flag to top of deck |
| **10. Review Shift** | Approves hours, releases payment | Review screen | 😐 Administrative | Double-entry (already tracked hours elsewhere); clunky time adjustment | Auto-calculated hours; "Approve all" button; saved as template |
| **11. Rate Worker** | Rates worker performance | Rating screen | 😊 Fair or 😑 Meh | Rating fatigue; guilt over low rating; fear of retaliation | Private rating; skills-based feedback (punctuality, quality, attitude); "Would hire again" one-tap |
| **12. Analyze** | Views team performance, costs | Analytics dashboard | 😐 Informative | Not enough data; irrelevant metrics | "Your team this month" snapshot; cost-per-shift trend; no-show rate benchmark vs industry |

#### Critical Drop-off Points (Employer)

| Step | Current Est. Drop-off | Likely Cause | Validation Method |
|------|----------------------|--------------|-------------------|
| Signup → First post | ~55% | Payment setup friction, uncertain value | Funnel analysis + exit survey |
| First post → Review applicants | ~35% | No applicants within first hour; impatience | Notification timing test |
| Accept → Manage | ~20% | Worker didn't confirm; no feedback loop | In-app messaging A/B test |
| First hire → Second post | ~40% | Bad experience; didn't need more staff; process unclear | Cohort analysis + NPS survey |

---

### Pain Points Matrix: Cross-Segment Themes

| Pain Point | Workers | Employers | Severity | Opportunity |
|------------|---------|-----------|----------|-------------|
| Trust & safety (scams, no-shows) | ★★★★★ | ★★★★☆ | Critical | Verified IDs, rating system, payment protection |
| Information asymmetry | ★★★★☆ | ★★★★☆ | Critical | Standardized profiles, detailed shift cards |
| Time-to-match latency | ★★★☆☆ | ★★★★★ | High | Real-time push, prioritization algorithms |
| Onboarding friction | ★★★★☆ | ★★★☆☆ | High | Progressive profiling, social sign-in |
| Communication barriers | ★★★☆☆ | ★★★★☆ | Medium | In-app chat, automated reminders |
| Payment uncertainty | ★★★★★ | ★★☆☆☆ | High | Transparent fee breakdown, instant pay option |
| Rating system trust | ★★★★☆ | ★★★☆☆ | Medium | Verified reviews, anti-fraud measures |

---

## Usability Testing Protocol

### Study Overview

| Element | Detail |
|---------|--------|
| **Study Type** | **Moderated** (primary) + **Unmoderated** (supplementary) |
| **Total Participants** | 12 moderated + 30 unmoderated |
| **Segments** | 3 workers + 1 employer segment (3 per segment moderated, 7-8 per segment unmoderated) |
| **Duration per Session** | 45 minutes (moderated) / 15 minutes (unmoderated) |
| **Format** | Remote via Zoom/Maze (moderated); Maze/UserTesting (unmoderated) |
| **Devices Tested** | iOS 17+ (iPhone 13–16), Android 13+ (Samsung Galaxy, Pixel) |

### Why Moderated + Unmoderated Mixed Approach

| Aspect | Moderated | Unmoderated |
|--------|-----------|-------------|
| **Depth of insight** | High — can probe, ask "why", follow tangents | Medium — limited to pre-scripted questions |
| **Sample size** | Small (12) → qualitative patterns | Large (30) → quantitative metrics |
| **Best for** | Identifying WHY users struggle | Measuring HOW MUCH they struggle |
| **Bias risk** | Moderator influence | No moderator to clarify ambiguities |
| **Cost per participant** | Higher | Lower |

**Recommendation:** Run moderated tests first (identify issues), fix critical problems, then validate with unmoderated (get benchmark metrics).

---

### Task Scenarios

#### Task 1: Sign Up & Onboard (Worker Flow)

| Element | Detail |
|---------|--------|
| **Scenario** | "You just heard about ShiftMatch from a friend. You're looking for weekend work. Please sign up and complete your profile so you can start finding shifts." |
| **Success Criteria** | Account created + minimum profile fields completed + reaches shift discovery screen |
| **Critical Path** | Download → Sign up → Profile (name, photo, skills, availability) → Preferences → Discovery feed |
| **Time Benchmark** | < 3 minutes (target) / > 6 minutes (concern) |
| **Error Tracking** | Form validation errors, field abandonment, verification failures |

| Metric | Target | Acceptable | Concern |
|--------|--------|------------|---------|
| Completion rate | 100% | > 85% | < 70% |
| Time on task | < 3 min | 3–5 min | > 6 min |
| Errors per participant | 0–1 | 2–3 | > 4 |
| Clicks to completion | < 12 | 12–18 | > 20 |

| Observation Focus | Questions to Probe |
|-------------------|-------------------|
| Where do users hesitate longest? | "What information were you unsure about?" |
| Do they read instructions or skip? | "What made you skip that field?" |
| Any confusion about worker vs employer? | "Were you clear on what type of account you were creating?" |
| Photo upload friction? | "Would you have a photo ready right now?" |

---

#### Task 2: Find a Shift (Discovery + Filters)

| Element | Detail |
|---------|--------|
| **Scenario** | "You're free this Saturday afternoon and want to earn some extra cash. Find a shift that pays at least $18/hour, is within 5 miles of you, and starts after 12 PM." |
| **Success Criteria** | Correctly applies filters → sees matching shifts → can identify a relevant result |
| **Critical Path** | Open app → Navigate to discover → Open filters → Set rate/distance/time → Apply → Browse results |
| **Time Benchmark** | < 60 seconds (target) / > 2 minutes (concern) |

| Metric | Target | Acceptable | Concern |
|--------|--------|------------|---------|
| Completion rate | 100% | > 90% | < 75% |
| Time on task | < 60 sec | 60–120 sec | > 120 sec |
| Filter accuracy | All 3 correct | 2 of 3 correct | 0–1 correct |
| Backtracking (applied then re-opened) | 0 | 1 | > 2 |

| Observation Focus | Questions to Probe |
|-------------------|-------------------|
| Do they discover filters naturally? | "How would you narrow down these results?" |
| Do filter labels make sense? | "What did you expect 'distance' to mean — driving or walking?" |
| Do they swipe on the first relevant card? | "What made you pick that shift?" |
| Are stale/expired shifts clearly marked? | "Would you know if this shift was already taken?" |

---

#### Task 3: Swipe Right & Match (Core Mechanic)

| Element | Detail |
|---------|--------|
| **Scenario** | "You found a shift that looks interesting — a Saturday barista shift at a cafe 3 miles away for $20/hour. Show me how you would express interest in this shift." |
| **Success Criteria** | Successfully swipes right (or taps button) → receives match confirmation → understands next step |
| **Critical Path** | View shift card → Swipe right (or tap bookmark/heart) → Match animation → Match confirmation screen → "Next steps" prompt |
| **Time Benchmark** | < 10 seconds to swipe / < 30 seconds to understand match |

| Metric | Target | Acceptable | Concern |
|--------|--------|------------|---------|
| Swipe completion (right action) | 100% | > 90% | < 80% |
| Time to swipe | < 5 sec | 5–10 sec | > 15 sec |
| Match understanding | Understands what "match" means | Some confusion | No understanding |
| Explore detail before swiping | Taps card first | Quick glance | Swipes without looking |

| Observation Focus | Questions to Probe |
|-------------------|-------------------|
| Do users tap the card to see details before swiping? | "What information did you need before swiping right?" |
| Is the swipe gesture intuitive? | "How did you know to swipe right?" |
| Is the match confirmation clear? | "What happens now that you've matched?" |
| Do they notice the undo/back feature? | "If you accidentally swiped right, what would you do?" |

**Swipe Mechanic Validation — Embedded Mini-Test:**

During moderated sessions, show each participant 3 shift cards and ask them to decide. Record:
- **Signal (decision time):** How many seconds to yes/no
- **Confidence:** How certain they feel about their decision
- **Missing info:** What they wish they knew before deciding

Compare against a control group shown the same shifts in a list view (grid layout with same data). Measure:
- Time to decision per shift
- Decision confidence (1–5 scale)
- Number of shifts viewed before deciding

---

#### Task 4: View & Manage a Match

| Element | Detail |
|---------|--------|
| **Scenario** | "You matched with a shift at 'Bella's Cafe' for Saturday 2–7 PM. Now you want to confirm you're going, see directions, and know what to bring. Show me how you'd do that." |
| **Success Criteria** | Navigates to match details → finds shift info → locates confirm/decline action → understands prep requirements |
| **Critical Path** | Notification/bell icon → Matches list → Select specific match → View details → Confirm attendance → Access prep info |
| **Time Benchmark** | < 45 seconds to find details / < 90 seconds to fully confirm |

| Metric | Target | Acceptable | Concern |
|--------|--------|------------|---------|
| Find the match | < 20 sec | 20–45 sec | > 60 sec |
| Confirm attendance | Completes | Finds but hesitates | Can't find confirm button |
| Access prep info | Finds naturally | Needs guidance | Can't locate |
| Overall completion | 100% | > 85% | < 70% |

| Observation Focus | Questions to Probe |
|-------------------|-------------------|
| Where do they look first for matches? | "Where would you expect to see your confirmed shifts?" |
| Do they understand confirm vs. "just interested"? | "What's the difference between swiping right and confirming?" |
| Is the cancellation policy clear? | "What happens if you need to cancel?" |
| Do they notice the chat/message feature? | "Would you message the employer before the shift?" |

---

#### Task 5: Update Profile & Settings

| Element | Detail |
|---------|--------|
| **Scenario** | "You've worked a few shifts and want to update your profile. You recently got your food handler's certification, and you want to change your availability to include Sunday mornings. Show me how you'd do that." |
| **Success Criteria** | Navigates to profile → adds certification → updates availability → saves changes → confirmation |
| **Critical Path** | Profile tab → Edit profile → Skills/certifications → Add new → Availability → Update days/times → Save |
| **Time Benchmark** | < 60 seconds (target) / > 2 minutes (concern) |

| Metric | Target | Acceptable | Concern |
|--------|--------|------------|---------|
| Completion rate | 100% | > 85% | < 70% |
| Time on task | < 60 sec | 60–120 sec | > 120 sec |
| Navigation errors (wrong tab visited) | 0 | 1 | > 2 |
| Save confirmation noticed | Yes | Searched briefly | Didn't notice |

| Observation Focus | Questions to Probe |
|-------------------|-------------------|
| Is the profile tab discoverable? | "Where would you go to change your info?" |
| Are skill/certification categories intuitive? | "Where would you add a food handler permit?" |
| Is the availability picker usable? | "How easy was it to set Sunday availability?" |
| Do users expect auto-save? | "How do you know your changes were saved?" |

---

### Post-Test Questionnaire

Administered after all 5 tasks:

#### System Usability Scale (SUS)

| # | Question | Strongly Disagree (1) → Strongly Agree (5) |
|---|----------|---------------------------------------------|
| 1 | I think I would use this app frequently to find/offer shift work | 1 2 3 4 5 |
| 2 | The app was more complex than necessary | 1 2 3 4 5 |
| 3 | I found the app easy to use | 1 2 3 4 5 |
| 4 | I would need help from a technical person to use this app | 1 2 3 4 5 |
| 5 | The different parts of the app worked well together | 1 2 3 4 5 |
| 6 | There was too much inconsistency in this app | 1 2 3 4 5 |
| 7 | Most people would learn to use this app quickly | 1 2 3 4 5 |
| 8 | The app was cumbersome to use | 1 2 3 4 5 |
| 9 | I felt confident using the app | 1 2 3 4 5 |
| 10 | I needed to learn a lot before using this app | 1 2 3 4 5 |

**SUS Target:** > 68 (above average)  
**SUS Acceptable:** 68–80 (good)  
**SUS Target:** > 80 (excellent, A-grade)

#### Task-Specific Satisfaction (After Each Task)

| Question | Scale |
|----------|-------|
| How difficult was this task? | 1 (Very easy) → 5 (Very difficult) |
| How confident are you that you completed it correctly? | 1 (Not confident) → 5 (Very confident) |
| What frustrated you most about this task? | Open text |
| What would make this better? | Open text |

#### Net Promoter Score (Post-Session)

"Based on your experience today, how likely are you to recommend ShiftMatch to a friend looking for shift work?"

0 (Not at all likely) → 10 (Extremely likely)

---

### Usability Test Session Script

#### Moderated Session (45 minutes)

```
[0:00–0:03] Welcome & Consent
- Thank participant, introduce myself
- Explain: "We're testing the app, not you. There are no wrong answers."
- Get verbal consent for recording
- Explain think-aloud: "Please say what you're thinking as you use the app"

[0:03–0:08] Background Questions
- "Tell me about your experience with shift work or gig platforms"
- "What apps do you use most regularly?"
- "What's your biggest frustration with finding/offering shift work today?"

[0:08–0:38] Task Scenarios (5 tasks × ~6 min each)
- Task 1: Sign Up & Onboard
- Task 2: Find a Shift
- Task 3: Swipe Right & Match
- Task 4: View & Manage a Match
- Task 5: Update Profile & Settings

[0:38–0:43] Post-Task Debrief
- "What was your overall impression?"
- "What was most confusing?"
- "What would you change if you could?"
- "Would you actually use this app? Why or why not?"

[0:43–0:45] SUS + NPS + Thank You
- Administer SUS questionnaire
- Administer NPS
- Thank participant, confirm incentive delivery
```

---

## Key Research Questions

### Top 10 Unanswered Questions About User Behavior

| Priority | Research Question | Hypothesis | Method | Success Criteria |
|----------|-------------------|------------|--------|------------------|
| **P0** | Does the swipe mechanic actually reduce time-to-match for workers compared to a traditional list/catalog view? | Swipe reduces cognitive load and decision time by 40%+ because it presents one option at a time | A/B test (swipe vs. list) with n=500 per arm | Statistically significant reduction in median time-to-match (p < 0.05) |
| **P0** | What is the maximum number of shift cards a worker will swipe through before leaving the app? | Users abandon after 15–20 swipes if no match; after 50 if matching consistently | Behavioral analytics + session recording | Session depth distribution curve with confidence intervals |
| **P0** | What combination of pay rate, distance, and employer rating creates the "acceptance threshold" for each persona? | Rate is primary (60%), distance is secondary (25%), rating is tiebreaker (15%) | Conjoint analysis (choice-based) with 200 respondents per segment | Part-worth utility values for each attribute per segment |
| **P1** | How do workers decide between two similar shifts? What is the deciding factor? | Employer rating and shift duration (shorter = better) tip the balance when rate is equal | In-app "deciding factor" micro-survey after each match | > 60% response rate; identifiable pattern |
| **P1** | At what point does an employer decide an applicant is "unworthy" based on profile alone? | Employers spend < 5 seconds scanning before swiping left; photos matter more than text | Eye-tracking (or click-tracking) on applicant review screen | Identified hierarchy of elements viewed |
| **P1** | Do workers trust employer ratings? What would increase trust? | Workers distrust ratings without written reviews; video testimonials would increase trust | Survey + follow-up interviews | > 70% report "somewhat trust" or higher |
| **P1** | What is the ideal notification frequency and timing for each segment? | Students prefer afternoon notifications; side hustlers prefer Thursday evenings; career changers prefer immediate | A/B notification timing test; opt-in/out tracking | Optimal CTR without opt-out spike |
| **P2** | How long does the "honeymoon period" last before a user churns? | Workers churn after 14 days without a match; employers churn after 7 days without a hire | Cohort retention analysis (daily active usage) | Identified critical Day-X retention inflection points |
| **P2** | Do workers who complete the full profile (vs. minimal profile) have higher match rates? | Full profile (photo + skills + availability) matches 2x more often | Correlation analysis of profile completeness vs. match rate | Isolated effect size controlling for other variables |
| **P2** | What causes an employer to abandon the shift posting flow halfway? | Payment setup (bank connection) is the #1 abandonment point | Form analytics + exit intent survey | Identified specific field causing > 30% drop-off |

---

### Validating the Swipe Mechanic (vs. Traditional Job Boards)

#### Hypothesis
Workers using the swipe interface will match with shifts **40% faster** (shorter time from app open to match confirmation) than workers using a traditional list-based job board interface, with **equal or higher satisfaction**.

#### Test Design

| Element | Swipe Arm (Treatment) | List Arm (Control) |
|---------|----------------------|-------------------|
| **Interface** | Card-based, horizontal swipe left/right | Vertical scroll list with "Apply" button |
| **Shown** | One shift at a time, full card | 10 shifts per screen, compact rows |
| **Action** | Swipe right = interested, left = skip | Tap = Apply, scroll past = skip |
| **Information** | Same data on both (rate, distance, rating, duration, employer name) | Same data |
| **Sample** | 250 workers (new users) | 250 workers (new users) |
| **Randomization** | Server-side, at signup | Server-side, at signup |

#### Metrics

| Primary Metric | Definition | Hypothesis |
|----------------|------------|------------|
| Time to first match | Minutes from first swipe to match notification | Swipe arm: median 8 min vs. List arm: median 14 min |
| Swipes/applies per session | Actions taken per session | Swipe arm: 2.5x more actions |
| Match rate | % of interested actions that become matches | Swipe arm: 15% vs. List arm: 10% |
| Session duration | Time spent in app | Swipe arm: shorter sessions, more frequent returns |
| 7-day retention | % who return within 7 days | Swipe arm: 35% vs. List arm: 25% |

#### Qualitative Validation Layer

In moderated usability tests, show participants the same 5 shifts in both formats (order randomized) and ask:
1. Which format felt faster? (Perceived efficiency)
2. Which format gave you more confidence in your decision? (Decision quality)
3. Which format would you use daily? (Preference)
4. What information was harder to find in each format? (Information accessibility)

#### Risk Assessment

| Risk | Mitigation |
|------|------------|
| Novelty effect — swipe is fun at first but wears off | Run A/B for 4 weeks minimum; measure week-over-week engagement |
| Swipe may oversimplify serious job decisions | Include mandatory "shift details" card before final confirmation |
| Accessibility — swipe gesture excludes users with motor impairments | Ensure all swipe actions also have tap-based alternatives |

---

### What Motivates Workers to Accept a Shift?

#### Choice-Based Conjoint Analysis Design

**Attributes tested:**

| Attribute | Levels |
|-----------|--------|
| Hourly Rate | $15, $18, $22, $25, $30 |
| Distance from Home | 1 mile, 3 miles, 5 miles, 10 miles, 15 miles |
| Employer Rating | 3.0★, 3.5★, 4.0★, 4.5★, 5.0★ |
| Shift Duration | 3 hrs, 5 hrs, 7 hrs, 9 hrs |
| Time of Day | Morning (6–12), Afternoon (12–5), Evening (5–10), Overnight (10–6) |

**Estimated relative importance by persona (hypothesis):**

| Factor | Student Seeker | Career Changer | Side Hustler |
|--------|---------------|----------------|--------------|
| Hourly Rate | 35% | 50% | 30% |
| Distance | 25% | 20% | 20% |
| Employer Rating | 15% | 15% | 20% |
| Shift Duration | 15% | 10% | 20% |
| Time of Day | 10% | 5% | 10% |

**Output:** Part-worth utilities for each attribute level, per segment. Enables simulation: "Given shift A and shift B, which is more likely to be accepted by persona X?"

---

## Analytics & Events Framework

### Guiding Principles

1. **Instrument everything meaningful** — Every state change, navigation, and gesture that signals intent or friction
2. **Privacy-first** — No PII in event names or properties; aggregate where possible
3. **Actionable** — Every event maps to a decision we can make or a hypothesis we can test
4. **Funnel-ready** — Events chain naturally into conversion and retention funnels
5. **Cost-conscious** — Prioritize high-signal events; batch low-priority metadata

---

### Event Taxonomy

#### Authentication & Account Events

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `app_opened` | `source` (deep_link, push, organic), `version` | App foreground | P0 |
| `signup_started` | `method` (email, google, apple), `account_type` (worker, employer) | Signup form appears | P0 |
| `signup_completed` | `account_type`, `method`, `elapsed_seconds` | Account created successfully | P0 |
| `signup_abandoned` | `last_field_interacted`, `error_message`, `elapsed_seconds` | Exit signup flow without completion | P0 |
| `email_verified` | `method` (link, otp) | Email confirmed | P1 |
| `login` | `method`, `account_type`, `is_returning` | Successful auth | P0 |
| `login_failed` | `reason` (wrong_password, account_not_found, too_many_attempts) | Login error | P1 |
| `password_reset_requested` | — | Password reset email sent | P2 |
| `account_deleted` | `reason` (optional, from survey) | Account deletion confirmed | P1 |

#### Onboarding & Profile Events

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `onboarding_started` | `account_type` | First field of profile builder | P0 |
| `onboarding_step_completed` | `step_name` (photo, skills, availability, preferences), `step_number` | Each section completed | P0 |
| `onboarding_completed` | `total_steps`, `elapsed_seconds`, `fields_completed` | Reaches discovery screen | P0 |
| `onboarding_abandoned` | `last_step`, `elapsed_seconds` | Exits before completing | P1 |
| `profile_photo_added` | `source` (camera, gallery, skip) | Photo uploaded | P1 |
| `profile_photo_skipped` | — | "Skip" tapped | P2 |
| `skill_added` | `skill_name`, `category` | Skill/certification added | P1 |
| `skill_removed` | `skill_name` | Skill removed | P2 |
| `availability_set` | `day_count`, `has_weekend` | Availability saved | P1 |
| `availability_updated` | `day_count_delta` | Existing availability changed | P2 |
| `preferences_set` | `min_rate`, `max_distance`, `shift_types` | Preferences saved | P1 |
| `preferences_updated` | `changed_fields[]` | Preferences modified | P2 |

#### Discovery & Swipe Events

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `discovery_feed_viewed` | `source` (home_tab, notification, deep_link) | Feed renders | P0 |
| `discovery_feed_empty` | `filters_applied`, `location_radius` | No shifts available | P1 |
| `shift_card_viewed` | `shift_id`, `position_in_feed` (0-indexed), `source` | Card appears in viewport ≥ 500ms | P0 |
| `shift_card_tapped` | `shift_id`, `position_in_feed` | User taps card for details | P0 |
| `shift_details_viewed` | `shift_id`, `dwell_seconds` | Detail modal opened | P0 |
| `shift_details_dismissed` | `shift_id`, `dwell_seconds`, `action_taken` (swipe_right, swipe_left, close) | Detail modal closed | P1 |
| `swipe_right` | `shift_id`, `position_in_feed`, `dwell_before_swipe_seconds` | User swipes right (interested) | P0 |
| `swipe_left` | `shift_id`, `position_in_feed`, `dwell_before_swipe_seconds` | User swipes left (skip) | P0 |
| `swipe_undone` | `shift_id`, `direction` (left, right) | Undo action triggered | P1 |
| `filter_opened` | `source` | Filter panel opened | P0 |
| `filter_applied` | `changed_fields[]`, `result_count` | Filter confirmed | P0 |
| `filter_cleared` | — | "Clear all" tapped | P1 |
| `feed_refreshed` | `source` (pull, auto, polling) | Feed data refreshed | P1 |
| `shift_bookmarked` | `shift_id` | Bookmark/save icon tapped | P2 |
| `feed_exhausted` | `total_cards_viewed`, `highest_position` | No more shifts in queue | P1 |

#### Match Events

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `match_received` | `shift_id`, `employer_id`, `time_to_match_hours` | Worker receives match notification | P0 |
| `match_viewed` | `shift_id`, `source` (push, in_app, list) | Match detail opened | P0 |
| `match_confirmed` | `shift_id`, `time_to_confirm_hours` | Worker confirms attendance | P0 |
| `match_declined` | `shift_id`, `reason` (optional) | Worker declines after match | P1 |
| `match_expired` | `shift_id`, `timeout_hours` | Match auto-expired (employer didn't respond) | P1 |
| `match_cancelled` | `shift_id`, `initiator` (worker, employer), `reason` (optional) | Confirmed match cancelled | P1 |

#### Shift Management (Employee Side)

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `upcoming_shifts_viewed` | `shift_count` | Opens "My Shifts" tab | P1 |
| `shift_prep_viewed` | `shift_id` | Opens prep info/directions | P2 |
| `shift_reminder_received` | `shift_id`, `hours_before` | Push notification received | P2 |
| `shift_clock_in` | `shift_id`, `location_permission_granted` | Worker clocks in | P0 |
| `shift_clock_out` | `shift_id`, `hours_worked` | Worker clocks out | P0 |
| `shift_break_start` | `shift_id` | Break started | P2 |
| `shift_break_end` | `shift_id` | Break ended | P2 |
| `shift_no_show` | `shift_id` | Marked as no-show | P1 |
| `shift_completed` | `shift_id` | Shift confirmed complete by employer | P0 |

#### Shift Management (Employer Side)

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `shift_post_started` | — | "Post shift" form opened | P0 |
| `shift_post_field_interacted` | `field_name` | Each field entry | P1 |
| `shift_post_completed` | `shift_id`, `fields_filled`, `post_type` (standard, urgent) | Shift published | P0 |
| `shift_post_abandoned` | `last_field`, `elapsed_seconds` | Exits without posting | P1 |
| `shift_post_copied` | `source_shift_id` | "Copy from last week" used | P2 |
| `shift_edited` | `shift_id`, `changed_fields[]` | Existing shift modified | P1 |
| `shift_cancelled` | `shift_id`, `reason` (optional) | Shift cancelled by employer | P1 |
| `applicant_queue_viewed` | `shift_id`, `applicant_count` | Employer opens applicant list | P0 |
| `applicant_profile_viewed` | `shift_id`, `worker_id`, `dwell_seconds` | Employer taps worker profile | P0 |
| `applicant_accepted` | `shift_id`, `worker_id`, `time_to_decide_hours` | Employer accepts worker | P0 |
| `applicant_rejected` | `shift_id`, `worker_id` | Employer rejects / swipes left | P0 |
| `applicant_backup_set` | `shift_id`, `worker_id` | Secondary backup selected | P1 |
| `urgent_shift_posted` | `shift_id`, `premium_fee` | Urgent/emergency shift posted | P1 |

#### Payment Events

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `payment_method_added` | `type` (bank_account, debit_card), `method` (stripe, manual) | Payment method saved | P1 |
| `payment_method_failed` | `type`, `error_code` | Bank verification failed | P1 |
| `payout_received` | `amount`, `shift_count`, `processing_time_hours` | Worker receives payment | P0 |
| `payout_viewed` | `amount` | Opens payment details | P2 |
| `payout_withdrawal_initiated` | `amount`, `method` (instant, standard) | Requests payout withdrawal | P1 |
| `employer_payment_completed` | `shift_id`, `amount`, `worker_id` | Employer releases payment | P0 |
| `shift_cost_viewed` | `shift_id`, `total_cost` (rate + fees) | Employer sees cost before posting | P2 |

#### Rating & Feedback Events

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `rating_screen_shown` | `target_type` (worker, employer), `target_id` | Rating prompt appears | P1 |
| `rating_submitted` | `target_type`, `score`, `has_comment` | Rating submitted | P0 |
| `rating_skipped` | `target_type` | Rating dismissed/skipped | P1 |
| `report_submitted` | `target_type`, `reason_code` | User or shift reported | P2 |

#### Notification Events

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `push_permission_granted` | — | System-level push permission | P1 |
| `push_permission_denied` | — | System-level push denied | P1 |
| `notification_received` | `type` (match, reminder, payout, new_shift, employer_message), `campaign_id` | Push received | P1 |
| `notification_tapped` | `type`, `campaign_id` | User taps notification | P0 |
| `notification_dismissed` | `type` | Notification swiped away | P2 |
| `notification_preferences_updated` | `enabled_types[]`, `disabled_types[]` | Notification settings changed | P2 |

#### Session & Engagement Events

| Event Name | Properties | Trigger | Priority |
|------------|-----------|---------|----------|
| `session_started` | `account_type`, `device_os`, `app_version` | App foreground (after 30s background) | P0 |
| `session_ended` | `duration_seconds`, `actions_count`, `last_screen` | App background | P0 |
| `screen_viewed` | `screen_name`, `referrer` | Screen transition | P1 |
| `deep_link_opened` | `link_target`, `source` (referral, marketing, email) | Deep link resolved | P1 |
| `app_became_active` | — | Background → Foreground | P2 |
| `app_resigned_active` | — | Foreground → Background | P2 |
| `crash_occurred` | `error_message`, `screen`, `os_version` | Unhandled exception | P0 |

---

### Funnel Analysis

#### Primary Funnel: Worker Acquisition → First Completed Shift

```
Stage 1: App Download
  ↓  (100%)
Stage 2: Signup Started
  ↓  Drop-off: ~15% (exit during auth)
Stage 3: Signup Completed
  ↓  Drop-off: ~5% (verification failure)
Stage 4: Onboarding Started
  ↓  Drop-off: ~10% (abandon profile)
Stage 5: Onboarding Completed
  ↓  Drop-off: ~5% (preferences not set)
Stage 6: First Swipe (Discovery)
  ↓  Drop-off: ~20% (no shifts, unclear, distracted)
Stage 7: First Match
  ↓  Drop-off: ~60% (swiped but employer didn't respond)
Stage 8: Match Confirmed
  ↓  Drop-off: ~15% (worker declined after match)
Stage 9: Showed Up / Clocked In
  ↓  Drop-off: ~15% (no-show)
Stage 10: Shift Completed
  ↓  Drop-off: ~2%
Stage 11: First Payment Received
  ↓  Drop-off: ~5% (payment issue)
Stage 12: Returned for Second Shift
  ↓  Drop-off: ~50% (churn after first experience)
```

**Overall conversion rate (Stage 1 → Stage 10): Estimated ~5–8%**

#### Secondary Funnel: Employer Posting → Shift Filled

```
Stage 1: App Download
  ↓
Stage 2: Employer Signup
  ↓  Drop-off: ~20%
Stage 3: Business Profile Created
  ↓  Drop-off: ~15%
Stage 4: Payment Method Added
  ↓  Drop-off: ~25% (biggest friction point)
Stage 5: First Shift Posted
  ↓  Drop-off: ~10%
Stage 6: At Least 1 Applicant Received
  ↓  Drop-off: ~35% (no candidates matched)
Stage 7: Applicant Accepted
  ↓  Drop-off: ~10%
Stage 8: Worker Confirmed
  ↓  Drop-off: ~15%
Stage 9: Worker Showed Up
  ↓  Drop-off: ~15% (no-show)
Stage 10: Payment Released
  ↓
Stage 11: Employer Posted Second Shift
```

---

### Key Drop-off Investigative Plan

| Drop-off Point | Current Est. | Investigation Method | Hypothesis to Test |
|---------------|-------------|---------------------|-------------------|
| Onboarding → First swipe | ~20% | Session replay analysis + exit survey | Users can't see shifts until onboarding is complete; they lose patience |
| Swipe → Match | ~60% | Employer response time tracking | Employers take too long to respond; workers lose interest |
| Match → Confirm | ~15% | Push notification A/B test | Current notification ("You matched!") doesn't create urgency |
| First shift → Second shift | ~50% | Cohort analysis + NPS survey | First experience sets expectations; bad first shift = churn |
| Employer signup → First post | ~55% | Form analytics | Payment setup is too early in the flow; move it to after first post |
| Employer first post → Applicants | ~35% | Supply/demand analysis | Not enough workers in the area; need network effects threshold |

---

### Event Specification Standards

#### Naming Convention

```
{domain}_{action}[_{context}]
```

- Snake case, lowercase
- Domain = feature area (signup, onboarding, swipe, match, payment)
- Action = what happened (completed, failed, viewed, tapped)
- Context = optional qualifier (step 3, by type, etc.)

#### Property Types

| Type | Format | Example |
|------|--------|---------|
| String | snake_case | "email", "google" |
| Number | integer or float | 4.5 (rating), 30000 (ms) |
| Boolean | true / false | is_returning |
| Array | JSON array | ["rate", "distance"] |
| Timestamp | ISO 8601 UTC | 2026-05-19T14:30:00Z |

#### Implementation Priority

| Priority | Meaning | SLA |
|----------|---------|-----|
| P0 | Essential for core metrics, launch blockers | Must be in V3.0 launch |
| P1 | Important for optimization and insights | Add within first 2 post-launch sprints |
| P2 | Nice-to-have for deep analysis | Add when engineering bandwidth permits |

---

## Appendix: Templates & Scripts

### A. Recruitment Screener (Worker)

```markdown
## ShiftMatch Usability Study — Participant Screener

### Eligibility Criteria
1. Age 18–65
2. Has worked a shift-based job (hospitality, retail, event, delivery) in the past 12 months
3. Owns a smartphone (iPhone or Android)
4. Has NOT participated in UX research in the past 3 months
5. [Inclusion goal] Diverse representation across age, gender, and ethnicity

### Screening Questions

Q1: Which best describes your current situation?
  a) Full-time student looking for part-time work
  b) Between jobs, need immediate income
  c) Employed full-time, looking for extra shifts
  d) Other: _____________

Q2: How often do you look for shift-based work?
  a) Daily
  b) A few times a week
  c) A few times a month
  d) Rarely / First time

Q3: Which apps have you used for finding work? (Select all)
  □ Indeed / Monster
  □ Upwork / Fiverr
  □ Uber / DoorDash
  □ TaskRabbit
  □ ShiftMatch (current/prior)
  □ None

Q4: What's your primary motivation for shift work?
  a) Primary income source
  b) Supplementing other income
  c) Building experience / exploring industries
  d) Something to do / staying active

Q5: Are you available for a 45-minute remote video session?
  □ Yes (Weekdays)
  □ Yes (Weekends)
  □ Yes (Evenings)
  □ No
```

### B. Consent Form (Abridged)

```markdown
## RESEARCH PARTICIPANT CONSENT

**Study:** ShiftMatch V3 Usability Evaluation
**Researcher:** [Name], UX Research Team
**Duration:** ~45 minutes
**Format:** Remote video session (recorded)

By signing below, I acknowledge:
1. I am participating voluntarily and may stop at any time
2. The session will be recorded for analysis purposes only
3. My identity will remain confidential in all reports
4. I will receive [incentive amount] for my participation
5. Recordings will be deleted within 90 days of study completion

Name: _________________________
Signature: _____________________
Date: _________________________
```

### C. Moderator Debrief Template

```markdown
## Moderated Session Debrief

**Session #:** _____
**Date:** _________
**Participant ID:** _________
**Segment:** [Student / Career Changer / Side Hustler / Employer]

### Task Performance
| Task | Completed? | Time | Errors | Notes |
|------|-----------|------|--------|-------|
| 1. Sign Up | Y / N / Partial | ___s | ___ | |
| 2. Find Shift | Y / N / Partial | ___s | ___ | |
| 3. Swipe & Match | Y / N / Partial | ___s | ___ | |
| 4. View Match | Y / N / Partial | ___s | ___ | |
| 5. Update Profile | Y / N / Partial | ___s | ___ | |

### Top 3 Usability Issues Observed
1. ________________________________________________________
2. ________________________________________________________
3. ________________________________________________________

### Top 3 Positive Findings
1. ________________________________________________________
2. ________________________________________________________
3. ________________________________________________________

### SUS Score: ____ / 100
### NPS: ____ (0–10)

### Notable Quotes
> "_____________________________________________________"

### Researcher Reflection
- What surprised you?
- What would you change about the protocol for the next session?
- ________________________________________________________
```

---

## Implementation Roadmap

| Phase | Timeframe | Deliverables | Dependencies |
|-------|-----------|-------------|--------------|
| **Phase 1: Discover** | Week 1–3 | Generative interviews (n=20), survey (n=400), first-draft personas | Recruitment pipeline approved |
| **Phase 2: Design Validate** | Week 4–6 | Moderated usability (n=12), unmoderated validation (n=30), issues prioritized | Interactive prototype (Figma) |
| **Phase 3: Build Validate** | Week 7–10 | A/B swipe test, analytics events QA, funnel baseline | V3.0 beta build with full instrumentation |
| **Phase 4: Launch Monitor** | Week 11–16 | Analytics dashboard, weekly funnel reports, first cohort retention analysis | V3.0 production release |
| **Phase 5: Iterate** | Week 17+ | Follow-up studies based on data, quarterly personas refresh | Ongoing |

---

## Success Criteria — Research Impact

| Metric | Target | Measurement |
|--------|--------|-------------|
| Issues identified pre-launch | > 15 critical usability issues found and fixed | Issue tracker |
| Recommendation adoption rate | > 80% of research recommendations implemented | Product roadmap |
| Funnel conversion improvement | +15% signup-to-first-shift conversion after fixes | Analytics |
| SUS score at V3.0 launch | > 72 (target) / > 68 (minimum) | Post-launch SUS survey |
| Analytics coverage | > 95% of P0 events implemented before launch | QA audit |
| Research velocity | Findings delivered within 1 week of study completion | Timeline tracking |

---

*This research plan is a living document. Update as hypotheses are validated, new questions emerge, and product direction evolves.*

**Questions or feedback?** Contact UX Research Lead.

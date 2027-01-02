/** Every word the app shows, in English. Change a line here and the page
 *  changes with it. Grouped by screen; a sentence with something filled in
 *  (a name, a date) is a small function, so the whole sentence — word order
 *  included — stays here.
 *
 *  Voice (DESIGN.md): plain sentences, no cheerleading, no internal words.
 *  `copy.test.ts` checks every line is filled in and free of jargon. */

/** Who runs Bento, as the legal pages name them. Until the business is
 *  registered this is the trade name alone: the owner's name and postal
 *  address are given to anyone who asks, which Japan's privacy law allows.
 *  Change it here once registered, and the pages follow. */
import { CONTACT } from "./contact";
import { maintenance } from "./maintenance";

const OPERATOR = "Bento Man";
// The public contact address lives in ./contact.ts, so the small
// maintenance module shares it.
/** Bento is for adults (lib/account/adult.ts ADULT_AGE; a test keeps them equal). */
const MIN_AGE = 18;
const nightCount = (n: number) => `${n} night${n === 1 ? "" : "s"}`;
/** When an AI budget that can't cover a call comes back: a hold still
 *  running for another request counts until it settles (minutes), and the
 *  month's total starts again at midnight UTC on the 1st (0014), which is
 *  09:00 in Japan. No "next month": at 08:00 on 1 January in Japan that
 *  would read as February. */
const BACK_WHEN = "may be back in a few minutes; if not, the budget starts fresh on the 1st of each month, at 09:00 Japan time";
/** What needs no model, said when Bento Man's budget can't cover a call.
 *  Only these: "Read it" uses the same budget, and a new trip's route from
 *  "Plan a Japan trip" needs Bento Man. "Download plan" is the button's name. */
const STILL_WORKS = "These still work: your trips and bookings, changing a day, Add a place, Re-plan this day, the ready-made trips and Download plan.";

export const en = {
  /** How dates and numbers are written (a BCP 47 tag, for toLocaleDateString). */
  locale: "en-GB",

  meta: {
    title: "Bento — plan Japan properly",
    description:
      "A trip planner for people who have never been to Japan. The travel time between every stop, honest expectations, and a plan that tells you what's still missing.",
  },

  common: {
    home: "Home",
    homeBack: "← Home",
    homeLabel: "Bento home",
    yourTrips: "Your trips",
    tripsHomeLabel: "Bento — your trips",
    settings: "Settings",
    guides: "Guides",
    signIn: "Sign in",
    signOut: "Sign out",
    signingOut: "Signing out…",
    saving: "Saving…",
    tryAgain: "Try again",
    or: "or",
    reference: (digest: string) => `Reference: ${digest}`,
  },

  form: {
    showPassword: "Show password",
    hidePassword: "Hide password",
    show: "Show",
    hide: "Hide",
    // Over an empty date or time field on an iPhone, where Safari draws a blank box.
    dateHint: "Date",
    timeHint: "Time",
    dateTimeHint: "Date and time",
  },

  loading: {
    label: "Loading",
    packing: "Packing the box…",
    trip: "Loading your trip",
    vault: "Checking your bookings…",
  },

  status: {
    notFound: {
      kicker: "404",
      title: "Nothing in this box.",
      body: "That page doesn’t exist, or the trip isn’t yours to open. Check the link, or go back to your trips.",
    },
    error: {
      kicker: "Something went wrong",
      title: "That didn’t load.",
      body: "It’s on our side, not yours. Try again — if it keeps happening, come back in a few minutes. If you had just saved something, look whether it’s there before you do it again.",
    },
    globalError: {
      title: "Bento didn’t load.",
      body: "Something went wrong on our side. Try again in a moment. If you had just saved something, look whether it’s there before you do it again.",
    },
  },

  auth: {
    email: "Email",
    emailPlaceholder: "you@example.com",
    password: "Password",
    passwordHint: "At least 8 characters.",
    google: "Continue with Google",
    googlePending: "Opening Google…",
    orEmail: "or with your email",

    signIn: {
      title: "Welcome back",
      subtitle: "Sign in to pick up where you left off — your route, your days, and what’s still missing.",
      greeting: "おかえりなさい",
      greetingMeaning: "“Welcome home” — what a ryokan says when you come back in from the cold.",
      points: {
        plan: { title: "Your plan, as you left it", body: "Every accepted day, every pinned stop, and the conversation with Bento Man." },
        gaps: { title: "The gaps, still flagged", body: "A night with no bed or a train with no ticket stays on the list until it’s booked." },
        bookings: { title: "Bookings in one place", body: "Confirmation numbers are encrypted, and shown only to you." },
      },
      // Begins the agreement line under Continue with Google, which creates an account for a new address.
      googleAgree: "New to Bento? Continuing with Google creates your account, and you agree to the",
      forgot: "Forgot password?",
      submit: "Sign in",
      pending: "Signing in…",
      newHere: "New to Bento?",
      createAccount: "Create an account",
    },

    signUp: {
      title: "Start planning",
      subtitle: "Free to join. We don’t ask for a card. An account keeps your plan — and the confirmation numbers you add to it — here tomorrow, and on your phone in Japan.",
      greeting: "はじめまして",
      greetingMeaning: "“Nice to meet you” — said once, at the start.",
      points: {
        tell: { title: "Tell Bento Man the trip", body: "Dates, who’s going, what you like and what you’d never do. A few questions, not a form." },
        route: { title: "Get a route that adds up", body: "Cities and nights with the train time shown. An over-packed plan is flagged, with the arithmetic." },
        days: { title: "Each day as a box", body: "Stops sized to the time they take. Nothing changes until you accept it." },
      },
      // Required and empty to start with: an account needs the tick.
      adult: {
        label: `I'm ${MIN_AGE} or older`,
        hint: "Bento is for adults, because the service Bento Man runs on asks for that. We keep only the time you said so, never a date of birth.",
      },
      sent: "Check your email for a confirmation link, then come back and sign in.",
      submit: "Create account",
      pending: "Creating your account…",
      haveAccount: "Already have an account?",
      name: "What should Bento call you?",
      nameHint: "Optional. Only used to greet you; you can change it in Settings.",
      newsletter: {
        label: "Send me Bento's newsletter",
        hint: "Optional. Japan travel tips and what's new in Bento, about once a month. Stop any time.",
      },
      // One sentence with two links: start, terms link, middle, privacy link, end.
      agree: {
        start: "By creating an account you agree to the",
        terms: "terms of use",
        middle: "and to how Bento handles your data, set out in the",
        privacy: "privacy policy",
        end: ".",
      },
    },

    forgot: {
      title: "Reset your password",
      subtitle: "Enter the email you signed up with and we'll send a link to choose a new password.",
      points: {
        once: { title: "The link works once", body: "It signs you in and asks for a new password. It expires after an hour." },
        unchanged: { title: "Nothing in your plan changes", body: "Trips, bookings and the conversation with Bento Man stay exactly as they are." },
      },
      sent: "If there’s an account for that address, a reset link is on its way. Check your inbox — and spam — in the next few minutes.",
      submit: "Send reset link",
      again: "Send another link",
      pending: "Sending…",
      remembered: "Remembered it?",
    },

    changePassword: {
      resetTitle: "Choose a new password",
      changeTitle: "Change password",
      resetSubtitle: "You're signed in from the reset link. Pick a password you haven't used here before.",
      changeSubtitle: "At least 8 characters.",
      current: "Current password",
      new: "New password",
      again: "New password again",
      codeHint: "From your authenticator app, because this account has two-factor sign-in.",
      submit: "Save password",
      forgotCurrent: "Forgot your current one?",
      resetByEmail: "Reset it by email",
    },

    // /auth/confirm: an email link's sign-in waits here until the visitor
    // says the account is theirs, so a forwarded link can't quietly sign
    // them in to someone else's.
    confirm: {
      title: "Is this your account?",
      signIn: "This link signs you in as",
      reset: "This link lets you choose a new password for",
      check: "Continue only if that’s your email address — a link someone else forwarded would sign you in to their account instead.",
      switching: (current: string) => `You’re signed in as ${current} right now. Continuing switches to the account above.`,
      continue: "Continue",
      pending: "Signing in…",
      notMe: "That’s not me",
      newsletter: "This account asked for Bento’s newsletter when it signed up. If you don’t want it, turn it off in Settings → Privacy & data.",
      points: {
        once: { title: "Each link works once", body: "It signs in one browser, and you can ask for a new one any time." },
      },
    },

    // /auth/age: asked once, before anything else, of an account with no
    // answer on record (Google sign-ups, and accounts from before it was asked).
    adult: {
      title: "One question before you start",
      subtitle: `Bento is for adults. Bento Man, its AI guide, runs on a service that asks for everyone using it to be ${MIN_AGE} or older.`,
      body: "Answer once and we won't ask again. We keep only the time you answered, never a date of birth.",
      confirm: `I'm ${MIN_AGE} or older`,
      confirming: "Saving…",
      under: `I'm under ${MIN_AGE}`,
      leaving: "Signing out…",
      saveFailed: "We couldn't save your answer just now. Try again in a moment.",
      // On the home page after "I'm under 18": signed out, nothing deleted.
      signedOut: `Thanks for telling us. Bento is only for people aged ${MIN_AGE} and over, so we've signed you out. Your account hasn't been deleted.`,
      deleteHow: `To delete it and everything in it, use the link below and sign in once more, or write to ${CONTACT}.`,
      deleteLink: "Delete my account",
      points: {
        trips: { title: "Your trips are waiting", body: "Everything you've planned and booked stays exactly as it was." },
        once: { title: "Asked once", body: "Not again on this account, on any device." },
      },
    },

    // Messages shown back on the form after a server check.
    errors: {
      badEmail: "That doesn't look like an email address.",
      shortPassword: "Passwords need at least 8 characters.",
      longPassword: "Passwords can be at most 72 characters.",
      mismatch: "The two passwords don't match.",
      wrongPassword: "That email and password don't match.",
      wrongCurrent: "Your current password isn't right.",
      adultFirst: `To create an account, tick “I'm ${MIN_AGE} or older”.`,
      googleOff: "Google sign-in isn't available yet. Use your email and password.",
      googleDown: "Google sign-in is unavailable right now.",
      resetSendFailed: "We couldn't send the reset email just now. Try again in a few minutes.",
      resetExpired: "Your reset link expired. Ask for a new one.",
      linkIncomplete: "That link is incomplete. Try signing in again.",
      linkOtherBrowser: (reset: boolean) =>
        `That ${reset ? "reset" : "sign-in"} link was opened in a different browser from the one that asked for it. Open it there, or ask for a new one.`,
      resetLinkUsed: "That reset link has expired or was already used. Ask for a new one.",
      signInLinkUsed: "That sign-in link has expired or was already used. Try signing in again.",
    },

    // Supabase's error codes, in words. Anything not listed gets `fallback`.
    supabase: {
      user_already_exists: "There's already an account with that email. Sign in instead, or reset your password.",
      email_exists: "There's already an account with that email. Sign in instead, or reset your password.",
      weak_password: "That password is too easy to guess. Use at least 8 characters with a mix of letters and numbers.",
      same_password: "That's your current password. Choose a new one.",
      email_address_invalid: "That email address can't be used. Check it for typos.",
      email_not_confirmed: "Confirm your email first — the link is in your inbox (check spam too).",
      over_email_send_rate_limit: "Too many emails sent. Wait a few minutes and try again.",
      over_request_rate_limit: "Too many attempts. Wait a few minutes and try again.",
      signup_disabled: "New sign-ups are paused right now. Try again later.",
      session_expired: "Your session expired. Sign in again.",
      session_not_found: "Your session expired. Sign in again.",
      reauthentication_needed: "For your security, sign in again before changing your password.",
    } satisfies Record<string, string>,
    unknownError: "Something went wrong. Try again.",
    serverError: "Something went wrong on our side. Try again in a moment.",
  },

  // `doing` finishes "Couldn't …", e.g. "save the trip".
  db: {
    noAccess: (doing: string) => `Couldn't ${doing}: you don't have access to it. Sign in again if this keeps happening.`,
    exists: (doing: string) => `Couldn't ${doing}: it already exists.`,
    invalid: (doing: string) => `Couldn't ${doing}: something in the form isn't valid. Check the dates and numbers.`,
    failed: (doing: string) => `Couldn't ${doing}. Try again in a moment.`,
  },

  home: {
    howItWorksLink: "How it works",
    yourTripsCta: "Your trips →",
    // Beside "Your trips →" when signed in.
    greeting: {
      named: (name: string) => `Welcome back, ${name}.`,
      plain: "Welcome back.",
    },
    startPlanning: "Start planning",
    hero: {
      kicker: "For your first trip to Japan",
      kickerJa: "弁当",
      title: "Plan Japan like you’ve been before.",
      body: "Bento is a trip planner that tells you the honest version — how long each place takes, which trains get you there, and what’s still missing from your plan — the way a friend who lives there would.",
      // Shown signed out. The same is said in auth.signUp.subtitle, the
      // terms' refunds section and about's price row: change them together
      // (free-wording.test.ts).
      free: "Planning a trip and making an account are free. No card or subscription needed.",
      note: "Bento suggests; you decide. Nothing changes in your plan until you say yes.",
    },
    how: {
      eyebrow: "How it works",
      title: "Three steps, one box",
      // Shown in this order. Named, not a list, so a language can't drop one.
      steps: {
        tell: { title: "Tell Bento Man the trip", body: "Your dates, who’s going, what you love and what you’d never do. A few questions in a chat, not a long form." },
        route: { title: "Get a route that adds up", body: "Cities and nights in order, with the train time between them. If it’s too much, it says so — with the arithmetic." },
        days: { title: "Open each day like a box", body: "Every stop sized to the time it takes, the train written between them. Pin, reorder, or ask for a re-plan." },
      },
    },
    different: {
      eyebrow: "What it does differently",
      title: "Honest, not exhaustive",
      durations: { title: "Time on the ground, not listings", body: "Fushimi Inari is 45 minutes to the gates and three hours to the summit. Which one you have time for changes the day." },
      honest: { title: "It admits what it doesn’t know", body: "Every city says how well it’s covered. A thin guess dressed up as a plan is the one thing this won’t do." },
      gaps: { title: "It finds the gaps", body: "The night you have no hotel, the leg with no train, the ticket whose booking window closes next week." },
    },
    coverage: {
      eyebrow: "Where it knows best today",
      title: "Nine cities, from Tokyo to Miyajima",
      body: "Tokyo, Kyoto, Osaka, Nara and Hiroshima place by place, the main sights of the other four, and the trains between them, with their times and fares. The rest of Japan is on the map too — and each city tells you how much Bento really knows about it.",
      // Each city: its name, then its name in Japanese.
      cities: {
        tokyo: { name: "Tokyo", ja: "東京" },
        yokohama: { name: "Yokohama", ja: "横浜" },
        kamakura: { name: "Kamakura", ja: "鎌倉" },
        kyoto: { name: "Kyoto", ja: "京都" },
        osaka: { name: "Osaka", ja: "大阪" },
        nara: { name: "Nara", ja: "奈良" },
        himeji: { name: "Himeji", ja: "姫路" },
        hiroshima: { name: "Hiroshima", ja: "広島" },
        miyajima: { name: "Miyajima", ja: "宮島" },
      },
    },
    closing: {
      title: "Your first trip, without the guesswork.",
      body: "Start with your dates. Bento Man takes it from there.",
    },
    footer: "Bento — Japan, planned properly",
    footerJa: "いってらっしゃい",
    // The sample day beside the headline: an illustration, not real data. No
    // date, so it can't pass; the order, the directions and the opening hours
    // are true for a Monday in May (checked 2 January 2027).
    preview: {
      caption: "An example of a day in Bento: Kyoto, three stops and lunch from 7:30, with the reason for each stop.",
      date: "A Monday in May",
      summary: "Kyoto · 7:30 to about 15:00",
      stops: {
        inari: { time: "07:30", name: "Fushimi Inari Taisha", why: "Before the tour groups — the lower gates are quiet until about 8." },
        tofukuji: { time: "10:20", name: "Tofuku-ji", why: "One stop north, back towards Kyoto Station. The bridge view is the point." },
        lunch: { time: "12:30", name: "Lunch near Kyoto Station", why: null as string | null },
        sanjusangendo: { time: "14:00", name: "Sanjusangen-do", why: "1,001 statues in one hall. Shoes off; allow an hour." },
      },
      bentoMan: "Arashiyama is the other side of the city — about fifty minutes each way. I’ve left it for Tuesday, when you’re already west.",
    },
  },

  trips: {
    title: "Your trips",
    signedInAs: "Signed in as",
    // Above the title: Japanese first, then its meaning. `first` before any trip exists.
    greeting: {
      returning: {
        ja: "おかえりなさい",
        named: (name: string) => `Welcome back, ${name}.`,
        plain: "Welcome back.",
      },
      first: {
        ja: "はじめまして",
        named: (name: string) => `Nice to meet you, ${name}.`,
        plain: "Nice to meet you.",
      },
    },
    untitled: "Untitled trip",
    noDates: "No dates yet",
    /** A trip's dates as shown in the list, from dates already written out. */
    range: (from: string, to: string, nights: number) => `${from} – ${to} · ${nights} night${nights === 1 ? "" : "s"}`,
    people: (n: number) => `${n} people`,
    delete: "Delete",
    deleteLabel: (title: string) => `Delete ${title}`,
    deleteConfirm: (title: string) => `Delete “${title}”? Its route, days, chat and bookings go with it. This can’t be undone.`,
    empty: "No trips yet. Start one below — dates can come later.",
    new: {
      body: "Everything here is optional and can be changed later — you can also just tell Bento Man.",
      name: "Name it",
      namePlaceholder: "Kansai, autumn",
      arrive: "Arrive in Japan",
      leave: "Leave Japan",
      people: "People travelling",
      datesInWords: {
        arrival: (date: string) => `Arrive ${date}`,
        departure: (date: string) => `Leave ${date}`,
        range: (from: string, to: string, nights: number) => `${from} → ${to} · ${nightCount(nights)}`,
      },
      submit: "Create trip",
      pending: "Creating…",
    },
    // The arrival checklist on the trip page (lib/trips/arrival.ts).
    arrival: {
      label: "Arriving in Japan",
      progress: (done: number, total: number) => `${done} of ${total} done`,
      allDone: "All done",
      next: (step: string) => `Next: ${step}`,
      hide: "Hide this list",
      groups: { before: "Before you fly", landing: "When you land" },
      steps: {
        visa: { title: "Check whether you need a visa", detail: "Many nationalities don't for a short holiday. Check yours and read its notes: some passports need registering first. Yours also has to last the whole trip." },
        forms: { title: "Fill in your arrival forms online", detail: "Visit Japan Web is the official site, and it's free. Enter your immigration and customs details, then save the code it gives you to show at the airport. Paper forms are fine too: you fill them in when you arrive. Leave meat products at home, even cooked or vacuum-packed ones: most aren't allowed in." },
        medicine: { title: "Check your medicines are allowed", detail: "Check what's in each one. Some aren't allowed in Japan, and others need permission before you fly, even for a few days' worth. More than a month of a prescription needs a certificate." },
        data: { title: "Sort out your phone's data", detail: "If your phone is unlocked and takes an eSIM, get one before you fly. If not, rent pocket Wi-Fi at the airport, or ask your phone company about roaming." },
        ic: { title: "Get a train card", detail: "Tap it on local trains and buses, and in many shops. Suica and Pasmo are the Tokyo ones, ICOCA is Osaka's, and any of them works in most big cities. On its own it isn't enough for bullet trains or JR limited-express trains, including some airport trains: buy their tickets even if you don't reserve a seat." },
        cash: { title: "Take out some yen", detail: "Use a cash machine at the airport. 7-Eleven's also take foreign cards. Some small shops, buses and guesthouses take only cash." },
        hotel: { title: "Plan the way to your first hotel", detail: "Check how to get there from the airport, and when the last train leaves if you land in the evening. Keep the address in Japanese, for a taxi." },
        passport: { title: "Carry your passport", detail: "Visitors aged 16 and over have to have it with them by law, so take it out with you each day." },
      },
      hotelIn: (city: string) => `Plan the way to your first hotel, in ${city}`,
      showMe: "Show me how",
      showMeFor: (step: string) => `Show me how: ${step}`,
    },
    // Japan's busy seasons, under a form's dates and on the trip page
    // (lib/trips/busy-seasons.ts).
    busy: {
      label: "Busy season",
      names: { "new-year": "New Year", "golden-week": "Golden Week", obon: "Obon" },
      title: (season: string, from: string, to: string) => `Your trip overlaps ${season} (about ${from} to ${to}).`,
      details: {
        "new-year": "Trains and hotels fill up and prices rise. Many museums, shops and restaurants close for several days. Book your hotels and train seats early, and check opening hours.",
        "golden-week": "Trains and hotels fill up and prices rise. Book your hotels and train seats early.",
        obon: "Trains and hotels fill up and prices rise. Some shops and restaurants close or keep shorter hours. Book your hotels and train seats early, and check opening hours.",
      },
      roughTitle: (season: string, from: string, to: string) => `${season} is about ${from} to ${to}.`,
      roughDetail: "Trains and hotels fill up and prices rise then. If you can, pick dates outside it.",
    },
    // The guided way in: a few questions, then Bento Man with a first
    // message written from the answers, beside ready-made trips and a blank one.
    guided: {
      cardTitle: "Plan a Japan trip",
      cardBody: "Not sure of dates or places yet? Answer a few questions — roughly when, who, your pace and what you like — and Bento Man suggests a route. Nothing is fixed until you accept it. Or start from a ready-made trip when one fits, or a blank trip with a name and dates.",
      cardCta: "Plan a Japan trip →",
      title: "Plan a Japan trip",
      intro: "Answer what you can. All of it is optional and can change later.",
      // The ways to start, as tabs at the top of the page.
      tabs: { label: "How to start", own: "Plan your own", readyMade: "Ready-made trips", blank: "Blank trip",
        // On a phone, where three full labels don't fit.
        short: { own: "Your own", readyMade: "Ready-made", blank: "Blank" } },
      when: {
        legend: "When are you going?",
        dates: "I know my dates",
        rough: "Roughly",
        unsure: "Not sure yet",
        month: "Month",
        nights: "About how many nights",
        nightsPlaceholder: "e.g. 10",
      },
      people: "How many of you?",
      pace: { legend: "Your pace", relaxed: "Relaxed", standard: "Standard", packed: "Packed" },
      paceHints: { relaxed: "Fewer stops, long lunches", standard: "A full day with breaks", packed: "As much as fits" },
      interests: "What do you like?",
      places: "Places you have in mind",
      placesPlaceholder: "Kyoto, Hiroshima…",
      avoid: "Anything you'd rather avoid?",
      avoidPlaceholder: "Long hikes, crowds…",
      submit: "Start planning with Bento Man",
      pending: "Starting…",
      // A rough trip's name, so the trips list still says when.
      roughTitle: (month: string, nights: number | null) => (nights ? `${month}, about ${nightCount(nights)}` : month),
      // The first message, put in Bento Man's box for the traveller to send.
      starter: {
        aboutNights: (nights: number, month: string) => `About ${nightCount(nights)} in ${month}`,
        inMonth: (month: string) => `Sometime in ${month}`,
        unsure: "We don't know our dates yet",
        dates: "Our dates are in the trip",
        people: (n: number) => (n === 1 ? "just me" : `${n} of us`),
        places: (places: string) => `Places in mind: ${places}.`,
        avoid: (avoid: string) => `We'd rather avoid: ${avoid}.`,
        ask: "Can you suggest a route?",
      },
      errors: {
        month: "Pick a month, or choose another answer for when.",
        oneDate: "Add both dates, or choose “Not sure yet” if you only know one.",
        nights: "Nights should be between 1 and 30.",
        failed: "That didn't start. Try again in a moment.",
      },
    },
    errors: {
      longTitle: "Keep the trip name under 120 characters.",
      wholePeople: "People travelling should be a whole number.",
      minPeople: "At least one person is travelling.",
      maxPeople: "Bento plans for up to 20 people.",
      endBeforeStart: "The end date is before the start date.",
      saveFailed: "Couldn't save the trip.",
      create: "create the trip",
      remove: "delete the trip",
      removeUnknown: "Check the list below: Bento couldn't confirm whether that trip was deleted.",
    },
    /** On an ended trip nobody has reviewed yet. */
    reviewAsk: "How did it go?",
  },

  // After a trip ends: did the plan work? (lib/trips/review.ts, 0019)
  review: {
    heading: "How did the plan hold up?",
    intro: "Your trip has ended. Tell us whether you could follow the plan and what got in the way, so Bento plans better next time. Only the first question is needed.",
    outcomeLabel: "Could you follow the plan?",
    outcomes: {
      as_planned: "Yes, it went to plan",
      mostly: "Mostly, with some changes",
      not_really: "Not really",
    },
    challengesLabel: "What got in the way?",
    challenges: {
      too_much: "Too much in one day",
      travel_longer: "Getting around took longer than planned",
      place_closed: "A place was closed or not as described",
      crowds: "Crowds were worse than expected",
      booking: "A booking or ticket problem",
      walking: "Too much walking",
      timing: "The times didn't suit us",
      other: "Something else",
    },
    hardDaysLabel: "Which days were hardest to follow?",
    hardDay: (day: number, date: string, city: string) => `Day ${day} · ${date} · ${city}`,
    hardDayNoCity: (day: number, date: string) => `Day ${day} · ${date}`,
    noteLabel: "Anything else?",
    notePlaceholder: "What happened, what you changed, what you'd want Bento to know",
    send: "Send",
    update: "Save changes",
    sending: "Sending…",
    thanks: (outcome: string) => `Thanks for telling us how it went. You said: ${outcome}.`,
    change: "Change your answer",
    privacy: "Your answer is kept with this trip and read by the people who build Bento. It's deleted with the trip or your account.",
    errors: {
      outcome: "Choose whether you could follow the plan.",
      noteTooLong: (max: number) => `Keep it under ${max} characters.`,
      dayOutside: "Pick days from this trip.",
      tooManyDays: (max: number) => `Pick up to ${max} days.`,
      notYet: "You can say how it went once the trip has ended.",
      saveFailed: "Couldn't save your answer. Try again.",
    },
  },

  // Lengths of time, as the plan shows them: "45m", "2h", "3h 20m".
  time: {
    duration: (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ""}` : `${min}m`),
    minutes: (min: number) => `${min} min`,
    noTime: "--:--",
    none: "—",
  },

  // How much Bento knows about a city, in words.
  coverage: {
    deep: "Well covered",
    outline: "Main sights only",
    stub: "Not covered yet",
  },
  // Under a planned day in a city Bento knows by its main sights only: on
  // the proposal card, the day box, the download and the companions' shared
  // sheet, and handed to Bento Man in the day's tool result.
  // What it rests on first; never "incomplete".
  mainSightsDay: "Planned from the main sights here. There may be more worth adding.",

  trip: {
    planLabel: "The plan",
    daysLabel: "Days",
    nights: nightCount,
    dateRange: (from: string, to: string, nights: number) => `${from} – ${to} · ${nights} night${nights === 1 ? "" : "s"}`,
    // The line under the title: "Kyoto, 4 nights → Nara, day trip. 2 travelling. Relaxed pace."
    cityNights: (city: string, nights: number) => `${city}, ${nights} night${nights === 1 ? "" : "s"}`,
    cityDayTrip: (city: string) => `${city}, day trip`,
    route: (stops: string) => `${stops}.`,
    routeJoin: " → ",
    noRoute: "No route yet. Tell Bento Man the dates and what kind of trip this is.",
    travelling: (n: number) => `${n} travelling.`,
    pace: {
      relaxed: "Relaxed pace.",
      standard: "Standard pace.",
      packed: "Packed pace.",
    },
    edit: {
      open: "Edit trip",
      addDates: "Add dates",
      name: "Trip name",
      moveNote: "Changing dates moves your route and your planned days with it. Day plans still waiting for an answer in the chat are closed, since they were made for the old dates. The new dates need room for every night of the route.",
      save: "Save",
      datesAuto: "Bento Man changes your dates without asking.",
      datesAsk: "Bento Man asks before changing your dates.",
      askFirst: "Ask me first",
      dontAsk: "Don't ask",
      settingFailed: "That setting didn't save. Try again.",
    },
    askBentoMan: "Ask Bento Man",
    closeBentoMan: "Close",
    bookingsBar: {
      blocking: (n: number) => `${n} blocking`,
      label: "Bookings",
      allBeds: (covered: number, total: number) => `Every night has a bed. ${covered} of ${total} covered.`,
      notChecked: "Bento couldn't check everything just now. Open Bookings to try again.",
      noDates: "Flights, hotels and tickets — keep them here, and see what’s still missing once the trip has dates.",
      // An arrival date but no leaving date yet: the nights can't be counted.
      arrivalOnly: "Flights, hotels and tickets — keep them here, and see what’s still missing once the trip has a leaving date.",
      // Arriving and leaving the same day: no night, so no bed to book.
      sameDay: "Flights and tickets — keep them here. You arrive and leave on the same day, so there’s no bed to book.",
      // Until a day is planned (lib/vault/calm.ts): a way in, not a to-do list.
      calm: "Nothing recorded yet. Add bookings here as you make them.",
      // The same, with something booked before the days are planned.
      calmBooked: (n: number) => `${n} booking${n === 1 ? "" : "s"} kept here. Add more as you make them.`,
      open: "Bookings →",
    },
    // The one prompt at the top of a plan with a route and no planned day
    // (lib/trips/next-step.ts). Its buttons are "Plan my days" (chat.examples.days)
    // and "Add dates" (edit.addDates).
    nextStep: {
      label: "Next",
      planDays: {
        title: "Your route is set. Next, your days.",
        body: "Ask Bento Man to plan them: what to see each day, in an order that works. Nothing changes until you press Accept.",
      },
      // No button of its own: it sits between the "Add dates" pill and the dates panel.
      addDates: {
        title: "Your route is set. Next, your dates.",
        body: "Days are planned on real dates, so the plan needs to know when you’re going. Add them here and each day of the route appears below.",
      },
      // A proposal with days is already waiting in the chat.
      waiting: {
        title: "Your route is set. Your days are waiting.",
        body: "Bento Man has suggested your days in the chat. Have a look, then press Accept or Reject.",
        action: "See the suggestion",
      },
      // The chat is asking its one bookings question (lib/trips/after-route.ts):
      // the card sends the traveller there, with no prompt of its own.
      chatBookings: {
        title: "Your route is set. One quick question first.",
        body: "Bento Man is asking in the chat whether you've booked anything yet. Skip it if you haven't: your days come next.",
      },
      // The chat is offering ways to start planning the days.
      chatPlaces: {
        title: "Your route is set. Next, your days.",
        body: "Bento Man has a few ways to start in the chat, or say what you'd like to see. Nothing changes until you press Accept.",
      },
      continueInChat: "Continue with Bento Man",
      // Every city on the route is one Bento can't plan days in yet; the
      // planner's own words (plan.route.notCovered), with no button.
      notCovered: {
        title: "Your route is set.",
        /** `notCovered`: plan.route.notCovered(cities(names)); `count`: how many cities. */
        body: (notCovered: string, count: number) => `${notCovered}. Keep your bookings here, and ask Bento Man ${count > 1 ? "about the trains between them" : "anything about the trip"}.`,
        cities: (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] ?? ""),
      },
    },
    dayTab: (n: number, weekday: string) => `Day ${n} · ${weekday}`,
    dayStats: (stops: number, active: string) => `${stops} stop${stops === 1 ? "" : "s"} · ${active} active`,
    // A moving day's trains, above its box: from Bento's own train data.
    travelDay: {
      label: "Travel day",
      estimate: "A “~” before a fare means it's an estimate.",
      tickets: "Keep the tickets in Bookings →",
      directions: "Directions",
      openDirections: (from: string, to: string) => `Open directions from ${from} to ${to} in Google Maps`,
      /** The move the plan allows on this day: a duration from `copy.time.duration`. */
      move: (from: string, about: string, flies = false) => `The plan allows about ${about} to move from ${from}: checking out, ${flies ? "the flight" : "the train"} and leaving your bags.`,
      /** No train time: no figure here; the plan's warning says the guess once. */
      moveUnknown: (from: string, flies = false) => `The plan allows time to move from ${from}: checking out, ${flies ? "the flight" : "the train"} and leaving your bags.`,
      /** Below the day: the ride on to the next stay once the day here is done (Himeji, then Hiroshima). */
      onward: (to: string) => `After the day here: on to ${to}`,
      /** A day trip's two rides: the one there above the stops, the one back below them. */
      dayTripThere: (from: string) => `Day trip from ${from}`,
      dayTripBack: (to: string) => `After the day here: back to ${to}`,
      /** Two ways to make one journey, where a much cheaper one exists. Fares are per adult. */
      choice: {
        label: "Time or money?",
        /** Read out instead of the label: which journey the two ways are for. */
        group: (from: string, to: string) => `Time or money, ${from} to ${to}`,
        /** Faster than the cheaper way: with more changes there can be a faster one still. */
        fastest: "Faster",
        cheaper: "Cheaper",
        way: (duration: string, fare: string) => `${duration} · ${fare}`,
        difference: (saved: string, longer: string) => `The cheaper way saves about ${saved} per adult and takes about ${longer} longer.`,
        done: "Saved. The day's times stay as they were.",
        /** Where one of the ways is a flight. */
        flight: {
          label: "Fly, or go without flying?",
          group: (from: string, to: string) => `Fly, or go without flying, ${from} to ${to}`,
          flight: "Fly",
          ground: "Without flying",
          /** A way with a ride Bento has no fare for. */
          noFare: (duration: string) => `${duration} · fare not fully known`,
          faster: (flying: boolean, by: string) => `${flying ? "Flying" : "Going without flying"} is about ${by} faster.`,
          cheaper: (flying: boolean, by: string) => `${flying ? "Flying" : "Going without flying"} saves about ${by} per adult.`,
          airport: "The flying time includes the time at the airports, and air fares change with the date and the airline.",
        },
        /** The button that times the day again for the picked train, and what it did. */
        retime: (at: string) => `Re-time this day to start about ${at}`,
        retiming: "Re-timing…",
        nowStarts: (at: string) => `Re-timed. This day now starts about ${at}, and pinned stops kept their times.`,
        /** A pin the day can't reach in time, starting from this train. */
        pinLate: (stop: string, pinned: string, reached: string, lunch: boolean) => lunch
          ? `${stop} is pinned for ${pinned}. Re-timing this day would put an hour for lunch first, and reach it about ${reached}. The pin keeps its time.`
          : `${stop} is pinned for ${pinned}. Timed from when you arrive, the day reaches it about ${reached}. The pin keeps its time.`,
        /** A stop the cheaper way gets there too late for, on every visit. */
        tooEarly: (stop: string, at: string, there: string, leave: string) => `${stop} is at ${at}. If you check out around ${leave}, this way gets you there about ${there}. Leave earlier, move the stop, or take the faster way.`,
        /** Instead of the stops it misses: the whole day goes on the way. */
        afterMidnight: (leave: string, stops: boolean) => `If you check out around ${leave}, this way gets you there after midnight${stops ? ", so this day's stops won't fit" : ""}. Take the faster way, or break the journey with a night on the way.`,
        /** The same for a ride on after the day's stops. */
        onwardAfterMidnight: (stop: string, ends: string, faster: boolean) => `If you leave after ${stop}, which ends about ${ends}, ${faster ? "this way gets" : "the ride gets"} you there after midnight. Leave earlier, ${faster ? "take the faster way, " : ""}or break the journey with a night on the way.`,
        /** And with nothing planned that day. */
        onwardEmptyAfterMidnight: (leave: string, faster: boolean) => `If you set off around ${leave}, ${faster ? "this way gets" : "the ride gets"} you there after midnight. Leave earlier, ${faster ? "take the faster way, " : ""}or break the journey with a night on the way.`,
        gone: "That choice isn't there any more. This page shows the journey as it is now.",
        changed: "Your choice was changed somewhere else meanwhile, so nothing was saved. Have another look and pick again.",
        failed: "Couldn't save your choice. Nothing changed. Please try again.",
      },
    },
    // The "Passes and money" card (docs 10-product/rail-passes.md): what
    // Bento checked first, then where to confirm the rest.
    passes: {
      label: "Rail passes · per adult",
      intro: "Each JR pass against the trains in this plan, at the fares Bento has for them.",
      none: "No JR pass covers this plan's trains.",
      verdict: {
        pays: (dates: string) => `Pays for itself on ${dates}`,
        check: (dates: string) => `Could pay for itself on ${dates}: worth confirming`,
        "does-not-pay": "Doesn't pay on this plan",
      },
      /** "~¥21,300 of JR fares it would cover · pass ¥17,000 · saves ~¥4,300" */
      arithmetic: (covered: string, price: string, difference: string) => `${covered} of JR fares it would cover · pass ${price} · ${difference}`,
      saves: (amount: string) => `saves ${amount}`,
      more: (amount: string) => `${amount} more`,
      even: "costs the same",
      /** The days the figures are for. */
      window: (dates: string) => `Fares counted ${dates}.`,
      /** "9–13 Mar" */
      spanSameMonth: (fromDay: string, to: string) => `${fromDay}–${to}`,
      /** "30 Mar – 2 Apr" */
      span: (from: string, to: string) => `${from} – ${to}`,
      askFor: (nameJa: string) => `At the ticket office, ask for: ${nameJa}`,
      notChecked: "Not checked by Bento:",
      /** Above the pass rows, naming travel Bento couldn't work out. */
      tripNotChecked: "Not checked by Bento: this travel, which it couldn't work out. The answers below leave it out.",
      /** No pass results, but some travel unchecked: never "no pass covers it". */
      noneUnchecked: "Bento couldn't work out some of this plan's trains, so it can't say whether a JR pass would pay:",
      whereToCheck: "Ask at a JR ticket office (みどりの窓口, Midori no Madoguchi) or a JR ticket machine, or see the pass page.",
      stale: (date: string) => `Bento last checked this price on ${date}: confirm it on the pass page.`,
      who: (line: string) => `Who can buy it: ${line}`,
      checked: (date: string) => `Price checked ${date} on the official page.`,
      source: "Pass page",
      sourceLabel: (name: string) => `${name}: official page (opens in a new tab)`,
      yen: (amount: string, estimate: boolean) => `${estimate ? "~" : ""}¥${amount}`,
      estimate: "A “~” before a figure means it's an estimate.",
    },
    money: {
      label: "Money on the day · what Bento planned",
      /** "entries ~¥2,400 · local fares ~¥900" */
      day: (entries: string, fares: string) => `entries ${entries} · local fares ${fares}`,
      unknown: (n: number) => ` · ${n} stop${n === 1 ? "" : "s"} with no price on record`,
      notBudget: "Not a full budget: meals, shopping, hotels and trains between cities aren't in it.",
      cash: "Small restaurants, shrine offerings, rural buses and stalls often take cash only. 7-Eleven ATMs accept most foreign cards. IC cards top up with cash.",
      cards: "Whether a place takes cards: ask there, or check its official site.",
    },
    emptyBox: {
      title: "An empty box.",
      body: "Give Bento Man the dates and a route and each day gets a compartment here, sized to the time it takes.",
    },
    proposals: {
      staleDay: "The plan has changed since I suggested this, so I've set my suggestion aside. Ask me again and I'll plan from how it looks now.",
      outcomeUnknown: "Check the plan below: I couldn't confirm whether that went through. If it didn't, ask me again.",
      answered: "That proposal has already been answered.",
      readFailed: "That proposal couldn't be read just now. Nothing has changed; try again in a moment.",
      rejectFailed: "That answer couldn't be saved, so the proposal may still be waiting. Try again in a moment.",
      unreadable: "That proposal can't be read any more. Ask Bento Man again.",
      notApplied: (why: string) => `That didn't apply: ${why}`,
      notAppliedUnknown: "it couldn't be saved",
      rememberFailed: "The dates changed, but \"don't ask again\" didn't save. Try it from Edit trip.",
    },
    replan: {
      // Bento Man's message in the chat when a day is re-planned.
      message: (day: string, pinned: number, summary: string) =>
        `Re-planned ${day}${pinned ? ` around the ${pinned} stop${pinned === 1 ? "" : "s"} you pinned` : ""}. ${summary}. Accept it to replace the day, or reject it and keep what you have.`,
      summary: (day: string) => `${day} re-planned`,
      // When "Re-plan this day" can't make a plan. Nothing on the day changed.
      errors: {
        notADay: "That date isn't a day of this trip any more, so there was nothing to re-plan.",
        notCovered: (city: string) => `Bento doesn't know ${city} well enough yet to re-plan a day there. Your day is as it was.`,
        placeGone: (name: string | null) => `${name ? `${name}, which you pinned on this day,` : "A stop you pinned on this day"} can't be planned with any more. Unpin it, then re-plan the day. Your day is as it was.`,
        failed: "That day couldn't be re-planned just now. Your day is as it was; try again in a moment.",
        // A stop held for its ticket on a day planned for rain that the new plan would miss.
        bookingClash: (place: string, time: string) => `You have a booking at ${place} at ${time}, and this re-plan would miss it. Your day is as it was: change the booking or the day's start first.`,
      },
    },
  },

  day: {
    lunch: "Lunch",
    lunchNote: "Nothing booked, and nothing needs to be. Bring cash.",
    freeTime: "Free time",
    // A gap of over two hours the day waits through (dayStats.freeTime).
    freeTimeNote: (name: string, at: string) => `Nothing planned until ${name} at ${at}.`,
    map: "Map",
    openMap: (name: string) => `Open ${name} in Google Maps`,
    // A day planned for rain the traveller mentioned (0059). Bento has no
    // forecast: the mark says what the plan is, never the weather.
    rain: {
      mark: "Planned for rain. Re-plans keep it under cover; places you add yourself aren't checked.",
      clear: "Clear",
      clearLabel: "Clear planned for rain",
    },
    about: "About this place",
    budgetEndsLabel: "Day budget ends here",
    budgetEnds: (budget: string) => `${budget} day ends here`,
    pinned: "pinned",
    over: "over",
    clashesWith: (titles: string) => `clashes with ${titles}`,
    // A day write that timed out: it may have been saved after Bento gave up.
    saveUnknown: "Bento couldn't confirm whether the day was saved. Check it before changing it again.",
    // A stop edit (move, pin, remove) made on a page showing an older day
    // (another tab, an accepted proposal, a swap): nothing was changed.
    // A stop would start after midnight, which a day can't hold.
    pastMidnight: (name: string, from: string | null, at: string) => `${from ? `The way from ${from} gets to ${name} at about ${at}, after midnight` : `${name} would start after midnight`}, so nothing was changed. Shorten the day, or put ${name} on another one.`,
    editChanged: "This day changed since the page showed it, so nothing was changed. Look at the day and try again.",
    // A stop the traveller named that isn't one of Bento's places (0036).
    unchecked: "Not one of Bento's places, so its hours and the travel to it aren't checked.",
    pin: "Pin",
    unpin: "Unpin",
    pinHint: "Keep this exactly here",
    unpinHint: "Let Bento move this",
    moveEarlier: (name: string) => `Move ${name} earlier`,
    moveLater: (name: string) => `Move ${name} later`,
    remove: "Remove",
    removeLabel: (name: string) => `Remove ${name}`,
    removeConfirm: (name: string) => `Remove ${name} from this day?`,
    emptyWithBookings: (city: string) => `No planned stops yet. Ask Bento Man to plan ${city} around your bookings.`,
    empty: (city: string) => `Nothing in this box yet. Ask Bento Man to plan ${city}, or re-plan the day.`,
    // A day in a city Bento can't plan yet: what still works here, then why
    // the box stays empty. Never "drag to reorder" on stops that can't come.
    uncovered: (city: string) => `Your bookings for this day go here. Bento can't plan days in ${city} yet, so it won't add stops.`,
    uncoveredHowTo: "Drag your bookings for the day in from Bookings, and ask Bento Man about the trains.",
    budget: "Day budget",
    of: (budget: string) => `of ${budget}`,
    overBy: (over: string) => `${over} over`,
    slack: (slack: string) => `${slack} slack`,
    ringLabel: (pct: number) => `${pct}% of the day`,
    pinnedCount: (n: number) => `${n} pinned. `,
    // True on a phone too: there a stop moves after a press and hold.
    howTo: "Hold and drag a stop to move it, pin what must stay, remove what you don’t want. Times follow.",
    replan: "Re-plan this day",
    replanning: "Re-planning…",
    replanNote: "Bento chooses again around your pins. It comes back as a proposal you can reject.",
    // "Add a place": the traveller picks one of Bento's places in the day's
    // city; the engine checks it against the day (engine/fit.ts). The praise
    // and the problems are the engine's clauses (copy.plan.fit, reasons,
    // leftOut), joined here, never written for the occasion.
    addPlace: {
      open: "Add a place",
      title: "Add a place",
      intro: (city: string) => `Search Bento's places in ${city}, or type any name. Bento checks its own places against the day before they go in.`,
      searchLabel: "Place name",
      searchHint: (city: string) => `A place in ${city}`,
      loading: "Getting the places…",
      noMatch: (city: string) => `Bento has no place by that name in ${city}.`,
      found: (n: number) => (n === 1 ? "1 place" : `${n} places`),
      onDay: "already on this day",
      checking: (name: string) => `Checking ${name} against the day…`,
      // When it fits. A compliment only when the engine has a true reason.
      fits: (name: string, at: string, praise: string[]) =>
        praise.length
          ? `Good call. ${praise.join("; ").replace(/^./, (c) => c.toUpperCase())}. ${name} goes in at ${at}.`
          : `${name} fits. It goes in at ${at}.`,
      fitsUntimed: (name: string) => `${name} fits, and it's in the day.`,
      // When it doesn't: the engine's reasons, then the choice.
      doesntFit: (name: string) => `${name} doesn't fit this day as it stands:`,
      anywayNote: "You can still add it. The day will show what's off.",
      addAnyway: "Add anyway",
      notNow: "Not now",
      addedAnyway: (name: string, at: string | null) => `Added ${name}${at ? ` at ${at}` : ""}. The day shows what doesn't fit.`,
      // A leg the engine can only guess, said either way.
      notesLabel: "Bento can't check everything here:",
      back: "Pick another place",
      close: "Close",
      done: "Done",
      // A place Bento doesn't know, typed by the traveller (0036). Said
      // plainly: nothing about it is checked.
      custom: {
        offer: (name: string) => `Add “${name}” as your own stop`,
        offerNote: "Not one of Bento's places",
        cantCheck: (name: string) => `Bento doesn't know ${name}, so it can't check its hours or the travel time. It goes at the end of the day, for as long as you say.`,
        lengthLabel: "How long there",
        add: "Add it",
        added: (name: string, at: string | null) => `Added ${name}${at ? ` at ${at}` : ""}. Bento hasn't checked it.`,
        clockLabel: "What the day's clock says:",
      },
      errors: {
        badInput: "That didn't come through properly. Try again.",
        signedOut: "Your session ended. Sign in again to change the day.",
        notADay: "That date isn't a day of this trip any more.",
        notCovered: "Bento can't plan days in this city yet, so it can't add places here.",
        notHere: "That isn't one of Bento's places in this city, so it can't go in this day.",
        alreadyHere: (name: string) => `${name} is already on this day.`,
        failed: "Couldn't add it. Nothing changed; try again.",
        // The day changed between the check and the write (another tab, an
        // accepted proposal): nothing was added.
        dayChanged: "This day changed while Bento was checking, so nothing was added. Look at the day and try again.",
      },
    },
    // Swapping two days' plans (lib/trips/swap-days.ts). The route never
    // changes: only the two days' plans trade dates. Every reason is a fact
    // from the trip's own data.
    swap: {
      open: "Swap with another day",
      title: "Swap two days",
      intro: "The route stays as it is: each night keeps its bed and each travel day its train. Only the two days' plans trade places.",
      holdHint: "On a phone, hold a day and drop it on another to swap them.",
      pickLabel: "Swap this day with",
      option: (n: number, date: string, city: string) => `Day ${n} · ${date} · ${city}`,
      check: "Check the swap",
      checking: "Checking both days…",
      dayHeading: (date: string, city: string) => `${date} · ${city}`,
      nothingPlanned: "Nothing planned on this day yet.",
      whyLabel: "Why it's on this day:",
      afterLabel: (date: string) => `Moved to ${date}:`,
      free: "Nothing ties either day to its date, so they can swap freely.",
      // Why a day is where it is.
      travelDay: (from: string, to: string) => `It's a travel day, from ${from} to ${to}.`,
      dayTrip: (city: string, from: string) => `It's a day trip to ${city} from ${from}.`,
      pinned: (name: string, at: string | null) => (at ? `${name} is pinned at ${at}.` : `${name} is pinned.`),
      evening: (name: string, at: string) => `${name} is an evening stop, from ${at}.`,
      booking: (title: string, when: string) => `${title} is booked for ${when}.`,
      // A stop's rule on the other date, in the planner's own words.
      stopOnOther: (date: string, name: string, problem: string) => {
        const said = String(problem).replace(/\.$/, "");
        return said.startsWith(String(name)) ? `On ${date}, ${said}.` : `On ${date}, ${name}: ${said}.`;
      },
      // What the move does to the plan on its new date.
      becomesDayTrip: (city: string, from: string, there: string, back: string) =>
        `It becomes a day trip to ${city} from ${from}: about ${there} there and ${back} back by train, taken out of the day.`,
      dayTripNoTrain: (city: string, from: string) =>
        `It becomes a day trip to ${city} from ${from}. Bento has no train between them, so the time there and back isn't counted.`,
      tooFar: (total: string, budget: string) => `${total} on trains there and back is too long for one day of ${budget}.`,
      ontoTravelDay: (from: string, to: string, about: string) => `That's a travel day, from ${from} to ${to}: the move takes about ${about} of it.`,
      ontoTravelDayVia: (from: string, to: string, city: string, about: string) => `That's a travel day, from ${from} to ${to}, with ${city} on the way: the trains and the move take about ${about} of it.`,
      ontoTravelDayNoTrain: (from: string, to: string) => `That's a travel day, from ${from} to ${to}. Bento has no train time for the move, so the plan allows a cautious guess.`,
      over: (over: string, budget: string) => `It would run ${over} over the ${budget} that day has for it.`,
      pinLate: (name: string, pinned: string, reached: string) => `${name} is pinned for ${pinned}, but that day only reaches it by ${reached}. The pin keeps its time.`,
      fits: "It fits that day.",
      // Bookings: never changed by a swap; shown before it.
      bookingsLabel: "Double check these bookings. Swapping doesn't change them:",
      bookingMoves: (title: string, booked: string, name: string, to: string) => `${title} is booked for ${booked}, but ${name} would move to ${to}.`,
      bookingStays: (title: string, on: string, to: string) => `${title} stays on ${on}, but the plan it sits in would move to ${to}.`,
      swap: "Swap",
      keep: "Keep as is",
      swapping: "Swapping…",
      done: (a: string, b: string) => `Swapped ${a} and ${b}.`,
      close: "Close",
      errors: {
        badInput: "That didn't come through properly. Try again.",
        signedOut: "Your session ended. Sign in again to change the days.",
        notADay: "One of those dates isn't a day of this trip any more.",
        same: "Pick two different days.",
        nothing: "Neither day has anything planned, so there's nothing to swap.",
        midnight: "On its new date one of these days would run past midnight, so they can't be swapped. Shorten the day first.",
        changed: "The days changed since Bento checked them, so nothing was swapped. Look again.",
        failed: "Couldn't swap the days. Nothing changed; try again.",
      },
    },
    // Before two days are swapped or a stop is moved, until ticked once.
    noUndo: {
      title: "This can't be undone",
      body: "There's no undo for swapping days or moving stops. Bento sets the times again after each change, and moving things back may not bring back the same times. Please be sure before you go on.",
      tick: "I understand. Don't show this again.",
      understood: "Understood",
      close: "Close",
      closeHint: "Tick the box to go on. Close cancels the change and leaves your plan as it is.",
    },
    // Why a stop was chosen, as small tags under it.
    reasons: {
      interest_match: "your interests",
      signature: "signature",
      season_fit: "in season",
      discovery_fit: "off the list",
      crowd: "quiet hours",
      redundancy: "variety",
      energy: "easy going",
      budget_strain: "budget",
      pace_strain: "pace",
      confidence: "verified",
      skip_if: "flagged",
    } satisfies Record<string, string>,
  },

  bookings: {
    heading: "Bookings",
    all: "All bookings →",
    howTo: (day: string) => `Drag one into the day, or tap Add. Only bookings for ${day} fit in this day.`,
    emptyBefore: "No bookings yet. Add flights, hotels and tickets in",
    emptyLink: "Bookings",
    emptyAfter: ", then put them in their day.",
    noDate: "No date yet",
    range: (from: string, to: string) => `${from} – ${to}`,
    kinds: {
      flight: "Flight",
      accommodation: "Stay",
      transport: "Transport",
      activity: "Ticket",
      restaurant: "Restaurant",
      other: "Booking",
    } satisfies Record<string, string>,
    inThisDay: "In this day",
    takeOut: "Take out",
    takeOutLabel: (title: string) => `Take ${title} out of this day`,
    addDate: "Add a date to plan it",
    add: "Add to this day",
    inPlan: (day: string) => `In the plan · open ${day}`,
    notThisDay: (day: string) => `Not this day · open ${day}`,
    outsideTrip: "Outside this trip’s days",
    // In the box.
    booked: "Booked",
    timeNotGiven: "Time not given",
    checkIn: "Check-in",
    staying: "Staying",
    checkOut: "Check-out",
    ends: "Ends",
    allDay: "All day",
    // A booking in the box whose stop is now on another date.
    notMatching: (booked: string, name: string, now: string) => `Booked for ${booked}, but ${name} is now on ${now}.`,
    // Messages after a drop or a tap.
    wrongDay: (title: string, when: string, day: string) => `“${title}” is for ${when}, so it can't go in ${day}.`,
    wrongDayHover: (title: string, when: string) => `Not this day. “${title}” is for ${when}.`,
    added: (title: string, when: string) => `“${title}” is in your plan for ${when}.`,
    removed: (title: string) => `“${title}” is out of your plan. It's still in Bookings.`,
    // From the server.
    badInput: "That booking or day isn't right. Reload the page and try again.",
    badBooking: "That booking isn't right. Reload the page and try again.",
    signedOut: "You're signed out. Sign in again to change your plan.",
    gone: "That booking isn't in this trip any more.",
    undated: (title: string) => `“${title}” has no date yet. Add one in Bookings, then put it in its day.`,
    isFor: (day: string) => `is for ${day}`,
    runs: (from: string, to: string) => `runs ${from} – ${to}`,
    cantGo: (title: string, when: string, day: string) => `“${title}” ${when}, so it can't go in ${day}.`,
    tripFailed: "That trip couldn't be loaded. Reload the page and try again.",
    notATripDay: (day: string) => `${day} isn't one of this trip's days.`,
    doingAdd: "add the booking",
    doingRemove: "take the booking out",
  },

  // The whole plan on one page, to save as a PDF (/trips/[id]/print).
  print: {
    download: "Download plan",
    pageTitle: (trip: string) => `${trip} · plan`,
    save: "Save as PDF",
    howTo: "Choose “Save as PDF” in the print window to keep a copy on your phone or computer. It opens without a connection.",
    back: "Back to the trip",
    saved: (date: string) => `Saved from Bento on ${date}. If you change the plan, download it again.`,
    link: "Open the latest version in Bento:",
    // While the trip is shared: the companions' link, which opens for anyone.
    linkShared: "Latest version, for everyone travelling:",
    checkNote: "The times, travel and opening hours here come from Bento's place and train information on the day you saved it. Places do sometimes change their hours or close for a holiday, so for anything you can't miss, a quick look before you set off is worth it.",
    people: (n: number) => `${n} travelling`,
    route: "Route",
    days: "Day by day",
    day: (n: number, date: string, city: string) => `Day ${n} · ${date} · ${city}`,
    nothingPlanned: "Nothing planned for this day.",
    getThere: (how: string) => `Getting there: ${how}`,
    station: (name: string, walk: number | null) => (walk != null ? `Nearest stop: ${name}, ${walk} min walk` : `Nearest stop: ${name}`),
    hours: (opens: string, closes: string) => `Open ${opens}–${closes}`,
    // The date's own hours, from the place's notice (a short New Year day, 0046).
    hoursThatDay: (opens: string, closes: string) => `Open ${opens}–${closes} this day, not its usual hours`,
    // Seasonal hours: the stored times are the shortest of the year.
    hoursVary: (opens: string, closes: string) => `Usually open ${opens}–${closes} · hours change with the season, check before you go`,
    why: (reason: string) => `Why: ${reason}`,
    bookings: "Bookings",
    noBookings: "No bookings added yet.",
    noDate: "No date",
    at: (date: string, time: string) => `${date} ${time}`,
    timeSpan: (from: string, to: string) => `${from}–${to}`,
    endsAt: (date: string, time: string) => `${date}, ends ${time}`,
    loadFailed: "Bento couldn't load the whole plan, so there's nothing to save yet. Try again in a moment.",
    referencesNote: "Booking reference numbers are not in this download. They stay encrypted in Bento: open the trip's Bookings page to see them.",
  },

  proposal: {
    heading: "Proposal",
    status: {
      proposed: "Proposed",
      accepted: "Accepted",
      rejected: "Rejected",
    },
    // Read out when the focus lands on an answered card (its buttons gone).
    answered: {
      accepted: (summary: string) => `It's in your plan: ${summary}`,
      rejected: (summary: string) => `Rejected: ${summary}`,
    },
    dates: "Dates",
    changesTo: " changes to ",
    travelling: (n: number) => `${n} travelling`,
    datesNote: "Your route and planned days move with the dates.",
    route: "Route",
    dayTrip: "day trip",
    // What Bento can plan in each city of a route, said in full.
    canPlan: {
      deep: "Well covered: Bento can build full days here.",
      outline: "Main sights only: Bento can suggest places here, but won't call a day complete.",
      // No train promise here: a stop outside Bento's train data has none,
      // and the Trains list below says which journeys Bento knows.
      stub: "Not covered yet: Bento can't plan days here yet.",
    },
    // When every stop is known equally well: said once, under the route. A
    // route Bento knows none of is explained by `limits` instead.
    canPlanEverywhere: {
      deep: "Every stop is well covered: Bento can build full days in each.",
      outline: "Main sights only, at every stop: Bento can suggest places, but won't call a day complete.",
      // A route of day trips only, none of them covered (no note above Accept).
      // With nowhere to sleep there are no journeys to show, so no trains are promised.
      stub: "Not covered yet, at every stop: Bento can't plan days at any of them yet.",
    },
    trains: "Trains",
    thereAndBack: "there and back",
    // Under a route whose stays include places Bento can't plan yet. What
    // works comes first; `cities` arrives already joined ("Osaka or Kyoto").
    // `dated`: the trip has dates, so accepting also sets each stop's days.
    // `trains`: Bento's train data has at least one journey on this route.
    limits: (cities: string, all: boolean, dated: boolean, trains: boolean) =>
      `Accepting sets your route${dated ? " and dates" : ""}${trains ? ", with the trains Bento knows between your stops" : ""}. Bento can't plan days in ${all ? "any of these places" : cities} yet, so ${dated ? "those days stay" : "your days there will stay"} open for you to fill.`,
    change: {
      kept: "kept",
      added: "new",
      moved: "moved",
      removed: "out",
    },
    pinned: "pinned",
    // How much of a stop is under cover, on a day planned under cover for
    // rain the traveller mentioned. Words about the place, never the weather.
    shelter: { indoor: "under cover", partly: "partly outdoors", outdoor: "outdoors" },
    out: (names: string) => `Out: ${names}`,
    leftOut: "Left out, and why",
    overpacked: "Bento thinks this is too much moving for the nights you have.",
    accept: "Accept",
    acceptAnyway: "Accept anyway",
    accepting: "Applying…",
    /** Under a proposal the traveller has just accepted, beside Bento Man cheering. */
    inPlan: "It's in your plan.",
    /** After it on Bookings, where the plan isn't on screen. */
    seeOnPlan: "See it on your plan →",
    remember: "Change dates without asking next time",
    reject: "Reject",
    rejecting: "Rejecting…",
  },

  // Sharing the plan by link with the people travelling (0020).
  share: {
    open: "Share plan",
    openOn: "Shared",
    intro: "Give the people travelling with you a link to this plan. They can open it without an account, and it always shows the latest version.",
    who: "Anyone with the link can see the route, the day plans and your bookings' names and times. Booking reference numbers are never shown. You can switch the link off at any time, or choose when it expires.",
    expiry: {
      label: "Link works…",
      never: "Until I turn it off",
      sevenDays: "For 7 days",
      thirtyDays: "For 30 days",
      tripEnd: "Until the trip ends",
    },
    worksUntilOff: "Works until you turn it off",
    worksUntil: (date: string) => `Works until ${date}`,
    // The trip's last day; it moves if the trip's dates change.
    worksUntilTripEnd: (lastDay: string) => `Works until the trip ends, through ${lastDay}`,
    expired: "This link has expired.",
    turnOn: "Share with companions",
    linkLabel: "Link for your companions",
    copy: "Copy",
    copied: "Copied",
    send: "Send…",
    preview: "See what they see",
    renew: "Make a new link",
    renewConfirm: "Make a new link? The current one stops working for everyone who has it.",
    stop: "Stop sharing",
    stopConfirm: "Stop sharing this plan? The link stops working for everyone who has it.",
    failed: "Couldn't change sharing for this trip. Try again in a moment.",
    // After this the page reads the link again, so it shows whichever link works.
    renewFailed: "Couldn't make a new link. Try again in a moment.",
    printHint: "The link in this plan opens only for you. Share the trip to give your companions a link that works for them.",
    // The shared page.
    viewerNote: "A trip plan shared with you on Bento. This page always shows the latest version.",
    ownerNote: "This is what your companions see with the link.",
    backToTrip: "Back to your trip",
    // On the sheet itself, for companions, who can't change the plan or open its bookings.
    saved: (date: string) => `Saved from Bento on ${date}.`,
    referencesNote: "Booking reference numbers aren't shared. Ask whoever shared this plan if you need one.",
    loadFailed: "Bento couldn't load this plan just now. Try again in a moment.",
    gone: {
      title: "This link doesn't open a trip any more",
      body: "Whoever shared it may have switched it off, made a new one or let it expire. Ask them for the latest link.",
    },
  },

  chat: {
    name: "Bento Man",
    // Beside his name wherever the chat shows, so it's said before the first message.
    aiLabel: "AI guide",
    tagline: "Plans the trip with you. Nothing changes until you accept it.",
    intro: "Tell Bento Man what kind of trip this is. Dates and how many nights are the useful first thing; the rest can come as you go.",
    tryThese: "Try one of these",
    examples: {
      trip: "Ten nights in November, first time, we like temples and food, no hiking.",
      route: "Suggest a route",
      days: "Plan my days",
    },
    // What the chat says by itself after a first route is accepted
    // (lib/trips/after-route.ts): scripted, never a model's words, and never
    // sent back to him. Dates, one bookings question, then the places.
    afterRoute: {
      label: "Next steps",
      dates: {
        text: "Next, your dates. When do you arrive, and how many days? Days are planned on real dates, so I need them before I can plan yours.",
        action: "Add dates",
      },
      bookings: {
        text: "Have you booked anything yet, like flights or a hotel? You can add it now, or any time later in Bookings.",
        add: "Add a booking",
        skip: "Not yet",
      },
      // Finishes copy.db's "couldn't …" when the answer wasn't kept.
      doingSave: "save your answer",
      places: {
        text: "Now your days. Tell me what you want to see, or start from one of these: it goes in the box for you to send or change. Nothing changes until you press Accept.",
      },
      chips: {
        mustSees: (city: string) => `What are the must-sees in ${city}?`,
      },
      /** On a route Bento can't plan anywhere, in place of the starters:
       *  one sentence, in his voice. `cities`: the route's names, joined. */
      uncovered: (cities: string) => `I don't know ${cities} well enough yet to plan days there, but ask me anything else about the trip.`,
    },
    // Under a proposal just rejected, while it is the last thing in the
    // chat: what to say instead. Scripted, never stored, never sent to him.
    afterReject: {
      route: "Fair enough. Tell me what to change: other cities, more or fewer nights, or a different order.",
      days: "Fair enough. Tell me what to add, drop or swap, and I'll suggest another.",
      dates: "Fair enough. Tell me which dates work instead.",
      // A first route only: goes in the box for the traveller to send or change.
      chip: "Suggest a different route",
    },
    inputLabel: "Message Bento Man",
    placeholder: "Ask Bento Man…",
    answering: "Bento Man is answering…",
    send: "Send",
    keys: "Enter to send · Shift + Enter for a new line",
    // Under the message box, shown from the first visit. What to rely on
    // first, then that his words are an AI model's (the company named as
    // privacy.sections.bentoMan names it), then the honest limit.
    // `provider` is this deployment's (BENTO_MAN_PROVIDER); null names none.
    trust: (provider: "gemini" | "anthropic" | null) =>
      "Times, trains and opening hours come from Bento's own place and train information. " +
      `Bento Man's words come from an AI model${provider === "gemini" ? ", Google (Gemini)," : provider === "anthropic" ? ", Anthropic (Claude)," : ""} and can sometimes be wrong: what your plan and proposals show is what counts.`,
    // The link after it, to the privacy page's section about him.
    trustLink: "How your messages are handled",
    thinking: "Thinking",
    working: "Working",
    // What Bento Man is doing while a reply is on its way.
    tools: {
      set_preferences: "Noting that down",
      set_trip_dates: "Setting the dates",
      assess_route: "Checking the route",
      propose_route: "Laying out the route",
      suggest_route: "Thinking about the route",
      plan_days: "Planning the days",
      replan_day: "Re-planning the day",
      get_place: "Looking that up",
      route_between: "Checking the journey",
    } satisfies Record<string, string>,
    noAnswer: (status: number) => `Bento Man didn't answer (${status}).`,
    offline: "Couldn't reach Bento Man. Check your connection and try again.",
    failed: "Something went wrong.",
    // The reply broke off before its end; under the part that came, and why.
    unfinished: "This reply was cut off.",
    cutOff: "Bento Man’s reply was cut off. Your message is back in the box, so you can send it again.",
    // Said in Bento Man's place when the model refuses, or when its reply
    // repeated his instructions (bento-man/guard.ts).
    refused: "That one isn't mine to answer. Ask me about Japan or the trip and I'm all yours.",
    withheld: "That stays in the box. Ask me about Japan or the trip instead.",
    // Said after a reply that claims a change or a proposal on a turn that
    // made none (bento-man/honesty.ts).
    notChanged: "Nothing in the plan has changed yet: I couldn't make that change. Tell me again what you'd like and I'll try a different way.",
    // Said once to a screen reader when a reply has finished, never while
    // it streams in.
    replied: "Bento Man has replied.",
    repliedWithProposal: "Bento Man has replied, with a proposal for you to accept or reject.",
    // When a turn ends with a proposal and no words of his own.
    suggestion: "Here is what I'd suggest.",
    // When a turn runs out of tool rounds with a proposal and no words of
    // his own: the proposal may be a step towards the request, not all of it.
    cappedSuggestion: "I've put a suggestion below. It may not be exactly what you asked for, so check it before you accept.",
    noReply: "I didn't manage a reply that time. Try again.",
  },

  vault: {
    back: "Plan",
    // The page's main way out: planning is the main page, Bookings a side one.
    backToPlan: "Back to planning your days",
    // Under a booking while the page is calm: its dates are all before or after the trip's.
    outsideTrip: "These dates are outside your trip.",
    blocking: (n: number) => `${n} blocking`,
    title: "What’s still missing",
    intro: "Every night needs a bed, every move between cities needs a way to get there, and anything with a timed ticket needs the ticket. Nothing is fetched from airlines or hotels. This only knows what you put here, which is also why it can hold your reference numbers safely.",
    saved: "Saved.",
    noReferences: "Booking references can’t be saved right now. Everything else saves normally.",
    // Bento Man's card at the top: one tip from what's missing, and his chat.
    bentoMan: {
      label: "Bento Man",
      offer: "Want some ideas?",
      // Before any day is planned and with nothing booked (lib/vault/calm.ts):
      // no gap is named, and nothing claims no booking is needed; what comes
      // first is dates, then the route, then the days.
      calm: "Nothing recorded here yet, and there's no rush: planning your days with me first is fine. Whenever you're ready, this page lists what's still missing, like a bed for each night.",
      calmNoRoute: "Nothing recorded here yet, and there's no rush. Let's settle your route first; this page then lists what's still missing, like a bed for each night.",
      calmNoDates: "Nothing recorded here yet, and there's no rush. Dates come first; once the trip has them, this page lists which nights still need a bed.",
      // The same, with an arrival date but no leaving date yet.
      calmArrivalOnly: "Nothing recorded here yet, and there's no rush. The leaving date comes next; once the trip has it, this page lists which nights still need a bed.",
      // Calm on a route where Bento can't plan any city's days yet: nothing here waits on planned days.
      calmNotCovered: "Nothing recorded here yet, and there's no rush. I can't plan days in these cities yet, so add bookings here as you make them. Two weeks before you go, this page lists what's still missing, like a bed for each night.",
      // Calm with something already booked (a booking made before the days are planned).
      calmBooked: "Your bookings are kept here, and there's no rush for the rest. As your trip takes shape, this page lists what's still missing, like a bed for each night.",
      allSet: "Every night has a bed and every move has a way. Ask me anything about the trip.",
      notChecked: "I couldn't check everything on your plan just now, so there may be something missing. Try again in a moment.",
      // Nothing open, but only because the traveller set gaps aside: never "all covered".
      setAside: "Nothing left on the list. The things you set aside are further down if you want another look.",
      noDates: "Once the trip has dates, I can work out which nights still need a bed.",
      // An arrival date but no leaving date yet, with nothing else to say first.
      arrivalOnly: "You've set when you arrive. Once the trip has a leaving date too, I can work out which nights still need a bed.",
      // Arriving and leaving the same day, with nothing missing: no night, so no bed to find.
      sameDay: "You arrive and leave on the same day, so no night needs a bed. Ask me anything about the trip.",
      // Calm on a same-day trip: the words above without nights or beds,
      // which the ribbon says it has none of. One for whatever the route is.
      calmSameDay: "Nothing recorded here yet, and there's no rush. Add bookings here as you make them; as your trip takes shape, this page lists anything still missing.",
      calmBookedSameDay: "Your bookings are kept here, and there's no rush for the rest. As your trip takes shape, this page lists anything still missing.",
      asksLabel: "Ask Bento Man about",
    },
    // In place of the ribbon and the gap cards before any day is planned.
    calm: {
      heading: "Bookings",
      // The intro while calm: shorter, and no list of what every trip needs yet.
      intro: "Keep your flights, hotels and tickets here as you book them. Nothing is fetched from airlines or hotels, which is also why this page can hold your reference numbers safely.",
      title: "Nothing recorded yet.",
      body: "No rush: add bookings here as you make them. Once your days are planned, this page also lists which nights still need a bed and which tickets to book.",
      // The same, on a route where Bento can't plan any city's days yet.
      bodyNotCovered: "No rush: add bookings here as you make them. Two weeks before you go, this page also lists which nights still need a bed.",
      // Calm with something already booked: it is listed below.
      bookedTitle: "Your bookings so far are below.",
      bookedBody: "Keep adding them as you book. As your trip takes shape, this page also lists what's still missing, like a bed for each night.",
      // Both, on a same-day trip: no nights, so no beds mentioned.
      bodySameDay: "No rush: add bookings here as you make them. As your trip takes shape, this page also lists anything still missing.",
      bookedBodySameDay: "Keep adding them as you book. As your trip takes shape, this page also lists anything still missing.",
    },
    coverageLabel: "Coverage",
    gapsLabel: "Gaps",
    // The luggage cards under the gaps; their sentences are in `plan.luggage`.
    luggage: {
      label: "Luggage",
      showMe: "Show me how",
    },
    notChecked: {
      title: "Bento couldn't check everything.",
      body: "Part of your plan couldn't be read just now, so there may be a ticket still to book that isn't listed here.",
    },
    nothingMissing: {
      title: "Nothing is missing.",
      body: "Every night has a bed, every move has a way, and nothing on the plan needs a ticket you do not have.",
    },
    bookingsLabel: "Bookings",
    everything: "Everything you’ve booked",
    recorded: (n: number) => `${n} recorded`,
    groups: {
      flight: "Flights",
      transport: "Between cities",
      accommodation: "Where you sleep",
      activity: "Tickets",
      restaurant: "Tables",
      other: "Other",
    },
    noDates: "no dates recorded",
    referenceUnreadable: "This reference can't be shown: it was saved with an older key. Add it again from the confirmation.",
    remove: "Remove",
    removeConfirm: (title: string) => `Remove “${title}”? This can't be undone.`,
    // On each booking: the reference, masked until the traveller asks.
    referenceLabel: "Reference",
    referenceShow: "Show",
    empty: "Nothing recorded yet. Add what you book as you book it, and the ribbon above fills in.",
    // The running total: "~¥48,200 at rates from 10 Oct, plus GBP 120 with no rate on record".
    total: {
      jpy: (amount: string, estimate: boolean) => `${estimate ? "~" : ""}¥${amount}`,
      ratesFrom: (day: string) => ` at rates from ${day}`,
      noRate: (currency: string, amount: string, first: boolean) => `${first ? "" : "plus "}${currency} ${amount} with no rate on record`,
      join: ", ",
    },
    ribbon: {
      noDates: "No dates on this trip yet, so there are no nights to cover. Tell Bento Man when you are going.",
      addDates: "Add dates",
      // An arrival date but no leaving date yet: the same way to add it.
      arrivalOnly: "This trip has an arrival date but no leaving date yet, so its nights can't be counted. Tell Bento Man when you leave.",
      // Dates set, but arriving and leaving the same day: nothing to add.
      sameDay: "You arrive and leave on the same day, so there are no nights to cover.",
      heading: (from: string, to: string) => `Where you sleep · ${from}–${to}`,
      covered: (covered: number, total: number) => `${covered} of ${total} nights covered`,
      night: (date: string, booking: string) => `${date}: ${booking}`,
      nothingBooked: (date: string) => `${date}: nothing booked`,
      noCity: "No city yet",
    },
    severity: {
      blocking: "Blocking",
      closing: "Closing",
      worth_knowing: "Worth knowing",
    },
    today: "today",
    daysLeft: (n: number) => `${n} day${n === 1 ? "" : "s"}`,
    dismiss: "Not a problem",
    dismissed: (n: number) => `${n} you said ${n === 1 ? "was" : "were"} not a problem`,
    restore: "Bring it back",
    form: {
      open: "Add a booking",
      title: "Add a booking",
      close: "Close",
      paste: "Paste the confirmation",
      pastePlaceholder: "Paste the confirmation email here.",
      read: "Read it",
      reading: "Reading…",
      // Beside Read it: what pressing it sends, to whom, and what goes first.
      // Matches privacy.sections.bentoMan and lib/vault/redact.ts (a test checks).
      readNote: "Read it takes out the booking references, email addresses, phone numbers and long card or ticket numbers Bento recognises, then sends the rest, names included, to Anthropic (Claude) to fill in the form. The reader sees nothing else of your trip. Delete anything else you'd rather not send. Bento saves nothing until you press Save, so check each field first: the reader can misread an email.",
      readFailed: "Couldn't read that.",
      readStopped: "You changed something while that was being read, so nothing was filled in. Press Read it to try again.",
      kind: "What is it",
      kinds: {
        accommodation: { label: "Somewhere to sleep", hint: "Hotel, ryokan, hostel, apartment" },
        flight: { label: "Flight", hint: "Getting in and out of Japan" },
        transport: { label: "Between cities", hint: "Shinkansen, bus, ferry" },
        activity: { label: "Ticket", hint: "Timed entry, tour, museum" },
        restaurant: { label: "Table", hint: "A reservation" },
        other: { label: "Other", hint: "Anything else" },
      },
      ticketFor: (place: string) => `This is the ticket for ${place}`,
      name: "Name it",
      namePlaceholder: "Hotel Kanra Kyoto",
      provider: "Who with",
      providerPlaceholder: "Booking.com, ANA, JR West",
      checkIn: "Check in",
      checkOut: "Check out",
      starts: "Starts",
      ends: "Ends",
      timeLabel: (label: string) => `${label} time (optional)`,
      noTime: "No time — it shows as the date alone. Add one if you know it.",
      noTimeFromPaste: "The confirmation gave no time. Add one if you know it.",
      from: "From",
      where: "Where",
      noCity: "Not tied to a city",
      to: "To",
      reference: "Booking reference",
      referencePlaceholder: "ABC123",
      referenceNote: "Encrypted before it is stored. Never logged, never sent to Bento Man.",
      cost: "Cost",
      currency: "Currency",
      currencyPlaceholder: "JPY",
      notes: "Anything else",
      notesPlaceholder: "Non-refundable after 14 Nov",
      save: "Save it",
      saving: "Saving…",
    },
    errors: {
      badDate: (which: "start" | "end") => `That ${which} date does not look right. Use the date picker.`,
      noTitle: "Give the booking a name.",
      tooLong: "That's too long. Shorten it and try again.",
      endsBeforeStarts: "That booking ends before it starts.",
      badCost: "Bento can't read that cost. Write it like 12,500 or 12,500.50, without a currency sign.",
      gone: "That booking isn't in this trip any more, so nothing was saved.",
      savedWithoutReference: "Saved, but not the reference: references can’t be stored right now, and a reference is never stored unencrypted.",
      saveUnknown: "Bento couldn't confirm whether that was saved. What you typed is still here. Check your bookings in another tab first (sign in there if it asks), then save again if it's missing.",
      doingSave: "save the booking",
      doingDelete: "delete the booking",
      doingList: "update the list",
    },
  },

  // Ready-made trips (lib/trips/ready-made): a title, a one-line summary and
  // a reason per city on the route. No times, fares or durations: the
  // planner works those out for the traveller's own dates.
  readyMade: {
    trips: {
      "tokyo-highlights": {
        title: "Tokyo highlights",
        summary: "The forest shrine at Meiji Jingu and old Tokyo at Senso-ji, with more of the city between them.",
        reasons: { "tokyo-city": "The sights most first visits start with, the new side of the city and the old." },
      },
      "kyoto-east": {
        title: "Kyoto's east side",
        summary: "Kiyomizu-dera and Gion, and the old streets between them.",
        reasons: { "kyoto-city": "The slopes of Higashiyama: Kyoto's best-known temple and the streets around it." },
      },
      "kyoto-arashiyama": {
        title: "Kyoto: Arashiyama",
        summary: "The bamboo grove and Tenryu-ji, and more of Arashiyama around them.",
        reasons: { "kyoto-city": "Kyoto's western edge, where the hills meet the river." },
      },
      "osaka-day": {
        title: "Osaka in a day",
        summary: "Osaka Castle, and the rest of the day in the city around it.",
        reasons: { "osaka-city": "The castle first, then a city known for its food and its neon." },
      },
      "nara-day": {
        title: "Nara in a day",
        summary: "Todai-ji's Great Buddha and Kasuga Taisha, with the deer park between them.",
        reasons: { "nara-city": "Japan's first capital, and the main sights sit close together in one park." },
      },
      "kamakura-day": {
        title: "Kamakura in a day",
        summary: "The Great Buddha and Tsurugaoka Hachimangu, and the temples between them.",
        reasons: { kamakura: "The old samurai capital by the sea, an easy trip from Tokyo or Yokohama." },
      },
      "yokohama-day": {
        title: "Yokohama in a day",
        summary: "Chinatown, and the harbour and streets around it.",
        reasons: { yokohama: "A port city with a different feel from Tokyo, close enough for a day." },
      },
      "miyajima-day": {
        title: "Miyajima from Hiroshima",
        summary: "Itsukushima Shrine and its floating torii, and more of the island around them.",
        reasons: { miyajima: "The island shrine is a short trip from Hiroshima: train, then the ferry across." },
      },
      "tokyo-2": {
        title: "Tokyo",
        summary: "Senso-ji and old Tokyo on the first day, Meiji Jingu and the west side on the second.",
        reasons: { "tokyo-city": "East Tokyo first, the old city; then the west side, younger and louder." },
      },
      "kyoto-2": {
        title: "Kyoto",
        summary: "Kiyomizu-dera and the east side on the first day, Arashiyama on the second.",
        reasons: { "kyoto-city": "The two halves of Kyoto most people come for, one day each." },
      },
      "tokyo-kamakura-3": {
        title: "Tokyo with Kamakura",
        summary: "Tokyo, with a day by the sea in Kamakura in the middle.",
        reasons: {
          "tokyo-city": "The base: old Tokyo on the first day, the west side on the last.",
          kamakura: "A day trip for the Great Buddha and the temples, back in Tokyo for the night.",
        },
      },
      "tokyo-hakone-3": {
        title: "Tokyo with Hakone",
        summary: "Tokyo, with a day in the mountains at Hakone in the middle.",
        reasons: {
          "tokyo-city": "The base: old Tokyo on the first day, the west side on the last.",
          hakone: "A day trip for the steaming valley at Owakudani, back in Tokyo for the night.",
        },
      },
      "tokyo-nikko-3": {
        title: "Tokyo with Nikko",
        summary: "Tokyo, with a day at the shrines of Nikko in the middle.",
        reasons: {
          "tokyo-city": "The base: old Tokyo on the first day, the west side on the last.",
          nikko: "A day trip for Toshogu, Japan's most decorated shrine, back in Tokyo for the night.",
        },
      },
      "tokyo-fuji-3": {
        title: "Tokyo with Mount Fuji",
        summary: "Tokyo, with a day by the lake below Mount Fuji in the middle.",
        reasons: {
          "tokyo-city": "The base: old Tokyo on the first day, the west side on the last.",
          kawaguchiko: "A day trip to the lakeside for the view of Mount Fuji, back in Tokyo for the night.",
        },
      },
      "kyoto-nara-3": {
        title: "Kyoto with Nara",
        summary: "Kyoto, with a day in Nara in the middle.",
        reasons: {
          "kyoto-city": "Sleep in Kyoto: Kiyomizu-dera on the first day, Fushimi Inari on the last.",
          "nara-city": "A day trip for Todai-ji and the deer, back to Kyoto for dinner.",
        },
      },
      "tokyo-kamakura-yokohama-5": {
        title: "Tokyo, Kamakura and Yokohama",
        summary: "Tokyo as the base, with a day in Kamakura and a day in Yokohama.",
        reasons: {
          "tokyo-city": "One hotel for the whole trip, so no packing up.",
          kamakura: "Temples, the Great Buddha and the sea, as a day trip.",
          yokohama: "Chinatown and the harbour, as a day trip.",
        },
      },
      "osaka-kyoto-nara-5": {
        title: "Osaka, Kyoto and Nara",
        summary: "Land in Osaka, move to Kyoto, and see Nara as a day trip.",
        reasons: {
          "osaka-city": "Where the airport is: Dotonbori on the first evening, the castle the next day.",
          "kyoto-city": "The temples and gardens most people come for.",
          "nara-city": "A day trip from Kyoto for Todai-ji and the deer.",
        },
      },
      "osaka-koyasan-kyoto-7": {
        title: "Osaka, Koyasan, Kyoto and Nara",
        summary: "Osaka, a night in a mountaintop temple, then Kyoto with a day in Nara. Book the temple early and get there in good time: most stays come with a vegetarian dinner, breakfast and morning prayers.",
        reasons: {
          "osaka-city": "Where the airport is: Dotonbori at night, and the castle.",
          "nara-city": "A day trip from Kyoto for Todai-ji and the deer.",
          koyasan: "A night as a temple's guest, and the cedar-shaded cemetery of Okunoin.",
          "kyoto-city": "The finish: Gion, Kiyomizu-dera and the Arashiyama bamboo.",
        },
      },
      "classic-7": {
        title: "Tokyo, Kyoto and Osaka",
        summary: "The classic first visit: Tokyo, then the Shinkansen to Kyoto, with a day in Osaka.",
        reasons: {
          "tokyo-city": "Old and new Tokyo, and a day for the market and the bay.",
          "kyoto-city": "The base for the second half: temples, gardens and the old streets.",
          "osaka-city": "A day trip from Kyoto for the castle and the city around it.",
        },
      },
      "tokyo-hakone-kyoto-7": {
        title: "Tokyo, Hakone and Kyoto",
        summary: "Tokyo, a night among the hot springs in Hakone, then the Shinkansen on to Kyoto.",
        reasons: {
          "tokyo-city": "Old and new Tokyo, and a day for the market and the bay.",
          hakone: "A night in the mountains on the way, with the volcanic valley at Owakudani.",
          "kyoto-city": "Gion, the gates of Fushimi Inari and Arashiyama.",
        },
      },
      "kanazawa-shirakawago-3": {
        title: "Kanazawa and Shirakawa-go",
        summary: "Two nights in Kanazawa, with a day among the thatched farmhouses of Shirakawa-go. Book the bus both ways.",
        reasons: {
          kanazawa: "Your base: the geisha district and one of Japan's great gardens.",
          "shirakawa-go": "A day trip by bus to a mountain village of thatched farmhouses.",
        },
      },
      "tokyo-kanazawa-kyoto-7": {
        title: "Tokyo, Kanazawa and Kyoto",
        summary: "Tokyo, two nights in Kanazawa for its great garden and old quarters, then on to Kyoto.",
        reasons: {
          "tokyo-city": "The start: old Tokyo first, then the west side.",
          kanazawa: "Two nights for Kenrokuen, the geisha district and the samurai lanes.",
          "kyoto-city": "The finish: Gion, Fushimi Inari and the Arashiyama bamboo.",
        },
      },
      "osaka-kobe-3": {
        title: "Osaka and Kobe",
        summary: "Two nights in Osaka, with a day by the harbour and in the old foreign quarter of Kobe.",
        reasons: {
          "osaka-city": "Your base: Dotonbori at night, and the castle.",
          kobe: "A day trip for hillside mansions, Chinatown and the waterfront.",
        },
      },
      "fukuoka-dazaifu-3": {
        title: "Fukuoka and Dazaifu",
        summary: "Two nights in Fukuoka, with a day at the great shrine of Dazaifu.",
        reasons: {
          "fukuoka-city": "Your base: Hakata's old temples, the riverside food stalls at night, the park and the castle ruins.",
          dazaifu: "A day trip for the shrine to the god of learning and the national museum behind it.",
        },
      },
      "kyushu-7": {
        title: "Fukuoka, Nagasaki and Kumamoto",
        summary: "A week in Kyushu: Fukuoka with a day at Dazaifu's great shrine, the harbour city of Nagasaki, and Kumamoto's castle.",
        reasons: {
          "fukuoka-city": "The start: Hakata's old temples, the riverside food stalls, the park and the castle ruins.",
          dazaifu: "A day trip for the shrine to the god of learning.",
          "nagasaki-city": "Two nights for Dejima, the hillside of Western houses, and the Peace Park and museum.",
          "kumamoto-city": "The finish: the great castle and Suizenji's garden.",
        },
      },
      "tokyo-takayama-kyoto-10": {
        title: "Tokyo, Takayama, Kanazawa and Kyoto",
        summary: "Tokyo to Kyoto through the mountains: old-town Takayama, the thatched village of Shirakawa-go, Kanazawa's great garden. Book the mountain buses.",
        reasons: {
          "tokyo-city": "The start: old Tokyo, the west side, the market and the bay.",
          takayama: "A mountain town of wooden lanes, morning markets and a folk village.",
          "shirakawa-go": "A stop among thatched farmhouses, on the bus to Kanazawa.",
          kanazawa: "One of Japan's great gardens, and the samurai and geisha quarters.",
          "kyoto-city": "The finish: Gion, Fushimi Inari and the Arashiyama bamboo.",
        },
      },
      "kansai-hiroshima-7": {
        title: "Kyoto, Himeji, Hiroshima, Osaka and Nara",
        summary: "A loop from Kansai Airport: Kyoto, a day at Himeji Castle on the way to Hiroshima, then back to Osaka and Nara to fly home from Kansai Airport.",
        reasons: {
          "kyoto-city": "The first base, straight from the airport: the east side and Arashiyama.",
          himeji: "A day for the castle and its garden, before going on to Hiroshima.",
          "hiroshima-city": "The Peace Park and its museum.",
          "osaka-city": "The last base, near the airport: Dotonbori, the castle and the flight home.",
          "nara-city": "A day trip from Osaka for Todai-ji and the deer.",
        },
      },
      "tokyo-to-miyajima-10": {
        title: "Tokyo to Hiroshima",
        summary: "Tokyo, Kyoto with Nara, Hiroshima and Miyajima, then a night in Osaka to fly home from Kansai Airport.",
        reasons: {
          "tokyo-city": "Old and new Tokyo, and the market at Tsukiji.",
          "kyoto-city": "The heart of the trip: temples, gardens and Arashiyama.",
          "nara-city": "A day trip from Kyoto for Todai-ji and the deer.",
          "osaka-city": "The last night, near the airport: Dotonbori, then the castle before the flight home.",
          "hiroshima-city": "The Peace Park, and the base for Miyajima.",
          miyajima: "A day trip to the island shrine and its floating torii.",
        },
      },
      "all-nine-14": {
        title: "All nine, at an easy pace",
        summary: "Tokyo with Kamakura and Yokohama, Kyoto with Nara, Hiroshima with Miyajima, then Himeji on the way to Osaka to fly home from Kansai Airport.",
        reasons: {
          "tokyo-city": "The first base, with two day trips from it.",
          kamakura: "A day trip from Tokyo for the Great Buddha and the temples.",
          yokohama: "A day trip from Tokyo for Chinatown and the harbour.",
          "kyoto-city": "The second base, with time to slow down.",
          "nara-city": "A day trip from Kyoto for Todai-ji and the deer.",
          "osaka-city": "The last base, near the airport: the castle, then the flight home.",
          himeji: "A day for the castle and its garden, on the way from Hiroshima to Osaka.",
          "hiroshima-city": "The third base: the Peace Park, then Miyajima.",
          miyajima: "A day trip to the island shrine.",
        },
      },
    },
    // The picker on "Plan a Japan trip" (trips/plan/ready-made-picker.tsx,
    // lib/trips/ready-made/start.ts). Only trips whose every city Bento
    // plans are listed, so nothing here says "not yet".
    picker: {
      intro: "A well-trodden route with the places it's known for. Pick one and Bento plans every day for your dates, with those places kept in. You can change anything after.",
      length: "How many days?",
      days: (n: number) => (n === 1 ? "1 day" : `${n} days`),
      trip: "Pick a trip",
      startDate: "First day",
      startHint: "Bento plans around what's open on each day, so it needs your real dates.",
      people: "How many of you?",
      submit: "Start this trip",
      pending: "Planning your days…",
      // Saved in the trip's chat with the plan, as the first message.
      started: (title: string) => `Started from the ready-made trip “${title}”. The route and every day are planned for your dates, with the trip's main places pinned. Re-plan any day, or ask me to change something.`,
      errors: {
        trip: "Pick one of the trips.",
        startDate: "Pick the first day of your trip.",
        past: "That day has already gone in Japan. Pick a first day from today on.",
        tooManyTrips: (cap: number) => `You have ${cap} trips, the most Bento keeps. Delete one you no longer need, then start this one.`,
        notYet: "That trip can't be started right now. Pick another one.",
        // A start that puts one of the trip's must-see places on a day it is
        // closed (ready-made/closed.ts).
        closedYearly: (name: string, range: string, day: string) => `${name} is closed ${range} every year, and this start puts it on ${day}.`,
        closedWeekly: (name: string, weekday: string, day: string) => `${name} is closed on ${weekday}s, and this start puts it on ${day}.`,
        closedDate: (name: string, day: string) => `${name} is closed on ${day}, the day this start puts it on.`,
        // After them: the nearest start that keeps every must-see open, or
        // (none within two months either way) a plain ask.
        closedNearest: (day: string) => `The nearest first day that works is ${day}.`,
        closedPickAnother: "Pick another first day.",
        // A ride on the way shut for the season; `line`: what `notRunning` says.
        closedRide: (line: string, day: string) => `${line}. This start puts it on ${day}. Pick another first day.`,
        failed: "That trip didn't start. Try again in a moment.",
        create: "start the trip",
      },
    },
  },

  // Sentences the planner builds: why a stop was chosen, what was left out,
  // what doesn't fit. Bento Man reads these too, so they stay factual.
  plan: {
    weekdays: {
      0: "Sunday", 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday",
    },
    ordinals: { 1: "first", 2: "second", 3: "third", 4: "fourth", 5: "fifth", 6: "sixth" },
    ordinal: (n: number) => `${n}th`,
    seasons: { sakura: "cherry blossom", koyo: "autumn colour" },
    // What a place costs, as a band (engine/cost-band.ts): prices change too
    // often to promise a figure.
    costBand: {
      free: "free",
      under500: "under ¥500",
      to1500: "¥500–1,500",
      to3000: "¥1,500–3,000",
      over3000: "over ¥3,000",
    },
    // What a traveller can say they like. The label also finishes "matches …" under a stop, in lower case.
    interests: {
      shrines: { label: "Shrines & temples", hint: "Fushimi Inari, Todai-ji, Koyasan" },
      history: { label: "History & castles", hint: "Himeji, Matsumoto, Hiroshima" },
      nature: { label: "Nature & landscape", hint: "Gardens, gorges, mountains" },
      food: { label: "Food & drink", hint: "Markets, izakaya, ramen, sake" },
      onsen: { label: "Onsen", hint: "Hot springs and ryokan" },
      art: { label: "Art & museums", hint: "Naoshima, teamLab, craft" },
      popculture: { label: "Anime & pop culture", hint: "Akihabara, Ghibli, game centres" },
      shopping: { label: "Shopping", hint: "Depachika, vintage, stationery" },
      nightlife: { label: "Nightlife", hint: "Bars, live houses, late izakaya" },
      offbeat: { label: "Off the beaten path", hint: "Places most visitors miss" },
    },
    // Joins the clauses below into one sentence: "Matches food; quiet if you're there early."
    clauseJoin: "; ",
    clauseEnd: ".",
    and: " and ",
    or: " or ",
    // A best window, as busyNow names it.
    window: { before: (time: string) => `before ${time}`, after: (time: string) => `after ${time}` },
    reasons: {
      matches: (interests: string) => `matches ${interests}`,
      signature: "the one first-timers regret missing",
      // Typical timing, never a forecast: the peak moves by a week or more from year to year.
      inSeason: (season: string) => `usually at its best around now — ${season}`,
      hidden: "most visitors miss it",
      repeat: (nth: string, category: string) => `your ${nth} ${category} today`,
      quietEarly: "quiet if you're there early",
      busyEarly: "busy — go early",
      busyAllDay: "busy at any hour",
      effort: "more effort than you said you wanted",
      mightSkip: (why: string) => `you might skip it: ${why}`,
      pricey: (band: string) => `pricey for your budget here (${band})`,
      // Only on a day planned under cover for rain the traveller mentioned:
      // about the place, never the weather.
      partlyOpen: "partly in the open air",
      inTheOpen: "in the open air",
      // Added by the scheduler.
      opensAt: (time: string) => `opens at ${time}`,
      opensAtWait: (time: string) => `opens at ${time}, so a short wait`,
      beforeCrowd: (time: string) => `starting ${time}, before it fills`,
      // Only when no start on this day reaches a quiet window: a travel day
      // that arrives after it, or a place that opens after it.
      busiestHour: "busy at this hour, and unavoidable today — it's worth the crowd",
      // A quiet window the day could have reached but this stop misses.
      busyNow: (quiet: string) => `busy at this hour. It's quieter ${quiet}`,
      afterCrowd: (time: string) => `after ${time}, when it empties out`,
      // A place whose every best window is the evening (Pontocho, Dotonbori).
      evening: "planned for the evening, its best time",
      // A place whose booking is recommended: said on the stop, whenever the
      // trip is. The lead is how far ahead to book, not a release date.
      bookAhead: (lead: number | null) => lead === 1 ? "book a day ahead" : lead ? `book about ${lead} days ahead` : "book ahead",
      // A performance (category "performance"): the plan's time is a guess at a slot.
      setTimes: "shows start at set times, so check the programme and fit the day to yours",
    },
    // Why a place was left out of a day.
    leftOut: {
      notCovered: "I don't know this place well enough yet to plan around it",
      unchecked: "nobody has checked this record yet, so I won't plan on it",
      noDuration: "no verified duration on record",
      alreadyPlanned: "already in the trip on another day",
      excluded: (what: string) => `you said never: ${what}`,
      // A day planned under cover for rain the traveller mentioned (Bento has
      // no forecast).
      outdoors: "in the open air, and this day is planned under cover",
      // All of them in one line, first, on a day planned for rain.
      outdoorsAll: "Places in the open air",
      outdoorsMany: (names: string, more: number) => `left out of a day planned for rain: ${names}${more ? `, and ${more} more` : ""}`,
      notSuitable: (need: string) => `marked as one to skip for ${need}`,
      closed: (weekday: string) => `closed on ${weekday}s`,
      closedDate: "closed on this date",
      closedYearly: (range: string) => `closed ${range} every year`,
      manyClosed: (weekday: string) => `many of its shops close on ${weekday}s`,
      afterDark: (end: string) => `a trail to finish in daylight, by about ${end}, and the day reaches it too late — it would end in the dark`,
      needsTicket: (lead: number | null) => `needs a ticket booked${lead ? ` about ${lead} days ahead` : ""} — none recorded`,
      clash: (other: string) => `best kept for a different day from ${other}`,
      noTime: (visit: number, travel: number, left: number) => `needs ${visit} min plus ${travel} min travel; ${left} min left in the day`,
      far: (extra: number) => `far from the rest of the day (+${extra} min)`,
      lowScore: (score: string) => `scored ${score} — not enough to earn a slot`,
      further: (extra: number) => `further from the rest of the day (+${extra} min)`,
      slightlyLower: (why: string) => `scored a little lower: ${why}`,
      closesBefore: (closes: string, arrive: string, visit: number) => `closes at ${closes}; you'd arrive at ${arrive} and need ${visit} min`,
      makesPinLate: (pinned: string) => `left out to leave time to reach ${pinned} before it closes`,
      makesWalkLate: (walk: string) => `left out to leave time for ${walk}`,
      walkMissesRide: (at: string) => `it would end too late for the last ride out, at ${at}`,
      slowWalkMissesRide: (at: string) => `at a slower pace it could end too late for the last ride out, at ${at}`,
      eveningOnly: (from: string) => `best after ${from}, and this day ends before then`,
      opensLater: (opens: string, wait: number) => `opens at ${opens}, and the day would wait ${wait} min for it`,
      comesBack: (near: string) => `left out so the day doesn't cross town and come back to ${near}`,
      outOfWay: "out of the way of the rest of the day",
      noArrival: "you can't get there in time that day",
      pastDayEnd: (end: string) => `the day would run past ${end}`,
    },
    // Notes under a planned day.
    warnings: {
      pinnedAnyway: (name: string, why: string) => `${name} is pinned but ${why} — kept because you pinned it`,
      // A place most of whose shops shut that weekday, kept in the day.
      manyClosed: (name: string, weekday: string) => `Many shops at ${name} close on ${weekday}s; some stay open, so check the ones you want before you go`,
      // A kept hike the day reaches too late for daylight.
      afterDark: (name: string, end: string) => `${name} should be finished in daylight, by about ${end}; this day gets there too late and would end in the dark`,
      noTrainData: (min: number, from: string, to: string) => `About ${min} min — no train data between ${from} and ${to} yet`,
      noStation: (name: string, min: number) => `${name} has no station in Bento's train data yet — legs to it are estimated at ${min} min`,
      noRoute: (from: string, to: string, min: number) => `No route between ${from} and ${to} in Bento's train data yet — estimated at ${min} min`,
      pinnedMissing: (name: string | null) => `${name ?? "A place you pinned"} isn't among the places Bento has for this day's city, so this pinned stop is left out`,
      eveningMissed: (name: string, from: string, closes: string) => `${name} is at its best after ${from}, but it closes at ${closes}, too soon to visit then — planned by day because you pinned it`,
      // A pinned evening stop the day waits over two hours for.
      freeTime: (until: string, name: string) => `Free time until ${until}, when ${name} is at its best`,
      liftedStart: (at: string, from: string) => `This day now starts about ${at}, after you could arrive from ${from}. Say a start time to change it`,
      // The trip's booked arrival on its first day (`booked-arrival.ts`).
      // `allow`: the time Bento allows after it, "2h 30m"; `onward`: the
      // train on from the city it lands in; `there`: a day trip's train there.
      bookedArrival: (from: string, lands: string, kind: "flight" | "ride", allow: string, onward: { from: string; to: string; time: string } | null = null, there: string | null = null) =>
        `Nothing is planned before ${from}: ${kind === "flight"
          ? `your flight lands at ${lands}${onward ? ` in ${onward.from}` : ""}, and Bento allows ${allow} to leave the airport and get into ${onward ? onward.from : "the city"}${onward ? `, then ${onward.time} by train to ${onward.to}` : ""}`
          : `your booked ride gets in at ${lands}, and Bento allows ${allow} to reach where you're staying`}${there ? `, then ${there} to get to this day's city` : ""}. Say a start time to change it`,
      arrivalTimeUnknown: (start: string, kind: "flight" | "ride") =>
        `Your bookings don't say when your ${kind === "flight" ? "flight lands" : "booked ride gets in"}, so this day is planned from ${start} as if you were already here. Add that time to the booking, or say when to start`,
      beforeBookedArrival: (start: string, there: string, kind: "flight" | "ride") =>
        `This day starts at ${start}, before you could be in the city after your ${kind === "flight" ? "flight" : "booked ride"} (about ${there})`,
      /** Nothing fits after the arrival: the day is for arriving. */
      arrivalNoTime: (lands: string, kind: "flight" | "ride") =>
        `Your ${kind === "flight" ? "flight lands" : "booked ride gets in"} at ${lands}, so this day is for arriving: nothing is planned after it. Say a start time to plan something anyway`,
      // A day planned for rain the traveller mentioned, in a city with too
      // little under cover to fill it. About the places, never the weather.
      // Each level by name, so nothing partly in the open is said to be under a roof.
      littleUnderCover: (city: string, indoor: string, partly: string, open: string) =>
        `${city} has little under cover. Under a roof: ${indoor || "nothing that fits this day"}${partly ? `. Partly in the open: ${partly}` : ""}. In the open: ${open}`,
      beforeArrival: (start: string, arrive: string) => `This day starts at ${start}, before you could arrive from your last stay (about ${arrive}, after checking out and the train)`,
      /** A local bus on a hop inside the day, after its last of the day. */
      lastBusGone: (from: string, to: string, at: string) => `The last bus from ${from} to ${to} Bento plans on leaves at ${at}, before you get there: take a taxi`,
      /** The same for a train or a boat, with no other way. */
      lastRideGone: (from: string, to: string, at: string) => `The last ride from ${from} to ${to} Bento plans on leaves at ${at}, before you get there: do this stop sooner, or on another day`,
      /** A bus on a date with no published times. */
      busWaitGuessed: (from: string, to: string, min: number) => `Bento has no bus times from ${from} to ${to} for this date: the ${min}-minute wait is a guess, so check them`,
      /** The day's last stop, when the way back to the last ride is by taxi. */
      busTimesUnknown: (name: string) => `Bento has no bus times for ${name} on this date: check the last bus back before you rely on the last ride out`,
      taxiBack: (name: string, at: string) => `The last bus back from ${name} leaves at ${at}, before you're done there: take a taxi to make the last ride out`,
      missesLastRide: (name: string, at: string) => `${name} ends too late: leave by ${at} for the last ride out Bento plans on`,
      /** A flight, boat or bus on the way that has gone by the time they are
       *  there. `by`: when setting out would catch it; null when that is too
       *  early to ask. */
      missedRide: (from: string, to: string, leaves: string, setOut: string, by: string | null, dayTrip = false) =>
        `The ${leaves} from ${from} to ${to} is the last of the day Bento plans on, and setting out around ${setOut} you would miss it. ${dayTrip
          ? by ? `Set out by about ${by}, or give it a night of its own` : "It can't be done as a day trip"
          : `${by ? `Set out by about ${by}, or break` : "Break"} the journey with a night on the way`}`,
      /** `why`: one of the three below. `timed`: the day starts from it. */
      setOutEarly: (by: string, from: string, to: string, leaves: string, why: string, timed: boolean) =>
        `Set out by about ${by} for the ${leaves} from ${from} to ${to}${why}${timed ? ". This day is timed from it" : ""}`,
      earlyForLast: ", the last of the day Bento plans on",
      earlyOrWait: (usual: string, next: string) => `: setting out around ${usual} you would wait for the ${next}`,
      earlyOrMiss: (usual: string, leaves: string, from: string, to: string) => `: setting out around ${usual} you would miss the ${leaves} from ${from} to ${to}, the last of the day Bento plans on`,
      longWait: (setOut: string, from: string, to: string, leaves: string, hours: number) =>
        `From a ${setOut} start, the next from ${from} to ${to} Bento plans on is at ${leaves}: about ${hours} hours of waiting, so there is time where you wake up first`,
      /** A ride shut for part of every year; `range`: "16 Nov – 16 Apr". */
      notRunning: (mode: string, from: string, to: string, range: string) =>
        `The ${mode === "bus" ? "bus" : mode === "ferry" ? "boat" : mode === "flight" ? "flight" : "train"} from ${from} to ${to} doesn't run ${range}, so this journey can't be made on this date`,
      arrivesAfterMidnight: (setOut: string) => `Setting out around ${setOut}, this journey arrives after midnight. Break it with a night on the way`,
      beforeDayTripArrival: (start: string, arrive: string) => `This day starts at ${start}, before you could get there (about ${arrive})`,
      moveUnknown: (min: number) => `This day allows ${Math.floor(min / 60)}h ${min % 60}m for the move: checking out, the train and leaving your bags. Bento doesn't have this train's time yet, so check it`,
      opensLate: (name: string, time: string, wait: number) => `${name} opens at ${time} — the day waits ${wait} min for it`,
      pinnedLate: (name: string, pinned: string, reached: string) => `${name} is pinned for ${pinned} but the day only reaches it by ${reached}`,
      // `varies`: its hours change with the season and this is the shortest
      // (copy.print.hoursVary). `earlier`: an earlier start would fit the visit.
      pinnedPastClosing: (name: string, closes: string, varies: boolean, earlier: boolean) =>
        `${name} ${varies ? `may close as early as ${closes} (its hours change with the season)` : `closes at ${closes}`}, before this visit ends: ${earlier ? "start it earlier or check the hours" : varies ? "the visit is longer than its shortest opening hours, so check its hours for your date" : "the visit is longer than its opening hours"}`,
      pinnedPastMidnight: (name: string) => `${name} runs past midnight on this plan`,
      hoursNotFitted: "Some places could not be fitted to their opening hours",
      unpriced: (n: number) => n === 1
        ? "One ride's fare isn't in Bento yet, so the day's cost leaves it out"
        : `${n} rides' fares aren't in Bento yet, so the day's cost leaves them out`,
      // After a traveller's own edit.
      noRouteAssumed: (from: string, to: string, min: number) => `No route on record from ${from} to ${to} — assumed ${min} min`,
      // The leg to or from a stop the traveller named that Bento doesn't know.
      uncheckedLeg: (min: number) => `Travel time unknown — the day allows ${min} min`,
      pinnedShort: (name: string, pinned: string, prevEnds: string, short: number) => `${name} is pinned at ${pinned} but the previous stop runs until ${prevEnds} — ${short} min short`,
      opensWait: (name: string, time: string, wait: number) => `${name} opens at ${time} — ${wait} min wait`,
      closesDuring: (name: string, closes: string, ends: string, varies = false) =>
        `${name} ${varies ? `may close as early as ${closes} (its hours change with the season)` : `closes at ${closes}`}; this visit runs to ${ends}`,
      // The date's own, earlier closing (a short New Year day).
      closesDuringDated: (name: string, closes: string, ends: string) => `${name} closes early this day, at ${closes}; this visit runs to ${ends}`,
      overDay: (over: string, hours: number) => `${over} over a ${hours}-hour day`,
    },
    // A place the traveller adds by hand (engine/fit.ts). The problems say
    // why it doesn't fit the day as it stands; the praise says what is true
    // and good about it there. Each comes from the engine's own facts, with
    // the planner's own lines (leftOut, reasons) wherever one already says it.
    fit: {
      // A saved first-day stop before the booked arrival and the time Bento
      // allows after it (`savedDayProblems`).
      beforeBookedArrival: (lands: string, kind: "flight" | "ride", there: string) =>
        `this is before your ${kind === "flight" ? "flight lands" : "booked ride gets in"} (${lands}) and you could be in the city, about ${there}`,
      overDay: (over: string, budget: string) => `the day would run ${over} over its ${budget}`,
      moreOver: (more: string, over: string) => `the day is already ${over} over, and this adds ${more}`,
      pushesClosing: (name: string, closes: string) => `${name} would then run past its closing at ${closes}`,
      pushesPin: (name: string, pinned: string) => `you'd reach ${name} after ${pinned}, the time it's pinned for`,
      eveningWait: (from: string, reached: string) => `it's an evening place, at its best after ${from}, and the day's other stops are done by ${reached}`,
      outOfWay: (from: string, to: string, km: string) => `it takes the day ${km} km out of its way between ${from} and ${to}`,
      onTheWay: (from: string, to: string) => `it's on your way between ${from} and ${to}`,
      walkFrom: (min: number, from: string) => `${min} min on foot from ${from}`,
      missesLastRide: (at: string) => `ends too late: leave by ${at} for the last ride out Bento plans on`,
      busTimesUnknown: () => "Bento has no bus times for this stop on this date: check the buses there and back",
      taxiBack: (at: string) => `the last bus back leaves at ${at}, before you're done here: take a taxi to make the last ride out`,
      // A saved evening-only stop timed before its evening (savedDayProblems).
      beforeEvening: (from: string) => `planned before its evening, which starts at ${from}`,
      // `dated`: these are the date's own hours (a short New Year day), not the usual ones.
      beforeOpening: (opens: string, dated: boolean) => dated ? `opens later this day, at ${opens}, after this visit starts` : `opens at ${opens}, after this visit starts`,
      // Named parts of an open place shut on the stop's date (part closures,
      // savedDayProblems): "open, but its Ninomaru Palace is shut that day".
      partsShut: (parts: string[]) =>
        `open, but its ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]} ${parts.length > 1 ? "are" : "is"} shut that day`,
    },
    // Routes between cities.
    route: {
      canPlan: {
        deep: "can build full days here",
        outline: "can suggest places here but won't claim a day is complete",
        stub: "doesn't know this place well enough yet to plan days here",
      },
      noLeg: (from: string, to: string) => `${from} → ${to} · not in Bento's train data yet`,
      tooManyCities: (cities: number, nights: number, perCity: string) => `${cities} cities in ${nights} nights is ${perCity} nights per city — every second day is a moving day`,
      movingShare: (pct: number) => `${pct}% of waking time spent moving`,
      shortStops: (perCity: string) => `${perCity} nights per city leaves one full day in the shorter stops`,
      notCovered: (city: string) => `Bento doesn't know ${city} well enough yet to plan days there`,
      unknownLegs: (n: number) => `${n} leg${n === 1 ? "" : "s"} not in Bento's train data yet, so the train time is incomplete`,
      nightsMismatch: (trip: number, route: number) => `the trip has ${trip} nights and this route uses ${route}`,
      hours: (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}m` : `${min} min`),
      oneCity: (city: string, nights: number) => `${city}, ${nights} night${nights === 1 ? "" : "s"}, no city changes.`,
      oneCityUnnamed: "One city",
      arithmetic: (cities: number, nights: number, perCity: string, changes: number, changeHours: number, train: string, moving: string, pct: number, flies = false) =>
        `${cities} cities in ${nights} nights is ${perCity} nights per city. ` +
        `${changes} city change${changes === 1 ? "" : "s"} at about ${changeHours} hours each (check out, station, check in) ` +
        `plus ${train} ${flies ? "travelling between cities" : "on trains"} is ${moving} moving — about ${pct}% of your waking time.`,
      // The proposal header: "Kyoto, 4 nights → Nara, day trip".
      summaryCity: (city: string, nights: number) => `${city}, ${nights} night${nights === 1 ? "" : "s"}`,
      summaryDayTrip: (city: string) => `${city}, day trip`,
      suggestions: {
        kyoto: "The reason most people come. Temples, gardens, and the two mornings that make the trip.",
        osaka: "Where the airport is, and the food. Two nights is enough; it is a base, not a sight.",
        nara: "A day trip from Kyoto: the deer and Todai-ji, back for dinner. Bento Man can give the train.",
        hiroshima: "The Peace Park in the morning, Miyajima in the afternoon. Worth the Shinkansen.",
        himeji: "On the line to Hiroshima. Get off, see the castle, get back on.",
        tooShort: "Too short to move. One city, done properly.",
        kyotoNara: "Kyoto with a day in Nara. Osaka is close enough for an evening if you want one.",
        osakaKyoto: "Land in Osaka, move to Kyoto. Nara as a day trip.",
        hiroshimaHistory: "Hiroshima earns its two nights for someone who likes history.",
        hiroshimaOptional: "Hiroshima is the one long move. Skip it and give Kyoto the nights if trains are not your thing.",
        full: "The full corridor. Himeji is a stop on the way to Hiroshima, not a night.",
      },
    },
    // A day proposal's one-line summary: "4 stops · 6h 20m active · ~¥2,400".
    day: {
      stops: (n: number) => `${n} stop${n === 1 ? "" : "s"}`,
      added: (n: number) => `${n} added`,
      removed: (n: number) => `${n} removed`,
      // A saved place whose name Bento can't show.
      savedStop: "A saved stop",
      moved: (n: number) => `${n} moved`,
      noChange: "no change",
      summary: (changes: string, active: string, yen: string, estimate: boolean) => `${changes} · ${active} active · ${estimate ? "~" : ""}¥${yen}`,
      days: (n: number) => `${n} day${n === 1 ? "" : "s"}`,
      join: " · ",
    },
    dates: {
      none: "no dates",
      unknown: "?",
      range: (from: string, to: string) => `${from} – ${to}`,
      rangeNights: (range: string, nights: number) => `${range} (${nights} night${nights === 1 ? "" : "s"})`,
      summary: (dates: string) => `Dates → ${dates}`,
      // Refusals when the dates change.
      endBeforeStart: "The end date is before the start date.",
      tooShort: (route: number, trip: number) => `Your route is ${route} nights, and those dates are only ${trip}. Shorten the route first, or pick dates with at least ${route} nights.`,
      daysOutside: (days: string) => `You have day plans that would fall outside the new dates (${days}). Clear those days first, or keep the trip longer.`,
      closedOn: (name: string, weekday: string, day: string) => `${name} is closed on ${weekday}s, and would land on ${day}`,
      closedDate: (name: string, day: string) => `${name} is closed on ${day}`,
      // That date's regular hours, when the visit fitted the date it left (its own hours, 0046).
      outsideHours: (name: string, day: string, opens: string | null, closes: string | null) =>
        `${name} ${opens && closes ? `is open ${opens}–${closes}` : opens ? `opens at ${opens}` : `closes at ${closes}`} on ${day}, and its planned visit wouldn't fit ${opens && closes ? "them" : "that"}`,
      // That date's own, shorter hours (a short New Year day, 0046).
      shortHours: (name: string, day: string, opens: string, closes: string) => `${name} keeps shorter hours on ${day} (${opens}–${closes}), and its planned visit wouldn't fit them`,
      closedYearly: (name: string, range: string, day: string) => `${name} is closed ${range} every year, and would land on ${day}`,
      noTicket: (name: string, day: string) => `${name} needs a ticket, and none is recorded for ${day}`,
      breaks: (conflicts: string, more: number) => `Moving the dates would break your day plans: ${conflicts}${more ? `; and ${more} more` : ""}. Re-plan or clear those days first, then change the dates.`,
      conflictJoin: "; ",
      routeLonger: (route: number, trip: number) => `the route is ${route} nights and the trip is now ${trip}`,
      changedWhileOpen: "the trip dates changed while this was open. Ask again.",
      changedMeanwhile: "the trip dates changed in the meantime. Check them and try again.",
      /** A date change refused twice because the plan itself (its stops or route) kept changing while it was worked out (0054). The Edit trip form shows it; Bento Man is never sent it. */
      planChangedMeanwhile: "your plan changed in the meantime, so the dates weren't moved. Check it and try again.",
      /** A date change whose save couldn't be confirmed (the database didn't answer in time). */
      outcomeUnknown: "We couldn't confirm whether the change was saved. Check the trip's dates before changing them again.",
    },
    // Trains and walks.
    transit: {
      yen: (amount: string, estimate: boolean) => `${estimate ? "~" : ""}¥${amount}`,
      walk: (from: string, to: string, min: number) => `Walk · ${from} → ${to} · ${min} min`,
      walkOnly: (min: number) => `Walk · ${min} min`,
      /** A walk straight between two places, estimated from where they are:
       *  the walk is sure, the minutes are near enough. */
      walkStraight: (min: number) => `Walk · about ${min} min`,
      nonstop: "nonstop",
      stops: (n: number) => `${n} stops`,
      /** A leg's own fare where a through fare over two trains applies. */
      fareAlone: (fare: string) => `${fare} on its own`,
      /** JR's through fare over two trains: one base fare and each train's
       *  seat charge, less than the two fares on their own. */
      twoTrainFare: (from: string, to: string, total: string, saving: string) =>
        `Through fare ${from} → ${to}: ${total}, ${saving} less than the two on their own`,
      ride: (line: string, from: string, to: string, stops: string, min: number, fare: string, notes: string) =>
        `${line} · ${from} → ${to} · ${stops} · ${min} min${fare ? ` · ${fare}` : ""}${notes ? ` — ${notes}` : ""}`,
      /** A flight: its scheduled time and the time at the airports apart,
       *  so the traveller sees where the hours go. The fare is a typical one. */
      flight: (line: string, from: string, to: string, flight: string, airports: string, fare: string, notes: string) =>
        `${line} · ${from} → ${to} · ${flight} flight, plus about ${airports} at the airports${fare ? ` · ${fare}` : ""}${notes ? ` — ${notes}` : ""}`,
      noteJoin: "; ",
      duration: (h: number, m: number) => (h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m} min`),
      faresMissing: (n: number) => `${n === 1 ? "a fare" : `${n} fares`} not in Bento yet`,
      farePlusMissing: (fare: string, missing: string) => `${fare} + ${missing}`,
      fareMissing: "fare not in Bento yet",
      free: "free",
      changes: (n: number) => (n === 0 ? "no changes" : n === 1 ? "1 change" : `${n} changes`),
      summary: (from: string, to: string, duration: string, fare: string, changes: string) => `${from} → ${to} · ${duration} · ${fare} · ${changes}`,
      /** In place of a local bus that has gone. */
      taxiFor: (from: string, to: string, at: string) => `a taxi from ${from} to ${to} (the last bus leaves at ${at}; Bento doesn't know the taxi fare)`,
      door: (walkTo: number, station: string, legs: string, walkFrom: number) => `Walk ${walkTo} min to ${station}, ${legs}, walk ${walkFrom} min`,
      /** As `door`, with one end's walk a straight line from positions, an estimate. */
      doorStraightTo: (walkTo: number, station: string, legs: string, walkFrom: number) => `Walk about ${walkTo} min to ${station}, ${legs}, walk ${walkFrom} min`,
      doorStraightFrom: (walkTo: number, station: string, legs: string, walkFrom: number) => `Walk ${walkTo} min to ${station}, ${legs}, walk about ${walkFrom} min`,
      legJoin: ", then ",
    },
    // What a rail-pass check couldn't settle, one line per ride or fare.
    passes: {
      ride: (from: string, to: string, line: string) => `${from} → ${to} (${line})`,
      lineJoin: ", ",
      unpriced: (ride: string) => `${ride}: Bento doesn't have this fare yet.`,
      notModelled: (ride: string) => `${ride}: Bento can't tell whether the pass covers all of this train.`,
      partRun: (ride: string) => `${ride}: one fare, and the pass covers only part of it.`,
      // A day's travel Bento couldn't work out, so its trains aren't counted.
      unknownStop: (name: string) => `Travel to and from ${name}: Bento doesn't know where this stop is.`,
      noTravel: (from: string, to: string) => `${from} → ${to}: Bento couldn't work out this journey.`,
      noStation: (name: string) => `Travel to and from ${name}: Bento has no station for this stop, so its trains aren't counted.`,
    },
    // The vault's "what's missing" cards.
    gaps: {
      inCity: (city: string) => ` in ${city}`,
      runsThrough: (title: string, day: string) => `${title} runs through the ${day}`,
      startsOn: (title: string, day: string) => `${title} starts on the ${day}`,
      oneNight: (day: string) => `the night of ${day}`,
      nights: (n: number, from: string, to: string) => `${n} nights, ${from} to ${to}`,
      noBed: (span: string, where: string) => `You have nowhere to sleep on ${span}${where}.`,
      between: (parts: string) => `${parts}. Nothing covers the nights in between.`,
      betweenJoin: " and ",
      noBedInCity: (city: string, nights: number) => `Your route has you in ${city} ${nights === 1 ? "that night" : "those nights"}, and no accommodation is recorded.`,
      noBedNoCity: "No accommodation is recorded, and the route does not say where you are.",
      addBooking: "Add a booking",
      askBentoMan: "Ask Bento Man",
      askWhereToStay: (day: string) => `Where should we stay on ${day}?`,
      noMove: (from: string, to: string, day: string | null) => `Nothing booked for ${from} to ${to}${day ? ` on the ${day}` : ""}.`,
      noMoveDetail: "Local trains need no booking, and many faster ones can be bought on the day. Some are reserved seats only, so check the train or bus your plan takes. Book ahead if you have a large case, or if it is a peak week.",
      noFlightDetail: "The plan goes by air here, and a flight has to be booked. Fares usually rise and seats sell out closer to the day, so book it early, then add it here.",
      askHowToGet: (from: string, to: string) => `How do we get from ${from} to ${to}?`,
      ticketNeeded: (name: string) => `${name} needs a ticket booked in advance, and none is recorded.`,
      ticketDetail: (day: string, lead: number | null, window: string | null) =>
        `It is on your ${day}.${lead ? ` These release about ${lead} days ahead${window ? `, and that window is ${window}` : ""}.` : ""} The planner will leave it out of the day until a booking exists.`,
      windowGone: "gone",
      windowClosing: (days: number) => `${days} days from closing`,
      askAboutTicket: (name: string) => `Tell me about booking ${name}.`,
      ticketSoon: (name: string) => `${name} is worth booking ahead, and the window is closing.`,
      ticketSoonDetail: (day: string, when: string, lead: number) => `It is on your ${day}, ${when}, and it usually wants about ${lead} days' notice. Walking up often works; it is not a certainty.`,
      today: "today",
      daysAway: (n: number) => `${n} day${n === 1 ? "" : "s"} away`,
      noFlights: "No flights recorded.",
      noFlightsDetail: "Bento does not book flights or fetch them from anywhere. Add yours here, then put it in its day: it sits there at its booked time, and a stop that clashes with it is flagged.",
      // A booking for a stop that is now planned on another date (two days
      // swapped, say). The booking itself never changes.
      bookingMoved: (title: string, booked: string, name: string, now: string) => `${title} is booked for ${booked}, but ${name} is now on ${now}.`,
      bookingMovedDetail: "The booking hasn't changed. Move the stop back to its day, or change the booking with whoever you made it with.",
      askBookingMoved: (title: string, booked: string, name: string, now: string) => `${title} is booked for ${booked}, but ${name} is now on ${now}. What should I do?`,
    },
    // The Bookings page's luggage cards: big cases on the Shinkansen, and
    // sending bags ahead.
    luggage: {
      bigCaseTitle: (from: string, to: string, day: string) => `${from} → ${to}, ${day}: got a big case?`,
      sendTitle: (from: string, to: string, day: string) => `${from} → ${to}, ${day}: travel light?`,
      bigCase: (line: string) => `This trip uses the ${line}. A case over 160 cm (length + width + height) needs a seat with luggage space, booked ahead at no extra cost.`,
      check: "If your train is a Shinkansen, a case over 160 cm (length + width + height) may need a seat with luggage space. Check when you book.",
      orSend: (day: string) => `Or send it ahead from your hotel, by ${day}.`,
      send: (day: string) => `You can send your bags ahead from your hotel, by ${day}.`,
    },
  },

  // Messages from the servers behind the chat and the confirmation reader.
  server: {
    signInFirst: "Sign in first.",
    // An account with no "I'm 18 or older" on record (lib/account/adult.ts):
    // reloading the page asks it, once.
    adultsOnly: `Bento's AI features are for adults. Reload the page and you'll be asked, once, whether you're ${MIN_AGE} or older.`,
    bodyTooLarge: "That's too much text to send at once.",
    chatEmpty: "Say something, up to 2000 characters.",
    slowDown: "Slow down a little — try again in a moment.",
    chatOff: "Bento Man isn't available on this site yet.",
    tooSlow: "Bento Man took too long to answer. Try again, or ask for a smaller step.",
    keyRejected: "Bento Man can't sign in to its model right now. Try again later.",
    outOfRequests: "Bento Man has used up its requests for now. Try again later.",
    overloaded: "Bento Man's model is overloaded right now. Try again in a minute.",
    busy: "Bento Man is busy — try again in a minute.",
    failedWith: (status: number) => `Bento Man hit an error (${status}). Try again.`,
    notYourTrip: "That trip isn't yours, or doesn't exist.",
    failed: "Something went wrong on the way to Bento Man. Try again.",
    // The month's AI budget, this traveller's or everyone's, can't cover the
    // call: used up, or too little left for a long conversation's next call.
    // Plain lines, not functions, so analytics can name them (`reasonOf`).
    capUser: `Not enough of your Bento Man budget is left this month for this, so he can't answer. It ${BACK_WHEN}. ${STILL_WORKS}`,
    capGlobal: `Not enough of Bento Man's shared budget is left this month for this, so he can't answer. It ${BACK_WHEN}. ${STILL_WORKS}`,
    pasteFirst: "Paste the confirmation text first.",
    tooManyPastes: "That's a lot of confirmations at once. Try again in a moment.",
    readerOff: "Reading confirmations isn't available on this site. Fill the form in by hand.",
    readerCapped: `Bento can't read this just now: not enough of this month's AI budget is left. Fill the form in by hand; saving works as usual. Reading ${BACK_WHEN}.`,
    readFailed: "Couldn't read that one. Fill the form in by hand.",
    readError: "Something went wrong reading that. Fill the form in by hand.",
    readTooShort: "There is not enough here to read.",
    readRefused: "That text could not be read.",
    readEmpty: "Nothing came back. Enter the booking by hand.",
    readNotBooking: "That did not come back as a booking. Enter it by hand.",
    readNotBookingShape: "That did not look like a booking. Enter it by hand.",
    fromTo: "Pick where you're starting and where you're going.",
    noRoute: (from: string, to: string) => `No route from ${from} to ${to}.`,
  },

  settings: {
    title: "Settings",
    // The main page is a short list: each row says what's set now and opens
    // its group's own page.
    rows: {
      personal: "Personal information",
      appearance: "Appearance",
      privacy: "Privacy & data",
      admin: "Admin",
      adminSummary: "Curation, review queue, AI spend and admins",
      tourSummary: "See the short walkthrough again, from your trips.",
    },
    summary: {
      personal: (name: string, email: string) => (name ? `${name} · ${email}` : email),
      appearance: (theme: string, background: string) => `${theme} theme · ${background} background`,
      // Analytics is mentioned only where it can run (null: no key).
      privacy: (analytics: boolean | null) =>
        analytics === null ? "Newsletter, your data, delete account" : `Usage analytics ${analytics ? "on" : "off"} · newsletter · your data · delete account`,
    },
    passwordChanged: "Your password was changed.",
    personal: {
      title: "Personal information",
      email: "Email",
      viaGoogle: "You sign in with Google.",
      viaPassword: "You sign in with this email and a password.",
    },
    name: {
      heading: "Your name",
      body: "What Bento calls you when you come back. Optional, and never sent to Bento Man or analytics. Leave it empty for none.",
      label: "Name",
      save: "Save name",
      saved: "Saved.",
      failed: "Your name wasn't saved. Try again in a moment.",
    },
    appearance: { title: "Appearance" },
    privacy: { title: "Privacy & data" },
    // Only admin accounts see this page, or its row on the list.
    admin: {
      heading: "Admin",
      body: "Only admin accounts see this page.",
      tools: {
        heading: "Tools",
        curation: "Curation: cities and coverage",
        review: (n: number) => (n > 0 ? `Review queue · ${n} to check` : "Review queue · nothing to check"),
        bulk: "Verify several at once",
        tripReviews: (n: number) => `Trip reviews · ${n}`,
        // When a count couldn't be read just now: the link without it.
        reviewPlain: "Review queue",
        tripReviewsPlain: "Trip reviews",
      },
      spend: {
        heading: "This month",
        // Dollar amounts arrive written out, e.g. "0.07".
        spent: (spent: string, cap: string) => `AI spend so far: $${spent} of the $${cap} monthly limit for everyone.`,
        unavailable: (cap: string) => `This month's AI spend couldn't be read just now. The monthly limit for everyone is $${cap}; reload to try again.`,
        perUser: (cap: string) => `Each traveller can spend up to $${cap} a month.`,
        // Each AI call sets aside the most it can cost before it runs and
        // swaps that for the real cost after. One never swapped counts in full.
        unsettled: (count: number, held: string) =>
          count === 0
            ? "Every AI call this month has recorded what it cost."
            : `${count} AI ${count === 1 ? "call" : "calls"} this month never recorded what ${count === 1 ? "it" : "they"} cost, so the $${held} set aside for ${count === 1 ? "it" : "them"} counts in full until the month ends.`,
        unsettledUnavailable: "AI calls that never recorded their cost couldn't be read just now.",
        model: (provider: string, model: string) => `Bento Man runs on ${provider}, model ${model}.`,
        fallbacks: (models: string) => `If it's busy or out of quota: ${models}.`,
        changeNote: "These are set in Vercel's environment variables; a change there needs a new deploy.",
        providers: { gemini: "Google Gemini", anthropic: "Anthropic Claude" },
      },
      admins: {
        heading: "Admins",
        you: "you",
        since: (date: string) => `since ${date}`,
        remove: "Remove",
        removeLabel: (email: string) => `Remove admin access for ${email}`,
        removeConfirm: (email: string) => `Remove admin access for ${email}? They keep their account and trips.`,
        addLabel: "Give someone admin access",
        addHint: "They need a Bento account first. Admins can verify places, change how well a city is covered and read trip reviews.",
        add: "Make admin",
        addConfirm: "Give this account admin access? It will be able to verify places, change city coverage and read trip reviews.",
        added: "Admin access given.",
        removed: "Admin access removed.",
        errors: {
          badEmail: "That doesn't look like an email address.",
          noAccount: "No Bento account uses that address. Ask them to sign up first.",
          already: "That account is already an admin.",
          self: "You can't remove your own admin access. Ask another admin.",
          last: "Bento needs at least one admin.",
          failed: "That didn't save. Try again in a moment.",
        },
      },
    },
    password: {
      heading: "Password",
      google: "You sign in with Google, so there’s no Bento password to change.",
      body: "Change the password you sign in with.",
      change: "Change password",
    },
    theme: {
      heading: "Theme",
      body: "System follows your device. The choice is kept on this device.",
      system: "System",
      light: "Light",
      dark: "Dark",
    },
    background: {
      heading: "Background",
      body: "The scene behind every page. Automatic shows the season of today’s date, and of a trip’s own dates on its page; any other choice shows everywhere. Kept on this device.",
      auto: "Automatic",
      spring: "Spring",
      summer: "Summer",
      autumn: "Autumn",
      winter: "Winter",
      tsuyu: "Rainy season",
      fuji: "Mount Fuji",
      night: "Night city",
      matsuri: "Summer festival",
      shrine: "Grand shrine",
    },
    tour: {
      heading: "Tour",
      body: "The short walkthrough of your trips, a trip and its vault. It starts again on the trips list, then on each page as you open it.",
      replay: "Show the tour again",
      pending: "Opening…",
    },
    analytics: {
      heading: "Usage analytics",
      body: "Records which features you use, how quickly Bento loads and responds, when something breaks, and your browser and device, with screen recordings and heatmaps of where you click and scroll (all text and fields blanked), so we can fix it.",
      on: "On",
      off: "Off",
      more: "How Bento uses data",
    },
    newsletter: {
      heading: "Newsletter",
      body: "Bento's newsletter has Japan travel tips and what's new in Bento, about once a month. It only comes if you say yes, and you can stop it here at any time.",
      on: "On",
      off: "Off",
      failed: "That couldn't be saved just now, so nothing changed. Try again in a moment.",
    },
    // Admins only: a second factor before admin pages, which show
    // travellers' trip reviews. An authenticator app (TOTP), via Supabase.
    twoFactor: {
      title: "Two-factor sign-in",
      why: "Admin pages show travellers' trip reviews, so they need a second step: a six-digit code from an authenticator app on your phone, such as Google Authenticator or 1Password.",
      setupIntro: "Set it up once. Scan the code with your authenticator app, then type the six digits it shows.",
      start: "Set up two-factor sign-in",
      starting: "Starting…",
      qrAlt: "QR code for your authenticator app",
      secretLabel: "Or type this key into the app",
      enterIntro: "Type the six-digit code your authenticator app shows for Bento.",
      code: "Six-digit code",
      verify: "Confirm",
      verifying: "Checking…",
      badCode: "The code is six digits.",
      wrongCode: "That code didn't match. Codes change every 30 seconds; try the one showing now.",
      setupFailed: "Two-factor sign-in couldn't be started just now. Try again in a moment.",
      setupExpired: "That setup has expired. Start again for a new code to scan.",
      verifyFailed: "Bento couldn't check the code just now. Try again in a moment.",
      lost: "Lost your phone? Ask another admin, or the operator, to remove your two-factor setting; then set it up again.",
      factorName: "Bento admin",
    },
    deleteAccount: {
      heading: "Delete account",
      // Its row on Privacy & data, which opens the page with the form.
      summary: "Removes your account and everything in it.",
      body:"Deletes your account and everything in it: trips, day plans, bookings and your conversations with Bento Man. This can't be undone.",
      password: "Your password, to confirm",
      email: "Type your email address to confirm",
      submit: "Delete my account",
      pending: "Deleting…",
      confirm: "Delete your account and everything in it? This can't be undone.",
      admin: "This account has admin access. Ask another admin to remove it in their Settings first, so nobody is locked out of curation.",
      emailMismatch: "That isn't the email address this account uses.",
      failed: `Your account wasn't deleted. Try again, or write to ${CONTACT}.`,
      done: "Your account and everything in it has been deleted.",
      // PostHog couldn't be reached after three tries. What is done comes first.
      doneAnalyticsRetrying: `Your account and everything in it has been deleted. Your usage analytics couldn't be deleted just now; Bento will try again once a day, and delete them by hand if that doesn't work. Write to ${CONTACT} if you'd like to know when.`,
      doneAnalyticsPending: `Your account and everything in it has been deleted. Your usage analytics couldn't be deleted just now; they will be deleted by hand. Write to ${CONTACT} if you'd like to know when.`,
    },
    legal: {
      heading: "Your data and Bento's terms",
      body: "What Bento keeps and why, the terms you agreed to, the cookies it uses, and who runs it.",
    },
  },

  // The consent banner. Shown once, until you choose.
  consent: {
    label: "Analytics choice",
    body: "Bento would like to record how you use it, to help us fix problems: which buttons and pages, how fast they load, when something breaks, and your browser and device. This includes screen recordings and heatmaps of where you click and scroll, with all text and fields blanked.",
    accept: "Allow",
    decline: "No thanks",
    more: "Details",
  },

  // Shared by the legal pages: the links between them (also in the home
  // footer and Settings) and the contact line at the end of each.
  // The emails Bento sends (lib/email/emails.ts). After changing confirm or
  // reset, run scripts/export-email-templates.ts and paste them into Supabase.
  emails: {
    brand: "Bento",
    figureAlt: "Bento Man, waving, with a map in his hand",
    privacy: "Privacy",
    confirm: {
      subject: "Confirm your email for Bento",
      preview: "One tap, and you can start planning Japan.",
      title: "Confirm your email",
      body: ["You signed up for Bento with this address. Confirm it's yours, and you can start planning."],
      button: "Confirm my email",
      notes: [
        "Bento will show you this address and ask if the account is yours. Choose Continue to sign in.",
        "The link works once, and stops working after a while. If it has stopped, try signing in. If that doesn't work, sign up again with the same address and the same password.",
      ],
      why: "You're getting this because someone signed up for Bento with this address. If it wasn't you, ignore this email and nothing more will happen.",
    },
    reset: {
      subject: "Reset your Bento password",
      preview: "Choose a new one. If you didn't ask, ignore this email.",
      title: "Choose a new password",
      body: ["You asked to reset the password for your Bento account."],
      button: "Choose a new password",
      notes: [
        "Bento will show you this address and ask if the account is yours. Choose Continue, then type the new password. If you use an authenticator app with Bento, have its six-digit code ready.",
        "The link works once, and stops working after a while. You can ask for another from the sign-in page.",
      ],
      why: "If you didn't ask for this, ignore this email. Your password stays as it is.",
    },
    welcome: {
      subject: "Welcome to Bento",
      preview: "Three things to do first.",
      title: "Welcome to Bento",
      body: ["I'm Bento Man. I help you plan Japan day by day, and I'll tell you when a plan won't work."],
      steps: [
        { title: "Start a trip", body: "Dates can come later." },
        { title: "Add what you've booked", body: "Flights, hotels, tickets. I'll tell you what's still missing." },
        { title: "Ask me anything", body: "Trains, opening days, what to skip." },
      ],
      button: "Start your first trip",
      notes: ["A question, or something that looks wrong? Reply to this email."],
      // Only for an account that said yes at sign-up, in case it wasn't the
      // address's owner who ticked the box. Never an invitation to say yes:
      // that would make the welcome a promotional email.
      newsletter: { text: "This account asked for Bento's newsletter when it signed up. If you don't want it,", link: "turn it off in Settings" },
      why: "You're getting this once, because you just opened a Bento account.",
    },
    // Trip reminders (lib/email/trip-reminder.ts): a service message about
    // the traveller's own trip, which they switched on. Nothing promotional:
    // no offers, no partner links, no invitation to anything else.
    reminders: {
      untitled: "Your Japan trip",
      week: {
        subject: (trip: string, days: number) => `${trip} starts in ${days} days`,
        preview: "What your plan still needs, and your first day.",
        title: (days: number) => `${days} days to go`,
        body: (trip: string, date: string) => `${trip} starts on ${date}.`,
        // Only when there is something listed to sort out.
        todo: "Here's what your plan says to sort out before you go.",
      },
      eve: {
        subject: (trip: string) => `${trip} starts tomorrow`,
        preview: "Your first day, as it's planned.",
        title: "Day one is tomorrow",
        body: (trip: string, date: string) => `${trip} starts tomorrow, ${date}.`,
        // Only when day one has a plan.
        dayIntro: "Here's your first day as it's planned.",
      },
      sections: {
        toBook: "Still to book",
        passes: "Rail passes that pay for themselves on your plan",
        closed: "Closed on the day you planned",
        moved: "Bookings that no longer match the plan",
        beforeYouFly: "Before you fly",
        whenYouLand: "When you land",
        day: (date: string, city: string) => `Day 1 · ${date} · ${city}`,
      },
      // What the email can say about bookings, by how much Bento could check:
      // everything, part of the plan, or nothing when the check couldn't run.
      bookingsCovered: "Your bookings cover every night, the flights between cities and the tickets Bento knows your stops need.",
      bookingsPartly: "Bento couldn't check every stop when this email was made, so your trip page may list more.",
      bookingsUnchecked: "Your trip page shows what's left to book: Bento couldn't check your bookings when this email was made.",
      // Everything read, nothing to book, but the traveller set something
      // aside ("Not a problem"): true of their list, not "covered".
      bookingsNothingLeft: "Nothing is left on your list of things to book.",
      noDayPlan: (date: string) => `Day 1, ${date}, has no plan yet. You can plan it on your trip page.`,
      // A list cut short: the rest is on the trip page.
      more: (n: number) => `And ${n} more on your trip page.`,
      closedOn: (name: string, date: string) => `${name} is closed on ${date}.`,
      partsShut: (parts: string[], name: string, date: string) =>
        `${name} is open on ${date}, but its ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]} ${parts.length > 1 ? "are" : "is"} shut that day.`,
      bookingNote: (kind: string, part: string | null) => (part ? `${kind} · ${part}` : kind),
      button: "Open your trip",
      // Said once, under the button: the plan as saved is what the email
      // holds; the trip page is the one that stays up to date.
      asSaved: "This is your plan as it was saved when this email was sent. Your trip page always has the latest.",
      offline: { text: "Going somewhere without signal?", link: "Save the whole plan as a PDF" },
      why: "You're getting this because you turned on trip reminders for your Bento account.",
      stop: "Turn off trip reminders",
    },
  },
  // Trip reminder emails: the switch (Settings → Privacy & data), the offer
  // on a trip with dates, and the page the stop link in each email opens.
  tripReminders: {
    heading: "Trip reminders",
    // Shown beside the switch and in the offer, and recorded with each
    // answer (set_trip_reminders, 0062): change it knowingly.
    consent: "Email me about a week before each of my trips starts, and again the day before, with what the plan still needs and the first day's plan.",
    on: "On",
    off: "Off",
    failed: "That couldn't be saved just now, so nothing changed. Try again in a moment.",
    offer: {
      title: "Get a reminder before this trip?",
      turnOn: "Turn on trip reminders",
      noThanks: "No thanks",
      settingsNote: "They're for all your trips. Turn them off any time in Settings or from any reminder.",
      // What will really come for this trip: the week reminder only while 4 or more days are left (the next daily run may be tomorrow).
      done: (coming: "both" | "eve") =>
        coming === "both" ? "Trip reminders are on. For this trip you'll get one about a week before and one the day before." : "Trip reminders are on. For this trip you'll get one the day before.",
    },
    stop: {
      title: "Turn off trip reminders",
      pageTitle: "Trip reminders",
      body: "Bento will stop sending you trip reminders. Nothing else about your account changes.",
      button: "Turn them off",
      done: "Trip reminders are off. You can turn them on again in Settings.",
      bad: "This link doesn't work. You can turn trip reminders off in Settings, or reply to any reminder and we'll do it for you.",
      failed: "That couldn't be saved just now. Try again in a moment, or reply to any reminder and we'll do it for you.",
      // Recorded as the wording of the "off" it gives (stop_trip_reminders).
      recorded: "Turned off with the link in a trip reminder email.",
      home: "Go to Bento",
    },
  },
  legal: {
    navLabel: "About Bento and your data",
    privacy: "Privacy",
    terms: "Terms",
    cookies: "Cookies",
    about: "Who runs Bento",
    contactLabel: "Questions or requests:",
    contact: CONTACT,
  },

  privacy: {
    title: "How Bento uses data",
    // The date its words last changed. The trip reminders paragraph shows only
    // once they can be turned on (BENTO_TRIP_REMINDERS): set its date to the
    // day they are switched on (docs/bento/50-operations/deploying.md).
    updated: (reminders: boolean) => (reminders ? "Last updated 1 January 2027" : "Last updated 3 January 2027"),
    intro: "Bento is a trip planner. This page says what it keeps about you, who else handles it, and what you can do about it. In short: your plan stays yours, booking references are encrypted, and usage analytics only run if you say yes.",
    // Links shown under a section, by the section's key.
    links: {
      operator: "Business details",
      sources: "Credits for the data Bento uses",
      cookies: "Every cookie, and your analytics answer",
    },
    // Each section: a heading and its text, in order. A blank line (\n\n) starts a new paragraph.
    sections: {
      operator: {
        heading: "Who is responsible",
        body: `Bento is run by ${OPERATOR}, an individual based in Japan, who is responsible for your data under Japan's Act on the Protection of Personal Information and, for visitors in the EU and UK, the GDPR.\n\nThe operator's full name and postal address are given without delay to anyone who asks. Write to ${CONTACT}.`,
      },
      account: {
        heading: "Your account",
        body: `Your email address and password (stored hashed by our sign-in provider), to sign you in.\n\nYour name, if you give one, only to greet you. It isn't sent to Bento Man or analytics, and you can change or remove it in Settings.\n\nWhen you confirm you're ${MIN_AGE} or older, the time you did so is kept with your account, so you're asked only once. Bento never asks for your date of birth.`,
      },
      plan: {
        heading: "Your trips",
        body: "Trip names, dates, the number of people travelling, your route, your day plans and what you tell Bento Man about your preferences.\n\nBookings you add: names, dates, providers, costs and notes. Booking reference numbers are encrypted before they are stored and are never sent to Bento Man or to analytics.\n\nAfter a trip ends you can tell us how the plan held up. That answer is kept with the trip and read by the people who build Bento, to improve the planner.\n\nIf you share a trip with your companions, anyone with its link can see the route, the day plans and your bookings' names and times (never reference numbers) until you switch it off, make a new one or its chosen expiry arrives. Pages opened with a shared link don't run analytics.",
      },
      bentoMan: {
        heading: "Bento Man and the confirmation reader",
        // `chat` is the provider this deployment uses for Bento Man (BENTO_MAN_PROVIDER);
        // null when the setting is one Bento doesn't know, which names none.
        // The Gemini words are true only while its project is on Google's paid
        // service: change them before it goes back to the free one (privacy.md).
        body: (chat: "gemini" | "anthropic" | null) => (chat === null
          ? "What you write to Bento Man is sent to an AI model provider to produce the reply, together with your trip's dates, route and plan."
          : chat === "gemini"
          ? "What you write to Bento Man is sent to an AI model provider to produce the reply, together with your trip's dates, route and plan. Today that provider is Google (Gemini), on its paid service. Google doesn't use this text or Bento Man's replies to improve its products. It keeps them for a limited time to detect misuse and to meet legal duties, and may store them briefly in any country where it or its agents have facilities. Please still leave out anything Bento Man doesn't need, such as passport or card numbers."
          : "What you write to Bento Man is sent to an AI model provider to produce the reply, together with your trip's dates, route and plan. Today that provider is Anthropic (Claude), which does not use it to train its models.") +
          "\n\nWhen you paste a confirmation email into the booking form, Bento first takes out the booking references, email addresses, phone numbers and long card or ticket numbers it recognises, and fills the reference in for you itself. The rest of the text, including names, goes to Anthropic (Claude) only to fill in the form. Bento saves nothing until you press Save. Booking references are never sent to Bento Man.",
      },
      analytics: {
        heading: "Usage analytics (only if you say yes)",
        body: "If you allow it, Bento records which pages you open (the page's address without anything after a ? or #), which buttons you press, how long Bento Man takes to answer, whether you accept its plans, how quickly Bento loads and responds (three speed scores, nothing from the page itself), and errors (their kind and where in Bento's code they happened, without their message). PostHog also notes your browser, operating system, device type and screen size. This uses PostHog, with data stored in the EU.\n\nIt is linked to an internal account number, never your email or name. PostHog receives your device's IP address, as any website does, and Bento tells it not to work out your location from it. Screen recordings show how a visit went: the page's layout, mouse movements, clicks and scrolling. They blank out all text and every field, so what you type and your bookings don't appear in them. Heatmaps show where on a page people click and how far they scroll, from the same clicks and scrolling.\n\nYou can turn it off any time in Settings or on the cookies page. Saying no changes nothing else about Bento.",
      },
      purposes: {
        heading: "Why Bento uses it",
        body: (_chat: "gemini" | "anthropic" | null, _googleSignIn: boolean, _analyticsDeletion: boolean, reminders: boolean) =>
          "Your account and your plans: to give you the service you signed up for.\n\nKeeping Bento secure, within its spending limit, and fixing what breaks: Bento's legitimate interest in keeping it working for everyone.\n\nUsage analytics: only with your consent, which you can withdraw at any time.\n\nThe newsletter: only with your consent, which you can withdraw at any time." +
          (reminders ? "\n\nTrip reminders: only with your consent, which you can withdraw at any time." : "") +
          "\n\nBento doesn't sell your data, doesn't use it for advertising, and doesn't use it to make decisions about you that have legal or similarly serious effects.",
      },
      emails: {
        heading: "Emails",
        // `reminders`: whether trip reminders can be turned on here (BENTO_TRIP_REMINDERS);
        // while they can't, the page doesn't describe them.
        body: (_chat: "gemini" | "anthropic" | null, _googleSignIn: boolean, _analyticsDeletion: boolean, reminders: boolean) =>
          reminders
            ? "Bento emails you about your account: a link to confirm your address when you sign up, a welcome once your account is ready, and a link to reset your password when you ask for one. These come with having an account, so they have no unsubscribe link.\n\nBento sends trip reminders only if you turn them on, in Settings or on a trip. They come about a week before a trip starts and the day before, to your account's confirmed address, only for trips of your own with dates: what the plan still needs and the first day's plan, as Bento's trip page shows them. Bento keeps your answer with your account, with when and where you turned them on, and the words you agreed to, and which reminders it has sent for each trip, so none is sent twice. Every reminder has a link that turns trip reminders off without signing in, and you can turn them off in Settings. The record of your last yes stays with your account until you delete the account.\n\nBento sends its newsletter only if you say yes, at sign-up or in Settings. It has Japan travel tips and what's new in Bento, about once a month. Bento keeps your answer with your account, with when and where you gave it. You can stop it at any time in Settings. The record of your yes stays with your account after that, to show it was given, until you delete the account. Every newsletter will have a link that stops it in one click."
            : "Bento only emails you about your account: a link to confirm your address when you sign up, a welcome once your account is ready, and a link to reset your password when you ask for one. They come with having an account, so they have no unsubscribe link.\n\nBento sends its newsletter only if you say yes, at sign-up or in Settings. It has Japan travel tips and what's new in Bento, about once a month. Bento keeps your answer with your account, with when and where you gave it. You can stop it at any time in Settings. The record of your yes stays with your account after that, to show it was given, until you delete the account. Every newsletter will have a link that stops it in one click.",
      },
      security: {
        heading: "Keeping accounts safe",
        body: "To stop people guessing passwords or codes, Bento counts attempts to sign in, sign up, reset a password, or enter your current password or a two-factor code. It counts them by your device's internet address, the email address typed in or the account, kept only in a scrambled form that doesn't show which. Counts unused for more than a day are cleared out from time to time, as new attempts come in.\n\nTo stop one account overloading Bento, it also counts how much each account saves and how often it uses Bento Man and the confirmation reader. These counts hold none of what you write, and are deleted with your account.\n\nVercel, which hosts Bento, also sees your device's internet address, as any website's host does.",
      },
      cookies: {
        heading: "Cookies",
        body: "Bento uses cookies to keep you signed in and to remember your choices: theme, background, the tour, the no-undo warning, the age check and your analytics answer. These are needed for the site to work.\n\nPostHog sets its own cookie and local storage only after you allow analytics. The cookies page lists each one, what it's for and how long it lasts.",
      },
      who: {
        heading: "Who else handles your data",
        // `googleSignIn`: whether "Continue with Google" is switched on (BENTO_GOOGLE_SIGN_IN).
        body: (chat: "gemini" | "anthropic" | null, googleSignIn: boolean) =>
          (chat === null
            ? "Supabase (database and sign-in), Vercel (hosting), Resend (sending Bento's emails), Cloudflare (forwarding what you write to us), Anthropic (reading pasted confirmations), an AI model provider (Bento Man) and, only with your consent, PostHog (analytics, EU)."
            : chat === "gemini"
            ? "Supabase (database and sign-in), Vercel (hosting), Resend (sending Bento's emails), Cloudflare (forwarding what you write to us), Google (Bento Man), Anthropic (reading pasted confirmations) and, only with your consent, PostHog (analytics, EU)."
            : "Supabase (database and sign-in), Vercel (hosting), Resend (sending Bento's emails), Cloudflare (forwarding what you write to us), Anthropic (Bento Man and reading pasted confirmations) and, only with your consent, PostHog (analytics, EU).") +
          (googleSignIn ? " If you continue with Google, Google also confirms who you are and shares your email address and name with Bento." : "") +
          " What you write to us by email arrives in the operator's Gmail inbox, which Google runs under its own terms and privacy policy." +
          " Apart from that inbox, each handles data only to provide its service to Bento.",
      },
      maps: {
        heading: "Map and directions links",
        body: "Map and Directions links open Google Maps in a new tab, with the place's name and city, or the locations of the two stations, in the link. Bento sends Google nothing until you open one. What you do in Google Maps is then handled by Google under its own privacy policy.",
      },
      sources: {
        heading: "Where the travel information comes from",
        body: "Places, opening hours, stations, travel times and fares come from public sources, such as official websites, timetable sites and open data, or are Bento's own estimates. They are collected ahead of time and Bento keeps its own copy, so looking at them or planning with them doesn't tell those sources anything about you. What you write to Bento Man is handled as described above.\n\nSome pages link to an official website. If you open one, that site handles your visit under its own privacy policy.",
      },
      where: {
        heading: "Where it's handled",
        body: (chat: "gemini" | "anthropic" | null) =>
          "Your account and trips are stored in Japan (Tokyo), where Bento's servers also run. " +
          (chat === null
            ? "Pasted confirmations are read by Anthropic, mainly in the United States."
            : chat === "gemini"
            ? "Bento Man's replies are made by Google, and pasted confirmations are read by Anthropic, mainly in the United States."
            : "Bento Man's replies and the reading of pasted confirmations are made by Anthropic, mainly in the United States.") +
          " Emails Bento sends you, such as a password reset, go through Resend, which keeps them in the United States." +
          " Usage analytics, if you allow them, are stored in the EU (Germany).\n\nPrivacy law differs between these places: Japan has its Act on the Protection of Personal Information (APPI), and the EU recognises it as protecting personal data to the EU's standard; the EU has the GDPR; and the United States has no single national privacy law. Each company works under its terms with Bento, which limit what it may do with your data. The exception is the Gmail inbox you write to, where Google's own terms apply and which Google may keep outside Japan. Ask us if you'd like more detail about any of them.",
      },
      protect: {
        heading: "How it's protected",
        body: "Connections to Bento are encrypted. Booking reference numbers are encrypted again before they are stored, with a key kept apart from the database.\n\nA trip can only be read by its owner, which the database itself enforces, and by people the owner gives a shared link to. Only the operator can reach the systems behind Bento. Admins the operator appoints to check place information can read trip reviews and the plans saved with them, but never travellers' names or email addresses. The only email addresses an admin sees are those of the other admins, in the list of who has admin access.",
      },
      keep: {
        heading: "How long it's kept",
        body: "Your account and trips are kept until you delete them. A shared link works until you switch it off, make a new one, its chosen expiry arrives or you delete the trip. Analytics events are kept for up to one year.\n\nA copy of each email Bento sends you is kept by Resend for 30 days, even if you delete your account in that time. What you write to us is kept until it has been dealt with and is no longer needed.",
      },
      children: {
        heading: "Children",
        body: `Bento is for people aged ${MIN_AGE} and over and isn't meant for anyone under ${MIN_AGE}, because the service Bento Man runs on requires it. Creating an account asks you to confirm you're ${MIN_AGE} or older, and an account made another way is asked once when it signs in. Bento keeps only the time you confirmed and doesn't check it further.\n\nIf you tell us you're under ${MIN_AGE}, we sign you out and show you how to delete your account. If you think someone under ${MIN_AGE} has an account, write to us and we'll delete it.`,
      },
      rights: {
        heading: "Your rights",
        // `analyticsDeletion`: whether deleting an account also deletes its analytics in PostHog here.
        body: (chat: "gemini" | "anthropic" | null, googleSignIn: boolean, analyticsDeletion: boolean, reminders: boolean) =>
          "You can delete a trip from your trips list, or your whole account in Settings, at any time. Deleting your account removes your trips, day plans, bookings, shared links, conversations with Bento Man, trip reviews and preferences straight away. " +
          (analyticsDeletion
            ? "Analytics linked to your account are deleted from PostHog at the same time. If PostHog can't be reached, you're told so when your account is deleted, and Bento tries again once a day for up to ten days, keeping only your account's internal number until it works. If it still can't, they are deleted by hand. "
            : "To have analytics linked to your account deleted too, write to the address below. ") +
          "Records of what Bento's AI calls cost (Bento Man and the confirmation reader) are kept without any link to you, because they enforce the spending limit.\n\nIf you can't sign in, write to us from the email address on the account and we will delete it within 30 days.\n\nYou can also ask for a copy of your data, ask us to correct it or stop using it, or withdraw consent for analytics" + (reminders ? ", the newsletter or trip reminders" : " or the newsletter") + " at any time. Write to the address below and we will answer within 30 days.\n\nIf you're unhappy with how Bento handles your data, please tell us first. You can also complain to Japan's Personal Information Protection Commission, or to the data protection authority where you live.",
      },
    },
  },

  terms: {
    title: "Terms of use",
    updated: "Last updated 31 December 2026",
    intro: "The agreement between you and Bento when you use it. It's written to be read: if anything here is unclear, write to us and we'll explain.",
    sections: {
      service: {
        heading: "What Bento is",
        body: `Bento is a trip planner for Japan, run by ${OPERATOR}. It helps you plan a route and your days, and keeps the bookings you add in one place.\n\nBento doesn't sell or book travel and isn't a travel agency. When you book a hotel, a flight, a train or a ticket, your agreement is with that provider, not with Bento.`,
      },
      refunds: {
        heading: "Price and refunds",
        body: "Bento is free. There are no fees, subscriptions or charges, so there is nothing to refund.\n\nBookings you make elsewhere follow that provider's own cancellation and refund rules. Adding one to Bento doesn't change them, and Bento can't cancel or refund it for you.\n\nIf Bento ever offers something paid, its price, what it includes and its refund rules will be shown before you pay, and nothing will be charged without your clear yes.",
      },
      account: {
        heading: "Your account",
        body: `You need to be ${MIN_AGE} or older to use Bento, because the service Bento Man runs on requires it: it isn't meant for anyone under ${MIN_AGE}. You confirm that you are when you create an account, or the first time you sign in to an account made another way. If you tell us you're under ${MIN_AGE}, we sign you out and show you how to delete your account.\n\nAn account is for one person. Keep your password to yourself: you're responsible for what's done with your account. If you think someone else has used it, change your password and write to us.`,
      },
      yours: {
        heading: "Your plans stay yours",
        body: "Trips, notes and bookings you add belong to you. You allow Bento to store them and use them to run the service for you: for example, to send your trip to Bento Man when you ask it something, or to show a shared plan to the people you give its link to. The privacy page sets out how.\n\nYou can delete a trip, or your whole account, at any time.",
      },
      bentoMan: {
        heading: "Bento Man's suggestions",
        body: "Times, trains and opening hours in your plan come from Bento's place and train information, and Bento Man works from them. Bento Man can still word something wrongly, and places change their hours or close for a holiday, so for anything you can't miss, such as a last train or a timed ticket, a quick look at the official source before you set off is worth it.\n\nNothing changes in your plan until you accept it. What you do on your trip is your decision.",
      },
      sharing: {
        heading: "Shared plans",
        body: "When you share a trip, anyone with its link can see the plan. Share it only with people you want to see it. You can choose for the link to expire after 7 days, after 30 days or the day after the trip ends, or keep it until you switch it off. Making a new link or switching sharing off ends the old link.",
      },
      use: {
        heading: "Using Bento fairly",
        body: "Please don't use Bento to break the law; try to get into other people's accounts or trips; try to break, overload or get round Bento's security or limits; copy Bento's place and train information in bulk, by script or otherwise; or get Bento Man to write things that are hateful, harassing or meant to harm.\n\nSome of that information comes from open sources, such as OpenStreetMap, Wikipedia and Wikivoyage, whose licences let anyone reuse it on their terms. For those parts, their own licences apply instead of the rule on copying; \"Who runs Bento\" names them.\n\nIf an account is used like this, we may suspend or close it. Unless the law or someone's safety stops us, we'll tell you why and give you a chance to explain.",
      },
      changes: {
        heading: "When Bento or these terms change",
        body: "Bento is new and will change: features may be added, changed or removed. If Bento is ever going to close, the site will say so at least 30 days before, so you can save your plans (Download plan keeps a copy).\n\nIf these terms change in a way that matters, the new version will be published here, with the date it applies from, at least 14 days before. If you keep using Bento after that date, the new terms apply; if you don't agree with them, you can delete your account.",
      },
      responsibility: {
        heading: "Responsibility",
        body: "Bento is provided as it is. We work to keep it accurate and running, but can't promise it will always be available or free of mistakes.\n\nWe're fully responsible for harm we cause on purpose or through gross negligence. For a loss caused by ordinary carelessness on our part, we're responsible only for the direct loss that could normally be expected. Nothing in these terms takes away rights you have under the consumer law where you live.",
      },
      law: {
        heading: "Law",
        body: "These terms are governed by the law of Japan. If there's a problem, please write to us first: most things can be sorted out that way. If it can't be, it goes to a court in Japan that has jurisdiction, unless the law where you live gives you the right to use your own courts.",
      },
    },
  },

  cookies: {
    title: "Cookies",
    updated: "Last updated 2 January 2027",
    intro: "Cookies are small files a site keeps in your browser. Bento uses a few, to keep you signed in and to remember your choices. They stay on this device and are never used for advertising.",
    purpose: "What it's for",
    lasts: "How long",
    needed: {
      heading: "Needed for Bento to work",
      body: "Set when you use the part of Bento they belong to. They can't be switched off here, because Bento wouldn't work without them, but you can delete them in your browser.",
      // Each row: the cookie's name, what it's for and how long it lasts. In this order.
      rows: {
        session: { name: "sb-…-auth-token", purpose: "Keeps you signed in. Removed when you sign out.", lasts: "Up to 400 days" },
        emailLink: { name: "sb-…-code-verifier", purpose: "Finishes signing you in from a link we email you, in the browser that asked for it.", lasts: "Until you use the link" },
        pendingSignIn: { name: "bento_pending_signin", purpose: "Holds a sign-in from a link we email you, encrypted, until you confirm the account is yours.", lasts: "10 minutes" },
        reset: { name: "bento_pw_reset", purpose: "Lets you choose a new password after opening a reset link.", lasts: "15 minutes" },
        adult: { name: "bento_adult", purpose: `Remembers on this browser that your account has confirmed you're ${MIN_AGE} or older, so it isn't looked up on every page.`, lasts: "1 year" },
        analytics: { name: "bento_analytics", purpose: "Your answer about usage analytics, yes or no.", lasts: "1 year, then Bento asks again" },
        theme: { name: "bento_theme", purpose: "The theme you chose in Settings.", lasts: "1 year" },
        season: { name: "bento_season", purpose: "The background you chose in Settings.", lasts: "1 year" },
        tour: { name: "bento_tour", purpose: "Which parts of the tour you've seen, so it doesn't start again.", lasts: "1 year" },
        noUndo: { name: "bento_no_undo", purpose: "Remembers that you understood there's no undo for swapping days or moving stops, so the warning isn't shown again.", lasts: "1 year" },
        banner: { name: "bento_banner", purpose: "Remembers that you closed a notice at the top of the page, so it stays closed while you're here.", lasts: "Until you close your browser" },
      },
    },
    analytics: {
      heading: "Usage analytics (only if you say yes)",
      body: "Set only after you allow usage analytics, and removed from this browser when you say no.",
      rows: {
        posthog: { name: "ph_… and __ph_…", purpose: "PostHog's random ID for this browser, linked to your account's internal number when you're signed in (never your email), and its note that you said yes. Kept in a cookie and in local storage.", lasts: "1 year" },
      },
    },
    choice: {
      heading: "Your analytics answer",
      body: "Allowing usage analytics lets Bento record which buttons and pages you use, how fast they load, when something breaks, and your browser and device, with screen recordings and heatmaps of where you click and scroll (all text and fields blanked), so we can fix problems. Change it here at any time, signed in or not. Saying no changes nothing else about Bento.",
      none: "You haven't answered yet, so nothing is recorded.",
      yes: "You've allowed usage analytics.",
      no: "You've said no to usage analytics.",
      off: "This copy of Bento doesn't run usage analytics, so there's nothing to choose.",
    },
    browser: {
      heading: "In your browser",
      body: "You can also delete or block cookies in your browser's settings. If you block the ones Bento needs, you won't be able to sign in.\n\nWhen you start a trip from the planning form, Bento also keeps your first message to Bento Man in that browser tab until the chat opens. It isn't a cookie, and it isn't sent to Bento Man until you press Send.",
    },
  },

  about: {
    title: "Who runs Bento",
    updated: "Last updated 26 December 2026",
    intro: "Bento is a small, independent trip planner for first trips to Japan.",
    details: {
      heading: "Business details",
      // Each row: a label and its value, in this order.
      rows: {
        operator: { label: "Run by", value: `${OPERATOR}, an individual based in Japan` },
        contact: { label: "Contact", value: CONTACT },
        address: { label: "Full name and address", value: "Given without delay to anyone who asks: write to the address above." },
        price: { label: "Price", value: "Free. No fees, subscriptions or paid features." },
        bookings: { label: "Bookings", value: "Bento doesn't sell or book travel and isn't a travel agency." },
      },
    },
    commerce: {
      heading: "特定商取引法に基づく表記",
      headingMeaning: "Notice under Japan's Act on Specified Commercial Transactions",
      body: "Bento sells nothing, so this notice isn't required. It will be published here in full before anything is offered for sale.",
    },
    // Open data whose licence asks for a credit. data-credits.test.ts checks
    // this against the sources the seeds name.
    data: {
      heading: "Map and place data",
      body: "The positions of many places and stations come from OpenStreetMap: © OpenStreetMap contributors, available under the Open Database License. Others come from Wikidata, which is in the public domain.\n\nSome details of places and stations draw on Wikivoyage and Wikipedia, by their contributors, used under the Creative Commons Attribution-ShareAlike 4.0 licence.\n\nHakodate's tram fares and distances come from the City of Hakodate's open data (函館市), used under the Creative Commons Attribution 2.1 Japan licence.\n\nMiyakojima's bus stops, times and fares are adapted from the GTFS timetable data published by OTTOP and provided by Miyako Kyoei Bus (宮古協栄バス) and Yachiyo Bus and Taxi (八千代バス・タクシー), used under the Creative Commons Attribution 4.0 International licence.\n\nBento has selected and adapted all of these.",
      links: [
        { label: "OpenStreetMap copyright and licence", href: "https://www.openstreetmap.org/copyright" },
        { label: "Wikivoyage", href: "https://www.wikivoyage.org/" },
        { label: "Wikipedia", href: "https://www.wikipedia.org/" },
        { label: "Creative Commons Attribution-ShareAlike 4.0", href: "https://creativecommons.org/licenses/by-sa/4.0/" },
        { label: "City of Hakodate tram fares", href: "https://www.city.hakodate.hokkaido.jp/docs/2014012100946/" },
        { label: "Creative Commons Attribution 2.1 Japan", href: "https://creativecommons.org/licenses/by/2.1/jp/" },
        { label: "OTTOP (Okinawa open transport data)", href: "https://www.ottop.org/" },
        { label: "Creative Commons Attribution 4.0 International", href: "https://creativecommons.org/licenses/by/4.0/" },
      ],
    },
    credits: {
      heading: "Fonts and images",
      body: "Text is set in Zen Maru Gothic (© The Zen Maru Gothic Authors), Zen Kaku Gothic New (© The Zen Project Authors) and DM Mono (© The DM Mono Project Authors). The Bento wordmark is drawn from Bricolage Grotesque (© The Bricolage Grotesque Project Authors). All four are used under the SIL Open Font License 1.1. The fonts are served by Bento itself, so no font service sees your visit.\n\nThe logo, Bento Man and the seasonal illustrations were made for Bento, and Bento uses no stock photos.",
      licence: "Read the SIL Open Font License",
    },
    code: {
      heading: "Open source software",
      body: "Bento is built with open source packages, such as Next.js, React and Tailwind CSS. Each is used under its own licence.\n\nBento's own code can be read on GitHub, but it isn't open source: all rights are reserved, except for the packages and open data named on this page, which keep their own licences.",
      link: { label: "Read the packages' licences", href: "/third-party-notices.txt" },
    },
  },

  guides: {
    // One page for each step of the arrival checklist (app/guides/[slug]).
    // Every fact is from the official pages in app/guides/tips.ts; re-read
    // them before changing one, and move the date.
    tips: {
      title: "Japan tips",
      intro: "Short guides to the things first-time visitors ask about most.",
      goodToKnow: "Good to know",
      official: "Official pages",
      checked: "Checked 12 December 2026",
      more: "More Japan tips",
      pages: {
        visa: {
          title: "Do you need a visa?",
          intro: "Many visitors don't need a visa for a short holiday in Japan. It depends on your nationality, and takes a minute to check.",
          alt: "Bento Man holds his passport and points to a laptop showing a green tick",
          sections: [
            {
              id: "check",
              heading: "Check yours",
              steps: [
                { text: "Find your nationality on Japan's official list, linked below, and read its notes. Some passports need registering before you fly." },
                { text: "If it's there and the notes fit your passport, you don't need a visa. Immigration decides when you land, and usually lets you stay for up to 90 days." },
                { text: "If it isn't, apply to the Japanese embassy or consulate where you live. Start a couple of months before you fly." },
              ],
            },
          ],
          tips: [
            "Your passport has to be valid until you leave Japan.",
            "If your passport's country isn't where you live, check for the passport you'll travel on.",
            "You can't work on a tourist stay, even for a few days.",
          ],
        },
        forms: {
          title: "Fill in your arrival forms online",
          intro: "You give immigration and customs a few details when you arrive in Japan. You can do it before you fly on Visit Japan Web, the government's own free site, or on paper when you land.",
          alt: "Bento Man holds up a QR code on his phone beside the arrival counters at an airport",
          sections: [
            {
              id: "online",
              heading: "Fill them in",
              steps: [
                { text: "Open Visit Japan Web from the link below, and make an account with your email address." },
                { text: "Add your passport, your flight and the address of your first hotel." },
                { text: "Answer the immigration and customs questions." },
                { text: "You get a code. At the airport, show it on your phone." },
              ],
            },
          ],
          tips: [
            "Visit Japan Web never charges. If a site asks you to pay, it isn't the official one.",
            "Open your code before you land, or on the airport's free Wi-Fi.",
            "Couldn't do it online? That's fine: fill in the paper forms when you arrive.",
            "Don't pack meat or fresh fruit, even cooked or vacuum-packed meat: most can't be brought into Japan.",
          ],
        },
        medicine: {
          title: "Bringing medicines to Japan",
          intro: "You can bring most medicines in small amounts. Some need permission before you fly, and a few aren't allowed at all, even with a prescription.",
          alt: "Bento Man looks closely at a pill bottle beside a suitcase packed with a pouch of medicines",
          sections: [
            {
              id: "check",
              heading: "Check what's in yours",
              steps: [
                { text: "Find the active ingredients on the packet, and look for them on the Narcotics Control Department's list, linked below." },
                { text: "Not allowed: amphetamines, such as Adderall, even with a prescription." },
                { text: "Only with permission, however little you bring: strong painkillers such as morphine, fentanyl and oxycodone, and the ADHD medicine lisdexamfetamine (Vyvanse or Elvanse)." },
                { text: "Ask about yours: medicines with codeine or pseudoephedrine (Sudafed, for one), and any for sleep, anxiety or ADHD. It can depend on the strength and the amount." },
              ],
            },
            {
              id: "permission",
              heading: "If yours needs permission",
              steps: [
                { text: "Apply to the Narcotics Control Department at least two weeks before you travel. Around New Year, it's earlier." },
                { text: "Ask for permission to take home what's left, too: that's a second form." },
              ],
            },
            {
              id: "amounts",
              heading: "How much of other medicines",
              steps: [
                { text: "Prescription medicine: up to one month's supply." },
                { text: "Medicine you can buy without a prescription: up to two months' supply. For creams, eye drops and the like, up to 24 of each." },
                { text: "Injections you give yourself: up to one month's supply, in pens or ready-filled syringes." },
                { text: "To bring more, get an import certificate (Yunyu Kakunin-sho) from Japan's health ministry before you fly. Apply a month ahead." },
              ],
            },
          ],
          tips: [
            "Keep medicines in their original packets, with a copy of your prescription, and carry them yourself rather than posting them.",
            "Cannabis is illegal in Japan, medical cannabis included.",
            "Pharmacies in Japan may not have your brand, so bring enough for the trip.",
          ],
        },
        data: {
          title: "Getting online in Japan",
          intro: "You'll want maps, train times and a translator as soon as you land. There are four ways to have them.",
          alt: "Bento Man checks the signal on his phone beside an airport counter selling SIM cards and pocket wifi",
          sections: [
            {
              id: "choose",
              heading: "Choose one",
              steps: [
                { text: "eSIM: the easiest, if your phone can use one and isn't locked to your phone company. Buy it before you fly and turn it on when you land." },
                { text: "Pocket Wi-Fi: a little box several people can share. Rent it at the airport, keep it charged and hand it back before you go." },
                { text: "SIM card: buy one at the airport. Your phone can't be locked for this either." },
                { text: "Roaming: use your phone as you do at home. Ask your phone company what it costs first." },
              ],
            },
          ],
          tips: [
            "Check at home that your phone takes an eSIM, and that it isn't locked.",
            "Airports, big stations and many cafes have free Wi-Fi, but you'll have none in between.",
            "Most eSIMs have no phone number, so they can't make ordinary calls.",
            "Before you fly, save your hotel's address and the way there where you can see them offline.",
          ],
        },
        ic: {
          title: "Get a train card",
          intro: "A train card, or IC card, holds money you tap to pay with on trains, subways and buses, and in many shops. You don't need to work out each fare.",
          alt: "Bento Man taps his train card on the reader of a ticket gate",
          sections: [
            {
              id: "get",
              heading: "Get one",
              steps: [
                { text: "Landing in Tokyo: get a Welcome Suica or a Tourist Pasmo at Narita or Haneda Airport. They're for visitors, and have no deposit." },
                { text: "Landing in Osaka: get an ICOCA from a ticket machine at the station. Its price includes a ¥500 deposit, which you get back if you return it." },
                { text: "With an iPhone: add a Suica, Pasmo or ICOCA in Apple Wallet. Some cards from abroad can't put money on it." },
              ],
            },
            {
              id: "use",
              heading: "Use it",
              steps: [
                { text: "At a station, tap it on the gate as you go in and again as you come out." },
                { text: "On a bus, tap the reader by the door. Some buses want a tap when you get on as well as off." },
                { text: "When it runs low, add cash at a station machine or a convenience store." },
              ],
            },
          ],
          tips: [
            "One card works in most big cities, whichever one you bought it in. For a trip between cities, buy a ticket.",
            "Everyone needs their own: two people can't go through the gate on one card.",
            "On its own it isn't enough for the Shinkansen (bullet train) or JR limited-express trains, some airport trains among them: buy their tickets even if you don't reserve a seat.",
            "A Welcome Suica stops working after 28 days, and you can't get back what's left on it.",
          ],
        },
        cash: {
          title: "Cash and cards in Japan",
          intro: "Hotels, chain stores and most restaurants take cards. Plenty of small shops, shrines and buses don't, so always carry some cash.",
          alt: "Bento Man, banknotes in hand, reaches for a cash machine in a convenience store",
          sections: [
            {
              id: "get",
              heading: "Get some yen",
              steps: [
                { text: "Find a cash machine that takes foreign cards. There's one at the airport, in nearly every 7-Eleven and at most post offices." },
                { text: "Choose English on the screen, put in your card and pick an amount." },
                { text: "If it asks which currency to charge, choose yen. It's usually cheaper." },
              ],
            },
          ],
          tips: [
            "Tell your bank you're going, and ask what it charges abroad and your daily limit.",
            "7-Eleven's machines work day and night. Many post office ones close in the evening.",
            "Bring something to hold coins: they go up to ¥500, and you'll collect a lot.",
            "You don't need to tip. The price is the price.",
          ],
        },
        hotel: {
          title: "From the airport to your first hotel",
          intro: "Plan this before you fly. You'll be tired when you land, and you may not be online yet.",
          alt: "Bento Man pulls his suitcase along the platform towards a waiting airport train",
          sections: [
            {
              id: "plan",
              heading: "Plan the way",
              steps: [
                { text: "Look up the way in a maps app, for about an hour and a half after you land: passports, bags and customs take time." },
                { text: "Landing in the evening? Check the last train or bus. Most trains stop around midnight." },
                { text: "Save the hotel's name, address and phone number in Japanese. In a taxi, show the address and say:", japanese: "この住所までお願いします", meaning: "Kono jūsho made onegai shimasu: To this address, please" },
              ],
            },
          ],
          tips: [
            "Taxis from Narita and Haneda Airports have fixed prices to much of Tokyo. Ask for the fixed fare before you set off.",
            "Taxis cost more between 22:00 and 5:00.",
            "Airport buses stop at many big hotels, and carry your bags underneath.",
            "If you'll get in late at night, tell your hotel. Some lock the front desk.",
          ],
        },
        passport: {
          title: "Carry your passport",
          intro: "By law, visitors aged 16 and over have to carry their passport in Japan, and the police can ask to see it.",
          alt: "Bento Man holds out his passport at a hotel's front desk",
          sections: [
            {
              id: "every-day",
              heading: "Every day",
              steps: [
                { text: "Take it out with you, in a zipped bag or an inside pocket. A photo of it isn't enough." },
                { text: "Have it ready to check in at hotels and to shop tax-free." },
              ],
            },
            {
              id: "lost",
              heading: "If you lose it",
              steps: [
                { text: "Go to the nearest police box (koban) and ask for a report. You can say:", japanese: "パスポートをなくしました", meaning: "Pasupōto o nakushimashita: I've lost my passport" },
                { text: "Call your country's embassy in Japan and ask for a replacement." },
              ],
            },
          ],
          tips: [
            "Before you fly, take a photo of the page with your picture, and leave a copy at home.",
            "In an emergency, call 110 for the police, or 119 for an ambulance or the fire service.",
            "The Japan Visitor Hotline helps in English at any hour: 050-3816-2787.",
          ],
        },
      },
      sources: {
        mofa: "Foreign Ministry: who doesn't need a visa",
        jntoVisa: "Japan National Tourism Organization: visas",
        vjw: "Visit Japan Web",
        customs: "Japan Customs: arriving in Japan",
        mhlw: "Health ministry: bringing medicines",
        ncd: "Narcotics Control Department: permission for medicines",
        embassyMedicine: "Embassy of Japan in the US: bringing medicines",
        jntoFaq: "Japan National Tourism Organization: common questions",
        jntoIc: "Japan National Tourism Organization: IC cards",
        welcomeSuica: "JR East: Welcome Suica",
        icoca: "JR West: ICOCA",
        jntoMoney: "Japan National Tourism Organization: money",
        sevenBank: "Seven Bank: 7-Eleven's cash machines",
        jntoAirports: "Japan National Tourism Organization: from the airport",
        jntoTaxis: "Japan National Tourism Organization: taxis",
        jntoSafety: "Japan National Tourism Organization: staying safe",
      },
    },
    // Every rule and price here is from the official pages listed under
    // `sources`; re-read them before changing one, and move the date.
    luggage: {
      title: "Big cases on the Shinkansen",
      intro: "You can take a big case on the Shinkansen (bullet train) or have it sent to your next hotel. Here's how to do each.",
      sections: {
        size: {
          heading: "Is your case big?",
          body: "On the Tokaido, Sanyo, Kyushu and Nishi Kyushu Shinkansen, it depends on the case's size.",
          alt: "Bento Man leans in to measure a suitcase with a tape",
          steps: [
            { text: "Measure your case, then add its length, width and height together." },
            { text: "160 cm or less: you're all set, with nothing to book." },
            { text: "Over 160 cm, up to 250 cm: book a seat with luggage space." },
            { text: "Over 250 cm: it can't go on these trains." },
          ],
        },
        seat: {
          heading: "Book a seat with luggage space",
          body: "It costs no more than an ordinary reserved seat. A stroller doesn't count as a big case: book this seat for one only if you want the space behind it.",
          alt: "Bento Man in the last row of seats on a train, with his suitcase in the space behind him",
          steps: [
            { text: "Book online from one month before you travel, or at a reserved-seat ticket machine or JR ticket office. With a JR Pass, ask at the ticket office." },
            { text: "At the office, show the staff this:", japanese: "特大荷物スペースつき座席", meaning: "A seat with an oversized baggage area" },
            { text: "On the train, put your case behind the last row of seats." },
            { text: "Book before you board: a big case without one of these seats costs ¥1,000, and unreserved cars don't have them." },
          ],
        },
        send: {
          heading: "Or send it ahead",
          body: "A delivery company takes your case from one hotel to the next, so you travel with just a small bag.",
          alt: "Bento Man waves as his suitcase goes to the staff at a hotel desk",
          steps: [
            { text: "Ask both hotels: the first if it can send your case, the next if it can receive it." },
            { text: "Send it about two days before you move. Delivery takes at least until the next day, and it should arrive a day or more before your next stay begins." },
            { text: "Keep a small bag with what you need until you see your case again." },
            { text: "The price depends on size and distance. For example, a 160-size case (one of the delivery company's sizes) from a Tokyo Station counter to a Kyoto hotel is from ¥3,160." },
          ],
        },
      },
      sources: {
        heading: "Where this comes from",
        jrCentral: "JR Central: taking big cases on the Shinkansen",
        smartEx: "smartEX: booking a seat with luggage space online",
        yamatoFaq: "Yamato: sending a case to a hotel",
        yamato: "Yamato: delivery times and prices",
        checked: "Checked 10 December 2026",
      },
    },
  },

  tour: {
    stepOf: (n: number, total: number) => `Step ${n} of ${total}`,
    skip: "Skip",
    back: "Back",
    next: "Next",
    done: "Done",
    trips: {
      welcome: {
        title: "Welcome to Bento",
        body: "A one-minute tour: where trips live, how Bento Man works, and what each page is for. It changes nothing, and you can replay it any time from Settings.",
      },
      newTrip: {
        title: "Start a trip here",
        body: "Plan a Japan trip asks roughly when, who, your pace and what you like, then hands over to Bento Man. Its Blank trip tab starts one with just a name and dates. All of it can change later.",
      },
      open: {
        title: "Then open it",
        body: "Every trip has a plan, a chat with Bento Man, and a vault for your bookings.",
      },
    },
    trip: {
      chat: {
        title: "Bento Man",
        body: "Tell it the dates, what you like and what you would never do. It proposes a route and days — and nothing changes until you press Accept.",
      },
      edit: {
        title: "Dates and party",
        body: "Add or change dates here. Planned days move with them, and a change that would break a plan is refused, with the reason.",
      },
      dayBox: {
        title: "Each day is a box",
        body: "Stops are sized to the time they take. Drag to reorder (on a phone, hold a stop first), pin a stop to keep it, or re-plan the day around your pins. Drag a booking in from the Bookings column — only to its own date.",
      },
      vault: {
        title: "Bookings, when you’re ready",
        body: "Add flights, hotels and tickets as you book them. As your trip takes shape, Bento tells you what is missing — a night with no bed, a ticket you still need. Booking references are encrypted.",
      },
      end: {
        title: "That’s the tour",
        body: "Ask Bento Man anything about the trip, whenever you like. Replay the tour any time from Settings, at the top of the page.",
      },
    },
    vault: {
      // True whether the page is calm or not: a trip starting within two weeks never is.
      intro: {
        title: "Your bookings, in one place",
        body: "Add flights, hotels and tickets in the form below as you book them, or paste a confirmation and Bento fills it in for you to check. As your trip takes shape, this page also says what it still needs, like a bed for each night.",
      },
      back: {
        title: "Your days are on the plan",
        body: "Planning your days happens there, with Bento Man. This button takes you back whenever you like.",
      },
    },
  },
  /** The emergency switches (lib/maintenance): in their own small module,
   *  so the proxy, which draws the maintenance page, doesn't load every
   *  word of the app. */
  maintenance,
};

/** The shape every language follows. A new language is a file that
 *  satisfies this type, so a missing line fails the build. */
export type Copy = typeof en;

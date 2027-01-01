import { useShownLevel } from '../utils/shown_level';

// Every text in the app lives here, in both languages. The English is American.
// What RoD says stays in Norwegian, and so does what you say to RoD.

// Words that stay on the same line, so the last one isn't left alone
const together = (words: string) => words.replaceAll(' ', '\u00A0');

const attempts = (count: number) => `${['ingen', 'ett', 'to', 'tre', 'fire', 'fem', 'seks'][count]} forsøk`;
const firstLetterBig = (text: string) => text[0].toUpperCase() + text.slice(1);

const norwegian = {
  back: 'Tilbake',
  menu: {
    label: 'Hovedmeny',
    home: 'Hjem',
    map: 'Kart',
    media: 'Medier',
    games: 'Spill',
    you: 'Deg',
  },
  home: {
    hello: 'Hei!',
    practise: 'Skal vi øve litt?',
    field: 'Snakk eller skriv på norsk',
    news: 'Nyheter',
    noNews: 'Siste nytt fra NRK',
    daysInARow: (days: number) => (days === 1 ? 'Én dag på rad' : `${days} dager på rad`), // Read aloud by screen readers
  },
  map: {
    title: 'Det lysner snart',
    text: 'Noe nytt er på vei hit. Følg med på himmelen.',
    talk: 'Snakk med RoD så lenge',
  },
  talk: {
    title: 'RoD',
    greeting: { text: 'Hei! Hva har du lyst til å snakke om?', translation: null as string | null },
    ready: 'Trykk eller hold inne for å snakke',
    listening: 'Trykk hvor som helst når du er ferdig',
    stillThere: 'Er du der fortsatt?',
    notHeard: 'Det fikk jeg ikke med meg. Prøv igjen.',
    notSent: 'Ikke sendt.',
    tryAgain: 'Prøv igjen',
    toNewest: 'Til siste melding',
    // Read aloud by screen readers
    rodSaid: 'RoD:',
    youSaid: 'Du:',
    speak: 'Snakk',
    finished: 'Ferdig',
    cancel: 'Avbryt',
    leave: 'Avslutt samtalen',
    write: 'Skriv i stedet',
    rodListens: 'RoD hører på',
    rodThinks: 'RoD tenker',
    loading: 'Henter samtalen',
    noMic: {
      title: 'RoD kan ikke høre deg ennå',
      text: 'Gi RoD lov til å bruke mikrofonen i innstillingene på telefonen.',
      open: 'Åpne innstillingene',
    },
    failed: {
      title: 'Fikk ikke hentet samtalen',
      text: 'Sjekk at du har nett, og prøv igjen.',
    },
  },
  write: {
    placeholder: 'Skriv til RoD',
    articleQuestion: 'Hva handler denne artikkelen om?',
    // Read aloud by screen readers
    voice: 'RoD, les svarene høyt',
    chats: 'Samtaler',
    corrections: 'Rettelser',
    send: 'Send',
    talk: 'Snakk med RoD',
    rodWrites: 'RoD skriver',
    newCorrection: 'Rettelser, du har en ny',
    saidWithMistake: 'Du, med en rettelse:',
    rightVersion: 'Riktig:',
  },
  corrections: {
    title: 'Rettelser',
    loading: 'Henter rettelsene',
    empty: {
      title: 'Ingen rettelser ennå',
      text: 'RoD samler dem her mens dere snakker. Du ser på dem når du vil.',
    },
    failed: {
      title: 'Fikk ikke hentet rettelsene',
      text: 'Sjekk at du har nett, og prøv igjen.',
    },
  },
  chats: {
    title: 'Samtaler',
    today: 'I dag',
    thisWeek: 'Denne uka',
    earlier: 'Tidligere',
    newChat: 'Ny samtale',
    rename: 'Gi nytt navn',
    renameChats: 'Gi samtaler nytt navn',
    nameOfChat: 'Navn på samtalen',
    finished: 'Ferdig',
    notSaved: 'Ikke lagret.',
    loading: 'Henter samtalene',
    empty: {
      title: 'Ingen samtaler ennå',
      text: 'Når du har snakket med RoD, finner du samtalen igjen her.',
    },
    failed: {
      title: 'Fikk ikke hentet samtalene',
      text: 'Sjekk at du har nett, og prøv igjen.',
    },
  },
  news: {
    title: 'Nyheter',
    discuss: 'Diskuter med RoD',
    read: 'Les hos NRK',
    level: 'Nivå',
    nynorsk: 'nynorsk',
    all: 'Alle',
    noMore: (level: string) => `Ikke mer på ${level} akkurat nå.`,
    none: (level: string) => `Ingenting på ${level} ennå. Her er noe annet.`,
    loading: 'Henter nyhetene',
    failed: {
      title: 'Fikk ikke hentet nyhetene',
      text: 'Sjekk at du har nett, og prøv igjen.',
    },
  },
  ordle: {
    title: 'Ordle',
    help: 'Fylt rute: riktig plass. Hvit ramme: feil plass.',
    unknown: 'Det ordet kjenner jeg ikke. Prøv et annet.',
    solved: (tries: number) => `Du klarte det på ${attempts(tries)}.`,
    lost: (word: string) => `Ordet var «${word}».`,
    tomorrow: 'Nytt ord i morgen',
    // On Spill
    about: 'Gjett dagens ord på seks forsøk.',
    waiting: 'Dagens ord venter',
    used: (tries: number) => `${firstLetterBig(attempts(tries))} brukt`,
    today: 'i dag',
    start: 'Start',
    goOn: 'Fortsett',
    seeBoard: 'Se brettet',
    try: 'Prøv',
    // Read aloud by screen readers
    tryWord: 'Prøv ordet',
    deleteLetter: 'Slett bokstav',
    attempt: (number: number) => `Forsøk ${number}`,
    correct: 'riktig plass',
    present: 'feil plass',
    absent: 'ikke i ordet',
  },
  you: {
    yourLevel: 'nivået ditt',
    soon: `Snart kan du se ${together('norsken din vokse her.')}`,
    daysInARow: 'Dager på rad',
  },
  settings: {
    title: 'Innstillinger',
    language: 'Språk',
    level: 'Nivå',
    soundAndMotion: 'Lyd og bevegelse',
    readAloud: 'Les svarene høyt',
    skyMoves: 'Himmelen følger telefonen',
  },
  level: {
    title: 'Nivå',
    about: {
      A1: 'Jeg kan enkle ord og korte setninger.',
      A2: 'Jeg klarer meg i hverdagen.',
      B1: 'Jeg kan fortelle, forklare og si hva jeg mener.',
    },
    note: 'Nivået bestemmer hvordan RoD snakker til deg. Du kan bytte når som helst.',
    notSaved: 'Fikk ikke lagret nivået. Prøv igjen.',
  },
  startFailed: {
    title: 'RoD kom ikke i gang',
    text: 'Prøv igjen om litt.',
  },
  dates: {
    timeMark: '.', // Between hours and minutes
    dayInMonth: (day: number, month: string) => `${day}. ${month}`,
    dayAndDate: (day: string, date: string) => `${day} ${date}`,
    today: 'i dag',
    yesterday: 'i går',
    days: ['søn.', 'man.', 'tirs.', 'ons.', 'tors.', 'fre.', 'lør.'], // Sunday is day 0
    longDays: ['Søndag', 'Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag'],
    longMonths: [
      'januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember',
    ],
    months: ['jan.', 'feb.', 'mars', 'april', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.'],
  },
};

export type Texts = typeof norwegian;

const tries = (count: number) => (count === 1 ? 'one try' : `${['no', 'one', 'two', 'three', 'four', 'five', 'six'][count]} tries`);
const checkInternet = 'Check your internet and try again.';

const english: Texts = {
  back: 'Back',
  menu: {
    label: 'Main menu',
    home: 'Home',
    map: 'Map',
    media: 'Media',
    games: 'Games',
    you: 'You',
  },
  home: {
    hello: 'Hei!',
    practise: 'Shall we practice?',
    field: 'Talk or write in Norwegian',
    news: 'News',
    noNews: 'The latest from NRK',
    daysInARow: (days) => (days === 1 ? '1 day in a row' : `${days} days in a row`),
  },
  map: {
    title: 'The light is coming',
    text: `Something new is on its way. ${together('Watch the sky.')}`,
    talk: 'Talk to RoD for now',
  },
  talk: {
    title: 'RoD',
    greeting: { ...norwegian.talk.greeting, translation: 'Hi! What do you want to talk about?' },
    ready: 'Tap or hold to talk',
    listening: 'Tap anywhere when you’re done',
    stillThere: 'Are you still there?',
    notHeard: 'I didn’t catch that. Try again.',
    notSent: 'Not sent.',
    tryAgain: 'Try again',
    toNewest: 'To the latest message',
    rodSaid: 'RoD:',
    youSaid: 'You:',
    speak: 'Talk',
    finished: 'Done',
    cancel: 'Cancel',
    leave: 'Leave the chat',
    write: 'Write instead',
    rodListens: 'RoD is listening',
    rodThinks: 'RoD is thinking',
    loading: 'Loading the chat',
    noMic: {
      title: 'RoD can’t hear you yet',
      text: 'Let RoD use the microphone in your phone’s settings.',
      open: 'Open settings',
    },
    failed: {
      title: 'Couldn’t load the chat',
      text: checkInternet,
    },
  },
  write: {
    placeholder: 'Write to RoD',
    articleQuestion: norwegian.write.articleQuestion,
    voice: 'RoD, read answers aloud',
    chats: 'Chats',
    corrections: 'Corrections',
    send: 'Send',
    talk: 'Talk to RoD',
    rodWrites: 'RoD is writing',
    newCorrection: 'Corrections, you have a new one',
    saidWithMistake: 'You, with a correction:',
    rightVersion: 'Correct:',
  },
  corrections: {
    title: 'Corrections',
    loading: 'Loading your corrections',
    empty: {
      title: 'No corrections yet',
      text: 'RoD collects them here while you talk. Look at them when you like.',
    },
    failed: {
      title: 'Couldn’t load your corrections',
      text: checkInternet,
    },
  },
  chats: {
    title: 'Chats',
    today: 'Today',
    thisWeek: 'This week',
    earlier: 'Earlier',
    newChat: 'New chat',
    rename: 'Rename',
    renameChats: 'Rename chats',
    nameOfChat: 'Name of the chat',
    finished: 'Done',
    notSaved: 'Not saved.',
    loading: 'Loading your chats',
    empty: {
      title: 'No chats yet',
      text: 'After you talk to RoD, you’ll find the chat here.',
    },
    failed: {
      title: 'Couldn’t load your chats',
      text: checkInternet,
    },
  },
  news: {
    title: 'News',
    discuss: 'Talk about it',
    read: 'Read on NRK',
    level: 'Level',
    nynorsk: 'nynorsk',
    all: 'All',
    noMore: (level) => `No more at ${level} right now.`,
    none: (level) => `Nothing at ${level} yet. Here is something else.`,
    loading: 'Loading the news',
    failed: {
      title: 'Couldn’t load the news',
      text: checkInternet,
    },
  },
  ordle: {
    title: 'Ordle',
    help: `Filled: right place. ${together('White frame: wrong place.')}`,
    unknown: 'I don’t know that word. Try another one.',
    solved: (count) => `You got it in ${tries(count)}.`,
    lost: (word) => `The word was “${word}”.`,
    tomorrow: 'New word tomorrow',
    about: 'Guess today’s word in six tries.',
    waiting: 'Today’s word is waiting',
    used: (count) => `${firstLetterBig(tries(count))} used`,
    today: 'today',
    start: 'Start',
    goOn: 'Continue',
    seeBoard: 'See the board',
    try: 'Try',
    tryWord: 'Try the word',
    deleteLetter: 'Delete letter',
    attempt: (number) => `Try ${number}`,
    correct: 'right place',
    present: 'wrong place',
    absent: 'not in the word',
  },
  you: {
    yourLevel: 'your level',
    soon: `Soon you can watch ${together('your Norwegian grow here.')}`,
    daysInARow: 'Days in a row',
  },
  settings: {
    title: 'Settings',
    language: 'Language',
    level: 'Level',
    soundAndMotion: 'Sound and motion',
    readAloud: 'Read answers aloud',
    skyMoves: 'The sky follows your phone',
  },
  level: {
    title: 'Level',
    about: {
      A1: 'I know simple words and short sentences.',
      A2: 'I manage everyday situations.',
      B1: 'I can explain things and say what I mean.',
    },
    note: 'RoD talks to you at this level. You can change it any time. From A2, the whole app is in Norwegian.',
    notSaved: 'Couldn’t save your level. Try again.',
  },
  startFailed: {
    title: 'RoD couldn’t start',
    text: 'Try again in a moment.',
  },
  dates: {
    timeMark: ':', // Not 7:40 AM, because people meet 07:40 in Norway
    dayInMonth: (day, month) => `${month} ${day}`,
    dayAndDate: (day, date) => `${day}, ${date}`,
    today: 'today',
    yesterday: 'yesterday',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    longDays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    longMonths: [
      'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
    ],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
};

export const allTexts = { norwegian, english };

// The first launch is always in English, because we don't know the user's level yet
export const firstLaunch = {
  ...english.level,
  hello: 'Hei! I’m RoD.',
  question: 'How’s your Norwegian?',
  choose: 'Choose a level',
  start: (level: string) => `Start at ${level}`,
};

/** English at A1, and Norwegian from A2, because then the menus are part of the practice. */
export function useTexts(): Texts {
  return useShownLevel() === 'A1' ? english : norwegian;
}

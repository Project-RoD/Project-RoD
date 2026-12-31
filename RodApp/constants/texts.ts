// Every text in the new screens lives here, so the app can be shown in more than one language.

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
    greeting: 'Hei! Hva har du lyst til å snakke om?',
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
    soon: 'Snart kan du se norsken din vokse her.',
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

// The first launch is always in English, because we don't know the user's level yet
export const firstLaunch = {
  hello: 'Hei! I’m RoD.',
  question: 'How’s your Norwegian?',
  about: {
    A1: 'I know simple words and short sentences.',
    A2: 'I manage everyday situations.',
    B1: 'I can explain things and say what I mean.',
  },
  note: 'RoD talks to you at this level. You can change it any time.',
  choose: 'Choose a level',
  start: (level: string) => `Start at ${level}`,
  notSaved: 'Couldn’t save your level. Try again.',
};

export type Texts = typeof norwegian;

// Always Norwegian for now. English for A1 comes when the new screens are done.
export function useTexts(): Texts {
  return norwegian;
}

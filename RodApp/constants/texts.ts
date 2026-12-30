// Every text in the new screens lives here, so the app can be shown in more than one language.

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
  map: {
    title: 'Det lysner snart',
    text: 'Noe nytt er på vei hit. Følg med på himmelen.',
    talk: 'Snakk med RoD så lenge',
  },
};

export type Texts = typeof norwegian;

// Always Norwegian for now. English for A1 comes when the new screens are done.
export function useTexts(): Texts {
  return norwegian;
}

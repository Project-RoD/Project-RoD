import { createContext, useContext } from 'react';

type Start = {
  /** After RoD couldn't start */
  tryAgain: () => void;
  /** Lets a new user into the app */
  levelIsChosen: () => Promise<void>;
};

export const StartContext = createContext<Start>({ tryAgain: () => {}, levelIsChosen: async () => {} });

/** For the screens that come before the rest of the app. */
export const useStart = () => useContext(StartContext);

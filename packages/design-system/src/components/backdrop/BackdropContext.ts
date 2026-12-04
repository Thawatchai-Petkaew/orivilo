"use client";

import { createContext, useContext } from "react";

/** True inside a `Backdrop`: the top panels (`Card variant="panel"`, `Table surface="panel"`) read it. */
const BackdropContext = createContext(false);

export const BackdropProvider = BackdropContext.Provider;

export const useInBackdrop = () => useContext(BackdropContext);

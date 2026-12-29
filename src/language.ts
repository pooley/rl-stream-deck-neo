import streamDeck from "@elgato/streamdeck";

/** Language of the Stream Deck app, among those of the plugin. */
export const language = (): "en" | "fr" => (streamDeck.info.application.language === "fr" ? "fr" : "en");

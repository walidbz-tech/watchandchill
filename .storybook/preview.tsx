import type { Preview } from "@storybook/react";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "../src/lib/auth";
import "../src/styles.css";

// Les composants de l'appli ont besoin du routeur (liens) et du contexte d'authentification.
// Dans Storybook personne n'est connecté : les composants s'affichent en mode "déconnecté".
const preview: Preview = {
  parameters: {
    layout: "padded",
    backgrounds: { default: "app", values: [{ name: "app", value: "#0f1115" }] },
  },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <AuthProvider>
          <Story />
        </AuthProvider>
      </MemoryRouter>
    ),
  ],
};

export default preview;

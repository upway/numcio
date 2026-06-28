import { SUPABASE_URL, SUPABASE_KEY, SUPABASE_SERVICE_ROLE_KEY, AUTH_PEPPER } from "astro:env/server";

export interface ConfigStatus {
  name: string;
  configured: boolean;
  message: string;
  docsUrl?: string;
  docsLabel?: string;
}

export const configStatuses: ConfigStatus[] = [
  {
    name: "Supabase",
    configured: Boolean(SUPABASE_URL && SUPABASE_KEY),
    message: "Supabase nie jest skonfigurowany — funkcje uwierzytelniania są wyłączone.",
    docsUrl: "https://github.com/przeprogramowani/10x-astro-starter#supabase-configuration",
    docsLabel: "Zobacz instrukcję konfiguracji",
  },
  {
    name: "Supabase service role",
    configured: Boolean(SUPABASE_SERVICE_ROLE_KEY),
    message: "Brak SUPABASE_SERVICE_ROLE_KEY — logowanie dziecka (wyszukiwanie nazwy użytkownika) nie zadziała.",
    docsUrl: "https://github.com/przeprogramowani/10x-astro-starter#supabase-configuration",
    docsLabel: "Zobacz instrukcję konfiguracji",
  },
  {
    name: "Auth pepper",
    configured: Boolean(AUTH_PEPPER && AUTH_PEPPER.length >= 32),
    message: "Brak AUTH_PEPPER lub jest krótszy niż 32 znaki — rejestracja i logowanie dziecka są wyłączone.",
  },
];

export const missingConfigs = configStatuses.filter((s) => !s.configured);

import { useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";
import { NavLink, Route, Routes } from "react-router";
import { useTranslation } from "react-i18next";
import { Catalog } from "./catalog/Catalog";
import { Report } from "./reports/Report";
import { useSession } from "./session";
import { Action, Layout, Row, Title } from "./ui";
import { Problem } from "./shared/Problem";

function AppRoutes() {
  const session = useSession();
  const { t, i18n } = useTranslation();
  const account = useMutation({
    mutationFn: async () =>
      session?.subject ? session.logout() : session?.login(),
  });
  function changeLanguage() {
    const next = i18n.resolvedLanguage === "en" ? "es" : "en";
    localStorage.setItem("language", next);
    void i18n.changeLanguage(next);
  }
  return (
    <Layout>
      <Row>
        <nav aria-label={t("navigation")}>
          <Row>
            <NavLink to="/" end>
              {t("projects")}
            </NavLink>
            {session?.subject && <NavLink to="/reports">{t("report")}</NavLink>}
          </Row>
        </nav>
        <Action onClick={changeLanguage}>{t("language")}</Action>
      </Row>
      <Routes>
        <Route
          index
          element={
            <>
              <Title>{t("projects")}</Title>
              <Catalog />
            </>
          }
        />
        <Route
          path="reports"
          element={
            <>
              <Title>{t("report")}</Title>
              <Report session={account.isPending ? null : session} />
            </>
          }
        />
        <Route path="*" element={<Title>{t("notFound")}</Title>} />
      </Routes>
      {session && (
        <Action disabled={account.isPending} onClick={() => account.mutate()}>
          {t(session.subject ? "logout" : "login")}
        </Action>
      )}
      {account.isError && <Problem code="auth_failed" />}
    </Layout>
  );
}

function QueryScope() {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  return (
    <QueryClientProvider client={client}>
      <AppRoutes />
    </QueryClientProvider>
  );
}

export function App() {
  const session = useSession();
  // A new principal gets a new cache before its first render.
  return <QueryScope key={JSON.stringify(session?.subject ?? null)} />;
}

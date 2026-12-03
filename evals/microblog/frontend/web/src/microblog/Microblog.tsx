import { useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, Route, Routes } from "react-router";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";
import { Action, Layout, Row, Title } from "../ui";
import { useSession } from "../session";
import { Problem } from "../shared/Problem";
import { Timeline } from "./Timeline";
import { ProfilePage } from "./Profile";
import { AccountPage } from "./Account";
import { ThreadPage } from "./Thread";

function Navigation() {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const login = useMutation({
    mutationFn: async () =>
      session?.subject ? session.logout() : session?.login(),
  });
  function changeLanguage() {
    const language = i18n.resolvedLanguage === "en" ? "es" : "en";
    localStorage.setItem("language", language);
    void i18n.changeLanguage(language);
  }
  return (
    <>
      <nav aria-label={t("navigation")}>
        <Row>
          <NavLink end to="/">
            {t("micro.public")}
          </NavLink>
          {session?.subject && <NavLink to="/home">{t("micro.home")}</NavLink>}
          {session?.subject && (
            <NavLink to="/account">{t("micro.account")}</NavLink>
          )}
          <Action onClick={changeLanguage}>{t("language")}</Action>
          {session && (
            <Action disabled={login.isPending} onClick={() => login.mutate()}>
              {t(session.subject ? "logout" : "login")}
            </Action>
          )}
        </Row>
      </nav>
      {login.isError && <Problem code="auth_failed" />}
    </>
  );
}

function MicroblogScope() {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const { t } = useTranslation();
  return (
    <QueryClientProvider client={client}>
      <Layout>
        <Navigation />
        <Routes>
          <Route index element={<Timeline scope="public" />} />
          <Route path="home" element={<Timeline scope="home" />} />
          <Route path="account" element={<AccountPage />} />
          <Route path="people/:handle" element={<ProfilePage />} />
          <Route path="thread/:id" element={<ThreadPage />} />
          <Route path="*" element={<Title>{t("notFound")}</Title>} />
        </Routes>
      </Layout>
    </QueryClientProvider>
  );
}
export function Microblog() {
  const session = useSession();
  return <MicroblogScope key={JSON.stringify(session?.subject ?? null)} />;
}

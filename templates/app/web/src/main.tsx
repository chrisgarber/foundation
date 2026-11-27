import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import "./i18n";
import { Auth } from "./auth";
import { useSession } from "./session";
import { Action, Card, Layout, Row, Text, Title } from "./ui";

type Project = { id: number; name: string };

function Catalog() {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [after, setAfter] = useState(0);
  const [attempt, retry] = useState(0);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [message, setMessage] = useState("");
  const [count, setCount] = useState<number>();
  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    fetch(`/api/v1/projects?after=${after}`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const page: Project[] = await response.json();
        if (controller.signal.aborted) return;
        setProjects(previous => after === 0 ? page : [...previous, ...page]);
        setMore(page.length === 50);
        setState("ready");
      }).catch(() => { if (!controller.signal.aborted) setState("failed"); });
    return () => controller.abort();
  }, [after, attempt]);

  async function report() {
    if (!session?.signedIn) return;
    try {
      setCount(undefined);
      const response = await fetch("/api/v1/reports/summary", {
        headers: { Authorization: `Bearer ${await session.token()}` },
      });
      if (!response.ok) { setMessage(response.status === 403 ? "denied" : "unavailable"); return; }
      setCount((await response.json()).project_count);
      setMessage("");
    } catch { setMessage("unavailable"); }
  }

  async function authAction() {
    if (!session) return;
    setCount(undefined);
    setMessage("");
    try { if (session.signedIn) await session.logout(); else await session.login(); }
    catch { setMessage("authFailed"); }
  }

  function changeLanguage() {
    const language = i18n.resolvedLanguage === "en" ? "es" : "en";
    localStorage.setItem("language", language);
    void i18n.changeLanguage(language);
  }

  return <Layout>
    <Row><Title>{t("projects")}</Title><Action onClick={changeLanguage}>{t("language")}</Action></Row>
    <Card>
      {projects.map(project => <Text key={project.id}>{project.name}</Text>)}
      {state === "loading" && <Text>{t("loading")}</Text>}
      {state === "ready" && !projects.length && <Text>{t("empty")}</Text>}
      {state === "failed" && <><Text>{t("failed")}</Text><Action onClick={() => retry(n => n + 1)}>{t("retry")}</Action></>}
      {more && state === "ready" && <Action onClick={() => setAfter(projects[projects.length - 1].id)}>{t("more")}</Action>}
    </Card>
    {session && <Row><Action onClick={authAction}>{t(session.signedIn ? "logout" : "login")}</Action>
      {session.signedIn && <Action onClick={report}>{t("report")}</Action>}</Row>}
    {message && <Text>{t(message)}</Text>}
    {session?.signedIn && count !== undefined && <Text>{t("count", { count })}</Text>}
  </Layout>;
}

createRoot(document.getElementById("root")!).render(<Auth><Catalog /></Auth>);

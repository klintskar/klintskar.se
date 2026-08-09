import { getServerTranslator } from "@/lib/i18n-server";

export default async function CvContent() {
  const { t } = await getServerTranslator();
  return (
    <>
      <p className="text-lg leading-8 text-slate-700">
        {t("I am Jacob Klintskär, a master's student at Uppsala University with a strong interest in computer networks, servers, and security.")}
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold text-slate-950">{t("About me")}</h2>
          <p className="mt-2 leading-7 text-slate-600">
            {t("My studies focus on networking, and I enjoy learning how systems communicate, how servers are operated, and how services can be protected. This website is a practical learning project where I develop and run useful self-hosted services.")}
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-950">{t("Contact")}</h2>
          <div className="mt-2 space-y-2 text-slate-600">
            <p>
              Email:{" "}
              <a
                className="font-medium text-sky-700 underline underline-offset-4 hover:text-sky-900"
                href="mailto:name@example.com"
              >
                name@example.com
              </a>
            </p>
            <p>
              GitHub:{" "}
              <a
                className="font-medium text-sky-700 underline underline-offset-4 hover:text-sky-900"
                href="https://github.com/klintskar"
                target="_blank"
                rel="noreferrer"
              >
                github.com/klintskar
              </a>
            </p>
          </div>
        </section>
      </div>

      <section className="mt-8 border-t border-sky-100 pt-6">
        <h2 className="text-lg font-semibold text-slate-950">
          {t("Current focus")}
        </h2>
        <ul className="mt-3 space-y-2 text-slate-600">
          <li>• {t("Finishing my master's studies in networking at Uppsala University")}</li>
          <li>• {t("Learning more about servers, security, and self-hosting")}</li>
          <li>• {t("Developing and operating this website as a practical project")}</li>
        </ul>
      </section>
    </>
  );
}

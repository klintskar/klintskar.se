export default function CvContent() {
  return (
    <>
      <p className="text-lg leading-8 text-slate-700">
        I am <strong>Jacob Klintskär</strong>, a programming student interested
        in building reliable, useful software and self-hosted services.
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold text-slate-950">About me</h2>
          <p className="mt-2 leading-7 text-slate-600">
            Write a short introduction here: your studies, interests, and the
            kind of work you are looking for.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-slate-950">Contact</h2>
          <div className="mt-2 space-y-2 text-slate-600">
            <p>
              Email:{" "}
              <a
                className="font-medium text-sky-700 underline underline-offset-4 hover:text-sky-900"
                href="mailto:your-email@example.com"
              >
                your-email@example.com
              </a>
            </p>
            <p>
              GitHub:{" "}
              <a
                className="font-medium text-sky-700 underline underline-offset-4 hover:text-sky-900"
                href="https://github.com/YOUR-GITHUB-USERNAME"
                target="_blank"
                rel="noreferrer"
              >
                github.com/YOUR-GITHUB-USERNAME
              </a>
            </p>
          </div>
        </section>
      </div>

      <section className="mt-8 border-t border-sky-100 pt-6">
        <h2 className="text-lg font-semibold text-slate-950">
          Current focus
        </h2>
        <ul className="mt-3 space-y-2 text-slate-600">
          <li>• Programming studies at Uppsala University</li>
          <li>• Web development with Next.js and TypeScript</li>
          <li>• Self-hosting services on Debian</li>
        </ul>
      </section>
    </>
  );
}
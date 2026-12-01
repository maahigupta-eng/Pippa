// Pippa's constitution: how Pippa is built to behave. The same text is used on the website.
import C from "../shared/constitution.json";

type Section = { h: string; p?: string[]; list?: string[][]; after?: string; two?: { k: string; items: string[] }[] };

export default function Constitution() {
  const sections = C.sections as Section[];
  return (
    <article className="const-doc">
      <header className="const-head">
        <p className="eyebrow">Pippa</p>
        <h1>{C.title}</h1>
        <p className="lead">{C.lede}</p>
      </header>
      <div className="const-preface">
        {C.preface.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <nav className="const-toc" aria-label="Sections">
        <ol>
          {sections.map((s, i) => (
            <li key={s.h}>
              <a href={`#/constitution`} onClick={(e) => { e.preventDefault(); document.getElementById(`c${i}`)?.scrollIntoView({ behavior: "smooth" }); }}>
                {s.h}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {sections.map((s, i) => (
        <section key={s.h} id={`c${i}`} className={"const-sec" + (s.h === "Pippa does not invent" ? " const-key" : "")}>
          <h2>
            <span className="const-n">{i + 1}</span>
            {s.h}
          </h2>
          {s.p?.map((p) => (
            <p key={p}>{p}</p>
          ))}
          {s.list && (
            <dl className="const-list">
              {s.list.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {s.two && (
            <div className="const-two">
              {s.two.map((t) => (
                <div key={t.k} className={t.k === "Keeps" ? "keep" : "drop"}>
                  <h3>{t.k}</h3>
                  <ul>
                    {t.items.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {s.after && <p className="const-after">{s.after}</p>}
        </section>
      ))}
    </article>
  );
}

"""Builds the public site's pages into ../site. Run: python3 sitegen/build.py
Each page shares one header and footer so they stay identical."""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "site"
APP = "https://pippa.maahigupta.workers.dev/"
ACCESS = "/access"
WEB3FORMS_KEY = "afd3a8fe-848b-4c32-a699-05b0e50fd660"  # public key from web3forms.com
TAGLINE = "Your strongest grant proposal may already be part of your assets."
DESCRIPTOR = "An advisor for resource mobilisation"

LOGO = """<svg class="logo-mark" viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M27 7 L32 27 L27 24 L22 27Z" fill="#3f7a69"/><path d="M27 47 L22 27 L27 30 L32 27Z" fill="#f2d35b" stroke="currentColor" stroke-width="1"/><circle cx="27" cy="27" r="2.2" fill="currentColor"/></svg>"""

PAGES = [  # slug, nav label, title (these appear in the nav, in this order)
    ("why", "Why now", "Why now"),
    ("about", "About us", "About us"),
    ("team", "Team", "Meet the team"),
    ("contact", "Contact", "Contact"),
]
ARROW = '<svg class="arr" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'


def href(slug):
    return "/" if slug == "home" else f"/{slug}"


def header(current):
    links = "".join(
        f'<a href="{href(s)}"{" aria-current=\"page\"" if s == current else ""}>{label}</a>' for s, label, _ in PAGES
    )
    return f"""<header class="masthead" id="masthead">
  <div class="mast-top">
    <a class="brand" href="/" aria-label="Pippa home">{LOGO}<span class="brand-name">Pippa</span></a>
    <p class="descriptor">{DESCRIPTOR}</p>
    <button class="menu-btn" aria-expanded="false" aria-controls="mast-nav">Menu</button>
  </div>
  <div class="mast-row" id="mast-nav">
    <a class="brand brand-mini" href="/" aria-label="Pippa home">{LOGO}<span class="brand-name">Pippa</span></a>
    <nav class="mast-links" aria-label="Main">{links}</nav>
    <div class="mast-actions"><a href="{APP}">Sign in</a><a class="req" href="{ACCESS}">Request access</a></div>
  </div>
</header>"""


def footer():
    links = "".join(f'<a href="{href(s)}">{label}</a>' for s, label, _ in PAGES)
    return f"""<footer class="foot">
  <div class="foot-inner">
    <a class="brand foot-brand" href="/">{LOGO}<span class="brand-name">Pippa</span></a>
    <p class="foot-tag">Find what you already have. Then find who to ask, and how.</p>
    <nav class="foot-links" aria-label="Footer">{links}<a href="/privacy">Privacy</a><a href="{APP}">Sign in</a></nav>
    <p class="foot-copy">© 2026 Pippa. All rights reserved. Pippa uses AI; check results before you act on them.</p>
  </div>
</footer>"""


def next_link(slug):
    order = ["home"] + [p[0] for p in PAGES]
    if slug not in order:
        return ""
    i = order.index(slug)
    if i + 1 >= len(order):
        return ""
    nxt = order[i + 1]
    label = dict((s, t) for s, _, t in PAGES)[nxt]
    return f"""<a class="next" href="{href(nxt)}" data-reveal><span class="next-k">Next</span><span class="next-t">{label}</span>{ARROW}</a>"""


def page(slug, title, body, desc):
    full_title = "Pippa" if slug == "home" else f"{title} · Pippa"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{full_title}</title>
<meta name="description" content="{desc}" />
<meta property="og:title" content="{full_title}" />
<meta property="og:description" content="{desc}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="Pippa" />
<meta property="og:url" content="https://pippa-site.maahigupta.workers.dev{href(slug)}" />
<meta property="og:image" content="https://pippa-site.maahigupta.workers.dev/og.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="https://pippa-site.maahigupta.workers.dev/og.png" />
<meta name="theme-color" content="#14231F" />
<script>document.documentElement.classList.add("js")</script>
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="preload" href="/fonts/eb-garamond-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin />
<link rel="preload" href="/fonts/ibm-plex-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/styles.css" />
</head>
<body data-page="{slug}">
<a class="skip" href="#main">Skip to content</a>
{header(slug)}
<main id="main">
{body}
<div class="wrap next-wrap">{next_link(slug)}</div>
</main>
{footer()}
<script src="/main.js" defer></script>
</body>
</html>
"""


# ---------------------------------------------------------------- shared blocks
CHART = """<section class="aid" data-reveal>
  <div class="wrap aid-grid">
    <figure class="chart" id="aid-chart" aria-label="Official development assistance from DAC members: 211.0 billion US dollars in 2022, 223.7 in 2023, 214.6 in 2024 and 174.3 in 2025, preliminary.">
      <figcaption class="chart-title">Official development assistance, DAC members, USD billion</figcaption>
      <svg viewBox="0 0 600 340" role="presentation">
        <g class="grid">
          <line x1="40" x2="600" y1="237.5" y2="237.5"/><line x1="40" x2="600" y1="175" y2="175"/>
          <line x1="40" x2="600" y1="112.5" y2="112.5"/><line x1="40" x2="600" y1="50" y2="50"/>
        </g>
        <g class="axis-t"><text x="0" y="304">0</text><text x="0" y="241">50</text><text x="0" y="179">100</text><text x="0" y="116">150</text><text x="0" y="54">200</text></g>
        <line class="base" x1="40" x2="600" y1="300" y2="300"/>
        <g class="bars">
          <rect x="70" y="36.25" width="92" height="263.75" style="--d:0ms"/>
          <rect x="200" y="20.4" width="92" height="279.6" class="hi" style="--d:120ms"/>
          <rect x="330" y="31.75" width="92" height="268.25" style="--d:240ms"/>
          <rect x="460" y="82.1" width="92" height="217.9" class="drop" style="--d:420ms"/>
        </g>
        <rect class="lost" x="460" y="31.75" width="92" height="50.35"/>
        <g class="vals">
          <text x="116" y="28" data-count="211.0">211.0</text><text x="246" y="13" data-count="223.7">223.7</text>
          <text x="376" y="24" data-count="214.6">214.6</text><text x="506" y="108" class="dark" data-count="174.3">174.3</text>
          <text x="506" y="62" class="lostlabel">−23.1%</text>
        </g>
        <g class="years"><text x="116" y="324">2022</text><text x="246" y="324">2023</text><text x="376" y="324">2024</text><text x="506" y="324">2025*</text></g>
      </svg>
      <p class="chart-src">Source: <a href="https://www.oecd.org/en/about/news/press-releases/2026/04/international-aid-fell-sharply-in-2025-says-oecd.html" target="_blank" rel="noreferrer">OECD</a>. *Preliminary.</p>
    </figure>
    <div class="aid-copy">
      <h2>Aid had its largest fall on record.</h2>
      <p class="lede">The funders and investors who remain want partners who bring something to the table.</p>
      <dl class="stats">
        <div data-reveal><dt><span data-count="40" data-prefix="$" data-suffix="bn">$40bn</span></dt><dd>less aid in 2025 than in 2024.</dd></div>
        <div data-reveal><dt>¾</dt><dd>of the drop came from the United States.</dd></div>
        <div data-reveal><dt>2026</dt><dd>A third year of decline expected.</dd></div>
      </dl>
    </div>
  </div>
</section>"""

MOCKS = """<div class="mocks">
  <article class="mock mock-verdict" data-reveal>
    <p class="mock-k">Funder and investor check</p>
    <p class="mock-verdict-word">Recommended: pursue narrowly</p>
    <p class="mock-text">Good fit for youth skills in the unused workshop. They don't fund buildings.</p>
    <div class="mock-scores">
      <div><span>Material fit</span><b>71</b><i style="--w:71%"></i></div>
      <div><span>Symbolic fit</span><b>78</b><i style="--w:78%"></i></div>
      <div><span>Drift risk</span><b>24</b><i style="--w:24%"></i></div>
    </div>
    <div class="mock-checks"><span class="ok">Geography</span><span class="ok">Audited accounts</span><span class="no">Construction</span><span class="q">Co-funding</span></div>
  </article>
  <article class="mock mock-opp" data-reveal>
    <p class="mock-k">Internal resources</p>
    <h3>Train teachers in the hall you already own</h3>
    <p class="mock-text">The hall is used two days a month. Hosting training there saves about USD 12,000 per school.</p>
    <p class="mock-src">From your register: B-002, multipurpose hall</p>
    <div class="mock-pills"><span>Risk: low</span><span>Effort: low</span><span>Confidence: high</span></div>
  </article>
</div>"""

# ---------------------------------------------------------------- pages
HOME = f"""<section class="hero wrap">
  <div class="hero-copy">
    <h1 class="split">{TAGLINE}</h1>
    <p class="hero-sub" data-reveal>Pippa analyses your assets, evaluates surplus capacity and directs you to compatible funders and investors.</p>
    <div class="ctas" data-reveal><a class="btn btn-ink" href="{ACCESS}">Request access</a><a class="btn btn-line" href="{APP}">Sign in</a></div>
  </div>
  <div class="hero-panel">
  <figure class="balance" id="balance" aria-label="Pippa weighs your internal resources against the external resources you need">
    <svg id="bal-svg" viewBox="0 0 560 290" aria-hidden="true"></svg>
    <figcaption class="bal-labels"><span><b>Internal resources</b>What you have</span><span><b>External resources</b>What you need</span></figcaption>
  </figure>
  </div>
</section>

<section class="who wrap block-tight">
  <div class="block-head" data-reveal>
    <h2>Who Pippa is for.</h2>
    <p>Anyone raising resources for meaningful work. Pippa adapts its questions, what it reads and who it suggests to the kind of user you are.</p>
  </div>
  <div class="who-grid">
    <div class="who-group" data-reveal>
      <h3>Organisations</h3>
      <ul>
        <li><b>Social impact organisations</b><span>Non-profits, NGOs, charities, foundations and programme teams, including national offices of international networks.</span></li>
        <li><b>Companies with a social aim</b><span>Businesses with a social or environmental purpose, looking at impact investment, partnerships and blended finance.</span></li>
        <li><b>Social entrepreneurs</b><span>Founders starting or growing a venture with a mission, from prizes and grants to angel and impact investment.</span></li>
      </ul>
      <p class="who-note">Pippa starts with your internal resources, what you already hold. Then it finds the external resources, the funders and investors, for the rest.</p>
    </div>
    <div class="who-group" data-reveal>
      <h3>Individuals</h3>
      <ul>
        <li><b>Researchers and academics</b><span>Research grants, fellowships, residencies, and book and writing projects.</span></li>
        <li><b>Students</b><span>Scholarships, study, travel and thesis grants.</span></li>
        <li><b>Individuals with a cause</b><span>Community work, the arts or a personal project, through grants, prizes, crowdfunding and in-kind support.</span></li>
      </ul>
      <p class="who-note">Pippa goes straight to external resources: the grants, fellowships and awards that fit your work.</p>
    </div>
  </div>
</section>

<section class="story">
  <div class="wrap story-grid">
    <div class="story-panel" data-reveal><img src="/img/quo-vadis.png" alt="Quo Vadis: where do we go from here?" width="1200" height="220" /></div>
    <div class="story-copy" data-reveal>
      <h2>Our story</h2>
      <p class="story-lede">Pippa began in a classroom.</p>
      <p>It grew out of Quo Vadis, the social business training course we teach together. The pilot ran over four weeks with more than 30 participants from an international NGO with global reach.</p>
      <p>Working in groups, participants took an actual challenge from their own work through the course, from reading today's funding environment to internal and external resources and systems change. At the end, each of them was granted access to Pippa, which is trained on the same principles. Pippa is now open to organisations and individuals alike.</p>
      <dl class="story-facts">
        <div><dt>Four modules</dt><dd>Live sessions over four weeks.</dd></div>
        <div><dt>Their own cases</dt><dd>Each group built a case study from an actual challenge.</dd></div>
        <div><dt>Then Pippa</dt><dd>Limited-time access for every participant.</dd></div>
      </dl>
    </div>
  </div>
</section>
"""

WHY = f"""<section class="page-head wrap">
  <h1 class="split">Why now</h1>
  <p class="page-lede" data-reveal>Aid and philanthropic funding are falling, while most organisations still rely on them. So every request has to work harder than it used to.</p>
</section>
<section class="decide">
  <div class="wrap decide-grid">
    <h2 data-reveal>Pippa researches.<br />Pippa advises.<br />You decide.</h2>
    <div data-reveal>
      <p class="decide-lede">Every finding is sourced and every recommendation comes with its reasons, while the final call always stays with you.</p>
      <dl class="decide-list">
        <div><dt>Sourced</dt><dd>Each point leads back to the line or page it came from.</dd></div>
        <div><dt>Explained</dt><dd>Recommendations come with reasons, and with what would change them.</dd></div>
        <div><dt>Yours</dt><dd>Pippa never decides for you. It helps you write your proposal.</dd></div>
      </dl>
    </div>
  </div>
</section>
{CHART}
<section class="wrap block block-tight">
  <div class="block-head" data-reveal><h2>The gap Pippa fills.</h2><p>Funders and investors have changed what they look for. Most asks haven't.</p></div>
  <div class="gap">
    <div class="gap-side gap-old" data-reveal>
      <p class="gap-k">What most asks contain</p>
      <ul><li>A need</li><li>A budget</li><li>Often the wrong request</li></ul>
    </div>
    <div class="gap-mid" aria-hidden="true"></div>
    <div class="gap-side gap-new" data-reveal>
      <p class="gap-k">What funders and investors look for</p>
      <ul><li>Ideas that match their passion</li><li>A clear return</li><li>Partners with imagination</li></ul>
    </div>
  </div>
  <p class="gap-bridge" data-reveal><b>How Pippa helps.</b> It highlights the resources you have, shows which funders and investors would value your project most, and helps you build an ask around them.</p>
</section>"""

HOW = f"""<section class="page-head wrap">
  <h1 class="split">About us</h1>
  <p class="page-lede" data-reveal>Pippa researches. Pippa advises. You decide.</p>
</section>
<section class="route">
  <div class="wrap">
    <div class="block-head route-head" data-reveal>
      <h2>From case to ask.</h2>
      <p>You have the information. Pippa helps you analyse it.</p>
    </div>
    <p class="route-eg" data-reveal>For example</p>
    <ol class="route-steps">
      <li class="rstep" data-reveal>
        <div class="vig vig-case" aria-hidden="true">
          <p class="vig-k">Who are you?</p>
          <div class="vig-chips"><span class="on">Organisation</span><span>Researcher</span><span>Student</span></div>
          <p class="vig-k">The challenge</p>
          <p class="vig-type"><span>Grow our programme into two new regions</span></p>
          <p class="vig-k">The ask</p>
          <p class="vig-type d2"><span>USD 150,000 over two years</span></p>
        </div>
        <div class="rstep-body"><span class="rstep-n">1</span><div><h3>Building your case</h3><p>Who you are, and what you need.</p></div></div>
      </li>
      <li class="rstep" data-reveal>
        <div class="vig vig-in" aria-hidden="true">
          <div class="vig-row hl"><span>Meeting space</span><em>Used twice a month</em></div>
          <div class="vig-row flag"><span>Donor-funded equipment</span><em>Restricted</em></div>
          <div class="vig-row hl d2"><span>Staff expertise</span><em>Others would pay for</em></div>
          <div class="vig-total"><span>Found</span><b>About USD 30,000 a year</b></div>
        </div>
        <div class="rstep-body"><span class="rstep-n">2</span><div><h3>Internal resources</h3><p>What you hold, and what to leave alone.</p></div></div>
      </li>
      <li class="rstep" data-reveal>
        <div class="vig vig-out" aria-hidden="true">
          <div class="vig-funder">
            <svg class="ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" class="ring-bg"/><circle cx="22" cy="22" r="18" class="ring-fg"/></svg>
            <div><p class="vig-name">A regional foundation</p><p class="vig-fit">Fit 78 of 100</p></div>
          </div>
          <p class="vig-verdict">Recommended: pursue</p>
          <p class="vig-k">Route in</p>
          <p class="vig-line">A two-year programme grant, with your space as co-funding</p>
        </div>
        <div class="rstep-body"><span class="rstep-n">3</span><div><h3>External resources</h3><p>Which funders and investors fit, and how to ask.</p></div></div>
      </li>
    </ol>
  </div>
</section>
<section class="wrap block roles-block">
  <ol class="steps roles" id="steps">
    <li data-reveal><span class="step-n">1</span><div>
      <h2 class="role-h">Building your case</h2>
      <p class="role-sub">Who you are, and what you need.</p>
      <p class="role-p">Tell Pippa who you are, the challenge you are taking on and what the money is for. The questions change with who is asking, and everything after builds on your answers.</p>
    </div></li>
    <li data-reveal><span class="step-n">2</span><div>
      <h2 class="role-h">Internal resources</h2>
      <p class="role-sub">Reading what you hold.</p>
      <p class="role-p">Before any ask, Pippa reads your records for four kinds of resource.</p>
      <dl class="defs">
        <div><dt>Human</dt><dd>In-house expertise you could offer to paying clients.</dd></div>
        <div><dt>Material</dt><dd>Surplus or shareable capacity you already have.</dd></div>
        <div><dt>Project</dt><dd>Spare, shareable capacity in past and present projects.</dd></div>
        <div><dt>Saving</dt><dd>Lower programme costs through closer partnerships.</dd></div>
      </dl>
    </div></li>
    <li data-reveal><span class="step-n">3</span><div>
      <h2 class="role-h">External resources</h2>
      <p class="role-sub">Choosing who to ask, and how.</p>
      <div class="phases">
        <article><p class="phase-n">Up front</p><h3>Know your terms</h3><p>As you build your case, you settle the range you need and the least you would accept, what you have already raised, and the kinds of support you prefer. Clear terms lead to clear, useful answers.</p></article>
        <article><p class="phase-n">The ask</p><h3>Rank, then approach</h3><p>Pippa ranks funders and investors against your terms and past relationships, so the right one hears the right ask first.</p></article>
        <article><p class="phase-n">Down back</p><h3>Keep the circle wide</h3><p>Pippa keeps watching your funders and investors, and finds new ones. If one steps back, you already know who to call.</p><p class="phase-quote">There is no such thing as forever funding.</p></article>
      </div>
    </div></li>
    <li data-reveal><span class="step-n">4</span><div>
      <h2 class="role-h">Contracting <span class="plan-tag soon">Coming soon</span></h2>
      <p class="role-sub">Pippa helps you draft.</p>
      <p class="role-p">When a funder or investor comes back with questions or conditions, Pippa drafts answers from your case and flags the terms to check.</p>
    </div></li>
    <li data-reveal><span class="step-n">5</span><div>
      <h2 class="role-h">Reporting <span class="plan-tag soon">Coming soon</span></h2>
      <p class="role-sub">After the grant.</p>
      <p class="role-p">Pippa tracks your outputs, deadlines and outcomes. It helps you draft reports and spots gaps early.</p>
    </div></li>
  </ol>
</section>
<section class="wrap block const" id="constitution">
  <div class="block-head" data-reveal><h2>Pippa's constitution.</h2><p>Where Pippa's information comes from, what it keeps, what it leaves out, and how it advises.</p></div>
  <div class="const-grid">
    <div class="const-card const-read" data-reveal><h3>What Pippa reads</h3><ul><li>Your case: the problem, the mission, the range and the terms you set.</li><li>Your files: asset registers, budgets, reports, or a funder's call. Every internal resources finding comes from these, and points back to the line it came from.</li><li>Its method: the Quo Vadis approach to social enterprise and resource mobilisation, and two fit measures, material and symbolic, from <em>Disciplining God</em> (Maahi Gupta, NYU, 2026).</li></ul></div>
    <div class="const-card const-look" data-reveal><h3>Where it looks for funders and investors</h3><ul><li>Funders' own pages: programme pages, calls for proposals, eligibility rules and guidelines.</li><li>Official sources: government, bilateral and multilateral programme pages.</li><li>Published records: annual reports, lists of past grantees, and public filings such as US 990s.</li><li>Only what is open to the public. Pippa can't read pages behind a login or paywall, or sites that block automated reading.</li></ul></div>
    <div class="const-card const-keep" data-reveal><h3>What it keeps</h3><ul><li>Funders and investors that fit your case on both measures: what they fund, and what they stand for.</li><li>Calls that are open now, rolling, or opening soon.</li><li>Two or three named funders, each linked to the page Pippa found, and one or two kinds of funder worth exploring.</li><li>Award sizes and deadlines as the page states them. Where a page doesn't say, Pippa writes “Not stated”.</li></ul></div>
    <div class="const-card const-reject" data-reveal><h3>What it leaves out</h3><ul><li>Calls that have closed.</li><li>Funders whose rules rule you out: the wrong country, type of organisation or size, or something they don't fund.</li><li>Funders you asked to avoid, and kinds of support you said you won't take.</li><li>Listings sites, when the funder's own page is available.</li><li>Anything it can't stand behind. Pippa never invents a funder, programme, link, amount or deadline, and drops any link it didn't find itself.</li></ul></div>
    <div class="const-card const-advise" data-reveal><h3>How it advises</h3><ul><li>It ranks by how well it believes each option fits, and says why.</li><li>It names what to watch out for, and what it couldn't confirm.</li><li>It asks when information is missing, instead of guessing.</li><li>It suggests. You decide.</li></ul></div>
    <div class="const-card const-data" data-reveal><h3>Your information</h3><ul><li>Files are read for your analysis and not kept.</li><li>Results stay in your account until you delete them.</li><li>Nothing you share trains AI models.</li><li>Remove names of children, families and staff before you upload.</li></ul></div>
  </div>
</section>"""

TEAM = f"""<section class="page-head wrap">
  <h1 class="split">Meet the team</h1>
</section>
<section class="wrap block team-block">
  <div class="people">
    <article class="person" data-reveal>
      <div class="photo"><img src="/img/maahi.jpg" alt="Maahi Gupta" width="480" height="480" /></div>
      <h2>Maahi Gupta</h2>
      <p class="role">Design and build</p>
      <p>Designed and built Pippa. M.S. in Transnational Security, NYU Center for Global Affairs.</p>
      <p class="links"><a href="mailto:maahigupta@gmail.com">maahigupta@gmail.com</a><a href="https://www.linkedin.com/in/maahi-gupta-708b2221b/" target="_blank" rel="noreferrer">LinkedIn</a></p>
    </article>
    <article class="person" data-reveal>
      <div class="photo alt"><img src="/img/andras.jpg" alt="Andras Vamos-Goldman" width="480" height="480" /></div>
      <h2>Andras Vamos-Goldman</h2>
      <p class="role">Concept and method</p>
      <p>Conceived Pippa and the thinking behind it. Canadian diplomat, international lawyer and social entrepreneur.</p>
      <p class="links"><a href="mailto:andrasvg@gmail.com">andrasvg@gmail.com</a><a href="https://www.linkedin.com/in/andras-vamos-goldman-72563a31/" target="_blank" rel="noreferrer">LinkedIn</a></p>
    </article>
  </div>
</section>"""

ICON_KEY = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12.5 12H21M18 12v3M21 12v2.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
ICON_DOC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M14 3v4h4M9 12h6M9 16h6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
ICON_HAND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v11H4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m4 8 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>'

FAQS = [
    ("Who is Pippa for?", "Anyone raising resources for meaningful work: social impact and for-profit organisations, social entrepreneurs, researchers, students and individuals with a cause."),
    ("What does Pippa help with?", "It reads what you already hold, tells you which funders and investors are worth your time, and helps you shape the ask."),
    ("What do I need to get started?", "A short description of your case, plus the documents you have: a register, budget or report for organisations; a CV or project outline for individuals."),
    ("Does Pippa find funders and investors for me?", "Yes. Pippa suggests funders and investors that fit your case and checks any one in depth."),
    ("How is my information handled?", "Files are read for your analysis and never kept. Results stay in your account until you delete them. Nothing you share trains AI models."),
    ("How do I get access?", "Tell us who you are and what you're raising funds for. We read every note, and we'll be in touch faster than you can say shukriya."),
]

CONTACT = f"""<section class="faq wrap">
  <h1 class="faq-title split">How can we help?</h1>
  <div class="support" data-reveal>
    <div class="support-block"><div><h2>Getting access</h2><p>Pippa is in early access. Tell us about your work and we'll set you up.</p><a class="tlink" href="{ACCESS}">Request access</a></div></div>
    <div class="support-block"><div><h2>Your documents</h2><p>Files are read, never kept. Nothing you share trains AI models.</p><a class="tlink" href="/privacy">How we handle data</a></div></div>
    <div class="support-block"><div><h2>Working with us</h2><p>Partnerships, collaborations or press. We'll reply faster than you can say shukriya.</p><a class="tlink" href="#write">Write to us</a></div></div>
  </div>
  <div class="write" id="write" data-reveal>
    <h2>Write to us</h2>
    <p class="write-lede">Email either of us directly.</p>
    <div class="write-cards">
      <div class="write-card"><p class="write-name">Maahi Gupta</p><p class="write-role">Design and build</p><a class="write-mail" href="mailto:maahigupta@gmail.com?subject=Pippa">maahigupta@gmail.com</a></div>
      <div class="write-card"><p class="write-name">Andras Vamos-Goldman</p><p class="write-role">Concept and method</p><a class="write-mail" href="mailto:andrasvg@gmail.com?subject=Pippa">andrasvg@gmail.com</a></div>
    </div>
  </div>
  <div class="qa" id="questions">
    <h2 class="qa-title" data-reveal>Questions</h2>
    {"".join(f'<details data-reveal><summary>{q}<span class="pm" aria-hidden="true"></span></summary><p>{a}</p></details>' for q, a in FAQS)}
  </div>
</section>"""


from personas_list import PERSONA_LABELS  # noqa: E402

ACCESS_PAGE = f"""<section class="wrap access">
  <div class="access-intro">
    <h1 class="split">Request access</h1>
    <p class="page-lede" data-reveal>Tell us a little about your work. We read every note, and reply faster than you can say shukriya.</p>
    <ol class="next-steps">
      <li data-reveal><span>1</span><div><b>We read your note</b><p>Who you are, and what you're raising funds for.</p></div></li>
      <li data-reveal><span>2</span><div><b>We set you up</b><p>If Pippa fits, we add your email and send you a link to sign in.</p></div></li>
      <li data-reveal><span>3</span><div><b>You start with your case</b><p>Set out your case and run your first analysis in minutes.</p></div></li>
    </ol>
  </div>
  <form class="access-form" id="access-form" action="https://api.web3forms.com/submit" method="POST" data-key="{WEB3FORMS_KEY}" data-reveal>
    <input type="hidden" name="access_key" value="{WEB3FORMS_KEY}" />
    <input type="hidden" name="subject" value="Pippa access request" />
    <input type="hidden" name="from_name" value="Pippa website" />
    <input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true" />
    <div class="row2">
      <label><span>Name</span><input name="name" required autocomplete="name" /></label>
      <label><span>Email</span><input name="email" type="email" required autocomplete="email" /></label>
    </div>
    <label><span>Organisation or institution</span><input name="organisation" autocomplete="organization" /></label>
    <fieldset><legend>You are</legend><div class="radio-row">{"".join(f'<label class="pick"><input type="radio" name="who" value="{x}" required /><span>{x}</span></label>' for x in PERSONA_LABELS)}</div></fieldset>
    <label><span>What are you raising funds for?</span><textarea name="message" rows="4" required placeholder="A line or two is plenty."></textarea></label>
    <button class="btn btn-ink" type="submit">Send request</button>
    <p class="form-note" id="form-note" role="status" aria-live="polite">We only use these details to reply to you. <a href="/privacy">Privacy</a></p>
  </form>
</section>"""

PRIVACY_PAGE = """<section class="page-head wrap narrow">
  <h1 class="split">Privacy</h1>
  <p class="page-lede" data-reveal>Pippa holds only what it needs, never sells your data, and never uses your material to train AI models.</p>
</section>
<section class="wrap block narrow legal">
  <h2>This website</h2>
  <p>This site sets no cookies and runs no analytics or advertising. If you request access, we receive your name, email, organisation and message by email, through our form provider, Web3Forms. We use them only to reply to you, and delete them if you don't go on to use Pippa.</p>
  <h2>Using Pippa</h2>
  <p>When you sign in, Pippa stores your email address, the case you set up, your answers to its questions, and the results it gives you, so you can come back to them. It keeps a daily count of your runs for fair-use limits, and a record that you accepted its terms.</p>
  <p>Files you upload are not stored. They are read in your browser or sent once to our AI provider for the analysis you asked for. Only the result is saved. Questions you ask Pippa about a result are not stored either.</p>
  <h2>Who else handles it</h2>
  <p>Cloudflare hosts Pippa, stores your saved work and runs sign-in. Anthropic provides the AI model; under its commercial terms, material sent through its API is not used to train its models. Both are based in the United States. We don't sell your data or share your work with anyone else unless you ask us to or the law requires it.</p>
  <h2>How long we keep it</h2>
  <p>We keep your data while you have access to Pippa, and delete it within 30 days after. You can delete individual results, or everything at once, from inside Pippa at any time.</p>
  <h2>Your rights</h2>
  <p>You can ask to see, correct, export or delete your data. Write to <a href="mailto:maahigupta@gmail.com">maahigupta@gmail.com</a>. If you are in the UK, the EU or Switzerland, you can also complain to your data protection authority.</p>
  <h2>Please don't upload personal data about others</h2>
  <p>Remove names and details that identify beneficiaries, children, families or staff before you upload a document.</p>
</section>"""

BODIES = {
    "home": ("Pippa", HOME, "Pippa reads what you hold, and shows you what to ask for, and from whom."),
    "why": ("Why now", WHY, "Aid and philanthropic funding are falling, and most organisations still rely on them. Pippa helps every request work harder."),
    "about": ("About us", HOW, "How Pippa works, where its information comes from, and what it will and will not do."),
    "team": ("Meet the team", TEAM, "Maahi Gupta and Andras Vamos-Goldman."),
    "contact": ("Contact", CONTACT, "Getting access, your documents, and working with us."),
    "access": ("Request access", ACCESS_PAGE, "Request access to the Pippa pilot."),
    "privacy": ("Privacy", PRIVACY_PAGE, "How Pippa handles your information."),
}

for slug, (title, body, desc) in BODIES.items():
    name = "index.html" if slug == "home" else f"{slug}.html"
    (OUT / name).write_text(page(slug, title, body, desc))
    print("wrote", name)

(OUT / "favicon.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 54 54"><circle cx="27" cy="27" r="25" fill="#eef1ea" stroke="#14231f" stroke-width="3"/><path d="M27 7 L32 27 L27 24 L22 27Z" fill="#2f5d50"/><path d="M27 47 L22 27 L27 30 L32 27Z" fill="#f2d35b" stroke="#14231f"/></svg>'
)

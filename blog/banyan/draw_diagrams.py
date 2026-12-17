"""Diagrams for the Banyan blog post: SVG written by hand, rendered to PNG at 2x with cairosvg."""
import sys
import cairosvg

INK, MUTED, LINE = "#1f2937", "#6b7280", "#9ca3af"
BLUE, BLUE_BG = "#2563eb", "#eff6ff"
GREEN, GREEN_BG = "#15803d", "#f0fdf4"
AMBER, AMBER_BG = "#b45309", "#fffbeb"
GRAY_BG = "#f9fafb"
FONT = "DejaVu Sans, Liberation Sans, sans-serif"
MONO = "DejaVu Sans Mono, Liberation Mono, monospace"


def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def box(x, y, w, h, title, lines=(), stroke=BLUE, fill=BLUE_BG, title_size=15, line_size=12.5):
    out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="1.6"/>']
    ty = y + 25 if lines else y + h / 2 + title_size / 3
    out.append(f'<text x="{x + w / 2}" y="{ty}" text-anchor="middle" font-family="{FONT}" font-size="{title_size}" '
               f'font-weight="700" fill="{INK}">{esc(title)}</text>')
    for i, line in enumerate(lines):
        out.append(f'<text x="{x + w / 2}" y="{y + 47 + i * (line_size + 5)}" text-anchor="middle" font-family="{FONT}" '
                   f'font-size="{line_size}" fill="{MUTED}">{esc(line)}</text>')
    return "".join(out)


def path(d, color=LINE, dashed=False):
    dash = ' stroke-dasharray="6 4"' if dashed else ""
    return f'<path d="{d}" fill="none" stroke="{color}" stroke-width="2"{dash} marker-end="url(#a{color[1:]})"/>'


def text(x, y, t, size=12.5, color=MUTED, anchor="middle", weight="400"):
    return (f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
            f'fill="{color}">{esc(t)}</text>')


def svg(w, h, body):
    markers = "".join(f'<marker id="a{c[1:]}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" '
                      f'orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{c}"/></marker>'
                      for c in (LINE, BLUE, GREEN, AMBER, INK))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<defs>{markers}</defs><rect width="{w}" height="{h}" fill="#ffffff"/>{body}</svg>')


def federation():
    """Your data + the world's data: the agent asks one local ARD, which searches its own catalog and federates the search
    to other ARD endpoints; the agent then fetches each piece of data from where it lives."""
    W, H = 1000, 600
    b = [f'<rect x="20" y="20" width="420" height="525" rx="14" fill="{GRAY_BG}" stroke="{LINE}" stroke-width="1.4" '
         f'stroke-dasharray="7 5"/>',
         text(40, 46, "Inside your company's firewall", 13, INK, "start", "700"),
         box(60, 70, 340, 70, "Agent", ['"How are our stores doing against local demand?"'], INK, "#ffffff", line_size=11.5),
         box(60, 210, 340, 92, "Local ARD endpoint (Banyan)", ["searches its own OKF catalog and",
                                                               "federates the search to other ARD endpoints"], line_size=12),
         box(60, 420, 340, 92, "Your data", ["sales by store, in your warehouse;", "OKF generated from your metadata catalog"],
             GREEN, GREEN_BG, line_size=12),
         box(570, 40, 400, 92, "Data sources", ["the marketplace's own API; api.census.gov,", "data.sec.gov, api.worldbank.org ..."],
             GREEN, GREEN_BG, line_size=12),
         box(570, 210, 400, 92, "Banyan open instance", ["banyan.neuralweb.dev: 125,000+ public variables",
                                                         "(Census, SEC, World Bank, Data Commons ...)"], line_size=12),
         box(570, 420, 400, 92, "Data marketplace ARD", ["consumer spending by ZIP code;", "OKF with access and licensing terms"],
             AMBER, AMBER_BG, line_size=12),
         # 1. the agent's one search
         path("M 230 140 L 230 208", INK), text(240, 180, "1. search", 12.5, INK, "start", "700"),
         # 2. the local endpoint federates it
         path("M 400 256 L 568 256", BLUE), path("M 400 284 L 568 450", BLUE),
         text(484, 246, "2. federate", 12.5, BLUE, "middle", "700"),
         # 3. the agent fetches the data itself, from where it lives
         path("M 60 120 L 38 120 L 38 466 L 58 466", GREEN, dashed=True),
         path("M 400 100 L 568 86", GREEN, dashed=True),
         text(46, 375, "3. fetch", 12.5, GREEN, "start", "700"),
         text(484, 84, "3. fetch", 12.5, GREEN, "middle", "700"),
         text(770, 352, "Every ARD answers with OKF: what the data means", 12, MUTED),
         text(770, 370, "and how to get it. No data is copied into a catalog.", 12, MUTED),
         text(500, 582, "Each catalog stays with its owner, and each source serves its own data.", 13.5, INK)]
    return svg(W, H, "".join(b))


def discovery():
    """Let's try it: three searches to Banyan return OKF; the agent then calls the SEC and the World Bank itself."""
    W, H = 1000, 420
    b = [box(30, 150, 230, 110, "Agent", ["small open-weight model;", "no data-source tools,", "only an ARD endpoint"],
             INK, "#ffffff"),
         box(560, 30, 410, 140, "Banyan (ARD)", ["three searches:", "Apple's R&D expense, R&D as a share of GDP,",
                                                 "GDP in current US$", "→ OKF for SEC and World Bank variables"]),
         box(560, 260, 195, 90, "SEC EDGAR", ["data.sec.gov", "companyconcept API"], GREEN, GREEN_BG),
         box(775, 260, 195, 90, "World Bank", ["api.worldbank.org", "indicators API"], GREEN, GREEN_BG),
         path("M 260 170 L 558 70", BLUE), text(340, 96, "1. POST /search", 12.5, BLUE, "middle", "700"),
         path("M 558 130 L 262 196", BLUE), text(455, 196, "2. OKF: meaning, units, API call", 12.5, BLUE, "middle", "700"),
         path("M 260 240 L 558 300", GREEN, dashed=True), path("M 260 250 L 520 365 L 860 365 L 860 352", GREEN, dashed=True),
         text(40, 292, "3. fetch from the sources", 12.5, GREEN, "start", "700"),
         text(500, 402, "Nothing about the SEC or the World Bank was built into the agent.", 13.5, INK)]
    return svg(W, H, "".join(b))


def ranking():
    """Under the hood: the two-stage search."""
    W, H = 1000, 320
    xs, w = [20, 215, 410, 605, 800], 180
    b = [text(500, 36, "One search: an embedding call, then the second-stage calls", 14, INK, "middle", "700"),
         box(xs[0], 60, w, 130, "Request", ['"poverty rate in', 'Chicago", and the same', "with the place", "removed"],
             INK, "#ffffff", line_size=12),
         box(xs[1], 60, w, 130, "Embed", ["text-embedding-", "3-small,", "1,536 dimensions"], line_size=12),
         box(xs[2], 60, w, 130, "Stage 1: search", ["cosine similarity", "over 125,795 OKF", "vectors in memory",
                                                    "→ 30 to 120 candidates"], line_size=12),
         box(xs[3], 60, w, 130, "Stage 2: rank", ["Jev or a small LM", "scores each card", "0 to 100; one call per",
                                                  "source, 5 in parallel"], AMBER, AMBER_BG, line_size=12),
         box(xs[4], 60, w, 130, "Results", ["scores below 50", "dropped; the best", "of each source first,",
                                            "returned as OKF"], GREEN, GREEN_BG, line_size=12)]
    for x in xs[:-1]:
        b.append(path(f"M {x + w} 125 L {x + w + 33} 125", INK))
    b += [text(xs[2] + w / 2, 216, "cheap and broad:", 12.5, BLUE, "middle", "700"),
          text(xs[2] + w / 2, 234, "what might fit", 12.5),
          text(xs[3] + w / 2, 216, "careful and narrow:", 12.5, AMBER, "middle", "700"),
          text(xs[3] + w / 2, 234, "what does fit", 12.5),
          text(500, 290, "Either stage can be swapped without changing the agent: the ARD request and response stay the same.",
               13, INK)]
    return svg(W, H, "".join(b))


def code(x, y, lines, size=12.5, lh=19):
    """Monospaced lines; a line is a string or a list of (text, color) pieces."""
    out = []
    for i, line in enumerate(lines):
        pieces = [(line, INK)] if isinstance(line, str) else line
        spans = "".join(f'<tspan fill="{c}">{esc(t)}</tspan>' for t, c in pieces)
        out.append(f'<text x="{x}" y="{y + i * lh}" font-family="{MONO}" font-size="{size}" xml:space="preserve">{spans}</text>')
    return "".join(out)


def configuration():
    """Example federation configuration: a Banyan instance behind the firewall serves its own catalog and names two upstream
    registries; one search returns entries from all three, each with its source."""
    W, H = 1000, 680
    K, S, N = BLUE, GREEN, MUTED            # keys, strings, punctuation
    cfg = [
        [("# Your Banyan instance, behind the firewall", N)],
        [("AGENT_FINDER_SELF", K), ("=https://ard.internal.example/", INK)],
        [("ARD_BUILTIN", K), ("=0", INK), ("   # only your catalog locally", N)],
        [("ARD_CATALOGS", K), ("=sales=/data/okf/sales", INK)],
        [("ARD_UPSTREAMS", K), ("='[", INK)],
        [('  {"identifier": ', N), ('"urn:ard:neuralweb:banyan"', S), (",", N)],
        [('   "displayName": ', N), ('"Banyan open instance"', S), (",", N)],
        [('   "url": ', N), ('"https://banyan.neuralweb.dev/search"', S), (",", N)],
        [('   "timeout": ', N), ("10", INK), ("},", N)],
        [('  {"identifier": ', N), ('"urn:ard:example:marketplace"', S), (",", N)],
        [('   "displayName": ', N), ('"Data marketplace"', S), (",", N)],
        [('   "url": ', N), ('"https://ard.market.example/search"', S), (",", N)],
        [('   "credentialEnv": ', N), ('"MARKET_ARD_TOKEN"', S), ("}", N)],
        [("]'", INK)],
    ]
    resp = [
        [("POST /search", K), (' {"query": {"text":', N)],
        [('  "store sales vs. local spending"}}', S)],
        [("→ results, best first, with source:", N)],
        [('  sales by store      ', INK), ("ard.internal.example", AMBER)],
        [('  spending by ZIP     ', INK), ("ard.market.example", AMBER)],
        [('  median income (ACS) ', INK), ("banyan.neuralweb.dev", AMBER)],
        [('  federation.upstreams: ', N), ("both ok", GREEN)],
    ]
    b = [f'<rect x="20" y="20" width="560" height="640" rx="14" fill="{GRAY_BG}" stroke="{LINE}" stroke-width="1.4" '
         f'stroke-dasharray="7 5"/>',
         text(40, 48, "1. Configure: one catalog of your own, two upstream registries", 13.5, INK, "start", "700"),
         f'<rect x="40" y="64" width="520" height="290" rx="8" fill="#ffffff" stroke="{LINE}"/>',
         code(54, 90, cfg, 12.2, 19),
         text(40, 390, "2. Search once: the instance asks both upstreams at the same time,", 13.5, INK, "start", "700"),
         text(40, 410, "scores their entries with its own re-ranker and merges them", 13.5, INK, "start", "700"),
         f'<rect x="40" y="426" width="520" height="160" rx="8" fill="#ffffff" stroke="{LINE}"/>',
         code(54, 452, resp, 12.2, 20),
         text(40, 614, "Each upstream is asked with federation: none, so a search crosses one", 12, MUTED, "start"),
         text(40, 632, "boundary at most; only its own configured token is ever sent to it.", 12, MUTED, "start"),
         box(640, 60, 330, 100, "Your catalog: sales", ["OKF for your warehouse tables,", "served by this instance"],
             GREEN, GREEN_BG, line_size=12),
         box(640, 280, 330, 100, "Banyan open instance", ["banyan.neuralweb.dev:", "125,000+ public variables"], line_size=12),
         box(640, 500, 330, 100, "Data marketplace ARD", ["consumer spending by ZIP code;", "needs MARKET_ARD_TOKEN"],
             AMBER, AMBER_BG, line_size=12),
         # each arrow leaves the configuration line that names its registry
         path("M 560 142 L 638 110", GREEN), path("M 560 214 L 638 330", BLUE), path("M 560 290 L 638 540", AMBER)]
    return svg(W, H, "".join(b))


if __name__ == "__main__":
    out = sys.argv[1]
    for name, make in (("federation", federation), ("discovery", discovery), ("ranking", ranking), ("configuration", configuration)):
        s = make()
        open(f"{out}/banyan-{name}.svg", "w").write(s)
        cairosvg.svg2png(bytestring=s.encode(), write_to=f"{out}/banyan-{name}.png", scale=2)
        print("wrote", name)

/* Three force-directed graphs for the Analyst Model Reader note: the knowledge graph's structure, the ontology, and
   two example row cards. Data: graphs.json (counts, FASB elements, plain names; no analyst-model content). */
(function () {
  "use strict";
  var C = { ink: "#12161C", ink2: "#3D4452", muted: "#5B6472", line: "#C9CDD3", soft: "#EEF0EC", accent: "#2E3F9E",
    card: "#FFFFFF", is: "#257de0", bs: "#f47230", cf: "#00b894", el: "#9AA1AC" };
  var STATEMENT = { "income statement": C.is, "balance sheet": C.bs, "cash flow statement": C.cf };
  var tip = d3.select("body").append("div").attr("class", "g-tip").attr("role", "tooltip");

  function show(ev, html) {
    tip.html(html).style("opacity", 1);
    var w = tip.node().offsetWidth, x = ev.pageX + 14, vw = window.innerWidth;
    if (x + w > vw - 8) x = Math.max(8, ev.pageX - w - 14);
    tip.style("left", x + "px").style("top", ev.pageY + 14 + "px");
  }
  function hide() { tip.style("opacity", 0); }
  function fmt(n) { return n.toLocaleString("en-US"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function svgFor(id, w, h) {
    var svg = d3.select(id).append("svg").attr("viewBox", [0, 0, w, h]).attr("width", "100%")
      .attr("role", "img").attr("aria-labelledby", id.slice(1) + "-cap");
    var defs = svg.append("defs");
    [["arrow", C.muted], ["arrow-acc", C.accent]].forEach(function (a) {
      defs.append("marker").attr("id", id.slice(1) + "-" + a[0]).attr("viewBox", "0 -4 8 8").attr("refX", 8).attr("refY", 0)
        .attr("markerUnits", "userSpaceOnUse").attr("markerWidth", 9).attr("markerHeight", 9).attr("orient", "auto")
        .append("path").attr("d", "M0,-4L8,0L0,4").attr("fill", a[1]);
    });
    return svg;
  }

  function drag(sim) {
    return d3.drag()
      .on("start", function (ev, d) { if (!ev.active) sim.alphaTarget(0.25).restart(); d.fx = d.x; d.fy = d.y; })
      .on("drag", function (ev, d) { d.fx = ev.x; d.fy = ev.y; })
      .on("end", function (ev, d) { if (!ev.active) sim.alphaTarget(0); d.fx = null; d.fy = null; });
  }

  // edge endpoint trimmed to the target circle, so arrowheads sit on the rim
  function trim(d, rT) {
    var dx = d.target.x - d.source.x, dy = d.target.y - d.source.y, L = Math.hypot(dx, dy) || 1;
    return { x2: d.target.x - dx / L * (rT + 2), y2: d.target.y - dy / L * (rT + 2) };
  }

  function clamp(n, w, h, r) { n.x = Math.max(r + 4, Math.min(w - r - 4, n.x)); n.y = Math.max(r + 4, Math.min(h - r - 4, n.y)); }

  /* 1 · knowledge-graph structure */
  function schema(data) {
    var w = 880, h = 520, svg = svgFor("#g-schema", w, h);
    var nodes = data.nodes.map(function (d) { return Object.assign({ r: 10 + 4.2 * Math.log10(d.count + 1) }, d); });
    var byId = {}; nodes.forEach(function (n) { byId[n.id] = n; });
    var links = data.edges.filter(function (e) { return e.source !== e.target; }).map(function (e) { return Object.assign({}, e); });
    var loops = data.edges.filter(function (e) { return e.source === e.target; });
    var SEED = { Sector: [70, 300], Company: [215, 300], Period: [330, 460], LineItem: [470, 280], Fact: [720, 440],
      Guidance: [800, 230], Concept: [300, 110], XbrlTag: [650, 95], Ontology: [470, 40] };
    nodes.forEach(function (n) { var s = SEED[n.id] || [w / 2, h / 2]; n.sx = s[0]; n.sy = s[1]; n.x = s[0]; n.y = s[1]; });
    var sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id(function (d) { return d.id; }).strength(0))
      .force("x", d3.forceX(function (d) { return d.sx; }).strength(0.6))
      .force("y", d3.forceY(function (d) { return d.sy; }).strength(0.6))
      .force("collide", d3.forceCollide().radius(function (d) { return d.r + 36; })).stop();
    for (var i = 0; i < 400; i++) sim.tick();

    var link = svg.append("g").selectAll("g").data(links).join("g");
    var line = link.append("line").attr("stroke", C.line).attr("stroke-width", function (d) { return 1 + Math.log10(d.count + 1) / 2; })
      .attr("marker-end", "url(#g-schema-arrow)");
    var hit = link.append("line").attr("stroke", "transparent").attr("stroke-width", 14).style("cursor", "help")
      .on("mousemove", function (ev, d) { show(ev, "<b>" + esc(d.source.name) + " → " + esc(d.label) + " → " + esc(d.target.name) + "</b><br>" + fmt(d.count) + " links"); })
      .on("mouseleave", hide);
    var lab = link.append("text").attr("font-size", 11).attr("fill", C.muted).attr("text-anchor", "middle").attr("paint-order", "stroke")
      .attr("stroke", C.card).attr("stroke-width", 4).text(function (d) { return d.label; });

    var node = svg.append("g").selectAll("g").data(nodes).join("g").style("cursor", "grab").call(drag(sim))
      .on("mousemove", function (ev, d) {
        var self = loops.filter(function (e) { return e.source === d.id; }).map(function (e) { return "<br>" + esc(e.label) + " (to itself): " + fmt(e.count); }).join("");
        show(ev, "<b>" + esc(d.name) + "</b> · " + fmt(d.count) + "<br>" + esc(d.about) + self);
      }).on("mouseleave", hide);
    node.append("circle").attr("r", function (d) { return d.r; }).attr("fill", C.accent).attr("fill-opacity", 0.12)
      .attr("stroke", C.accent).attr("stroke-width", 2);
    node.filter(function (d) { return loops.some(function (e) { return e.source === d.id; }); }).append("path")
      .attr("d", function (d) { return "M" + (d.r * 0.5) + "," + (-d.r * 0.86) + " a14,14 0 1,1 " + (d.r * 0.5) + "," + (d.r * 0.5); })
      .attr("fill", "none").attr("stroke", C.muted).attr("stroke-width", 1.4).attr("marker-end", "url(#g-schema-arrow)");
    node.append("text").attr("text-anchor", "middle").attr("dy", function (d) { return -d.r - 7; }).attr("font-size", 12.5).attr("font-weight", 600).attr("fill", C.ink)
      .attr("paint-order", "stroke").attr("stroke", C.card).attr("stroke-width", 4).text(function (d) { return d.name; });
    node.append("text").attr("text-anchor", "middle").attr("dy", function (d) { return d.r + 15; }).attr("font-size", 11.5)
      .attr("fill", C.muted).text(function (d) { return fmt(d.count); });

    function draw() {
      nodes.forEach(function (n) { clamp(n, w, h, n.r + 16); });
      line.each(function (d) { var t = trim(d, d.target.r); d3.select(this).attr("x1", d.source.x).attr("y1", d.source.y).attr("x2", t.x2).attr("y2", t.y2); });
      hit.attr("x1", function (d) { return d.source.x; }).attr("y1", function (d) { return d.source.y; }).attr("x2", function (d) { return d.target.x; }).attr("y2", function (d) { return d.target.y; });
      lab.attr("x", function (d) { return (d.source.x + d.target.x) / 2; }).attr("y", function (d) { return (d.source.y + d.target.y) / 2 - 4; });
      node.attr("transform", function (d) { return "translate(" + d.x + "," + d.y + ")"; });
    }
    sim.on("tick", draw); draw();
  }

  /* 2 · ontology */
  function ontology(data) {
    var w = 880, h = 720, svg = svgFor("#g-onto", w, h);
    var col = { "income statement": 0.18, "balance sheet": 0.5, "cash flow statement": 0.8 };
    var nodes = data.nodes.map(function (d) { return Object.assign({ r: d.kind === "concept" ? 9 : 6 }, d); });
    var per = {};
    nodes.forEach(function (n) { if (n.kind === "concept") (per[n.statement] = per[n.statement] || []).push(n); });
    Object.keys(per).forEach(function (s) {
      var list = per[s];
      list.forEach(function (n, i) { n.sy = 70 + i * (h - 120) / Math.max(1, list.length - 1); n.x = w * col[s]; n.y = n.sy; });
    });
    var links = data.edges.map(function (e) { return Object.assign({}, e); });
    var sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id(function (d) { return d.id; }).distance(52).strength(0.35))
      .force("charge", d3.forceManyBody().strength(-260))
      .force("x", d3.forceX(function (d) { return w * (col[d.statement] || 0.5); }).strength(function (d) { return d.kind === "concept" ? 0.7 : 0.05; }))
      .force("y", d3.forceY(function (d) { return d.sy || h / 2; }).strength(function (d) { return d.kind === "concept" ? 0.9 : 0.02; }))
      .force("collide", d3.forceCollide().radius(function (d) { return d.kind === "concept" ? 28 : 10; }).strength(1)).stop();
    for (var i = 0; i < 600; i++) sim.tick();

    var line = svg.append("g").selectAll("line").data(links).join("line")
      .attr("stroke", function (d) { return d.kind === "definition" ? C.accent : C.line; })
      .attr("stroke-dasharray", function (d) { return d.kind === "definition" ? "5 4" : null; })
      .attr("stroke-width", 1.6)
      .attr("marker-end", function (d) { return d.kind === "definition" ? "url(#g-onto-arrow-acc)" : "url(#g-onto-arrow)"; });
    var hit = svg.append("g").selectAll("line").data(links).join("line").attr("stroke", "transparent").attr("stroke-width", 12).style("cursor", "help")
      .on("mousemove", function (ev, d) {
        var nm = function (n) { return n.kind === "concept" ? n.id : n.label; };
        show(ev, d.kind === "definition"
          ? "<b>Definition</b><br>" + esc(nm(d.source)) + " = " + esc(nm(d.target)) + " " + esc(d.sign === "+" ? "minus cash" : d.sign)
          : "<b>FASB calculation</b><br>" + esc(nm(d.source)) + " includes " + (d.sign === "-" ? "minus " : "") + esc(nm(d.target)));
      }).on("mouseleave", hide);
    var node = svg.append("g").selectAll("g").data(nodes).join("g").style("cursor", "grab").call(drag(sim))
      .on("mousemove", function (ev, d) {
        var head = d.kind === "concept" ? "<b>" + esc(d.id) + "</b> · " + esc(d.statement) : "<b>" + esc(d.label) + "</b> · FASB element linking concepts";
        var el = d.kind === "concept" ? (d.element ? "<br><span class='m'>us-gaap:" + esc(d.element) + "</span>" : "<br><span class='m'>no single US-GAAP element</span>") : "<br><span class='m'>us-gaap:" + esc(d.id) + "</span>";
        var per = d.period ? "<br>" + (d.period === "instant" ? "Instant: a balance at a date" : "Duration: a flow over a period") : "";
        var def = d.definition ? "<br><i>" + esc(d.definition.length > 220 ? d.definition.slice(0, 217) + "…" : d.definition) + "</i>" : "";
        show(ev, head + el + per + def);
      }).on("mouseleave", hide);
    node.append("circle").attr("r", function (d) { return d.r; })
      .attr("fill", function (d) { return d.kind === "concept" ? (d.period === "instant" ? C.card : STATEMENT[d.statement]) : C.soft; })
      .attr("stroke", function (d) { return d.kind === "concept" ? STATEMENT[d.statement] : C.el; })
      .attr("stroke-width", function (d) { return d.kind === "concept" ? 2.6 : 1.4; });
    node.filter(function (d) { return d.kind === "concept"; }).append("text")
      .attr("x", function (d) { return d.statement === "cash flow statement" ? -13 : 13; })
      .attr("text-anchor", function (d) { return d.statement === "cash flow statement" ? "end" : "start"; }).attr("dy", 4).attr("font-size", 11.5)
      .attr("fill", C.ink).attr("paint-order", "stroke").attr("stroke", C.card).attr("stroke-width", 3).text(function (d) { return d.id; });

    function draw() {
      nodes.forEach(function (n) { clamp(n, w, h, n.r + 14); });
      line.each(function (d) { var t = trim(d, d.target.r); d3.select(this).attr("x1", d.source.x).attr("y1", d.source.y).attr("x2", t.x2).attr("y2", t.y2); });
      hit.attr("x1", function (d) { return d.source.x; }).attr("y1", function (d) { return d.source.y; }).attr("x2", function (d) { return d.target.x; }).attr("y2", function (d) { return d.target.y; });
      node.attr("transform", function (d) { return "translate(" + d.x + "," + d.y + ")"; });
    }
    sim.on("tick", draw); draw();
  }

  /* 3 · two example row cards */
  function cards(data) {
    var w = 880, h = 320, svg = svgFor("#g-card", w, h), nodes = [], links = [];
    var ANG = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    data.rows.forEach(function (row, i) {
      var cx = w * (i === 0 ? 0.27 : 0.74), cy = h / 2;
      var root = { id: row.id, kind: "row", text: row.label, sub: "section: " + row.section, sx: cx, sy: cy, r: 12 };
      nodes.push(root);
      row.fields.forEach(function (f, j) {
        var n = { id: row.id + f[0], kind: f[0], text: f[1], sx: cx + ANG[j][0] * 120, sy: cy + ANG[j][1] * 95, r: 6, below: ANG[j][1] > 0 };
        nodes.push(n); links.push({ source: root.id, target: n.id, label: f[0] });
      });
    });
    nodes.forEach(function (n) { n.x = n.sx; n.y = n.sy; });
    var sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink(links).id(function (d) { return d.id; }).strength(0))
      .force("x", d3.forceX(function (d) { return d.sx; }).strength(0.5)).force("y", d3.forceY(function (d) { return d.sy; }).strength(0.5)).stop();
    for (var i = 0; i < 50; i++) sim.tick();
    var line = svg.append("g").selectAll("line").data(links).join("line").attr("stroke", C.line).attr("stroke-width", 1.6);
    var lab = svg.append("g").selectAll("text").data(links).join("text").attr("font-size", 10.5).attr("fill", C.accent)
      .attr("text-anchor", "middle").attr("font-weight", 600).attr("paint-order", "stroke").attr("stroke", C.card).attr("stroke-width", 4)
      .text(function (d) { return d.label; });
    var node = svg.append("g").selectAll("g").data(nodes).join("g").style("cursor", "grab").call(drag(sim));
    node.append("circle").attr("r", function (d) { return d.r; })
      .attr("fill", function (d) { return d.kind === "row" ? C.accent : d.kind === "trap" ? "#B3302A" : C.card; })
      .attr("stroke", function (d) { return d.kind === "trap" ? "#B3302A" : C.accent; }).attr("stroke-width", 2);
    var t = node.append("text").attr("text-anchor", "middle").attr("font-size", function (d) { return d.kind === "row" ? 13 : 11.5; })
      .attr("font-weight", function (d) { return d.kind === "row" ? 600 : 400; }).attr("fill", C.ink)
      .attr("paint-order", "stroke").attr("stroke", C.card).attr("stroke-width", 4);
    t.append("tspan").attr("x", 0).attr("dy", function (d) { return d.below ? d.r + 18 : -(d.r + 9); }).text(function (d) { return d.text; });
    t.filter(function (d) { return d.sub; }).append("tspan").attr("x", 0).attr("dy", 42).attr("font-size", 11).attr("font-weight", 400)
      .attr("fill", C.muted).text(function (d) { return d.sub; });
    function draw() {
      nodes.forEach(function (n) { clamp(n, w, h, 30); });
      line.attr("x1", function (d) { return d.source.x; }).attr("y1", function (d) { return d.source.y; }).attr("x2", function (d) { return d.target.x; }).attr("y2", function (d) { return d.target.y; });
      lab.attr("x", function (d) { return (d.source.x + d.target.x) / 2; }).attr("y", function (d) { return (d.source.y + d.target.y) / 2 + 4; });
      node.attr("transform", function (d) { return "translate(" + d.x + "," + d.y + ")"; });
    }
    sim.on("tick", draw); draw();
  }

  fetch("/research/analyst-model-reader/graphs.json").then(function (r) { return r.json(); }).then(function (d) {
    schema(d.schema); ontology(d.ontology); cards(d.card);
  }).catch(function () { document.querySelectorAll(".g-box").forEach(function (b) { b.classList.add("g-fail"); }); });
})();
